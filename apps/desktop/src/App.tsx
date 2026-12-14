/**
 * The tray flyout (Phase 4: the Actions Card). The tracker (core) owns the rules; Rust owns time and
 * storage (DomainStore over Tauri commands); the platform layer opens links and talks to the tray.
 * Problems + History (Phase 6) and Settings (Phase 7) are not built yet.
 */
import { catalogFile } from '@dsa/catalog';
import { loadCatalog, localDate, Tracker, type DomainStore, type PlatformServices } from '@dsa/core';
import { Flyout } from '@dsa/design-system';
import { ActionsCard, LiveClock, trayTooltip, useActionsCard } from '@dsa/ui';
import { useEffect, useRef, useState } from 'react';
import './app.css';

const catalog = loadCatalog(catalogFile);

export type Subscribe = (fn: () => void) => () => void;

interface Props {
  store: DomainStore;
  platform: PlatformServices;
  /** The tray menu's Start / Pause (the same as the ring). */
  onTrayToggle?: Subscribe;
  /** The backend changed the data on its own (a pause when the machine slept, G-12). */
  onReload?: Subscribe;
}

export function App({ store, platform, onTrayToggle, onReload }: Props) {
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
}: {
  tracker: Tracker;
  clock: LiveClock;
  store: DomainStore;
  platform: PlatformServices;
  onTrayToggle?: Subscribe;
  onReload?: Subscribe;
}) {
  const { view, flash, handlers } = useActionsCard({ tracker, catalog, platform, clock });
  const { appearance } = tracker.settings;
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

  // Theme and Problems colour apply to every token at once (FR-26, AC-14).
  useEffect(() => {
    document.documentElement.dataset.theme = appearance.theme;
    document.documentElement.dataset.pal = appearance.palette;
  }, [appearance.theme, appearance.palette]);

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
            // The upper area (Problems + History) and its chevron arrive in Phase 6.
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
