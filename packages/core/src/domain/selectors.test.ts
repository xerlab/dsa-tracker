import { catalogFile } from '@dsa/catalog';
import { describe, expect, it } from 'vitest';
import { loadCatalog } from '../catalog/load';
import { dayStats, historyIndex, historySummary, hm, intensity } from './history';
import { buildLedger, currentAttempt, problemStatus } from './ledger';
import { challengeProgress, nextUpSubtopic, splitSubtopics, type Subtopic } from './progress';
import { acceptedOn, sessionProgress } from './session';
import { ManualClock, MemoryDomainStore } from './store';
import { Tracker } from './tracker';

const catalog = loadCatalog(catalogFile);
const MIN = 60_000;

const sub = (tag: string, n: number, done = 0, first = n): Subtopic => ({
  tag,
  n,
  done,
  first,
  level: 'A',
  state: done === 0 ? 'not-yet' : done === n ? 'covered' : 'learning',
});

describe('history formatting and thresholds', () => {
  it('hm() formats like the prototype', () => {
    expect(hm(0)).toBe('0 min');
    expect(hm(45)).toBe('45 min');
    expect(hm(60)).toBe('1 h');
    expect(hm(65)).toBe('1 h 5 min');
  });

  it('intensity covers every step of both metrics', () => {
    const d = (solved: number, helped: number, minutes: number) => ({ solved, helped, minutes });
    expect([0, 1, 2, 3, 5].map((n) => intensity(d(n, 0, n ? 10 : 0), 'solved'))).toEqual([0, 2, 3, 4, 4]);
    expect(intensity(d(0, 1, 0), 'solved')).toBe(2);
    expect([0, 30, 31, 60, 61, 120, 121].map((m) => intensity(d(0, 0, m), 'time'))).toEqual([
      0, 1, 2, 2, 3, 3, 4,
    ]);
  });
});

describe('subtopic folding', () => {
  it('keeps the 8 biggest when fewer than 8 have 3+ problems', () => {
    const subs = [
      sub('a', 5),
      sub('b', 1),
      sub('c', 2),
      sub('d', 1),
      sub('e', 1),
      sub('f', 2),
      sub('g', 1),
      sub('h', 1),
      sub('i', 1),
      sub('j', 1),
    ];
    const { main, rest } = splitSubtopics(subs);
    expect(main).toHaveLength(8);
    expect(main.map((x) => x.tag)).toContain('a');
    expect(rest).toHaveLength(2);
  });

  it('next up is the first not-started subtopic, or none', () => {
    expect(nextUpSubtopic([sub('a', 3, 3), sub('b', 3, 1), sub('c', 4)])!.tag).toBe('c');
    expect(nextUpSubtopic([sub('a', 3, 3)])).toBeNull();
  });
});

describe('selectors with a two-day log', () => {
  async function twoDays() {
    const store = new MemoryDomainStore(new ManualClock('2026-12-06T21:00:00.000+02:00'));
    const t = await Tracker.open(store, catalog);
    const ids = t.plan('2026-12-06').map((x) => x.problemId);
    await t.toggle(ids[0]!);
    store.clock.advance(30 * MIN);
    await t.accept(ids[0]!);
    store.clock.advance(12 * 3_600_000);
    const t2 = await Tracker.open(store, catalog);
    const ids2 = t2.plan('2026-12-07').map((x) => x.problemId);
    await t2.toggle(ids2[0]!);
    store.clock.advance(10 * MIN);
    const help = await t2.markHelp(ids2[0]!);
    await t2.undo(help.seq);
    const un = await t2.markIndependent(ids2[0]!).catch(() => null);
    expect(un).toBeNull(); // already independent: the guard refuses
    await t2.markHelp(ids2[0]!);
    const indep = await t2.markIndependent(ids2[0]!);
    await t2.undo(indep.seq); // undo of "independent" restores the help flag
    expect(t2.attemptOf(ids2[0]!)!.state.assisted).toBe(true);
    await t2.accept(ids2[0]!);
    return { store, t: t2, ids, ids2 };
  }

  it('summaries respect the range, and accepted counts are per day', async () => {
    const { store, t } = await twoDays();
    const idx = historyIndex(t.ledger, store.clock.now());
    expect(historySummary(idx, '2026-12-07', '2026-12-07')).toEqual({
      accepted: 1,
      minutes: 10,
      activeDays: 1,
    });
    expect(historySummary(idx, '2026-12-01', '2026-12-31')).toEqual({
      accepted: 2,
      minutes: 40,
      activeDays: 2,
    });
    expect(dayStats(idx, '2026-12-07')).toMatchObject({ solved: 0, helped: 1 });
    expect(acceptedOn(t.status, catalog.problems.keys(), '2026-12-06')).toBe(1);
    const sp = sessionProgress(t.status, catalog.problems.keys(), '2026-12-07', 0, 1);
    expect(sp).toMatchObject({ accepted: 1, toGo: 0, complete: true });
  });

  it('a challenge due today has no days left and asks for everything that is left', async () => {
    const { store, t } = await twoDays();
    const idx = historyIndex(t.ledger, store.clock.now());
    const c = {
      id: 'c',
      kind: 'level' as const,
      level: 'A' as const,
      topic: null,
      start: '2026-12-07',
      due: '2026-12-07',
    };
    const pr = challengeProgress(catalog, t.status, idx, c, '2026-12-07');
    expect(pr.daysLeft).toBe(0);
    expect(pr.overdue).toBe(0); // due today is not overdue yet
    expect(pr.perDay).toBe(pr.left);
    expect(pr.sessions).toBe(1); // the day before the start is not counted
  });

  it('a challenge past its due date with problems left is overdue by the days since (EC-15)', async () => {
    const { store, t } = await twoDays();
    const idx = historyIndex(t.ledger, store.clock.now());
    const c = {
      id: 'c',
      kind: 'level' as const,
      level: 'A' as const,
      topic: null,
      start: '2026-11-01',
      due: '2026-12-04',
    };
    const pr = challengeProgress(catalog, t.status, idx, c, '2026-12-07');
    expect(pr.overdue).toBe(3);
    expect(pr.daysLeft).toBe(0);
    expect(pr.expected).toBe(pr.n); // the whole scope was expected by the due date
  });

  it('the ledger orders attempts by their first event and ignores attempts with no events', () => {
    const a = (id: string, createdAt: string) => ({
      id,
      problemId: 'P',
      createdAt,
      targetSec: 1800,
      targetSource: 'default' as const,
      clockMode: 'countdown' as const,
      catalogVersion: 'x',
    });
    const at = { wall: '2026-12-07T10:00:00+02:00', monoMs: 0, bootId: 'b' };
    const ledger = buildLedger(
      [
        a('late', '2026-12-07T09:00:00+02:00'),
        a('empty', '2026-12-07T08:00:00+02:00'),
        a('early', '2026-12-07T10:00:00+02:00'),
      ],
      [
        { seq: 1, attemptId: 'early', type: 'start', at, payload: null, undoesSeq: null, sessionId: null },
        { seq: 2, attemptId: 'late', type: 'start', at, payload: null, undoesSeq: null, sessionId: null },
      ],
    );
    expect(ledger.byProblem.get('P')!.attempts.map((x) => x.attempt.id)).toEqual(['early', 'late', 'empty']);
    expect(currentAttempt(ledger.byProblem.get('P'))!.attempt.id).toBe('empty');
    expect(problemStatus(undefined)).toBe('todo');
  });
});
