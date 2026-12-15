/**
 * Codeforces auto-sync (H-17): while the switch is on and a handle is set, reads the public
 * submissions every 10 minutes and whenever the flyout is shown (at most once a minute), and
 * records each new accepted sheet problem. The first sync reads the whole history. H-20: rejected
 * submissions on the problem being timed join the card's try trail.
 */
import {
  codeforcesIndex,
  codeforcesUrl,
  newAccepts,
  newRejections,
  parseCodeforces,
  type Catalog,
  type JudgeAccept,
  type Tracker,
} from '@dsa/core';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { S } from '../strings';

export const SYNC_EVERY_MS = 10 * 60_000;
/** Showing the flyout syncs again only after this long. */
export const SYNC_ON_SHOW_AFTER_MS = 60_000;

export interface SyncStatus {
  state: 'off' | 'syncing' | 'ok' | 'error';
  /** Epoch ms of the last finished sync. */
  at: number | null;
  /** Problems the last sync accepted. */
  added: number;
  error: string | null;
}

const OFF: SyncStatus = { state: 'off', at: null, added: 0, error: null };

export function useCodeforcesSync(opts: {
  tracker: Tracker;
  catalog: Catalog;
  /** GET a URL and parse its JSON; rejects on a network error. */
  fetchJson: (url: string) => Promise<unknown>;
  /** Records one acceptance (the card plays its beat for its own problem). */
  accept: (a: JudgeAccept) => Promise<void>;
  /** The flyout is on screen. */
  visible: boolean;
  now?: () => number;
}): { status: SyncStatus; syncNow: () => void } {
  const { tracker, catalog, fetchJson, accept, visible } = opts;
  const now = opts.now ?? Date.now;
  const version = useSyncExternalStore(
    useCallback((fn: () => void) => tracker.subscribe(fn), [tracker]),
    () => tracker.version,
  );
  void version;
  const cf = tracker.settings.judges.codeforces;
  const enabled = cf.on && cf.handle.trim() !== '';
  const index = useMemo(() => codeforcesIndex(catalog), [catalog]);
  const [status, setStatus] = useState<SyncStatus>(OFF);
  const busy = useRef(false);
  const last = useRef(0);
  const live = useRef({ tracker, fetchJson, accept, now });
  useLayoutEffect(() => {
    live.current = { tracker, fetchJson, accept, now };
  });

  const run = useCallback(async () => {
    const { tracker: t, fetchJson: get, accept: rec, now: clock } = live.current;
    const c = t.settings.judges.codeforces;
    if (busy.current || !c.on || !c.handle.trim()) return;
    busy.current = true;
    last.current = clock();
    setStatus((s) => ({ ...s, state: 'syncing' }));
    try {
      let json: unknown;
      try {
        json = await get(codeforcesUrl(c.handle, !c.full));
      } catch {
        throw new Error(S.couldNotReachCodeforces);
      }
      const subs = parseCodeforces(json);
      // H-20: verdicts first (oldest first), so an Accepted in the same sync still ends the attempt.
      const timed = t.timedAttempt();
      if (timed)
        for (const v of newRejections(
          index,
          subs,
          timed.problemId,
          timed.sinceMs,
          t.judgeSubmissionIds('codeforces'),
        ))
          await t.verdictFromJudge(v.problemId, { judge: 'codeforces', ...v });
      const found = newAccepts(index, subs, (id) => t.status.done(id), t.judgeSubmissionIds('codeforces'));
      for (const a of found) await rec(a);
      const after = t.settings.judges.codeforces;
      if (!after.full && after.handle === c.handle)
        await t.updateSettings('judges', { ...t.settings.judges, codeforces: { ...after, full: true } });
      setStatus({ state: 'ok', at: clock(), added: found.length, error: null });
    } catch (e) {
      setStatus({ state: 'error', at: clock(), added: 0, error: e instanceof Error ? e.message : String(e) });
    } finally {
      busy.current = false;
    }
  }, [index]);

  // On when switched on or the handle changes, then every 10 minutes.
  useEffect(() => {
    if (!enabled) return;
    void run();
    const t = window.setInterval(() => void run(), SYNC_EVERY_MS);
    return () => window.clearInterval(t);
  }, [enabled, cf.handle, run]);

  // Showing the flyout (or its window taking focus) syncs, so a fresh AC shows up when you come
  // back from the browser.
  useEffect(() => {
    if (!enabled) return;
    const maybe = () => {
      if (live.current.now() - last.current >= SYNC_ON_SHOW_AFTER_MS) void run();
    };
    if (visible) maybe();
    window.addEventListener('focus', maybe);
    return () => window.removeEventListener('focus', maybe);
  }, [visible, enabled, run]);

  // Switched off: report off, and forget the last result so turning on again starts fresh.
  const [shownFor, setShownFor] = useState(enabled);
  if (shownFor !== enabled) {
    setShownFor(enabled);
    if (!enabled) setStatus(OFF);
  }
  return { status: enabled ? status : OFF, syncNow: () => void run() };
}
