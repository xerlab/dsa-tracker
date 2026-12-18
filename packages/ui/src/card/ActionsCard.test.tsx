// @vitest-environment jsdom
import { catalogFile } from '@dsa/catalog';
import {
  createFakePlatform,
  loadCatalog,
  ManualClock,
  MemoryDomainStore,
  runningMs,
  Tracker,
  type FakePlatform,
  type JudgeAccept,
} from '@dsa/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ActionsCard } from './ActionsCard';
import { useActionsCard } from './useActionsCard';
import { menuItems, watchFirstOf } from './view';

const catalog = loadCatalog(catalogFile);
const TODAY = '2026-12-07';
const MIN = 60_000;

function Harness({
  tracker,
  platform,
  store,
}: {
  tracker: Tracker;
  platform: FakePlatform;
  store: MemoryDomainStore;
}) {
  const { view, flash, handlers, judgeAccept, revise, solveNow } = useActionsCard({
    tracker,
    catalog,
    platform,
    clock: { now: () => store.clock.now() },
  });
  useEffect(() => {
    judgeRef.current = judgeAccept;
    reviseRef.current = revise;
    solveRef.current = solveNow;
  });
  if (!view) return <p>No problems today</p>;
  return <ActionsCard view={view} flash={flash} handlers={handlers} theme="light" onToggleTheme={() => {}} />;
}

/** The controller's Codeforces entry point (H-17), from the last render. */
const judgeRef: { current: ((a: JudgeAccept) => Promise<void>) | null } = { current: null };
/** "Solve now" in the Problems grid (H-25). */
const solveRef: { current: ((problemId: string) => Promise<void>) | null } = { current: null };
/** The Revision tab's entry point (H-19). */
const reviseRef: { current: ((problemId: string) => Promise<void>) | null } = { current: null };

async function setup(prepare?: (s: MemoryDomainStore) => void) {
  const store = new MemoryDomainStore(new ManualClock('2026-12-07T19:00:00.000+02:00'));
  prepare?.(store);
  const tracker = await Tracker.open(store, catalog);
  const platform = createFakePlatform();
  const ui = render(<Harness tracker={tracker} platform={platform} store={store} />);
  const ids = tracker.plan(TODAY).map((p) => p.problemId);
  const names = tracker
    .plan(TODAY)
    .map((p) => catalog.placements.find((x) => x.globalSeq === p.globalSeq)!.name);
  return { store, tracker, platform, ui, ids, names };
}

const flush = () => act(async () => {});
async function click(el: HTMLElement) {
  await act(async () => {
    fireEvent.click(el);
  });
  await flush();
}
/** Moves the backend clock (no timers) and lets the card re-render. */
async function jump(store: MemoryDomainStore, ms: number) {
  store.clock.advance(ms);
  await act(async () => {
    vi.advanceTimersByTime(20);
  });
}
const status = () => screen.getByRole('status').textContent ?? '';
const btn = (name: RegExp | string) => screen.getByRole('button', { name });

beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'requestAnimationFrame',
      'cancelAnimationFrame',
    ],
  });
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  })) as never;
});
afterEach(() => {
  vi.useRealTimers();
});

describe('Actions Card', () => {
  it('AC-15: Ready says "Ready · target 30 min" and shows no phases, no reset', async () => {
    await setup((s) => {
      for (const v of watchFirstOf(catalog, catalog.placements[0]!)) s.watched.add(v.id);
    });
    expect(status()).toBe('Ready · target 30 min');
    expect(
      screen.queryByRole('radiogroup', { name: 'Solving phase' })?.parentElement?.dataset.show,
    ).toBeUndefined();
    expect(screen.queryByRole('button', { name: /^Reset timer/ })).toBeNull(); // hidden while Ready
  });

  it('AC-1: ▶ starts, opens the URL, says "Tracking started", then "Solving" after the window', async () => {
    const { platform, store, names } = await setup();
    await click(btn(/^Start problem/));
    expect(status()).toBe('Tracking started · opening Codeforces…');
    expect(platform.calls.filter((c) => c.method === 'openUrl')).toHaveLength(1);
    await jump(store, 1_700);
    expect(status()).toBe('Solving');
    expect(screen.getByText(names[0]!)).toBeInTheDocument();
  });

  it('AC-2: the ring pauses ("Paused · 5 min so far") and resumes', async () => {
    const { store } = await setup();
    await click(btn(/^Start problem/));
    await jump(store, 5 * MIN);
    await click(btn(/^Pause timer/));
    expect(status()).toBe('Paused · 5 min so far');
    await click(btn(/^Resume/));
    await jump(store, 2_000);
    expect(status()).toBe('Solving');
  });

  it('AC-3/AC-4/EC-8: ✓ flashes, moves on after the 650 ms beat in Ready; Undo returns paused', async () => {
    const { store, tracker, ids, names } = await setup();
    await click(btn(/^Start problem/));
    await jump(store, 12 * MIN);
    await click(btn('Mark accepted'));
    expect(status()).toBe(`${names[0]} accepted · 12 minUndo`);
    expect(btn('Accepted — click to undo')).toHaveAttribute('aria-pressed', 'true');
    await act(async () => {
      vi.advanceTimersByTime(650);
    });
    expect(screen.getByText(names[1]!)).toBeInTheDocument();
    expect(tracker.attemptOf(ids[1]!)).toBeUndefined(); // the next timer is not started (BR-6)
    await click(btn('Undo'));
    expect(screen.getAllByText(names[0]!).length).toBeGreaterThan(0);
    expect(tracker.attemptOf(ids[0]!)!.state.phase).toBe('paused');
    expect(tracker.status.done(ids[0]!)).toBe(false);
  });

  it('H-17: a Codeforces AC for the problem being timed plays the accept beat, with Undo', async () => {
    const { store, tracker, ids, names } = await setup();
    await click(btn(/^Start problem/));
    await jump(store, 9 * MIN);
    await act(async () => {
      await judgeRef.current!({ problemId: ids[0]!, submissionId: 77, submittedAt: store.clock.now().wall });
    });
    expect(status()).toBe(`${names[0]} accepted on Codeforces · 9 minUndo`);
    expect(tracker.attemptOf(ids[0]!)!.state.acceptedVia).toBe('codeforces');
    await act(async () => {
      vi.advanceTimersByTime(650);
    });
    expect(screen.getByText(names[1]!)).toBeInTheDocument();
    await click(btn('Undo'));
    expect(tracker.status.done(ids[0]!)).toBe(false);
  });

  it('H-17: a Codeforces AC for another problem is recorded quietly', async () => {
    const { store, tracker, ids, names } = await setup();
    await click(btn(/^Start problem/));
    await jump(store, MIN);
    await act(async () => {
      await judgeRef.current!({
        problemId: ids[2]!,
        submissionId: 5,
        submittedAt: '2026-12-01T20:00:00.000+02:00',
      });
    });
    expect(tracker.status.firstAccepted(ids[2]!)).toBe('2026-12-01');
    expect(status()).toBe('Solving'); // the card is untouched
    expect(screen.getAllByText(names[0]!).length).toBeGreaterThan(0);
  });

  it('H-19: revising a solved problem defers the running one and shows it in Ready; ▶ starts a revision', async () => {
    const { store, tracker, ids, names } = await setup();
    await click(btn(/^Start problem/));
    await jump(store, 2 * MIN);
    await click(btn('Mark accepted'));
    await act(async () => {
      vi.advanceTimersByTime(700);
    });
    await click(btn(/^Start problem/)); // the second problem
    await jump(store, MIN);
    await act(async () => {
      await reviseRef.current!(ids[0]!);
    });
    await flush();
    expect(tracker.attemptOf(ids[1]!)!.state.phase).toBe('deferred');
    expect(screen.getAllByText(names[0]!).length).toBeGreaterThan(0);
    await click(btn(/^Start problem/));
    const rev = tracker.attemptOf(ids[0]!)!;
    expect(rev.state.revision).toBe(true);
    expect(tracker.ledger.byProblem.get(ids[0]!)!.attempts).toHaveLength(2);
    expect(tracker.status.firstAccepted(ids[0]!)).toBe(TODAY);
  });

  it('H-25: Solve now pauses the planned problem, runs apart from the session, and goes back', async () => {
    const { store, tracker, platform, ids, names } = await setup();
    const p = catalog.placements.find((x) => x.level === 'C1' && !ids.includes(x.problemId) && x.url)!;
    const solve = () =>
      act(async () => {
        await solveRef.current!(p.problemId);
      });
    await click(btn('Next problem')); // the second problem of the plan
    await click(btn(/^Start problem/));
    await jump(store, 5 * MIN);
    const opened = platform.calls.length;
    await solve();
    await flush();
    // Ready on the card: labelled, nothing started or opened; the planned one is paused, not deferred.
    expect(status()).toBe(`${names[1]} paused · 5 min kept`);
    expect(tracker.attemptOf(ids[1]!)!.state.phase).toBe('paused');
    expect(tracker.attemptOf(p.problemId)).toBeUndefined();
    expect(platform.calls.length).toBe(opened);
    expect(screen.getByText('Extra')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Next problem/ })).toBeNull();
    await click(btn(/^Start problem/));
    await jump(store, 10 * MIN);
    expect(screen.getByTitle('Extra practice today: 10 min').textContent).toBe('0:10:00');
    // Back to today and in again: both keep their time.
    await click(btn('Back to today’s plan'));
    expect(tracker.attemptOf(p.problemId)!.state.phase).toBe('paused');
    expect(tracker.sessionRunningMs(store.clock.now())).toBe(5 * MIN);
    expect(btn(/^Resume timer/)).toBeTruthy();
    expect(screen.queryByText('Back to today’s plan')).toBeNull();
    await act(async () => {
      vi.advanceTimersByTime(400); // the slide ends
    });
    await solve();
    await flush();
    await click(btn('Mark accepted'));
    expect(status()).toContain(`${p.name} accepted · 10 min`);
    await act(async () => {
      vi.advanceTimersByTime(650 + 400);
    });
    // Back on the planned problem it left; the daily target is untouched.
    expect(screen.getByLabelText(/^Session: 0 of 3 accepted.*\+1 extra$/)).toBeTruthy();
    expect(btn(/^Resume timer/)).toBeTruthy();
    await click(btn('Undo'));
    expect(tracker.attemptOf(p.problemId)!.state.phase).toBe('paused');
    expect(btn('Back to today’s plan')).toBeTruthy();
  });

  it('H-20: Codeforces verdicts show the latest one with a try trail; the timer keeps running', async () => {
    const { store, tracker, ids } = await setup();
    await click(btn(/^Start problem/));
    await jump(store, 3 * MIN);
    const at = '2026-12-07T19:02:00.000+02:00';
    const v = { judge: 'codeforces', submittedAt: at, submissionId: 1, verdict: 'WRONG_ANSWER', test: 2 };
    await act(async () => {
      await tracker.verdictFromJudge(ids[0]!, v);
      await tracker.verdictFromJudge(ids[0]!, {
        ...v,
        submissionId: 2,
        verdict: 'COMPILATION_ERROR',
        test: null,
      });
      await tracker.verdictFromJudge(ids[0]!, {
        ...v,
        submissionId: 3,
        verdict: 'TIME_LIMIT_EXCEEDED',
        test: 12,
        submittedAt: '2026-12-07T19:03:00.000+02:00',
      });
    });
    await jump(store, 2000); // past the opening beat
    expect(status()).toBe('Time limit exceeded on test 12');
    const trail = screen.getByLabelText(/^19:02 · Wrong answer on test 2/);
    expect(trail.getAttribute('title')).toBe(
      '19:02 · Wrong answer on test 2\n19:02 · Compilation error\n19:03 · Time limit exceeded on test 12',
    );
    expect(trail.children).toHaveLength(3);
    expect(trail.children[1]!.getAttribute('data-compile')).toBe('true');
    expect(trail.children[2]!.getAttribute('data-last')).toBe('true');
    expect(tracker.attemptOf(ids[0]!)!.state.phase).toBe('running');
    await click(btn('Mark accepted'));
    expect(screen.queryByLabelText(/Wrong answer on test 2/)).toBeNull();
  });

  it('G-2: ✓ again on an accepted problem is the same undo', async () => {
    const { store, tracker, ids } = await setup();
    await click(btn(/^Start problem/));
    await jump(store, MIN);
    await click(btn('Mark accepted'));
    await click(btn('Accepted — click to undo'));
    await act(async () => {
      vi.advanceTimersByTime(700);
    });
    expect(tracker.attemptOf(ids[0]!)!.state.phase).toBe('paused');
    expect(tracker.log.at(-1)!.type).toBe('undo');
    expect(status()).toBe('Paused · 1 min so far'); // stayed on the problem: the advance was cancelled
  });

  it('EC-7: accepting the last problem says "last problem today" and does not advance', async () => {
    await setup();
    await click(btn(/^Next problem/));
    await click(btn(/^Next problem/));
    await click(btn('Mark accepted'));
    expect(status()).toBe('Accepted · 0 min · last problem today' + 'Undo');
  });

  it('AC-5/AC-6: › defers an attempt with time (Undo) and skips an untouched one (nothing recorded)', async () => {
    const { store, tracker, ids, names } = await setup();
    await click(btn(/^Next problem/));
    expect(status()).toBe(`Skipped ${names[0]}Undo`);
    expect(tracker.attemptOf(ids[0]!)).toBeUndefined();
    await click(btn(/^Start problem/));
    await jump(store, 3 * MIN);
    await click(btn('Next problem — defers this one, time is kept'));
    expect(status()).toBe(`${names[1]} deferred · 3 min keptUndo`);
    expect(tracker.attemptOf(ids[1]!)!.state.phase).toBe('deferred');
    await click(btn('Undo'));
    expect(tracker.attemptOf(ids[1]!)!.state.phase).toBe('running');
  });

  it('FR-16: a deferred problem says so and ▶ resumes it, reopening the problem', async () => {
    const { store, platform } = await setup();
    await click(btn(/^Start problem/));
    await jump(store, 2 * MIN);
    await click(btn('Next problem — defers this one, time is kept'));
    await act(async () => {
      vi.advanceTimersByTime(6_100);
    });
    await click(btn('Previous problem'));
    expect(status()).toBe('Deferred · 2 min kept · ▶ to resume');
    await click(btn(/^Resume|^Start problem/));
    expect(platform.calls.filter((c) => c.method === 'openUrl')).toHaveLength(2);
  });

  it('AC-7: ↺ resets to Ready and removes the time; Undo restores it', async () => {
    const { store, tracker, ids } = await setup();
    await click(btn(/^Start problem/));
    await jump(store, 40_000);
    await click(btn(/^Reset timer/));
    expect(status()).toBe('Timer reset · 40 s removedUndo');
    expect(tracker.sessionRunningMs(store.clock.now())).toBe(0);
    await click(btn('Undo'));
    expect(runningMs(tracker.attemptOf(ids[0]!)!.state, store.clock.now())).toBe(40_000);
  });

  it('AC-8: past the target the status says "N past target" and the clock has no "+"', async () => {
    const { store, ui } = await setup();
    await click(btn(/^Start problem/));
    await jump(store, 32 * MIN);
    expect(status()).toBe('2 min past target · keep going, or › to defer');
    expect(ui.container.textContent).not.toContain('+');
    expect(ui.container.textContent).toContain('2:00');
  });

  it('BR-7: overtime never ends, fails or defers the attempt by itself', async () => {
    const { store, tracker, ids } = await setup();
    await click(btn(/^Start problem/));
    await jump(store, 80 * MIN);
    expect(status()).toBe('50 min past target · keep going, or › to defer');
    await jump(store, 4 * 60 * MIN); // well past the session's end too
    const a = tracker.attemptOf(ids[0]!)!;
    expect(a.state.phase).toBe('running');
    expect(runningMs(a.state, store.clock.now())).toBe(320 * MIN);
  });

  it('AC-9: a verdict shows with "still solving" and the attempt keeps running', async () => {
    const { store, tracker, ids } = await setup();
    await click(btn(/^Start problem/));
    await jump(store, 2_000);
    await act(async () => {
      await tracker.verdict(ids[0]!, 'Wrong answer on test 4');
    });
    expect(status()).toBe('Wrong answer on test 4 · still solving');
    expect(tracker.attemptOf(ids[0]!)!.state.phase).toBe('running');
  });

  it('AC-10: the video icon opens the video, adds "helped" and offers Undo', async () => {
    const { tracker, platform } = await setup((s) => {
      // Put a problem with a video solution first in today's plan.
      const p = catalog.placements.find((x) => x.videoUrl && !watchFirstOf(catalog, x).length)!;
      s.plans[TODAY] = [{ seq: 0, problemId: p.problemId, globalSeq: p.globalSeq, origin: 'sheet' }];
    });
    await click(btn(/^Start problem/));
    await click(btn('Watch video solution — counts as help'));
    expect(screen.getByText('helped')).toBeInTheDocument();
    expect(status()).toBe('Video opened · counted as helpUndo');
    expect(platform.calls.filter((c) => c.method === 'openUrl')).toHaveLength(2);
    await click(btn('Undo'));
    expect(tracker.attemptOf(tracker.plan(TODAY)[0]!.problemId)!.state.assisted).toBe(false);
  });

  it('AC-11: the title only opens the problem', async () => {
    const { tracker, platform, names } = await setup();
    await click(screen.getByRole('button', { name: names[0]! }));
    expect(platform.calls.filter((c) => c.method === 'openUrl')).toHaveLength(1);
    expect(tracker.log).toHaveLength(0);
  });

  it('AC-12/EC-20: phases show while running and paused; keys 1–4 select; ignored when Ready', async () => {
    const { store, tracker, ids } = await setup();
    await act(async () => {
      fireEvent.keyDown(window, { key: '2' });
    });
    expect(tracker.log).toHaveLength(0);
    await click(btn(/^Start problem/));
    await jump(store, 65_000);
    const group = screen.getByRole('radiogroup', { name: 'Solving phase' });
    expect(group.parentElement).toHaveAttribute('data-show', 'true');
    expect(screen.getByRole('radio', { name: 'Reading, 1:05' })).toHaveAttribute('aria-checked', 'true');
    await act(async () => {
      fireEvent.keyDown(window, { key: '3' });
    });
    await flush();
    expect(screen.getByRole('radio', { name: /^Coding/ })).toHaveAttribute('aria-checked', 'true');
    await click(btn(/^Pause timer/));
    expect(screen.getByRole('radiogroup', { name: 'Solving phase' }).parentElement).toHaveAttribute(
      'data-show',
      'true',
    );
    await click(screen.getByRole('radio', { name: /^Debugging/ }));
    expect(tracker.attemptOf(ids[0]!)!.state.solvePhase).toBe('debug'); // G-1: allowed while paused
  });

  it('AC-13/EC-17: the mode toggle changes the display only and locks after acceptance', async () => {
    const { store, tracker, ids, ui } = await setup();
    await click(btn(/^Start problem/));
    await jump(store, 5 * MIN);
    expect(ui.container.textContent).toContain('25:00');
    await click(btn('Countdown — switch to stopwatch'));
    expect(ui.container.textContent).toContain('5:00');
    expect(runningMs(tracker.attemptOf(ids[0]!)!.state, store.clock.now())).toBe(5 * MIN);
    await click(btn('Mark accepted'));
    expect(btn('Stopwatch — switch to countdown')).toBeDisabled();
  });

  it('AC-20/FR-40–42: watch-first line, mark watched, then the normal status', async () => {
    let videos: readonly { title: string }[] = [];
    const { tracker } = await setup((s) => {
      const p = catalog.placements.find((x) => watchFirstOf(catalog, x).length >= 2)!;
      videos = watchFirstOf(catalog, p);
      s.plans[TODAY] = [{ seq: 0, problemId: p.problemId, globalSeq: p.globalSeq, origin: 'sheet' }];
    });
    expect(screen.getByRole('button', { name: /^Mark “.*” as watched$/ })).toBeInTheDocument();
    for (let i = 0; i < videos.length; i++) {
      await click(screen.getByRole('button', { name: /^Mark “.*” as watched$/ }));
      await act(async () => {
        vi.advanceTimersByTime(600);
      });
      await flush();
    }
    expect(status()).toMatch(/^Ready · target/);
    expect(tracker.plan(TODAY)).toHaveLength(1);
  });

  it('EC-1: when the browser fails, tracking stays started and the status offers "Copy link"', async () => {
    const { platform, tracker, ids } = await setup();
    platform.failOpenUrl = true;
    await click(btn(/^Start problem/));
    expect(tracker.attemptOf(ids[0]!)!.state.phase).toBe('running');
    await click(btn('Copy link'));
    expect(platform.calls.at(-1)!.method).toBe('copyText');
  });

  it('FR-20: the menu shows only the items that apply', async () => {
    const { store } = await setup();
    await click(btn('Problem actions'));
    const labels = () => screen.getAllByRole('menuitem').map((m) => m.textContent);
    const hasLinks = catalog.placements[0]!.resources.length > 0;
    expect(labels()).toEqual([
      ...(hasLinks ? ['Solutions & editorial linksFrom the sheet row'] : []),
      'Copy problem link',
      'Remove from todayStays in the sheet',
    ]);
    fireEvent.keyDown(document, { key: 'Escape' });
    await flush();
    await click(btn(/^Start problem/));
    await jump(store, MIN);
    await click(btn('Problem actions'));
    expect(labels()).toEqual([
      'Defer for laterSame as › on an open attempt',
      'Mark as solved with helpEditorial, hint, friend…',
      ...(hasLinks ? ['Solutions & editorial linksFrom the sheet row'] : []),
      'Copy problem link',
      'Reset this attempt’s time',
      'Remove from todayStays in the sheet',
    ]);
    await click(screen.getByRole('menuitem', { name: /^Mark as solved with help/ }));
    expect(screen.getByText('helped')).toBeInTheDocument();
  });

  it('menuItems: "not accepted" only when accepted; resources only when the row has links', () => {
    const base = {
      phase: 'accepted',
      assisted: false,
      elapsedMs: 1000,
      problem: { url: 'u', resources: [{ label: 'x', url: 'y' }] },
    } as never;
    expect(menuItems(base).map((i) => i.k)).toEqual(['assist', 'resources', 'copy', 'unaccept', 'remove']);
  });

  it('has no axe violations in Ready and while running', async () => {
    const { ui, store } = await setup();
    const run = async () => {
      vi.useRealTimers();
      const r = await axe.run(ui.container, { rules: { 'color-contrast': { enabled: false } } });
      vi.useFakeTimers({
        toFake: [
          'setTimeout',
          'clearTimeout',
          'setInterval',
          'clearInterval',
          'requestAnimationFrame',
          'cancelAnimationFrame',
        ],
      });
      return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`);
    };
    expect(await run()).toEqual([]);
    await click(btn(/^Start problem/));
    await jump(store, 2_000);
    expect(await run()).toEqual([]);
  });
});

describe('watch-first videos belong to the whole problem set (FR-5, FR-40)', () => {
  const at = (code: string) => catalog.placements.find((p) => catalog.problem(p.problemId).code === code)!;
  it('offers C1’s first lesson group on every problem of its set, and nothing before it', () => {
    const titles = (code: string) => watchFirstOf(catalog, at(code)).map((v) => v.title);
    const c1 = [
      'Watch - Thinking - Concretely - Symbolically - Pictorially',
      'Watch - Thinking - Problem Constraints',
      'Watch - Number Theory - Primes',
    ];
    expect(titles('CF371-D2-B')).toEqual(c1); // first problem after the group
    expect(titles('UVA 10168')).toEqual(c1); // later in the same set (the prototype's example)
    expect(titles('CF515-D2-C')).toEqual([]); // C1 starts before its first lesson group
  });
});
