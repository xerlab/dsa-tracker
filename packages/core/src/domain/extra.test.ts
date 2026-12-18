import { catalogFile } from '@dsa/catalog';
import { describe, expect, it } from 'vitest';
import { loadCatalog } from '../catalog/load';
import { initialIndex, isExtra, plannedNeighbor } from './plan';
import { sessionAccepted } from './session';
import { ManualClock, MemoryDomainStore } from './store';
import { Tracker } from './tracker';

const catalog = loadCatalog(catalogFile);
const TODAY = '2026-12-07';
const MIN = 60_000;

async function setup(wall = `${TODAY}T19:00:00.000+02:00`) {
  const clock = new ManualClock(wall);
  const store = new MemoryDomainStore(clock);
  const t = await Tracker.open(store, catalog);
  const plan = t.plan(TODAY).map((x) => x.problemId);
  /** Problems of the sheet that are not in today's plan. */
  const others = [...new Set(catalog.placements.map((p) => p.problemId))].filter((id) => !plan.includes(id));
  return { clock, store, t, plan, x: others[50]!, y: others[60]! };
}

describe('Solve now: extras outside the plan (H-25)', () => {
  it('counts in History but in no session and not in the daily target', async () => {
    const { t, clock, plan, x } = await setup();
    await t.toggle(plan[0]!);
    clock.advance(5 * MIN);
    const at = await t.solveNow(TODAY, x);
    expect(at).toBe(plan.length);
    expect(isExtra(t.plan(TODAY)[at]!)).toBe(true);
    await t.toggle(x); // pauses the planned problem, keeping it
    expect(t.attemptOf(plan[0]!)!.state.phase).toBe('paused');
    expect(t.running()!.attempt.problemId).toBe(x);
    expect(t.timedAttempt()!.problemId).toBe(x);
    clock.advance(20 * MIN);
    await t.accept(x);
    const now = await t.refreshNow();
    expect(t.status.firstAccepted(x)).toBe(TODAY);
    expect(t.extrasAccepted(TODAY)).toBe(1);
    expect(t.extraMs(TODAY, now)).toBe(20 * MIN);
    expect(t.sessionRunningMs(now)).toBe(5 * MIN);
    expect(sessionAccepted(t.ledger, t.currentSession()!.id, t.log)).toBe(0);
    expect(t.timedAttempt()!.problemId).toBe(plan[0]);
  });

  it('starts no session by itself, and does not end one that ends after N problems', async () => {
    const { t, x } = await setup();
    await t.updateSettings('session', { ...t.settings.session, ends: 'problems', problems: 1 });
    await t.solveNow(TODAY, x);
    await t.toggle(x);
    await t.accept(x);
    expect(t.sessions).toEqual([]);
  });

  it('a problem of today\u2019s plan keeps its place and stays a planned one', async () => {
    const { t, plan } = await setup();
    expect(await t.solveNow(TODAY, plan[1]!)).toBe(1);
    expect(t.plan(TODAY)).toHaveLength(plan.length);
    expect(t.isExtraToday(plan[1]!)).toBe(false);
  });

  it('a solved problem is revised, again on a later day; its first solve stays', async () => {
    const { t, clock, x } = await setup();
    await t.solveNow(TODAY, x);
    await t.toggle(x);
    await t.accept(x);
    for (const day of ['2026-12-08', '2026-12-09']) {
      clock.advance(24 * 60 * MIN);
      await t.refreshNow();
      const at = await t.solveNow(day, x);
      expect(t.plan(day)[at]!.origin).toBe('extra-revision');
      expect(t.attemptOf(x)).toBeUndefined(); // Ready on the card
      await t.toggle(x);
      expect(t.attemptOf(x)!.state.revision).toBe(true);
      await t.accept(x);
      expect(t.extrasAccepted(day)).toBe(0);
    }
    expect(t.status.firstAccepted(x)).toBe(TODAY);
    expect(t.ledger.byProblem.get(x)!.attempts).toHaveLength(3);
  });

  it('an unfinished extra continues its attempt; the card reopens on it', async () => {
    const { t, store, clock, x } = await setup();
    const at = await t.solveNow(TODAY, x);
    await t.toggle(x);
    clock.advance(3 * MIN);
    await t.toggle(x);
    const again = await Tracker.open(store, catalog);
    expect(again.openingIndex(TODAY)).toBe(at);
    expect(await again.solveNow(TODAY, x)).toBe(at);
    await again.toggle(x);
    expect(again.ledger.byProblem.get(x)!.attempts).toHaveLength(1);
  });

  it('chosen in the Revision tab after being solved today, it still counts as an extra', async () => {
    const { t, x } = await setup();
    const at = await t.solveNow(TODAY, x);
    await t.accept(x);
    expect(await t.revise(TODAY, x)).toBe(at);
    expect(t.plan(TODAY)[at]!.origin).toBe('extra-revision');
    expect(t.revisionDue(x)).toBe(true);
    expect(t.extrasAccepted(TODAY)).toBe(1);
  });

  it('an extra running at midnight stays on the next day\u2019s card', async () => {
    const { t, clock, x } = await setup(`${TODAY}T23:50:00.000+02:00`);
    await t.solveNow(TODAY, x);
    await t.toggle(x);
    clock.advance(20 * MIN);
    const now = await t.refreshNow();
    await t.ensurePlan('2026-12-08');
    expect(t.plan('2026-12-08')[t.openingIndex('2026-12-08')]!.problemId).toBe(x);
    expect(t.extraMs('2026-12-08', now)).toBe(10 * MIN);
    expect(t.extraMs(TODAY, now)).toBe(10 * MIN);
  });

  it('the plan\u2019s own order passes over extras', async () => {
    const { t, plan, x, y } = await setup();
    await t.solveNow(TODAY, x);
    await t.solveNow(TODAY, y);
    const items = t.plan(TODAY);
    expect(plannedNeighbor(items, 0, 1)).toBe(1);
    expect(plannedNeighbor(items, plan.length - 1, 1)).toBeNull();
    expect(plannedNeighbor(items, items.length, -1)).toBe(plan.length - 1);
    for (const id of plan) await t.accept(id);
    expect(initialIndex(items, t.status)).toBe(plan.length - 1);
    expect(initialIndex([], t.status)).toBe(0);
  });
});
