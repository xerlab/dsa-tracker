import { catalogFile } from '@dsa/catalog';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { loadCatalog } from '../catalog/load';
import { countedIntervals, isRunning, runningMs } from './attempt';
import { dayIndex } from './ledger';
import { splitByDay } from './time';
import { ManualClock, MemoryDomainStore } from './store';
import { GuardError, Tracker } from './tracker';

const catalog = loadCatalog(catalogFile);

type Op =
  | { k: 'toggle' | 'accept' | 'leave' | 'reset' | 'help' | 'indep' | 'unaccept'; i: number }
  | { k: 'undoLast' }
  | { k: 'advance'; ms: number }
  | { k: 'sleep'; ms: number }
  | { k: 'reboot' };

const opArb: fc.Arbitrary<Op> = fc.oneof(
  fc.record({
    k: fc.constantFrom('toggle', 'accept', 'leave', 'reset', 'help', 'indep', 'unaccept'),
    i: fc.integer({ min: 0, max: 2 }),
  }) as fc.Arbitrary<Op>,
  fc.constant({ k: 'undoLast' } as Op),
  fc.record({ k: fc.constant('advance'), ms: fc.integer({ min: 0, max: 40 * 60_000 }) }) as fc.Arbitrary<Op>,
  fc.record({ k: fc.constant('sleep'), ms: fc.integer({ min: 1, max: 5 * 3_600_000 }) }) as fc.Arbitrary<Op>,
  fc.constant({ k: 'reboot' } as Op),
);

async function run(ops: Op[]) {
  const store = new MemoryDomainStore(new ManualClock('2026-12-07T22:00:00.000+02:00'));
  const t = await Tracker.open(store, catalog);
  const ids = t.plan('2026-12-07').map((x) => x.problemId);
  let boots = 0;
  let awake = 0; // wall time that passed while the machine was awake
  for (const op of ops) {
    try {
      switch (op.k) {
        case 'advance':
          store.clock.advance(op.ms);
          awake += op.ms;
          break;
        case 'sleep':
          store.clock.sleep(op.ms);
          break;
        case 'reboot':
          store.clock.reboot(`boot-${++boots}`);
          break;
        case 'undoLast': {
          const u = t.activeUndo(store.clock.now());
          if (u) await t.undo(u.seq);
          break;
        }
        case 'toggle':
          await t.toggle(ids[op.i]!);
          break;
        case 'accept':
          await t.accept(ids[op.i]!);
          break;
        case 'leave':
          await t.leave(ids[op.i]!);
          break;
        case 'reset':
          await t.reset(ids[op.i]!);
          break;
        case 'help':
          await t.markHelp(ids[op.i]!);
          break;
        case 'indep':
          await t.markIndependent(ids[op.i]!);
          break;
        case 'unaccept':
          await t.unaccept(ids[op.i]!);
          break;
      }
    } catch (e) {
      if (!(e instanceof GuardError)) throw e;
    }
  }
  return { store, t, ids, awake };
}

describe('properties of the attempt log', () => {
  it('only guard errors are thrown; running ⇔ phase running; time never exceeds awake time', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(opArb, { maxLength: 60 }), async (ops) => {
        const { store, t, ids, awake } = await run(ops);
        const now = store.clock.now();
        let total = 0;
        for (const id of ids) {
          const cur = t.attemptOf(id);
          if (!cur) continue;
          expect(isRunning(cur.state)).toBe(cur.state.phase === 'running');
          const ms = runningMs(cur.state, now);
          expect(ms).toBeGreaterThanOrEqual(0);
          total += ms;
        }
        // Only one problem can run at a time is not a rule (BR-3 allows only one *card*),
        // but no attempt can count more time than the machine was awake.
        for (const id of ids) {
          const cur = t.attemptOf(id);
          if (cur) expect(runningMs(cur.state, now)).toBeLessThanOrEqual(awake);
        }
        expect(total).toBeGreaterThanOrEqual(0);
      }),
      { numRuns: 200 },
    );
  });

  it('replaying the stored log gives the same state (event sourcing is deterministic)', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(opArb, { maxLength: 50 }), async (ops) => {
        const { store, t, ids } = await run(ops);
        const t2 = await Tracker.open(store, catalog);
        const now = store.clock.now();
        for (const id of ids) {
          const a = t.attemptOf(id);
          const b = t2.attemptOf(id);
          expect(b?.state.phase).toBe(a?.state.phase);
          expect(b && runningMs(b.state, now)).toBe(a && runningMs(a.state, now));
          expect(t2.status.status(id)).toBe(t.status.status(id));
        }
      }),
      { numRuns: 150 },
    );
  });

  it('running time never decreases as the clock moves on with no events', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(opArb, { maxLength: 40 }),
        fc.integer({ min: 1, max: 3_600_000 }),
        async (ops, step) => {
          const { store, t, ids } = await run(ops);
          const before = ids.map((id) =>
            t.attemptOf(id) ? runningMs(t.attemptOf(id)!.state, store.clock.now()) : 0,
          );
          store.clock.advance(step);
          const after = ids.map((id) =>
            t.attemptOf(id) ? runningMs(t.attemptOf(id)!.state, store.clock.now()) : 0,
          );
          after.forEach((v, i) => expect(v).toBeGreaterThanOrEqual(before[i]!));
        },
      ),
      { numRuns: 100 },
    );
  });

  it('the history day split adds up to the counted running time', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(opArb, { maxLength: 50 }), async (ops) => {
        const { store, t, ids } = await run(ops);
        const now = store.clock.now();
        const split = [...dayIndex(t.ledger, now).values()].reduce(
          (a, d) => a + [...d.values()].reduce((x, i) => x + i.ms, 0),
          0,
        );
        let counted = 0;
        for (const id of ids) {
          for (const att of t.ledger.byProblem.get(id)?.attempts ?? []) {
            for (const iv of countedIntervals(att.state, now)) counted += iv.ms;
          }
        }
        expect(split).toBe(counted);
      }),
      { numRuns: 150 },
    );
  });
});

describe('properties of the day split', () => {
  it('parts are positive, consecutive and sum to the duration', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: Date.parse('2026-01-01T00:00:00Z'), max: Date.parse('2027-12-31T00:00:00Z') }),
        fc.integer({ min: -12 * 60, max: 14 * 60 }).map((m) => m - (m % 15)),
        fc.integer({ min: 0, max: 4 * 86_400_000 }),
        (utc, offMin, dur) => {
          const local = new Date(utc + offMin * 60_000).toISOString().slice(0, 23);
          const sign = offMin < 0 ? '-' : '+';
          const a = Math.abs(offMin);
          const wall = `${local}${sign}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
          const parts = splitByDay(wall, dur);
          expect(parts.reduce((s, p) => s + p.ms, 0)).toBe(dur);
          for (const p of parts) expect(p.ms).toBeGreaterThan(0);
          for (let i = 1; i < parts.length; i++) expect(parts[i]!.date > parts[i - 1]!.date).toBe(true);
          if (parts.length) expect(parts[0]!.date).toBe(local.slice(0, 10));
        },
      ),
      { numRuns: 500 },
    );
  });
});
