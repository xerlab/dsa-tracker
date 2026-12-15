import { catalogFile } from '@dsa/catalog';
import { describe, expect, it } from 'vitest';
import { loadCatalog } from '../catalog/load';
import { codeforcesIndex, codeforcesUrl, newAccepts, parseCodeforces, type CfSubmission } from './codeforces';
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
): CfSubmission => ({
  id,
  contestId: p.contestId,
  index: p.index,
  creationTimeSeconds: Date.parse(at) / 1000,
  verdict,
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
          problem: { contestId: 4, index: 'A' },
        },
        { id: 6, creationTimeSeconds: 101, problem: { contestId: 4, index: 'B' } }, // still judging
        { id: 7, creationTimeSeconds: 102, verdict: 'OK', problem: { index: 'A' } }, // no contest: skipped
      ],
    });
    expect(subs).toEqual([
      { id: 5, contestId: 4, index: 'A', creationTimeSeconds: 100, verdict: 'OK' },
      { id: 6, contestId: 4, index: 'B', creationTimeSeconds: 101, verdict: null },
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
