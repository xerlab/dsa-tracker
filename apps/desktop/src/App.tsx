/**
 * The tray flyout: the upper area (Problems + History, Phase 6) above the Actions Card (Phase 4). The
 * tracker (core) owns the rules; Rust owns time and storage (DomainStore over Tauri commands); the platform
 * layer opens links and talks to the tray. Settings (Phase 7) opens in place of the card and the upper area.
 */
import { catalogFile } from '@dsa/catalog';
import {
  loadCatalog,
  localDate,
  progressCsv,
  Tracker,
  type DomainStore,
  type PlatformServices,
  type RecoveryInfo,
  type UiSettings,
} from '@dsa/core';
import { Flyout } from '@dsa/design-system';
import {
  ActionsCard,
  LiveClock,
  SettingsView,
  trayTooltip,
  UpperArea,
  useActionsCard,
  usePageVisible,
  useCodeforcesSync,
  useSettings,
  useUpperArea,
  type ChallengeScope,
  type YourDataActions,
} from '@dsa/ui';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './app.css';
import { S } from './strings';

const catalog = loadCatalog(catalogFile);

export type Subscribe = (fn: () => void) => () => void;

interface Props {
  store: DomainStore;
  platform: PlatformServices;
  /** The tray menu's Start / Pause (the same as the ring). */
  onTrayToggle?: Subscribe;
  /** The backend changed the data on its own (a pause when the machine slept, G-12). */
  onReload?: Subscribe;
  /** The tray menu's "Settings" (FR-70). */
  onOpenSettings?: Subscribe;
  /** New challenge ids; the test mode passes fixed ones. */
  newId?: () => string;
  /** GET + JSON for Codeforces sync (H-17); tests pass a fake. */
  fetchJson?: (url: string) => Promise<unknown>;
}

/** The WebView's own fetch: the only network use besides opening links (H-17, opt-in). */
const webFetchJson = async (url: string): Promise<unknown> => (await fetch(url)).json();

export function App({ store, platform, onTrayToggle, onReload, onOpenSettings, newId, fetchJson }: Props) {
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
      {...(newId ? { newId } : {})}
      fetchJson={fetchJson ?? webFetchJson}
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
  newId,
  fetchJson,
}: {
  tracker: Tracker;
  clock: LiveClock;
  store: DomainStore;
  platform: PlatformServices;
  onTrayToggle?: Subscribe;
  onReload?: Subscribe;
  onOpenSettings?: Subscribe;
  newId?: () => string;
  fetchJson: (url: string) => Promise<unknown>;
}) {
  // The card's controller lives here, not in ActionsCard, so opening Settings and coming back keeps the
  // card's state (AC-50).
  const { view, flash, handlers, judgeAccept, revise, openProblem, solveNow } = useActionsCard({
    tracker,
    catalog,
    platform,
    clock,
  });
  // H-17: Codeforces sync runs whenever it is on, flyout shown or not.
  const pageVisible = usePageVisible();
  const cfSync = useCodeforcesSync({
    tracker,
    catalog,
    fetchJson,
    accept: judgeAccept,
    visible: pageVisible,
  });
  const upperData = useUpperArea({ tracker, catalog, clock });
  const settingsData = useSettings({
    tracker,
    catalog,
    clock,
    topicLabel: upperData.topicLabel,
  });
  // Settings replaces the flyout's content (FR-70). Each opening starts fresh (a new key): on its first tab,
  // or on Challenges with the Problems block's scope filled in (FR-56, AC-55).
  const [settings, setSettings] = useState<{ n: number; scope?: ChallengeScope } | null>(null);
  const openSettings = useCallback(() => setSettings((o) => ({ n: (o?.n ?? 0) + 1 })), []);
  const onChallenge = useCallback(
    (scope: ChallengeScope) => setSettings((o) => ({ n: (o?.n ?? 0) + 1, scope })),
    [],
  );
  // H-19: a problem chosen in the Revision tab goes on the card.
  const onRevise = useCallback((id: string) => void revise(id), [revise]);
  // H-22: a problem's link beside its line in the Problems block.
  const onOpenProblem = useCallback(
    (url: string, judge: string) => void openProblem(url, judge),
    [openProblem],
  );
  // H-25: "Solve now" on the grid's selected problem.
  const onSolveNow = useCallback((id: string) => void solveNow(id), [solveNow]);
  const closeSettings = useCallback(() => setSettings(null), []);
  // Launch at sign-in (Q-5) and the last recovery (Q-9), read from the shell when Settings opens.
  const [signInOn, setSignInOn] = useState<boolean | null>(null);
  const [recovery, setRecovery] = useState<RecoveryInfo | null>(null);
  const settingsOpen = settings !== null;
  // H-18: backup, restore and CSV. A restore makes the shell reload the store ("domain-reload").
  const topicLabel = upperData.topicLabel;
  const yourData = useMemo<YourDataActions>(
    () => ({
      exportBackup: () => platform.data.exportBackup(),
      exportCsv: () => platform.data.saveCsv(progressCsv(catalog, tracker.ledger, topicLabel, clock.now())),
      restore: (text) => platform.data.restoreBackup(text),
    }),
    [platform, tracker, topicLabel, clock],
  );
  useEffect(() => {
    if (!settingsOpen) return;
    let live = true;
    void platform.autostart.isEnabled().then((r) => live && setSignInOn(r.ok ? r.value : null));
    void platform.recovery().then((r) => live && setRecovery(r.ok ? r.value : null));
    return () => {
      live = false;
    };
  }, [platform, settingsOpen]);
  const onSignIn = useCallback(
    (on: boolean) =>
      void platform.autostart.setEnabled(on).then((r) => {
        if (r.ok) setSignInOn(on);
      }),
    [platform],
  );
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
  // While hidden, once a minute is enough (NFR-4): Rust ticks the tray tooltip meanwhile, and a show
  // re-syncs at once.
  const visible = usePageVisible();
  useEffect(() => {
    const sync = () =>
      void store.now().then((s) => {
        clock.sync(s);
        void tracker.ensurePlan(localDate(s.wall));
      });
    const t = window.setInterval(sync, visible ? 1000 : 60_000);
    const onShow = () => document.visibilityState === 'visible' && sync();
    document.addEventListener('visibilitychange', onShow);
    window.addEventListener('focus', onShow);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', onShow);
      window.removeEventListener('focus', onShow);
    };
  }, [store, clock, tracker, visible]);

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
  useEffect(() => onOpenSettings?.(openSettings), [onOpenSettings, openSettings]);
  // The habit reminder runs in the shell (FR-81): it gets the habit at launch and on every change.
  const { habit } = tracker.settings;
  useEffect(() => void platform.scheduleHabit(habit), [platform, habit]);

  // Escape hides the flyout (timers keep running, FR-35); a first Escape closes an open menu, Select or
  // time picker (AC-51).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('[role="menu"], [role="listbox"], [role="dialog"]')) return;
      void platform.flyout.hide();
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
        {settings ? (
          <SettingsView
            key={settings.n}
            {...settingsData}
            openChallenge={settings.scope}
            onClose={closeSettings}
            signIn={signInOn === null ? undefined : { on: signInOn, onChange: onSignIn }}
            recovery={recovery}
            yourData={yourData}
            codeforces={{
              handle: tracker.settings.judges.codeforces.handle,
              on: tracker.settings.judges.codeforces.on,
              status: cfSync.status,
              onChange: (handle, on) => {
                const cf = tracker.settings.judges.codeforces;
                // A new handle reads its whole history again.
                void tracker.updateSettings('judges', {
                  ...tracker.settings.judges,
                  codeforces: { handle, on, full: handle === cf.handle && cf.full },
                });
              },
              onSyncNow: cfSync.syncNow,
              now: Date.now,
            }}
            {...(newId ? { newId } : {})}
          />
        ) : view ? (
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
            onOpenSettings={openSettings}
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
                onChallenge={onChallenge}
                onRevise={onRevise}
                onOpenProblem={onOpenProblem}
                onSolveNow={onSolveNow}
              />
            }
            // OPEN: OQ-7 — Blind mode (FR-25, G-15) stays behind the card's `blind` prop until its entry
            // point is approved; nothing in the app turns it on.
            blind={false}
          />
        ) : (
          // OPEN: an empty plan (every problem in the sheet done) has no designed state.
          <p className="empty">{S.noProblemsLeftInToday}</p>
        )}
      </Flyout>
    </main>
  );
}
