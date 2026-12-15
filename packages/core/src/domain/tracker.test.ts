import { catalogFile } from '@dsa/catalog';
import { describe, expect, it } from 'vitest';
import { loadCatalog } from '../catalog/load';
import { runningMs } from './attempt';
import { dayStats, historyIndex, historySummary, intensity } from './history';
import { problemStatus } from './ledger';
import {
  challengeProgress,
  dailyTargetLabel,
  globalDone,
  levelProgress,
  nextUpSubtopic,
  splitSubtopics,
  subtopicsOf,
  topicProgress,
} from './progress';
import { DAILY_TARGET, initialIndex } from './plan';
import { sessionProgress } from './session';
import { DEFAULT_SETTINGS, mergeSettings, targetFor } from './settings';
import { ManualClock, MemoryDomainStore } from './store';
import { GuardError, Tracker, UNDO_WINDOW_MS } from './tracker';

const catalog = loadCatalog(catalogFile);
const MIN = 60_000;
const TODAY = '2026-12-07';

async function setup(configure?: (s: MemoryDomainStore) => void) {
  const store = new MemoryDomainStore(new ManualClock('2026-12-07T19:00:00.000+02:00'));
  configure?.(store);
  const t = await Tracker.open(store, catalog);
  const plan = t.plan(TODAY);
  return { store, t, clock: store.clock, plan, p: plan.map((x) => x.problemId) };
}

describe('Tracker: the card flow', () => {
  it('reload picks up a pause the backend wrote on its own (sleep, G-12) and closes the Undo window', async () => {
    const { t, store, clock, p } = await setup();
    const id = p[0]!;
    await t.toggle(id);
    clock.advance(3_000);
    await t.leave(id);
    expect(t.activeUndo(clock.now())).not.toBeNull();
    await t.undo(t.activeUndo(clock.now())!.seq); // running again
    clock.advance(2_000);
    const { attempt, state } = t.attemptOf(id)!;
    expect(state.phase).toBe('running');
    let notified = 0;
    t.subscribe(() => notified++);
    await store.append({
      attemptId: attempt.id,
      type: 'pause',
      payload: { reason: 'suspend' },
      sessionId: t.currentSession()?.id ?? null,
      runningAfter: false,
    });
    expect(t.attemptOf(id)!.state.phase).toBe('running'); // not seen yet
    await t.reload();
    expect(t.attemptOf(id)!.state.phase).toBe('paused');
    expect(t.activeUndo(clock.now())).toBeNull();
    expect(notified).toBe(1);
  });

  it("builds today's plan from the next unsolved problems in sheet order (G-9)", async () => {
    const { t, p, store } = await setup();
    expect(p).toEqual(['CF677-D2-A', 'CF734-D2-A', catalog.placements[2]!.problemId]);
    expect(store.plans[TODAY]).toHaveLength(DAILY_TARGET);
    expect(initialIndex(t.plan(TODAY), t.status)).toBe(0);
  });

  it('start → pause → resume → accept; the session starts at the first start (G-12)', async () => {
    const { t, clock, p } = await setup();
    const id = p[0]!;
    expect(t.currentSession()).toBeNull();
    await t.toggle(id);
    expect(t.currentSession()).not.toBeNull();
    expect(t.attemptOf(id)!.state.phase).toBe('running');
    clock.advance(10 * MIN);
    await t.toggle(id);
    clock.advance(5 * MIN);
    await t.toggle(id);
    clock.advance(2 * MIN);
    await t.accept(id);
    const cur = t.attemptOf(id)!;
    expect(cur.state.phase).toBe('accepted');
    expect(runningMs(cur.state, clock.now())).toBe(12 * MIN);
    expect(problemStatus(t.ledger.byProblem.get(id))).toBe('accepted');
    expect(t.sessionRunningMs(clock.now())).toBe(12 * MIN);
  });

  it('freezes the target at the first start (BR-10) and records the clock mode', async () => {
    const { t, p, store } = await setup();
    await t.toggle(p[0]!);
    await t.updateSettings('session', { ...t.settings.session, problemMin: 45 });
    expect(t.attemptOf(p[0]!)!.attempt).toMatchObject({
      targetSec: 1800,
      targetSource: 'default',
      clockMode: 'countdown',
      catalogVersion: 'jts-7.0',
    });
    await t.toggle(p[1]!);
    expect(t.attemptOf(p[1]!)!.attempt.targetSec).toBe(2700);
    expect(store.settings.session).toMatchObject({ problemMin: 45 });
  });

  it('uses the sheet pace when "Adjust by difficulty" is on, else the default (FR-31, EC-9)', () => {
    const steps = catalog.pacing;
    const on = { ...DEFAULT_SETTINGS.session, sheetPacing: true };
    expect(targetFor(on, steps, 0.5)).toEqual({ targetSec: 1200, source: 'sheet' });
    expect(targetFor(on, steps, 6)).toEqual({ targetSec: 5400, source: 'sheet' });
    expect(targetFor(on, steps, null)).toEqual({ targetSec: 1800, source: 'default' });
    expect(targetFor(DEFAULT_SETTINGS.session, steps, 0.5)).toEqual({ targetSec: 1800, source: 'default' });
  });

  it('✓ again within the Undo window is the same undo (G-2); after it, unaccept → Paused', async () => {
    const { t, clock, p } = await setup();
    const id = p[0]!;
    await t.toggle(id);
    clock.advance(MIN);
    const acc = await t.accept(id);
    expect(t.activeUndo(clock.now())).toMatchObject({ kind: 'accept', seq: acc.seq });
    clock.advance(1000);
    const undo = await t.accept(id);
    expect(undo).toMatchObject({ type: 'undo', undoesSeq: acc.seq });
    expect(t.attemptOf(id)!.state.phase).toBe('paused');
    await t.accept(id);
    clock.advance(UNDO_WINDOW_MS + 1);
    expect(t.activeUndo(clock.now())).toBeNull();
    expect((await t.accept(id)).type).toBe('unaccept');
    expect(t.attemptOf(id)!.state.phase).toBe('paused');
  });

  it('accepting from Ready and undoing returns to Ready', async () => {
    const { t, p } = await setup();
    const acc = await t.accept(p[0]!);
    expect(t.currentSession()).not.toBeNull(); // acceptance starts a session too
    await t.undo(acc.seq);
    expect(t.attemptOf(p[0]!)!.state.phase).toBe('ready');
  });

  it('leave defers with Undo; reset removes time from the session and Undo restores it (BR-5)', async () => {
    const { t, clock, p } = await setup();
    const id = p[0]!;
    await t.toggle(id);
    clock.advance(7 * MIN);
    const leave = await t.leave(id);
    expect(problemStatus(t.ledger.byProblem.get(id))).toBe('deferred');
    await t.undo(leave.seq);
    expect(t.attemptOf(id)!.state.phase).toBe('running');
    clock.advance(3 * MIN);
    const reset = await t.reset(id);
    expect(t.sessionRunningMs(clock.now())).toBe(0);
    expect(problemStatus(t.ledger.byProblem.get(id))).toBe('todo');
    await t.undo(reset.seq);
    expect(t.sessionRunningMs(clock.now())).toBe(10 * MIN);
  });

  it('a start after a reset opens a new attempt', async () => {
    const { t, clock, p } = await setup();
    const id = p[0]!;
    await t.toggle(id);
    clock.advance(MIN);
    await t.reset(id);
    const first = t.attemptOf(id)!.attempt.id;
    await t.toggle(id);
    expect(t.attemptOf(id)!.attempt.id).not.toBe(first);
    expect(t.ledger.byProblem.get(id)!.attempts).toHaveLength(2);
  });

  it('rejects commands the guards forbid', async () => {
    const { t, p } = await setup();
    await expect(t.reset(p[0]!)).rejects.toBeInstanceOf(GuardError);
    await expect(t.leave(p[0]!)).rejects.toThrow(/not allowed/);
    await expect(t.setPhase(p[0]!, 'code')).rejects.toThrow(/not allowed/);
    await expect(t.undo(999)).rejects.toThrow(/no event/);
    await t.toggle(p[0]!);
    const start = t.log.at(-1)!;
    await expect(t.undo(start.seq)).rejects.toThrow(/cannot be undone/);
    await t.accept(p[0]!);
    await expect(t.toggle(p[0]!)).rejects.toThrow(/toggle not allowed/);
  });

  it('help marks, verdicts and phases go through the same log', async () => {
    const { t, clock, p } = await setup();
    const id = p[0]!;
    await t.toggle(id);
    await t.setPhase(id, 'code');
    const help = await t.markHelp(id);
    expect(t.activeUndo(clock.now())?.seq).toBe(help.seq);
    await t.verdict(id, 'Wrong answer on test 4');
    expect(t.activeUndo(clock.now())?.seq).toBe(help.seq); // phase and verdict keep the flash
    expect(t.attemptOf(id)!.state).toMatchObject({
      assisted: true,
      verdict: 'Wrong answer on test 4',
      solvePhase: 'code',
    });
    await t.markIndependent(id);
    await t.markHelp(id);
    await t.accept(id);
    expect(problemStatus(t.ledger.byProblem.get(id))).toBe('helped');
  });

  it('ends a time-based session at 90 minutes and notifies (G-12, G-16)', async () => {
    const { t, clock, p } = await setup();
    const ended: string[] = [];
    t.onSessionEnded((s) => ended.push(s.id));
    await t.toggle(p[0]!);
    clock.advance(89 * MIN);
    await t.tick();
    expect(ended).toEqual([]);
    clock.advance(MIN);
    await t.tick();
    expect(ended).toHaveLength(1);
    expect(t.currentSession()).toBeNull();
    await t.toggle(p[0]!); // pause: no new session for a pause
    expect(t.currentSession()).toBeNull();
    await t.toggle(p[0]!); // resume is not a start either
    await t.accept(p[0]!);
    expect(t.currentSession()).not.toBeNull();
  });

  it('ends a problem-count session after N acceptances', async () => {
    const { t, p } = await setup((s) => {
      s.settings.session = { ...DEFAULT_SETTINGS.session, ends: 'problems', problems: 2 };
    });
    let ended = 0;
    t.onSessionEnded(() => ended++);
    await t.accept(p[0]!);
    expect(ended).toBe(0);
    await t.accept(p[1]!);
    expect(ended).toBe(1);
  });

  it('applies a settings change at once and takes it back if the write fails (FR-70)', async () => {
    const { t, store } = await setup();
    const session = t.settings.session;
    const pending = t.updateSettings('session', { ...session, problemMin: 35 });
    expect(t.settings.session.problemMin).toBe(35); // before the write finishes
    await pending;
    store.setSetting = () => Promise.reject(new Error('disk full'));
    await expect(t.updateSettings('session', { ...session, problemMin: 40 })).rejects.toThrow('disk full');
    expect(t.settings.session.problemMin).toBe(35);
  });

  it('never ends an open-ended session by itself within the day (FR-72)', async () => {
    const { t, clock, p } = await setup((s) => {
      s.settings.session = { ...DEFAULT_SETTINGS.session, ends: 'open', onEnd: 'quiet' };
    });
    let ended = 0;
    t.onSessionEnded(() => ended++);
    await t.toggle(p[0]!);
    clock.advance(299 * MIN); // 19:00 → 23:59
    await t.tick();
    await t.accept(p[0]!);
    await t.accept(p[1]!);
    await t.accept(p[2]!);
    expect(ended).toBe(0);
    expect(t.currentSession()).not.toBeNull();
  });

  it('Q-4: an open-ended session stops at the day change: the timer pauses, today starts from 0', async () => {
    const { t, clock, p } = await setup((s) => {
      s.settings.session = { ...DEFAULT_SETTINGS.session, ends: 'open', onEnd: 'quiet' };
    });
    const ended: string[] = [];
    t.onSessionEnded((s) => ended.push(s.id));
    await t.toggle(p[0]!); // 19:00
    const first = t.currentSession()!.id;
    clock.advance(299 * MIN + 59_000); // 23:59:59
    await t.tick();
    expect(ended).toEqual([]);
    clock.advance(2_000); // 00:00:01, the next day
    await t.tick();
    expect(ended).toEqual([first]);
    expect(t.currentSession()).toBeNull();
    expect(t.attemptOf(p[0]!)!.state.phase).toBe('paused');
    expect(t.log.at(-1)).toMatchObject({ type: 'pause', payload: { reason: 'day_end' }, sessionId: null });
    // ▶ again starts a new session whose time starts at 0.
    await t.toggle(p[0]!);
    const next = t.currentSession()!;
    expect(next.id).not.toBe(first);
    expect(t.sessionRunningMs(await t.refreshNow())).toBe(0);
  });

  it('Q-4: a session with its own end keeps counting down across midnight (G-12)', async () => {
    const { t, clock, p } = await setup();
    let ended = 0;
    t.onSessionEnded(() => ended++);
    await t.toggle(p[0]!); // 19:00, a 90 min session
    clock.advance(60 * MIN);
    await t.toggle(p[0]!); // pause at 20:00 with 60 min done
    clock.advance(5 * 60 * MIN); // 01:00 the next day
    await t.tick();
    expect(ended).toBe(0);
    expect(t.sessionRunningMs(await t.refreshNow())).toBe(60 * MIN);
    await t.toggle(p[0]!); // resume: the same session, 30 min to go
    clock.advance(30 * MIN);
    await t.tick();
    expect(ended).toBe(1);
  });

  it('"Remove from today" drops only the plan item and can be restored (G-10)', async () => {
    const { t, clock, p } = await setup();
    await t.toggle(p[1]!);
    clock.advance(MIN);
    const before = await t.removeFromToday(TODAY, p[1]!);
    expect(t.plan(TODAY).map((x) => x.problemId)).toEqual([p[0], p[2]]);
    expect(t.plan(TODAY).map((x) => x.seq)).toEqual([0, 1]);
    expect(runningMs(t.attemptOf(p[1]!)!.state, clock.now())).toBe(MIN);
    await t.restorePlan(TODAY, before);
    expect(t.plan(TODAY).map((x) => x.problemId)).toEqual(p);
  });

  it('rebuilds the next day in sheet order: unfinished items come back, done ones do not', async () => {
    const { t, clock, p, store } = await setup();
    await t.accept(p[0]!);
    await t.toggle(p[1]!);
    clock.advance(MIN);
    await t.leave(p[1]!);
    clock.advance(24 * 3_600_000);
    const t2 = await Tracker.open(store, catalog);
    expect(t2.plan('2026-12-08').map((x) => x.problemId)).toEqual([
      p[1],
      p[2],
      catalog.placements[3]!.problemId,
    ]);
    expect(t2.plan(TODAY).map((x) => x.problemId)).toEqual(p);
  });

  it('persists and replays: a reopened tracker sees the same state', async () => {
    const { t, clock, p, store } = await setup();
    await t.toggle(p[0]!);
    clock.advance(4 * MIN);
    await t.setWatched('A:r9c13', true);
    await t.saveChallenge({
      id: 'c1',
      kind: 'level',
      level: 'A',
      topic: null,
      start: TODAY,
      due: '2026-12-27',
    });
    const t2 = await Tracker.open(store, catalog);
    expect(runningMs(t2.attemptOf(p[0]!)!.state, clock.now())).toBe(4 * MIN);
    expect(t2.watched('A:r9c13')).toBe(true);
    expect(t2.challenges).toHaveLength(1);
    await t2.setWatched('A:r9c13', false);
    await t2.deleteChallenge('c1');
    expect(t2.watched('A:r9c13')).toBe(false);
    expect(t2.challenges).toHaveLength(0);
  });

  it('notifies listeners on every change (BR-15)', async () => {
    const { t, p } = await setup();
    let n = 0;
    const off = t.subscribe(() => n++);
    await t.toggle(p[0]!);
    await t.toggle(p[0]!);
    off();
    await t.toggle(p[0]!);
    expect(n).toBe(2);
  });
});

describe('selectors over a real log', () => {
  async function day() {
    const { t, clock, p } = await setup();
    await t.toggle(p[0]!);
    clock.advance(20 * MIN);
    await t.accept(p[0]!); // accepted, 20 min
    await t.toggle(p[1]!);
    clock.advance(15 * MIN);
    await t.markHelp(p[1]!);
    await t.accept(p[1]!); // helped, 15 min
    await t.toggle(p[2]!);
    clock.advance(10 * MIN);
    await t.leave(p[2]!); // deferred, 10 min
    return { t, clock, p };
  }

  it('day stats, intensity and summary (components.md B.4)', async () => {
    const { t, clock } = await day();
    const idx = historyIndex(t.ledger, clock.now());
    const s = dayStats(idx, TODAY);
    expect(s).toMatchObject({ solved: 1, helped: 1, deferred: 1, minutes: 45 });
    expect(intensity(s, 'solved')).toBe(3);
    expect(intensity(s, 'time')).toBe(2);
    expect(intensity({ solved: 0, helped: 0, minutes: 5 }, 'solved')).toBe(1);
    expect(intensity({ solved: 0, helped: 0, minutes: 0 }, 'time')).toBe(0);
    expect(intensity({ solved: 3, helped: 1, minutes: 200 }, 'time')).toBe(4);
    expect(historySummary(idx, '2026-07-01', '2026-12-31')).toEqual({
      accepted: 2,
      minutes: 45,
      activeDays: 1,
    });
    expect(dayStats(idx, '2026-12-06').minutes).toBe(0);
  });

  it('level, topic and global progress count done problems (BR-1, G-8)', async () => {
    const { t } = await day();
    expect(levelProgress(catalog, t.status, 'A')).toEqual({ total: 205, done: 2, helped: 1, deferred: 1 });
    expect(globalDone(catalog, t.status)).toBe(2);
    const fam = catalog.problem('CF677-D2-A').family;
    expect(topicProgress(catalog, t.status, fam, 'A').done).toBeGreaterThanOrEqual(1);
  });

  it('session ring: N of 3 accepted today', async () => {
    const { t, clock } = await day();
    const sp = sessionProgress(t.status, catalog.problems.keys(), TODAY, t.sessionRunningMs(clock.now()));
    expect(sp).toEqual({ accepted: 2, target: 3, toGo: 1, complete: false, ms: 45 * MIN });
  });

  it('Learning: Graph has 84 subtopics in sheet order; small ones fold (FR-66…69a)', () => {
    const { status } = {
      status: { status: () => 'todo' as const, done: () => false, firstAccepted: () => null },
    };
    const subs = subtopicsOf(catalog, status, 'graph');
    expect(subs).toHaveLength(84);
    expect(subs.find((x) => x.tag === 'dfs')!.n).toBe(38);
    expect(subs.every((x, i) => i === 0 || subs[i - 1]!.first <= x.first)).toBe(true);
    const { main, rest } = splitSubtopics(subs);
    expect(main.every((x) => x.n >= 3)).toBe(true);
    expect(main.length + rest.length).toBe(84);
    expect(nextUpSubtopic(main)).toBe(main[0]);
    const few = splitSubtopics(subs.filter((x) => x.n < 3));
    expect(few.main).toHaveLength(8);
  });

  it('challenge progress and pace (BR-11…13, prototype progressOf)', async () => {
    const { t, clock } = await day();
    const idx = historyIndex(t.ledger, clock.now());
    const c = {
      id: 'c',
      kind: 'level' as const,
      level: 'A' as const,
      topic: null,
      start: '2026-11-27',
      due: '2026-12-27',
    };
    const pr = challengeProgress(catalog, t.status, idx, c, TODAY);
    expect(pr).toMatchObject({
      n: 205,
      done: 2,
      left: 203,
      daysLeft: 20,
      sessions: 1,
      minutes: 45,
      today: 2,
    });
    expect(pr.expected).toBe(68); // round(205 × 10 / 30)
    expect(pr.last14.at(-1)).toMatchObject({ date: TODAY, solved: 2, minutes: 45, before: false });
    expect(pr.last14[0]).toMatchObject({ date: '2026-11-24', before: true });
    expect(dailyTargetLabel(pr.perDay)).toBe('11 a day');
    expect(dailyTargetLabel(0.5)).toBe('4 a week');
    const topic = challengeProgress(
      catalog,
      t.status,
      idx,
      { ...c, kind: 'topicLevel', topic: 'graph' },
      TODAY,
    );
    expect(topic.done).toBe(0);
  });

  it('settings merge stored values over the defaults', () => {
    const s = mergeSettings({ session: { problemMin: 40 }, appearance: 'garbage', ui: null });
    expect(s.session.problemMin).toBe(40);
    expect(s.session.ends).toBe('time');
    expect(s.appearance).toEqual(DEFAULT_SETTINGS.appearance);
    expect(DEFAULT_SETTINGS.session.problemMin).toBe(30);
  });
});
