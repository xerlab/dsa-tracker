/**
 * The tray flyout: the upper area (Problems + History, Phase 6) above the Actions Card (Phase 4). The
 * tracker (core) owns the rules; Rust owns time and storage (DomainStore over Tauri commands); the platform
 * layer opens links and talks to the tray. Settings (Phase 7) is not built yet.
 */
import { catalogFile } from '@dsa/catalog';
import {
  loadCatalog,
  localDate,
  Tracker,
  type DomainStore,
  type PlatformServices,
  type UiSettings,
} from '@dsa/core';
import { Flyout } from '@dsa/design-system';
import { ActionsCard, LiveClock, trayTooltip, UpperArea, useActionsCard, useUpperArea } from '@dsa/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import './app.css';

const catalog = loadCatalog(catalogFile);
const noop = () => {};

export type Subscribe = (fn: () => void) => () => void;

interface Props {
  store: DomainStore;
  platform: PlatformServices;
  /** The tray menu's Start / Pause (the same as the ring). */
  onTrayToggle?: Subscribe;
  /** The backend changed the data on its own (a pause when the machine slept, G-12). */
  onReload?: Subscribe;
  /** The top row's Settings gear (FR-70). Settings is Phase 7: until then the app passes nothing and
   *  shows no gear; the test mode passes a no-op so its top row has the full layout. */
  onOpenSettings?: () => void;
}

export function App({ store, platform, onTrayToggle, onReload, onOpenSettings }: Props) {
  const [ready, setReady] = useState<{ tracker: Tracker; clock: LiveClock } | { error: string } | null>(null);
  useEffect(() => {
    let alive = true;
    Promise.all([Tracker.open(store, catalog), store.now()]).then(
      ([tracker, now]) => alive && setReady({ tracker, clock: new LiveClock(now) }),
      (e: unknown) => alive && setReady({ error: String(e) }),
    );
    return () => {
      alive = false;
    };
  }, [store]);
  if (!ready) return <main className="ds-root app" aria-busy="true" />;
  if ('error' in ready) return <main className="ds-root app">{ready.error}</main>;
  return (
    <Card
      tracker={ready.tracker}
      clock={ready.clock}
      store={store}
      platform={platform}
      {...(onTrayToggle ? { onTrayToggle } : {})}
      {...(onReload ? { onReload } : {})}
      {...(onOpenSettings ? { onOpenSettings } : {})}
    />
  );
}

function Card({
  tracker,
  clock,
  store,
  platform,
  onTrayToggle,
  onReload,
  onOpenSettings,
}: {
  tracker: Tracker;
  clock: LiveClock;
  store: DomainStore;
  platform: PlatformServices;
  onTrayToggle?: Subscribe;
  onReload?: Subscribe;
  onOpenSettings?: () => void;
}) {
  const { view, flash, handlers } = useActionsCard({ tracker, catalog, platform, clock });
  const upperData = useUpperArea({ tracker, catalog, clock });
  const { appearance, ui } = tracker.settings;
  // View choices persist across launches (UiSettings); each change merges into the latest value.
  const setUi = useCallback(
    (patch: Partial<UiSettings>) => void tracker.updateSettings('ui', { ...tracker.settings.ui, ...patch }),
    [tracker],
  );
  const onModeChange = useCallback(
    (problemsMode: UiSettings['problemsMode']) => setUi({ problemsMode }),
    [setUi],
  );
  const onLevelChange = useCallback((level: UiSettings['level']) => setUi({ level }), [setUi]);
  const onMetricChange = useCallback(
    (historyMetric: UiSettings['historyMetric']) => setUi({ historyMetric }),
    [setUi],
  );
  const root = useRef<HTMLElement>(null);

  // Re-sync the display clock with Rust every second and on show; roll the plan over at midnight.
  useEffect(() => {
    const sync = () =>
      void store.now().then((s) => {
        clock.sync(s);
        void tracker.ensurePlan(localDate(s.wall));
      });
    const t = window.setInterval(sync, 1000);
    const onShow = () => document.visibilityState === 'visible' && sync();
    document.addEventListener('visibilitychange', onShow);
    window.addEventListener('focus', onShow);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', onShow);
      window.removeEventListener('focus', onShow);
    };
  }, [store, clock, tracker]);

  // The theme applies to every token at once (FR-26, AC-14). The Problems colour applies to the Problems
  // block only (FR-59): History and the card keep Sky, so it is set on that block, not on the document.
  useEffect(() => {
    document.documentElement.dataset.theme = appearance.theme;
  }, [appearance.theme]);

  // The tray tooltip mirrors the card (FR-82); the tray menu's Start / Pause acts like the ring.
  // While running, the shell ticks the tooltip itself from the clock base (the WebView may be
  // throttled while hidden), so the status is sent only when that base changes: elapsed − mono is
  // constant while an attempt runs, and moves with every event that changes its time.
  const tip = trayTooltip(view, clock.now().monoMs);
  const tipKey = tip.live
    ? `${tip.state}|${tip.live.name}|${tip.live.targetSec}|${Math.round((tip.live.elapsedMs - tip.live.atMonoMs) / 250)}`
    : `${tip.state}|${tip.tooltip}`;
  const tipRef = useRef(tip);
  useEffect(() => {
    tipRef.current = tip; // runs before the effect below, so it sends the latest status
  });
  useEffect(() => {
    void platform.tray.setStatus(tipRef.current);
  }, [platform, tipKey]);
  useEffect(() => onTrayToggle?.(() => handlers.onTimer()), [onTrayToggle, handlers]);
  useEffect(() => onReload?.(() => void tracker.reload()), [onReload, tracker]);

  // Escape hides the flyout (timers keep running, FR-35); a first Escape closes an open menu.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[role="menu"]')) void platform.flyout.hide();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [platform]);

  // The window follows the content height (the upper area expands and collapses).
  useEffect(() => {
    const el = root.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(
      () => void platform.flyout.setContentHeight(Math.ceil(el.getBoundingClientRect().height)),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, [platform]);

  return (
    <main className="ds-root app" ref={root}>
      <Flyout>
        {view ? (
          <ActionsCard
            view={view}
            flash={flash}
            handlers={handlers}
            theme={appearance.theme}
            onToggleTheme={() =>
              void tracker.updateSettings('appearance', {
                ...appearance,
                theme: appearance.theme === 'dark' ? 'light' : 'dark',
              })
            }
            {...(onOpenSettings ? { onOpenSettings } : {})}
            expanded={ui.expanded}
            onToggleExpand={() => setUi({ expanded: !ui.expanded })}
            upper={
              <UpperArea
                {...upperData}
                currentProblemId={view.problem.problemId}
                palette={appearance.palette}
                problemsMode={ui.problemsMode}
                level={ui.level}
                historyMetric={ui.historyMetric}
                onModeChange={onModeChange}
                onLevelChange={onLevelChange}
                onMetricChange={onMetricChange}
                // OPEN (Phase 7): the challenge button opens Settings → Challenges with the scope filled
                // in (FR-56). Settings is not built yet, so it does nothing.
                onChallenge={noop}
              />
            }
            // OPEN: OQ-7 — Blind mode (FR-25, G-15) stays behind the card's `blind` prop until its entry
            // point is approved; nothing in the app turns it on.
            blind={false}
          />
        ) : (
          // OPEN: an empty plan (every problem in the sheet done) has no designed state.
          <p className="empty">No problems left in today’s plan.</p>
        )}
      </Flyout>
    </main>
  );
}
