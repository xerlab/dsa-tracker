import { catalogFile } from '@dsa/catalog';
import { describe, expect, it } from 'vitest';
import { loadCatalog } from '../catalog/load';
import {
  codeforcesIndex,
  codeforcesUrl,
  newAccepts,
  newRejections,
  parseCodeforces,
  type CfSubmission,
} from './codeforces';
import { dayIndex, problemStatus } from './ledger';
import { ManualClock, MemoryDomainStore } from './store';
import { Tracker } from './tracker';

const catalog = loadCatalog(catalogFile);
const index = codeforcesIndex(catalog);
const MIN = 60_000;

/** A Codeforces sheet problem and its "contest/INDEX" key. */
function cfProblem(n = 0): { id: string; contestId: number; index: string } {
  const [key, id] = [...index.entries()][n]!;
  const [c, i] = key.split('/');
  return { id, contestId: Number(c), index: i! };
}

const sub = (
  id: number,
  p: { contestId: number; index: string },
  at: string,
  verdict = 'OK',
  passedTestCount: number | null = null,
): CfSubmission => ({
  id,
  contestId: p.contestId,
  index: p.index,
  creationTimeSeconds: Date.parse(at) / 1000,
  verdict,
  passedTestCount,
});

describe('Codeforces API (H-17)', () => {
  it('builds the request: full history first, then the latest 200', () => {
    expect(codeforcesUrl(' tourist ', true)).toBe(
      'https://codeforces.com/api/user.status?handle=tourist&from=1&count=100000',
    );
    expect(codeforcesUrl('a_b', false)).toContain('count=200');
  });

  it('reads submissions and reports API errors with their message', () => {
    const subs = parseCodeforces({
      status: 'OK',
      result: [
        {
          id: 5,
          contestId: 4,
          creationTimeSeconds: 100,
          verdict: 'OK',
          passedTestCount: 12,
          problem: { contestId: 4, index: 'A' },
        },
        { id: 6, creationTimeSeconds: 101, problem: { contestId: 4, index: 'B' } }, // still judging
        { id: 7, creationTimeSeconds: 102, verdict: 'OK', problem: { index: 'A' } }, // no contest: skipped
      ],
    });
    expect(subs).toEqual([
      { id: 5, contestId: 4, index: 'A', creationTimeSeconds: 100, verdict: 'OK', passedTestCount: 12 },
      { id: 6, contestId: 4, index: 'B', creationTimeSeconds: 101, verdict: null, passedTestCount: null },
    ]);
    expect(() =>
      parseCodeforces({ status: 'FAILED', comment: 'handle: User with handle x not found' }),
    ).toThrow('handle: User with handle x not found');
    expect(() => parseCodeforces('<html>')).toThrow('Codeforces did not answer as expected.');
  });

  it('indexes the sheet by contest and problem letter, from URLs and codes', () => {
    expect(index.size).toBeGreaterThan(700);
    const cf1a = catalog.problems.get('CF1-D12-A');
    if (cf1a) expect(index.get('1/A')).toBe('CF1-D12-A');
    for (const id of index.values()) expect(catalog.problem(id).judge).toBe('Codeforces');
  });

  it('takes the first OK per problem, skipping done problems, used submissions and other verdicts', () => {
    const [a, b, c] = [cfProblem(0), cfProblem(1), cfProblem(2)];
    const subs = [
      sub(10, a, '2026-12-01T10:00:00Z', 'WRONG_ANSWER'),
      sub(11, a, '2026-12-03T10:00:00Z'),
      sub(12, a, '2026-12-02T10:00:00Z'), // earlier OK wins
      sub(13, b, '2026-12-04T10:00:00Z'),
      sub(14, c, '2026-12-05T10:00:00Z'),
      sub(15, { contestId: 999999, index: 'Z' }, '2026-12-05T10:00:00Z'), // not in the sheet
    ];
    const out = newAccepts(index, subs, (id) => id === b.id, new Set([14]));
    expect(out.map((x) => [x.problemId, x.submissionId])).toEqual([[a.id, 12]]);
    expect(Date.parse(out[0]!.submittedAt)).toBe(Date.parse('2026-12-02T10:00:00Z'));
  });
});

describe('judge acceptances in the tracker (H-17)', () => {
  async function open() {
    const store = new MemoryDomainStore(new ManualClock('2026-12-07T10:00:00.000+02:00'));
    const t = await Tracker.open(store, catalog);
    return { store, t };
  }

  it('dates an old acceptance at its submission and starts no session', async () => {
    const { store, t } = await open();
    const a = cfProblem(0);
    await t.acceptFromJudge(a.id, {
      judge: 'codeforces',
      submissionId: 1,
      submittedAt: '2026-12-02T21:30:00.000+02:00',
    });
    expect(t.status.status(a.id)).toBe('accepted');
    expect(t.status.firstAccepted(a.id)).toBe('2026-12-02');
    expect(t.attemptOf(a.id)!.state.acceptedVia).toBe('codeforces');
    expect(store.sessions).toEqual([]);
    expect(t.activeUndo(store.clock.now())).toBeNull(); // the card's Undo is not touched
    const days = dayIndex(t.ledger, store.clock.now());
    expect(days.get('2026-12-02')?.get(a.id)?.solved).toBe(true);
    expect(t.judgeSubmissionIds('codeforces')).toEqual(new Set([1]));
  });

  it('accepts the problem being timed, stopping its clock, and that one can be undone', async () => {
    const { store, t } = await open();
    const a = cfProblem(1);
    await t.toggle(a.id);
    store.clock.advance(20 * MIN);
    expect(t.isTiming(a.id)).toBe(true);
    const e = await t.acceptFromJudge(a.id, {
      judge: 'codeforces',
      submissionId: 9,
      submittedAt: store.clock.now().wall,
    });
    const s = t.attemptOf(a.id)!.state;
    expect(s.phase).toBe('accepted');
    expect(s.openSince).toBeNull();
    expect(t.activeUndo(store.clock.now())?.seq).toBe(e.seq);
    await t.undo(e.seq);
    expect(t.status.status(a.id)).toBe('deferred');
    expect(t.attemptOf(a.id)!.state.acceptedVia).toBeNull();
    expect(t.judgeSubmissionIds('codeforces').has(9)).toBe(true); // so the next sync skips it
  });

  it('ignores a submission time in the future and keeps a manual first acceptance', async () => {
    const { store, t } = await open();
    const a = cfProblem(2);
    await t.acceptFromJudge(a.id, {
      judge: 'codeforces',
      submissionId: 3,
      submittedAt: '2027-01-01T00:00:00.000+02:00',
    });
    expect(t.status.firstAccepted(a.id)).toBe('2026-12-07');
    const b = cfProblem(3);
    await t.accept(b.id);
    expect(problemStatus(t.ledger.byProblem.get(b.id))).toBe('accepted');
    expect(t.attemptOf(b.id)!.state.acceptedVia).toBeNull();
    void store;
  });
});

describe('judge verdicts (H-20)', () => {
  async function open() {
    const store = new MemoryDomainStore(new ManualClock('2026-12-07T10:00:00.000+02:00'));
    const t = await Tracker.open(store, catalog);
    return { store, t };
  }

  it('keeps rejected submissions on the problem since the attempt began, with the failing test', () => {
    const a = cfProblem(0);
    const b = cfProblem(1);
    const since = Date.parse('2026-12-07T19:00:00+02:00');
    const subs = [
      sub(1, a, '2026-12-07T18:59:00+02:00', 'WRONG_ANSWER', 3), // before the attempt
      sub(2, a, '2026-12-07T19:30:00+02:00', 'COMPILATION_ERROR', 0),
      sub(3, a, '2026-12-07T19:20:00+02:00', 'WRONG_ANSWER', 1),
      sub(4, a, '2026-12-07T19:40:00+02:00', 'TESTING', 0), // still judging
      sub(5, b, '2026-12-07T19:41:00+02:00', 'TIME_LIMIT_EXCEEDED', 9), // another problem
      sub(6, a, '2026-12-07T19:42:00+02:00', 'TIME_LIMIT_EXCEEDED', 11),
      sub(7, a, '2026-12-07T19:43:00+02:00', 'WRONG_ANSWER', 2), // already recorded
    ];
    const got = newRejections(index, subs, a.id, since, new Set([7]));
    expect(got.map((v) => [v.submissionId, v.verdict, v.test])).toEqual([
      [3, 'WRONG_ANSWER', 2],
      [2, 'COMPILATION_ERROR', null],
      [6, 'TIME_LIMIT_EXCEEDED', 12],
    ]);
  });

  it('records a verdict only on the problem being timed, in the try trail; the timer keeps running', async () => {
    const { store, t } = await open();
    const a = cfProblem(0);
    const v = {
      judge: 'codeforces',
      submissionId: 21,
      submittedAt: store.clock.now().wall,
      verdict: 'WRONG_ANSWER',
      test: 4,
    };
    expect(await t.verdictFromJudge(a.id, v)).toBeNull(); // not started
    await t.toggle(a.id);
    store.clock.advance(MIN);
    expect(t.timedAttempt()?.problemId).toBe(a.id);
    await t.verdictFromJudge(a.id, v);
    await t.verdictFromJudge(a.id, { ...v, submissionId: 22, verdict: 'COMPILATION_ERROR', test: null });
    const s = t.attemptOf(a.id)!.state;
    expect(s.phase).toBe('running');
    expect(s.judgeTries.map((x) => [x.verdict, x.test])).toEqual([
      ['WRONG_ANSWER', 4],
      ['COMPILATION_ERROR', null],
    ]);
    expect(s.verdict).toBeNull();
    expect(t.activeUndo(store.clock.now())).toBeNull();
    expect([...t.judgeSubmissionIds('codeforces')]).toEqual([21, 22]);
    await t.verdict(a.id, 'Wrong answer on test 9'); // an injected one still words itself
    expect(t.attemptOf(a.id)!.state.verdict).toBe('Wrong answer on test 9');
  });
});
