// @vitest-environment jsdom
import { catalogFile } from '@dsa/catalog';
import { loadCatalog, ManualClock, MemoryDomainStore, Tracker } from '@dsa/core';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HistoryPanel } from './HistoryPanel';
import { UpperArea, useUpperArea } from './UpperArea';
import type { ChallengeScope } from './problemsData';

const catalog = loadCatalog(catalogFile);
const MIN = 60_000;

function Harness({
  tracker,
  store,
  onChallenge,
  onRevise,
  onOpenProblem,
  onSolveNow,
}: {
  tracker: Tracker;
  store: MemoryDomainStore;
  onChallenge?: (s: ChallengeScope) => void;
  onRevise?: (id: string) => void;
  onOpenProblem?: (url: string, judge: string) => void;
  onSolveNow?: (id: string) => void;
}) {
  const data = useUpperArea({ tracker, catalog, clock: { now: () => store.clock.now() } });
  return (
    <UpperArea
      {...data}
      currentProblemId="UVA10168"
      palette="teal"
      problemsMode="level"
      level="C1"
      historyMetric="solved"
      {...(onChallenge ? { onChallenge } : {})}
      {...(onRevise ? { onRevise } : {})}
      {...(onOpenProblem ? { onOpenProblem } : {})}
      {...(onSolveNow ? { onSolveNow } : {})}
    />
  );
}

async function setup(onChallenge?: (s: ChallengeScope) => void) {
  const store = new MemoryDomainStore(new ManualClock('2026-12-07T19:00:00.000+02:00'));
  const tracker = await Tracker.open(store, catalog);
  const ui = render(<Harness tracker={tracker} store={store} {...(onChallenge ? { onChallenge } : {})} />);
  return { store, tracker, ui };
}

const flush = () => act(async () => {});
const problems = () => within(screen.getByRole('region', { name: 'Problems' }));
const history = () => within(screen.getByRole('region', { name: 'History' }));
const headStat = () =>
  screen.getByRole('region', { name: 'Problems' }).firstElementChild!.querySelector('[title$=" accepted"]')!
    .textContent;
const topicRow = (name: RegExp) =>
  within(screen.getByRole('complementary', { name: 'Topics' })).getByRole('button', { name });
/** A topic with no problems in some level, for EC-13. */
const sparse = (() => {
  for (const t of catalog.topics) {
    const empty = (['A', 'B', 'C1', 'C2', 'D1', 'D2', 'D3'] as const).find(
      (l) => !catalog.placements.some((p) => p.level === l && catalog.problem(p.problemId).family === t.id),
    );
    if (empty && t.id !== 'untagged') return { topic: t, level: empty };
  }
  throw new Error('no topic with an empty level');
})();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('Problems · Practicing', () => {
  it('starts on By level C1 with the head stat; hovering tab B previews B (AC-30)', async () => {
    await setup();
    expect(headStat()).toBe('0 of 162');
    const b = problems().getByRole('radio', { name: 'B' });
    fireEvent.mouseOver(b);
    expect(headStat()).toBe('Level B0 of 177');
    fireEvent.mouseLeave(b.parentElement!.parentElement!);
    expect(headStat()).toBe('0 of 162');
  });

  it('filters the grid to a topic in the level and shows the hover line (AC-31)', async () => {
    await setup();
    const graph = topicRow(/^Graph/);
    fireEvent.click(graph);
    expect(graph.getAttribute('aria-pressed')).toBe('true');
    const cells = problems().getAllByRole('button', { name: / · Graph · Not started$/ });
    expect(cells).toHaveLength(14);
    fireEvent.mouseEnter(cells[0]!);
    const line = cells[0]!.getAttribute('aria-label')!.split(' · ')[0]!;
    expect(screen.getByText(line).parentElement!.textContent).toMatch(
      /Graph.*(Codeforces|UVa|SPOJ).*Not started/,
    );
  });

  it('a box click only selects the box: no event, no change to today’s plan (G-16, OQ-6)', async () => {
    const { tracker } = await setup();
    const before = { version: tracker.version, plan: JSON.stringify(tracker.plan('2026-12-07')) };
    const cell = problems().getAllByRole('button', { name: / · Not started$/ })[5]!;
    fireEvent.click(cell);
    await flush();
    expect(cell.getAttribute('aria-pressed')).toBe('true');
    expect(tracker.version).toBe(before.version);
    expect(JSON.stringify(tracker.plan('2026-12-07'))).toBe(before.plan);
    fireEvent.click(cell);
    expect(cell.getAttribute('aria-pressed')).toBe('false');
  });

  it('ⓘ lists four statuses that add up; a status filter dims the rest and clears from its chip (AC-32)', async () => {
    await setup();
    fireEvent.click(problems().getByRole('button', { name: 'What the colours mean' }));
    const pop = screen.getByRole('dialog', { name: 'Box colours' });
    const nums = within(pop)
      .getAllByRole('button')
      .map((b) => Number(b.lastElementChild!.textContent));
    expect(nums).toHaveLength(4);
    expect(nums.reduce((a, n) => a + n, 0)).toBe(162);
    fireEvent.click(within(pop).getByRole('button', { name: /^Not started/ }));
    expect(document.querySelectorAll('[data-dim="true"]')).toHaveLength(0);
    fireEvent.click(within(pop).getByRole('button', { name: /^Deferred/ }));
    expect(document.querySelectorAll('[data-dim="true"]')).toHaveLength(162);
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(problems().getByTitle('Show all'));
    expect(document.querySelectorAll('[data-dim="true"]')).toHaveLength(0);
  });

  it('By topic lists every topic sheet-wide and disables empty levels (AC-33, EC-13)', async () => {
    await setup();
    fireEvent.click(problems().getByRole('radio', { name: 'By topic' }));
    const topics = within(screen.getByRole('complementary', { name: 'Topics' })).getAllByRole('button');
    expect(topics).toHaveLength(catalog.topics.length);
    expect(topics[0]!.textContent).toMatch(/^Ad hoc/);
    const pick = problems().getByRole('radiogroup', { name: 'Level' });
    expect(headStat()).toBe(`Graph0 of ${catalog.topics.find((t) => t.id === 'graph')!.placementCount}`);
    fireEvent.mouseOver(within(pick).getByRole('radio', { name: 'C1' }));
    expect(headStat()).toBe('Graph · C10 of 14');
    fireEvent.click(topicRow(new RegExp(`^${sparse.topic.label}`)));
    const off = within(pick).getByRole('radio', { name: sparse.level }) as HTMLButtonElement;
    expect(off.disabled).toBe(true);
    expect(off.title).toBe(`No ${sparse.topic.label} problems in ${sparse.level}`);
  });

  it('labels the challenge button by scope and passes the scope on (AC-34, FR-56, FR-57)', async () => {
    const onChallenge = vi.fn();
    await setup(onChallenge);
    const btn = () => problems().getByRole('button', { name: /challenge/i });
    expect(btn().textContent).toBe('Start challenge · Finish level C1');
    fireEvent.click(topicRow(/^Graph/));
    expect(btn().textContent).toBe('Start challenge · Graph in C1');
    fireEvent.click(btn());
    expect(onChallenge).toHaveBeenCalledWith({ kind: 'topicLevel', level: 'C1', topic: 'graph' });
    fireEvent.click(problems().getByRole('radio', { name: 'By topic' }));
    expect(btn().textContent).toBe('Start challenge · Finish Graph');
  });

  it('shows "Challenge ·" when one exists for the exact scope', async () => {
    const { tracker } = await setup();
    await act(() =>
      tracker.saveChallenge({
        id: 'c2',
        kind: 'level',
        level: 'C1',
        topic: null,
        start: '2026-11-01',
        due: '2027-03-31',
      }),
    );
    expect(problems().getByRole('button', { name: /challenge/i }).textContent).toBe(
      'Challenge · Finish level C1',
    );
  });

  it('keeps Learning/Practicing at the far right and By topic/By level only under Practicing (AC-36)', async () => {
    await setup();
    const groups = () =>
      problems()
        .getAllByRole('radiogroup')
        .map((g) => g.getAttribute('aria-label'));
    expect(groups()).toEqual(['Sheet level', 'Practise by', 'Learning or practicing']);
    for (const name of ['By topic', 'By level', 'Learning', 'Practicing'])
      expect(problems().getByRole('radio', { name }).getAttribute('title')).toBe(name);
    fireEvent.click(problems().getByRole('radio', { name: 'Learning' }));
    expect(groups()).toEqual(['Learning or practicing']);
  });
});

describe('Problems · open link (H-22)', () => {
  it('a clicked box shows Open problem beside its line; hovering another box hides it', async () => {
    const store = new MemoryDomainStore(new ManualClock('2026-12-07T19:00:00.000+02:00'));
    const tracker = await Tracker.open(store, catalog);
    const onOpen = vi.fn();
    render(<Harness tracker={tracker} store={store} onOpenProblem={onOpen} />);
    await flush();
    const p = catalog.placements.find((x) => x.level === 'C1' && x.url)!;
    const cells = () =>
      screen.getByRole('region', { name: 'Problems' }).querySelectorAll('button[aria-pressed][aria-label]');
    const cell = [...cells()].find((c) => c.getAttribute('aria-label')!.startsWith(`${p.name} ·`))!;
    expect(problems().queryByRole('button', { name: 'Open problem' })).toBeNull();
    fireEvent.click(cell);
    fireEvent.mouseLeave(cell.closest('[style]')!);
    const link = problems().getByRole('button', { name: 'Open problem' });
    expect(link.getAttribute('title')).toBe(`Open on ${catalog.problem(p.problemId).judge}`);
    fireEvent.click(link);
    expect(onOpen).toHaveBeenCalledWith(p.url, catalog.problem(p.problemId).judge);
    const other = [...cells()].find((c) => c !== cell)!;
    fireEvent.mouseEnter(other);
    expect(problems().queryByRole('button', { name: 'Open problem' })).toBeNull();
  });
});

describe('Problems · Solve now (H-25)', () => {
  it('a clicked box offers Solve now, Solve again when solved, and says when it is on the card', async () => {
    const store = new MemoryDomainStore(new ManualClock('2026-12-07T19:00:00.000+02:00'));
    const tracker = await Tracker.open(store, catalog);
    const onSolve = vi.fn();
    render(<Harness tracker={tracker} store={store} onSolveNow={onSolve} />);
    await flush();
    const inC1 = catalog.placements.filter((x) => x.level === 'C1');
    const p = inC1.find((x) => x.problemId !== 'UVA10168')!;
    const pick = (name: string) => {
      const cell = [
        ...screen
          .getByRole('region', { name: 'Problems' })
          .querySelectorAll('button[aria-pressed][aria-label]'),
      ].find((c) => c.getAttribute('aria-label')!.startsWith(`${name} ·`))!;
      fireEvent.click(cell);
      fireEvent.mouseLeave(cell.closest('[style]')!);
    };
    pick(p.name);
    expect(onSolve).not.toHaveBeenCalled(); // the box only selects (G-16)
    fireEvent.click(problems().getByRole('button', { name: 'Solve now' }));
    expect(onSolve).toHaveBeenCalledWith(p.problemId);
    await act(async () => {
      await tracker.accept(p.problemId);
    });
    expect(problems().getByRole('button', { name: 'Solve again' })).toBeTruthy();
    pick(inC1.find((x) => x.problemId === 'UVA10168')!.name);
    expect(problems().getByText('On the card')).toBeTruthy();
    expect(problems().queryByRole('button', { name: /^Solve/ })).toBeNull();
  });
});

describe('Problems · Learning', () => {
  it('shows Graph’s subtopics with Next up, and expands the smaller ones in place (AC-37, AC-38)', async () => {
    await setup();
    fireEvent.click(problems().getByRole('radio', { name: 'Learning' }));
    expect(screen.getByTitle(/subtopics started · 0 covered$/).textContent).toBe(
      'Graph0 of 84 subtopics started',
    );
    const path = screen.getByRole('list', { name: 'Graph subtopics' });
    const rows = () => within(path).getAllByRole('listitem');
    const main = rows().length - 1;
    expect(within(path).getAllByText('Next up')).toHaveLength(1);
    expect(rows()[0]!.textContent).toMatch(/^AGraph traversal|Next up/);
    const more = within(path).getByRole('button', { name: /^\+ \d+ smaller subtopics$/ });
    const n = Number(/\d+/.exec(more.textContent!)![0]);
    expect(main + n).toBe(84);
    fireEvent.click(more);
    expect(rows()).toHaveLength(85);
    fireEvent.click(within(path).getByRole('button', { name: 'Show main subtopics only' }));
    expect(rows()).toHaveLength(main + 1);
    expect(problems().getByRole('button', { name: /challenge/i }).textContent).toBe(
      'Start challenge · Finish Graph',
    );
    expect(problems().queryByRole('button', { name: 'What the colours mean' })).toBeNull();
  });
});

describe('Problems · Revision (H-19)', () => {
  it('lists deferred and helped problems with reason filters; a row puts its problem on the card', async () => {
    const store = new MemoryDomainStore(new ManualClock('2026-12-07T19:00:00.000+02:00'));
    const tracker = await Tracker.open(store, catalog);
    const onRevise = vi.fn();
    const [a, b, c] = tracker.plan('2026-12-07').map((x) => x.problemId) as [string, string, string];
    await tracker.toggle(a);
    store.clock.advance(MIN);
    await tracker.leave(a);
    await tracker.toggle(b);
    store.clock.advance(MIN);
    await tracker.markHelp(b);
    await tracker.accept(b);
    await tracker.toggle(c);
    store.clock.advance(MIN);
    await tracker.accept(c); // quick and on its own: not listed
    render(<Harness tracker={tracker} store={store} onRevise={onRevise} />);
    await flush();
    fireEvent.click(problems().getByRole('radio', { name: 'Revision' }));
    expect(problems().getByText('2 to revise')).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Revision' });
    const rows = within(list).getAllByRole('button');
    expect(rows.map((r) => r.textContent?.replace(/^\S+/, ''))).toEqual([
      expect.stringMatching(/Deferred$/),
      expect.stringMatching(/Solved with help$/),
    ]);
    const reasons = within(screen.getByRole('complementary', { name: 'Why to revise' }));
    expect(reasons.getByRole('button', { name: /^Solved slowly/ })).toBeDisabled();
    fireEvent.click(reasons.getByRole('button', { name: /^Solved with help/ }));
    const only = within(screen.getByRole('list', { name: 'Revision' })).getAllByRole('button');
    expect(only).toHaveLength(1);
    expect(only[0]!.textContent).toMatch(/1 min$/);
    fireEvent.click(only[0]!);
    expect(onRevise).toHaveBeenCalledWith(b);
    vi.useRealTimers();
    const res = await axe.run(screen.getByRole('region', { name: 'Problems' }), {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(res.violations).toEqual([]);
  });
});

describe('History', () => {
  it('shows only the half-year view, pages back once and not past today (AC-40)', async () => {
    await setup();
    expect(history().getByText('Jul – Dec 2026')).toBeTruthy();
    expect(history().queryByRole('radio', { name: /week|month/i })).toBeNull();
    const later = history().getByRole('button', { name: 'Later' }) as HTMLButtonElement;
    const earlier = history().getByRole('button', { name: 'Earlier' }) as HTMLButtonElement;
    expect(later.disabled).toBe(true);
    fireEvent.click(earlier);
    expect(history().getByText('Jan – Jun 2026')).toBeTruthy();
    expect(earlier.disabled).toBe(true);
  });

  it('H-21: pages back to the first active year, with a year list and a Today button', async () => {
    const zero = { solved: 0, helped: 0, deferred: 0, minutes: 0, solvedMinutes: 0 };
    render(<HistoryPanel today="2026-12-07" day={() => zero} firstDay="2024-09-02" />);
    const h = within(screen.getByRole('region', { name: 'History' }));
    const earlier = h.getByRole('button', { name: 'Earlier' }) as HTMLButtonElement;
    expect(h.queryByRole('button', { name: 'Today' })).toBeNull();
    fireEvent.click(h.getByRole('button', { name: 'Year: 2026' }));
    fireEvent.click(h.getByRole('option', { name: '2024' }));
    expect(h.getByText('Jul – Dec 2024')).toBeTruthy();
    expect(earlier.disabled).toBe(true); // the first active day's half-year
    fireEvent.click(h.getByRole('button', { name: 'Later' }));
    expect(h.getByText('Jan – Jun 2025')).toBeTruthy();
    expect(h.getByRole('button', { name: 'Year: 2025' })).toBeTruthy();
    fireEvent.click(h.getByRole('button', { name: 'Today' }));
    expect(h.getByText('Jul – Dec 2026')).toBeTruthy();
    expect(h.getByRole('complementary').textContent).toBe('Today · 7 DecNothing yet today');
    expect(h.queryByRole('button', { name: 'Today' })).toBeNull();
  });

  it('shows the hovered day, then the selected day or today (AC-41)', async () => {
    await setup();
    const col = () => history().getByRole('complementary').textContent;
    expect(col()).toBe('Today · 7 DecNothing yet today');
    const wed = history().getByRole('button', { name: /^Wed 2 Dec/ });
    fireEvent.mouseEnter(wed);
    expect(col()).toBe('Wed 2 DecRest day');
    fireEvent.mouseLeave(wed.closest('[style]')!);
    expect(col()).toBe('Today · 7 DecNothing yet today');
  });

  it('an accept updates today’s cell, the summary and the Problems counts at once (AC-43, BR-15, FR-65)', async () => {
    const { tracker, store } = await setup();
    const id = tracker.plan('2026-12-07')[0]!.problemId;
    await act(() => tracker.toggle(id).then(() => undefined));
    store.clock.advance(25 * MIN);
    await act(() => tracker.accept(id).then(() => undefined));
    await flush();
    const today = history().getByRole('button', { name: /^Mon 7 Dec/ });
    expect(today.getAttribute('aria-label')).toBe('Mon 7 Dec · 1 accepted · 25 min');
    expect(today.getAttribute('data-l')).toBe('2');
    expect(history().getByText('accepted').parentElement!.textContent).toMatch(
      /^1 accepted25 min practised1 active day$/,
    );
    expect(history().getByRole('complementary').textContent).toContain('Solved1');
    const lv = catalog.problem(id).placements[0]!.level;
    fireEvent.click(problems().getByRole('radio', { name: lv }));
    expect(headStat()).toBe(`1 of ${catalog.level(lv).placements.length}`);
    fireEvent.click(history().getByRole('radio', { name: 'Time' }));
    expect(today.getAttribute('data-l')).toBe('1');
  });

  it('has no axe violations', async () => {
    vi.useRealTimers();
    const { ui } = await setup();
    const r = await axe.run(ui.container, { rules: { 'color-contrast': { enabled: false } } });
    expect(r.violations.map((v) => v.id)).toEqual([]);
  });
});
