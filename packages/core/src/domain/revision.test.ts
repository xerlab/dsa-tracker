import { catalogFile } from '@dsa/catalog';
import { describe, expect, it } from 'vitest';
import { loadCatalog } from '../catalog/load';
import { firstAcceptance } from './ledger';
import { sessionAccepted } from './session';
import { revisionList } from './revision';
import { ManualClock, MemoryDomainStore } from './store';
import { Tracker } from './tracker';

const catalog = loadCatalog(catalogFile);
const MIN = 60_000;
const TODAY = '2026-12-07';

async function setup() {
  const store = new MemoryDomainStore(new ManualClock('2026-12-07T19:00:00.000+02:00'));
  const t = await Tracker.open(store, catalog);
  return { t, clock: store.clock, p: t.plan(TODAY).map((x) => x.problemId) };
}

/** Solve `id` in `min` minutes, with help when asked. */
async function solve(t: Tracker, clock: ManualClock, id: string, min: number, helped = false) {
  await t.toggle(id);
  clock.advance(min * MIN);
  if (helped) await t.markHelp(id);
  await t.accept(id);
}

const list = (t: Tracker) => revisionList(catalog, t.ledger, t.lastNow);

describe('Revision list (H-19)', () => {
  it('lists deferred, helped and slow problems in sheet order, not quick independent ones', async () => {
    const { t, clock, p } = await setup();
    const [a, b, c] = p as [string, string, string];
    await solve(t, clock, a, 1); // quick
    await t.toggle(b);
    clock.advance(MIN);
    await t.leave(b); // deferred
    await solve(t, clock, c, 1, true); // helped
    const target = t.attemptOf(a)!.attempt.targetSec!;
    const d = await t.revise(TODAY, catalog.placements.find((x) => !p.includes(x.problemId))!.problemId);
    const slowId = t.plan(TODAY)[d]!.problemId;
    await solve(t, clock, slowId, (2 * target) / 60 + 1); // slow
    const rows = list(t);
    expect(new Map(rows.map((r) => [r.problemId, r.reason]))).toEqual(
      new Map([
        [b, 'deferred'],
        [c, 'helped'],
        [slowId, 'slow'],
      ]),
    );
    expect(rows.map((r) => r.globalSeq)).toEqual([...rows.map((r) => r.globalSeq)].sort((x, y) => x - y));
    expect(rows.some((r) => r.problemId === a)).toBe(false);
  });

  it('a problem being worked on (running or paused) is not deferred until it is left', async () => {
    const { t, clock, p } = await setup();
    const id = p[0]!;
    await t.toggle(id);
    clock.advance(MIN);
    expect(list(t).some((r) => r.problemId === id)).toBe(false); // running
    await t.toggle(id);
    expect(t.attemptOf(id)!.state.phase).toBe('paused');
    expect(list(t).some((r) => r.problemId === id)).toBe(false); // paused
    await t.leave(id);
    expect(list(t).find((r) => r.problemId === id)?.reason).toBe('deferred');
  });

  it('a revision is a new attempt that keeps the status and the first acceptance', async () => {
    const { t, clock, p } = await setup();
    const id = p[0]!;
    await solve(t, clock, id, 1, true);
    const first = firstAcceptance(t.ledger.byProblem.get(id));
    expect(t.status.status(id)).toBe('helped');
    clock.advance(60 * MIN);
    expect(await t.revise(TODAY, id)).toBe(0); // already in today's plan
    expect(t.plan(TODAY)[0]!.origin).toBe('revision');
    expect(t.revisionDue(id)).toBe(true);
    expect(t.attemptOf(id)).toBeUndefined(); // the card shows it in Ready
    await t.toggle(id);
    const rev = t.attemptOf(id)!;
    expect(rev.state.revision).toBe(true);
    expect(t.ledger.byProblem.get(id)!.attempts).toHaveLength(2);
    clock.advance(2 * MIN);
    await t.accept(id);
    expect(t.attemptOf(id)!.state.phase).toBe('accepted');
    expect(t.revisionDue(id)).toBe(false);
    expect(t.status.status(id)).toBe('helped');
    expect(firstAcceptance(t.ledger.byProblem.get(id))).toEqual(first);
    // Revised on its own and in time: off the list. It counts as no new solve in the session.
    expect(list(t).some((r) => r.problemId === id)).toBe(false);
    expect(sessionAccepted(t.ledger, t.sessions.at(-1)!.id, t.log)).toBe(1);
  });

  it('a revision with help keeps the problem on the list; ✓ from Ready revises too', async () => {
    const { t, clock, p } = await setup();
    const id = p[0]!;
    await solve(t, clock, id, 1, true);
    await t.revise(TODAY, id);
    await t.toggle(id);
    clock.advance(MIN);
    await t.markHelp(id);
    await t.accept(id);
    expect(list(t).find((r) => r.problemId === id)?.revisions).toBe(1);
    // Choosing it again the same day keeps the revision attempt on the card.
    await t.revise(TODAY, id);
    expect(t.revisionDue(id)).toBe(false);
  });

  it('an unfinished problem is put on the card to resume, as a normal attempt', async () => {
    const { t, clock, p } = await setup();
    const id = p[1]!;
    await t.toggle(id);
    clock.advance(MIN);
    await t.leave(id);
    const tomorrow = '2026-12-08';
    clock.advance(24 * 60 * MIN);
    await t.refreshNow();
    await t.ensurePlan(tomorrow);
    const before = t.plan(tomorrow).length;
    const at = await t.revise(tomorrow, id);
    const item = t.plan(tomorrow)[at]!;
    expect(item.problemId).toBe(id);
    if (at >= before) expect(item.origin).toBe('resume');
    await t.toggle(id);
    expect(t.attemptOf(id)!.state.revision).toBe(false);
    await t.accept(id);
    expect(t.status.status(id)).toBe('accepted');
    expect(list(t).some((r) => r.problemId === id)).toBe(false);
  });
});
