/**
 * Test mode (testing-strategy.md §2, P6.7): the production App over an in-memory store seeded with the
 * prototype's fixture — its sample practice history replayed as real events (fixtureHistory.ts), the 3-problem plan with the
 * C1 lesson videos, the two seeded challenges, and "now" fixed at 2026-12-07 19:42 (+02:00).
 * It lives with the visual tools, outside apps/desktop, so no app or Store build can include it.
 */
import { catalogFile } from '@dsa/catalog';
import {
  createFakePlatform,
  loadCatalog,
  ManualClock,
  MemoryDomainStore,
  Tracker,
  type PlanItem,
} from '@dsa/core';
import { createRoot } from 'react-dom/client';
import { history, PLAN_CODES } from './fixtureHistory';
import { defaultSettings } from '../../../prototype/src/explore/Settings';
import { App } from '../../../apps/desktop/src/App';

const theme = new URLSearchParams(location.search).get('theme') === 'dark' ? 'dark' : 'light';
const overdue = new URLSearchParams(location.search).get('overdue') === '1';
const catalog = loadCatalog(catalogFile);
const idOf = new Map([...catalog.problems.values()].map((p) => [p.code, p.id]));
const MIN = 60_000;
const NOW = '2026-12-07T19:42:00.000+02:00';

async function seed(): Promise<MemoryDomainStore> {
  const clock = new ManualClock('2026-01-01T12:00:00.000+02:00');
  const store = new MemoryDomainStore(clock);
  const t = await Tracker.open(store, catalog);
  // While replaying, each accept ends its session, so "today" starts with no session open (as in the
  // prototype); the defaults are restored afterwards.
  const session = t.settings.session;
  await t.updateSettings('session', { ...session, ends: 'problems', problems: 1 });
  for (const day of history) {
    // Each fixture day starts at noon local time; its items run one after another.
    clock.advance(Date.parse(`${day.d}T12:00:00.000+02:00`) - Date.parse(clock.now().wall));
    for (const it of day.i) {
      const id = idOf.get(it.c);
      if (!id) throw new Error(`fixture code not in the catalog: ${it.c}`);
      await t.toggle(id);
      if (it.o === 'helped') await t.markHelp(id);
      clock.advance(it.m * MIN);
      if (it.o === 'deferred') await t.leave(id);
      else await t.accept(id);
      clock.advance(MIN);
    }
  }
  await t.updateSettings('session', session);
  // The reference screenshots predate Q-6's 7:00 AM default: keep their 8:00 PM.
  await t.updateSettings('habit', { ...t.settings.habit, time: '20:00' });
  clock.advance(Date.parse(NOW) - Date.parse(clock.now().wall));
  const plan: PlanItem[] = PLAN_CODES.map((code, seq) => {
    const p = catalog.problem(idOf.get(code)!);
    return { seq, problemId: p.id, globalSeq: p.placements[0]!.globalSeq, origin: 'sheet' };
  });
  await t.restorePlan('2026-12-07', plan);
  for (const c of defaultSettings.challenges)
    await t.saveChallenge({
      id: c.id,
      kind: c.kind,
      level: c.level ?? null,
      topic: c.topic ?? null,
      start: c.start,
      // ?overdue=1: the first challenge was due 3 days ago, for checking EC-15 by eye.
      due: overdue && c === defaultSettings.challenges[0] ? '2026-12-04' : c.due,
    });
  await t.updateSettings('appearance', { ...t.settings.appearance, theme });
  return store;
}

let created = 2;

void seed().then((store) => {
  document.documentElement.dataset.theme = theme;
  // Behind the flyout's rounded corners: the prototype page's canvas, not the app window's card colour.
  document.body.style.background = 'var(--canvas)';
  document.documentElement.style.background = 'var(--canvas)';
  createRoot(document.getElementById('root')!).render(
    <App store={store} platform={createFakePlatform()} newId={() => `c${++created}`} />,
  );
});
