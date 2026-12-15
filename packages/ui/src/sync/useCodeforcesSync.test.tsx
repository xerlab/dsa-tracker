// @vitest-environment jsdom
/** H-17: the Codeforces sync loop over a real Tracker, with a fake fetch. */
import { catalogFile } from '@dsa/catalog';
import {
  codeforcesIndex,
  loadCatalog,
  ManualClock,
  MemoryDomainStore,
  Tracker,
  type JudgeAccept,
} from '@dsa/core';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useCodeforcesSync, type SyncStatus } from './useCodeforcesSync';

const catalog = loadCatalog(catalogFile);
const [[key, problemId]] = [...codeforcesIndex(catalog).entries()] as [[string, string]];
const [contestId, index] = key.split('/') as [string, string];
const flush = () => act(async () => {});

function ok(...subs: { id: number; verdict?: string; at?: number; passed?: number }[]) {
  return {
    status: 'OK',
    result: subs.map((s) => ({
      id: s.id,
      contestId: Number(contestId),
      creationTimeSeconds: s.at ?? 1_765_000_000,
      verdict: s.verdict ?? 'OK',
      ...(s.passed !== undefined ? { passedTestCount: s.passed } : {}),
      problem: { contestId: Number(contestId), index },
    })),
  };
}

async function setup(
  answer: (url: string) => Promise<unknown>,
  on = true,
  prepare?: (t: Tracker) => Promise<void>,
) {
  const store = new MemoryDomainStore(new ManualClock('2026-12-07T10:00:00.000+02:00'));
  const tracker = await Tracker.open(store, catalog);
  await prepare?.(tracker);
  await tracker.updateSettings('judges', { codeforces: { handle: 'someone', on, full: false } });
  const urls: string[] = [];
  const accepted: JudgeAccept[] = [];
  const out: { status?: SyncStatus; syncNow?: () => void } = {};
  function Harness() {
    const r = useCodeforcesSync({
      tracker,
      catalog,
      visible: false,
      fetchJson: (url) => {
        urls.push(url);
        return answer(url);
      },
      accept: async (a) => {
        accepted.push(a);
        await tracker.acceptFromJudge(a.problemId, { judge: 'codeforces', ...a });
      },
    });
    out.status = r.status;
    out.syncNow = r.syncNow;
    return null;
  }
  render(<Harness />);
  await flush();
  await flush();
  return { tracker, urls, accepted, out };
}

afterEach(cleanup);

describe('Codeforces sync (H-17)', () => {
  it('does nothing while off', async () => {
    const { urls, out } = await setup(async () => ok({ id: 1 }), false);
    expect(urls).toEqual([]);
    expect(out.status!.state).toBe('off');
  });

  it('reads the whole history first, accepts sheet problems once, then reads the latest only', async () => {
    const { tracker, urls, accepted, out } = await setup(async () =>
      ok({ id: 1, verdict: 'WRONG_ANSWER' }, { id: 2 }),
    );
    expect(urls[0]).toContain('handle=someone');
    expect(urls[0]).toContain('count=100000');
    expect(accepted.map((a) => [a.problemId, a.submissionId])).toEqual([[problemId, 2]]);
    expect(tracker.status.done(problemId)).toBe(true);
    expect(tracker.settings.judges.codeforces.full).toBe(true);
    expect(out.status).toMatchObject({ state: 'ok', added: 1, error: null });
    await act(async () => out.syncNow!());
    await flush();
    expect(urls[1]).toContain('count=200');
    expect(accepted).toHaveLength(1); // already done: nothing new
    expect(out.status).toMatchObject({ state: 'ok', added: 0 });
  });

  it('reports a bad handle and an unreachable server', async () => {
    let fail: 'handle' | 'network' = 'handle';
    const { out } = await setup(async () => {
      if (fail === 'network') throw new TypeError('Failed to fetch');
      return { status: 'FAILED', comment: 'handle: User with handle someone not found' };
    });
    expect(out.status).toMatchObject({ state: 'error', error: 'handle: User with handle someone not found' });
    fail = 'network';
    await act(async () => out.syncNow!());
    await flush();
    expect(out.status).toMatchObject({
      state: 'error',
      error: 'Could not reach Codeforces. It will try again in 10 minutes.',
    });
  });
});

describe('Codeforces verdicts (H-20)', () => {
  it('adds rejected tries since the attempt began to the timed problem, keeping it running', async () => {
    const started = Date.parse('2026-12-07T10:00:00.000+02:00') / 1000;
    const { tracker } = await setup(
      async () =>
        ok(
          { id: 1, verdict: 'WRONG_ANSWER', at: started - 600, passed: 1 }, // before the attempt
          { id: 2, verdict: 'WRONG_ANSWER', at: started + 60, passed: 3 },
          { id: 3, verdict: 'TESTING', at: started + 120 },
        ),
      true,
      async (t) => {
        await t.toggle(problemId);
      },
    );
    const s = tracker.attemptOf(problemId)!.state;
    expect(s.phase).toBe('running');
    expect(s.judgeTries.map((x) => [x.submissionId, x.verdict, x.test])).toEqual([[2, 'WRONG_ANSWER', 4]]);
    expect(tracker.status.done(problemId)).toBe(false);
  });
});
