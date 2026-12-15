// @vitest-environment jsdom
/**
 * Settings (P7.2…P7.6): AC-51, AC-53, AC-54, EC-14, EC-16, the habit summary, the session options and
 * immediate persistence (FR-70), over a real Tracker on the in-memory store.
 */
import { catalogFile } from '@dsa/catalog';
import { addDays, loadCatalog, ManualClock, MemoryDomainStore, Tracker, type Challenge } from '@dsa/core';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import axe from 'axe-core';
import { useSyncExternalStore } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { challengeTopics, habitSummary, newChallengePreview, challengeData } from './settingsData';
import { SettingsView } from './SettingsView';
import type { SyncStatus } from '../sync/useCodeforcesSync';
import { useSettings } from './useSettings';

const catalog = loadCatalog(catalogFile);
const TODAY = '2026-12-07';
const labels = new Map(catalog.topics.map((t) => [t.id, t.label]));
const topicLabel = (id: string) => labels.get(id) ?? id;

function Harness({ tracker, clock, open }: { tracker: Tracker; clock: ManualClock; open?: Challenge }) {
  useSyncExternalStore(
    (fn) => tracker.subscribe(fn),
    () => tracker.version,
  );
  const props = useSettings({ tracker, catalog, clock, topicLabel });
  let n = 0;
  return <SettingsView {...props} openChallenge={open} onClose={() => {}} newId={() => `new-${++n}`} />;
}

const flush = () => act(async () => {});
async function setup(configure?: (t: Tracker, clock: ManualClock) => Promise<unknown>, open?: Challenge) {
  const clock = new ManualClock(`${TODAY}T19:42:00.000+02:00`);
  const store = new MemoryDomainStore(clock);
  const tracker = await Tracker.open(store, catalog);
  await configure?.(tracker, clock);
  const ui = render(<Harness tracker={tracker} clock={clock} {...(open ? { open } : {})} />);
  await flush();
  return { ui, store, tracker, clock };
}
const click = (el: Element) =>
  act(async () => {
    fireEvent.click(el);
  });
const tab = (name: string) => click(screen.getByRole('radio', { name }));

afterEach(cleanup);

describe('Daily habit (FR-71)', () => {
  it('shows the defaults and the summary line; changes persist at once (FR-70)', async () => {
    const { store } = await setup();
    expect(screen.getByRole('switch', { name: 'Daily practice habit' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(document.body.textContent).toContain('Every Sat, Sun, Mon, Tue, Wed, Thu at 7:00 AM for 1 h.');
    await click(screen.getByRole('button', { name: 'Increase habit length' }));
    expect(store.settings.habit).toMatchObject({ minutes: 75 });
    await click(
      within(screen.getByRole('group', { name: 'Practice days' })).getByRole('button', { name: 'Fr' }),
    );
    expect(document.body.textContent).toContain('Every every day at 7:00 AM for 1 h 15 min.');
    await click(screen.getByRole('switch', { name: 'Daily practice habit' }));
    expect(document.body.textContent).toContain('Habit is off.');
    expect(store.settings.habit).toMatchObject({ on: false, minutes: 75 });
  });

  it('AC-51: the time picker has hour, minute (5-min steps) and AM/PM; 30 sets 7:30 AM (Q-6 default 7:00 AM); Esc and outside clicks close it', async () => {
    const { store } = await setup();
    await click(screen.getByRole('button', { name: 'Start time: 7:00 AM' }));
    const dlg = screen.getByRole('dialog', { name: 'Start time' });
    const minutes = within(within(dlg).getByRole('listbox', { name: 'Minute' })).getAllByRole('option');
    expect(minutes.map((o) => o.textContent)).toEqual([
      '00',
      '05',
      '10',
      '15',
      '20',
      '25',
      '30',
      '35',
      '40',
      '45',
      '50',
      '55',
    ]);
    expect(within(dlg).getByRole('listbox', { name: 'AM or PM' })).toBeTruthy();
    await click(within(dlg).getByRole('option', { name: '30' }));
    expect(screen.getByRole('button', { name: 'Start time: 7:30 AM' })).toBeTruthy();
    expect(store.settings.habit).toMatchObject({ time: '07:30' });
    await act(async () => {
      fireEvent.keyDown(document, { key: 'Escape' });
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    await click(screen.getByRole('button', { name: 'Start time: 7:30 AM' }));
    await act(async () => {
      fireEvent.mouseDown(document.body);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Q-5: "Open DSA Tracker when I sign in" sits under the habit and is not dimmed with it', async () => {
    const changes: boolean[] = [];
    const clock = new ManualClock(`${TODAY}T19:42:00.000+02:00`);
    const tracker = await Tracker.open(new MemoryDomainStore(clock), catalog);
    function WithSignIn() {
      const props = useSettings({ tracker, catalog, clock, topicLabel });
      return (
        <SettingsView
          {...props}
          onClose={() => {}}
          signIn={{ on: false, onChange: (on) => changes.push(on) }}
        />
      );
    }
    render(<WithSignIn />);
    await flush();
    const sw = screen.getByRole('switch', { name: 'Open DSA Tracker when I sign in' });
    expect(sw.getAttribute('aria-checked')).toBe('false'); // G-6: off by default
    expect(sw.closest('[data-off]')).toBeNull(); // not dimmed with the habit
    await click(sw);
    expect(changes).toEqual([true]);
  });

  it('Q-5: the row is hidden when the platform cannot tell', async () => {
    await setup();
    expect(screen.queryByRole('switch', { name: 'Open DSA Tracker when I sign in' })).toBeNull();
  });

  it('formats the summary for any set of days', () => {
    const h = {
      on: true,
      time: '07:05',
      minutes: 45,
      days: [false, true, false, false, false, false, true],
      remind: 'off',
      autoStart: false,
    } as const;
    expect(habitSummary({ ...h, days: [...h.days] })).toEqual({
      days: 'Sun, Fri',
      time: '7:05 AM',
      length: '45 min',
    });
  });
});

describe('Session and problem timer (FR-72, FR-73)', () => {
  it('switches between a time, a count and open-ended, with the right hint and control', async () => {
    const { store } = await setup();
    await tab('Session');
    expect(screen.getByRole('group', { name: 'session length' }).textContent).toContain('1 h 30 min');
    expect(document.body.textContent).toContain('The ring at the bottom right fills with time');
    await click(screen.getByRole('radio', { name: 'After N problems' }));
    expect(screen.getByRole('group', { name: 'problems per session' }).textContent).toContain('3');
    await click(screen.getByRole('radio', { name: 'Open' }));
    expect(screen.queryByRole('group', { name: 'problems per session' })).toBeNull();
    expect(document.body.textContent).toContain('You stop when you like');
    await click(screen.getByRole('radio', { name: 'Keep going quietly' }));
    expect(store.settings.session).toMatchObject({ ends: 'open', onEnd: 'quiet' });
  });

  it('sets the default length in 5-min steps (5–180), adjust by difficulty and the default clock', async () => {
    const { store } = await setup();
    await tab('Session');
    const len = screen.getByRole('group', { name: 'default length per problem' });
    expect(len.textContent).toContain('30 min');
    await click(within(len).getByRole('button', { name: 'Increase default length per problem' }));
    expect(len.textContent).toContain('35 min');
    await click(screen.getByRole('switch', { name: 'Adjust the length by difficulty' }));
    await click(screen.getByRole('radio', { name: 'Time spent' }));
    expect(store.settings.session).toMatchObject({ problemMin: 35, sheetPacing: true, clock: 'stopwatch' });
  });
});

/** C1 problems accepted on given days (as first acceptances). */
async function acceptOn(t: Tracker, clock: ManualClock, items: [string, string][]) {
  for (const [date, id] of items) {
    clock.advance(Date.parse(`${date}T12:00:00.000+02:00`) - Date.parse(clock.now().wall));
    await t.toggle(id);
    clock.advance(20 * 60_000);
    await t.accept(id);
  }
  clock.advance(Date.parse(`${TODAY}T19:42:00.000+02:00`) - Date.parse(clock.now().wall));
}

const levelA: Challenge = {
  id: 'a',
  kind: 'level',
  level: 'A',
  topic: null,
  start: addDays(TODAY, -10),
  due: addDays(TODAY, 20),
};
const dpC1: Challenge = {
  id: 'dp',
  kind: 'topicLevel',
  level: 'C1',
  topic: 'dp',
  start: TODAY,
  due: addDays(TODAY, 30),
};

describe('Challenges (FR-74, AC-53)', () => {
  it('lists each challenge with its ring and %, a rose dot when behind, and shows the detail', async () => {
    const aIds = catalog.placements.filter((p) => p.level === 'A').map((p) => p.problemId);
    await setup(async (t, clock) => {
      await acceptOn(t, clock, [
        [addDays(TODAY, -1), aIds[0]!],
        [TODAY, aIds[1]!],
      ]);
      await t.saveChallenge(levelA);
      await t.saveChallenge(dpC1);
    });
    await tab('Challenges');
    const list = within(screen.getByRole('navigation', { name: 'Challenges' }));
    const a = list.getByRole('button', { name: /Finish level A/ });
    const n = new Set(aIds).size;
    expect(a.getAttribute('title')).toBe(`Finish level A · 2 of ${n}`);
    expect(a.textContent).toContain(`${Math.round((2 / n) * 100)}%`);
    expect(a.querySelector('[title^="Behind by"]')).not.toBeNull(); // 10 of 30 days gone, 2 done
    const dp = list.getByRole('button', { name: /DP in C1/ });
    expect(dp.textContent).toContain('0%');
    expect(dp.querySelector('[title^="Behind by"]')).toBeNull(); // starts today: nothing expected yet
    expect(a.getAttribute('aria-current')).toBe('true'); // the first one opens
    const detail = within(screen.getByRole('article', { name: 'Finish level A' }));
    expect(detail.getByText(`2 of ${n} · ${n - 2} left`)).toBeTruthy();
    expect(detail.getByText('Due Sun 27 Dec · 20 days left')).toBeTruthy();
    expect(detail.getByText(/^Behind by \d+$/)).toBeTruthy();
    expect(detail.getByText('Today').nextElementSibling?.textContent).toMatch(/^1 (of \d+|solved)$/);
    expect(detail.getByText('Sessions').nextElementSibling?.textContent).toBe('2');
    expect(detail.getByText('Time').nextElementSibling?.textContent).toBe('40 min');
    const cells = screen.getByText('Last 14 days').nextElementSibling!.children;
    expect(cells).toHaveLength(14);
    expect(cells[13]!.getAttribute('data-today')).toBe('true');
    expect(cells[13]!.getAttribute('title')).toBe('Mon 7 Dec · 1 solved · 20 min');
    expect(cells[0]!.getAttribute('data-before')).toBe('true'); // 13 days ago, before the start
    await click(dp);
    expect(screen.getByRole('article', { name: 'DP in C1' })).toBeTruthy();
  });

  it('an overdue challenge says so, has no daily target, and extends from today (EC-15)', async () => {
    const late: Challenge = { ...levelA, start: addDays(TODAY, -40), due: addDays(TODAY, -3) };
    const { store } = await setup(async (t) => {
      await t.saveChallenge(late);
    });
    await tab('Challenges');
    const list = within(screen.getByRole('navigation', { name: 'Challenges' }));
    expect(
      list.getByRole('button', { name: /Finish level A/ }).querySelector('[title="Overdue by 3 days"]'),
    ).not.toBeNull();
    const detail = within(screen.getByRole('article', { name: 'Finish level A' }));
    expect(detail.getByText('Overdue by 3 days')).toBeTruthy();
    expect(detail.getByText('Was due Fri 4 Dec')).toBeTruthy();
    expect(detail.getByText('Daily target').nextElementSibling?.textContent).toBe('—');
    await click(detail.getByRole('button', { name: 'Extend Finish level A by 2 weeks' }));
    expect(store.challenges).toEqual([{ ...late, due: addDays(TODAY, 14) }]);
    const after = within(screen.getByRole('article', { name: 'Finish level A' }));
    expect(after.getByText('Due Mon 21 Dec · 14 days left')).toBeTruthy();
    expect(after.queryByRole('group', { name: 'Extend by' })).toBeNull();
    expect(after.queryByText(/^Overdue/)).toBeNull();
  });

  it('a challenge due today is not overdue and cannot be extended yet (EC-15)', async () => {
    await setup(async (t) => {
      await t.saveChallenge({ ...levelA, due: TODAY });
    });
    await tab('Challenges');
    const detail = within(screen.getByRole('article', { name: 'Finish level A' }));
    expect(detail.getByText('Due Mon 7 Dec · 0 days left')).toBeTruthy();
    expect(detail.queryByRole('group', { name: 'Extend by' })).toBeNull();
  });

  it('deletes: the next challenge opens, then New challenge after the last one (EC-16)', async () => {
    const { store } = await setup(async (t) => {
      await t.saveChallenge(levelA);
      await t.saveChallenge(dpC1);
    });
    await tab('Challenges');
    await click(screen.getByRole('button', { name: 'Remove challenge Finish level A' }));
    expect(store.challenges.map((c) => c.id)).toEqual(['dp']);
    expect(screen.getByRole('article', { name: 'DP in C1' })).toBeTruthy();
    await click(screen.getByRole('button', { name: 'Remove challenge DP in C1' }));
    expect(store.challenges).toEqual([]);
    expect(screen.getByText('New challenge', { selector: 'div' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull(); // nothing to go back to
  });
});

describe('New challenge (FR-75, AC-54, EC-14)', () => {
  it('Selects show "N left" and disable topics with none in the level; the preview computes the pace', async () => {
    await setup();
    await tab('Challenges');
    expect(screen.getByRole('group', { name: 'Finish within' }).textContent).toContain('Due Mon 4 Jan');
    await click(screen.getByRole('button', { name: /^Topic:/ }));
    const opts = within(screen.getByRole('listbox', { name: 'Topic' })).getAllByRole('option');
    const dpLeft = new Set(
      catalog.placements
        .filter((p) => p.level === 'C1' && catalog.problem(p.problemId).family === 'dp')
        .map((p) => p.problemId),
    ).size;
    const dp = opts.find((o) => o.textContent?.startsWith('DP'))!;
    expect(dp.textContent).toBe(`DP${dpLeft} left`);
    expect(opts[0]!.textContent).toMatch(/^Graph\d+ left$/); // the design's order
    const empty = opts.filter((o) => o.textContent?.endsWith('none'));
    expect(empty.length).toBeGreaterThan(0);
    for (const o of empty) expect((o as HTMLButtonElement).disabled).toBe(true);
    await click(dp);
    // 18 left over 4 weeks of 6 practice days = 24 days → under 1 a day → about 5 a week
    expect(document.body.textContent).toContain(
      `DP in C1: ${dpLeft} of ${dpLeft} left. On your 6 practice days a week that’s about ${Math.max(1, Math.round((dpLeft / 24) * 6))} a week.`,
    );
    await click(screen.getByRole('radio', { name: '1 week' }));
    expect(document.body.textContent).toContain(`that’s about ${Math.ceil(dpLeft / 6)} a day.`);
  });

  it('Start creates the challenge (start today, due from the preset) and selects it', async () => {
    const { store } = await setup();
    await tab('Challenges');
    await click(screen.getByRole('radio', { name: 'A level' }));
    expect(screen.queryByRole('button', { name: /^Topic:/ })).toBeNull();
    await click(screen.getByRole('radio', { name: '3 months' }));
    await click(screen.getByRole('button', { name: 'Start challenge' }));
    expect(store.challenges).toEqual([
      { id: 'new-1', kind: 'level', level: 'C1', topic: null, start: TODAY, due: addDays(TODAY, 84) },
    ]);
    expect(screen.getByRole('article', { name: 'Finish level C1' })).toBeTruthy();
    expect(
      within(screen.getByRole('navigation', { name: 'Challenges' }))
        .getByRole('button', { name: /Finish level C1/ })
        .getAttribute('aria-current'),
    ).toBe('true');
  });

  it('EC-14: an empty or finished scope disables Start and the preview says why', () => {
    const tracker = { status: { done: () => false, firstAccepted: () => null } };
    const data = challengeData({
      catalog,
      status: tracker.status as never,
      days: new Map(),
      today: TODAY,
      topicLabel,
      topics: challengeTopics(catalog),
    });
    expect(
      newChallengePreview(data, { kind: 'topicLevel', level: 'A', topic: 'segment tree' }, '4', 6),
    ).toEqual({
      kind: 'empty',
      topic: 'Segment tree',
      level: 'A',
    });
    const all = { ...data, scope: () => ({ n: 7, left: 0 }) };
    expect(newChallengePreview(all, { kind: 'level', level: 'A', topic: null }, '4', 6)).toEqual({
      kind: 'complete',
      n: 7,
    });
  });

  it('shows the empty-scope explanation and a disabled Start in the form (EC-14)', async () => {
    await setup(undefined, {
      id: 'x',
      kind: 'topicLevel',
      level: 'A',
      topic: 'segment tree',
      start: TODAY,
      due: TODAY,
    });
    expect(document.body.textContent).toContain(
      'The sheet has no Segment tree problems in A. Pick another level or topic.',
    );
    expect((screen.getByRole('button', { name: 'Start challenge' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it('AC-55: opened with a scope, it pre-fills the form, or opens that challenge if it exists', async () => {
    await setup(undefined, { id: '', kind: 'topicLevel', level: 'B', topic: 'math', start: '', due: '' });
    expect(screen.getByRole('radio', { name: 'Challenges' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('button', { name: /^Level:/ }).textContent).toContain('Level B');
    expect(screen.getByRole('button', { name: /^Topic:/ }).textContent).toContain('Math');
    cleanup();
    await setup(async (t) => t.saveChallenge(dpC1), { ...dpC1, id: '' });
    expect(screen.getByRole('article', { name: 'DP in C1' })).toBeTruthy();
  });
});

describe('Appearance (FR-76)', () => {
  it('sets the theme and the Problems colour (Teal first, the default)', async () => {
    const { store } = await setup();
    await tab('Appearance');
    const sw = within(screen.getByRole('radiogroup', { name: 'Problems colour' })).getAllByRole('radio');
    expect(sw.map((b) => b.getAttribute('aria-label'))).toEqual(['teal', 'green', 'indigo', 'amber', 'sky']);
    expect(sw[0]!.getAttribute('aria-checked')).toBe('true');
    await click(sw[2]!);
    await click(screen.getByRole('radio', { name: 'Dark' }));
    expect(store.settings.appearance).toEqual({ theme: 'dark', palette: 'indigo' });
    expect(screen.getByRole('region', { name: 'Settings' }).dataset.pal).toBe('indigo');
  });
});

describe('Settings accessibility', () => {
  it.each(['Daily habit', 'Session', 'Challenges', 'Appearance'])(
    '%s has no axe violations',
    async (name) => {
      const { ui } = await setup(async (t) => t.saveChallenge(levelA));
      await tab(name);
      const r = await axe.run(ui.container, { rules: { 'color-contrast': { enabled: false } } });
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
    },
  );
});

describe('Your data (Q-9)', () => {
  const view = (recovery: Parameters<typeof SettingsView>[0]['recovery']) => {
    const clock = new ManualClock(`${TODAY}T19:42:00.000+02:00`);
    return Tracker.open(new MemoryDomainStore(clock), catalog).then((tracker) => {
      function WithRecovery() {
        const props = useSettings({ tracker, catalog, clock, topicLabel });
        return <SettingsView {...props} onClose={() => {}} recovery={recovery} />;
      }
      render(<WithRecovery />);
    });
  };

  it('shows the last restore under Appearance, with the kept file', async () => {
    await view({
      on: '2026-12-15',
      backup: '2026-12-14',
      kept: 'dsa-tracker.corrupt-20261215-071500.sqlite3',
    });
    await flush();
    await tab('Appearance');
    expect(document.body.textContent).toContain(
      'On Tue 15 Dec the data file could not be read, so the backup of Mon 14 Dec was restored.',
    );
    expect(document.body.textContent).toContain('dsa-tracker.corrupt-20261215-071500.sqlite3');
  });

  it('says when no backup worked, and shows nothing without a recovery', async () => {
    await view({ on: '2026-12-15', backup: null, kept: 'k.sqlite3' });
    await flush();
    await tab('Appearance');
    expect(document.body.textContent).toContain('no backup worked, so the app started empty');
    cleanup();
    await view(null);
    await flush();
    await tab('Appearance');
    expect(screen.queryByText('Your data')).toBeNull();
  });
});

describe('Your data: backup, restore and CSV (H-18)', () => {
  const backup = (attempts: number) =>
    JSON.stringify({
      format: 'dsa-tracker-backup',
      version: 1,
      schemaVersion: 2,
      appVersion: '0.1.6',
      exportedAt: '2026-12-14T21:05:00.000+02:00',
      tables: { attempt: Array.from({ length: attempts }, (_, i) => ({ id: `a${i}` })) },
    });
  async function open(restoreError: string | null = null) {
    const calls: string[] = [];
    const actions = {
      exportBackup: async () => {
        calls.push('backup');
        return { ok: true as const, value: 'C:\\Users\\me\\Downloads\\dsa-tracker-backup-2026-12-15.json' };
      },
      exportCsv: async () => {
        calls.push('csv');
        return { ok: true as const, value: 'C:\\Users\\me\\Downloads\\dsa-tracker-progress-2026-12-15.csv' };
      },
      restore: async (text: string) => {
        calls.push(`restore:${text.length}`);
        return restoreError
          ? { ok: false as const, error: restoreError }
          : {
              ok: true as const,
              value: { attempts: 3, events: 9, exportedAt: '2026-12-14T21:05:00.000+02:00' },
            };
      },
    };
    const clock = new ManualClock(`${TODAY}T19:42:00.000+02:00`);
    const tracker = await Tracker.open(new MemoryDomainStore(clock), catalog);
    function WithData() {
      const props = useSettings({ tracker, catalog, clock, topicLabel });
      return <SettingsView {...props} onClose={() => {}} yourData={actions} />;
    }
    render(<WithData />);
    await flush();
    await tab('Appearance');
    return calls;
  }
  const choose = (text: string, name = 'b.json') =>
    act(async () => {
      fireEvent.change(screen.getByLabelText('Restore from a backup', { selector: 'input' }), {
        target: { files: [new File([text], name, { type: 'application/json' })] },
      });
      await new Promise((r) => setTimeout(r, 0));
    });

  it('exports the backup and the CSV and says where they went', async () => {
    const calls = await open();
    await click(screen.getByRole('button', { name: 'Export backup' }));
    expect(screen.getByRole('status').textContent).toBe(
      'Saved to C:\\Users\\me\\Downloads\\dsa-tracker-backup-2026-12-15.json',
    );
    await click(screen.getByRole('button', { name: 'Export CSV' }));
    expect(screen.getByRole('status').textContent).toContain('dsa-tracker-progress-2026-12-15.csv');
    expect(calls).toEqual(['backup', 'csv']);
  });

  it('asks in place before a restore, and Cancel changes nothing', async () => {
    const calls = await open();
    await choose(backup(3));
    const q = within(screen.getByRole('group', { name: 'Restore from a backup' }));
    expect(q.getByText('Replace all progress here with the backup of Mon 14 Dec (3 attempts)?')).toBeTruthy();
    await click(q.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('group', { name: 'Restore from a backup' })).toBeNull();
    expect(calls).toEqual([]);
    await choose(backup(1));
    await click(screen.getByRole('button', { name: 'Replace' }));
    expect(calls).toEqual([`restore:${backup(1).length}`]);
    expect(screen.getByRole('status').textContent).toBe('Restored the backup of Mon 14 Dec.');
  });

  it('refuses a file that is not a backup, and shows a failed restore', async () => {
    const calls = await open('This backup was made by a newer version of DSA Tracker.');
    await choose('{"hello": 1}');
    expect(screen.getByRole('status').textContent).toBe('This file is not a DSA Tracker backup.');
    expect(screen.queryByRole('button', { name: 'Replace' })).toBeNull();
    await choose('not json at all');
    expect(screen.getByRole('status').textContent).toBe('This file is not a DSA Tracker backup.');
    await choose(backup(2));
    await click(screen.getByRole('button', { name: 'Replace' }));
    expect(screen.getByRole('status').textContent).toBe(
      'This backup was made by a newer version of DSA Tracker.',
    );
    expect(calls).toHaveLength(1);
  });

  it('has no axe violations with the restore question open', async () => {
    await open();
    await choose(backup(2));
    const res = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } });
    expect(res.violations.map((v) => v.id)).toEqual([]);
  });
});

describe('Codeforces (H-17)', () => {
  const NOW = Date.parse('2026-12-07T19:42:00+02:00');
  async function open(init: { handle: string; on: boolean }, status: Partial<SyncStatus> = {}) {
    const changes: [string, boolean][] = [];
    let synced = 0;
    const clock = new ManualClock(`${TODAY}T19:42:00.000+02:00`);
    const tracker = await Tracker.open(new MemoryDomainStore(clock), catalog);
    function WithCf() {
      const props = useSettings({ tracker, catalog, clock, topicLabel });
      return (
        <SettingsView
          {...props}
          onClose={() => {}}
          codeforces={{
            ...init,
            status: { state: 'off', at: null, added: 0, error: null, ...status },
            onChange: (h, on) => changes.push([h, on]),
            onSyncNow: () => synced++,
            now: () => NOW,
          }}
        />
      );
    }
    render(<WithCf />);
    await flush();
    await tab('Session');
    return { changes, synced: () => synced };
  }

  it('saves the handle on Enter or when the field is left, and switches sync on', async () => {
    const { changes } = await open({ handle: '', on: false });
    const field = screen.getByRole('textbox', { name: 'Your Codeforces handle' });
    await act(async () => {
      fireEvent.change(field, { target: { value: '  tourist ' } });
      fireEvent.keyDown(field, { key: 'Enter' });
    });
    expect(changes).toEqual([['tourist', false]]);
    await click(screen.getByRole('switch', { name: 'Sync accepted solutions from Codeforces' }));
    expect(changes.at(-1)).toEqual(['tourist', true]);
    expect(screen.queryByRole('button', { name: 'Sync now' })).toBeNull(); // only once it is on
  });

  it('shows when it last synced and what it found, or the error, and syncs on request', async () => {
    const a = await open({ handle: 'tourist', on: true }, { state: 'ok', at: NOW - 5 * 60_000, added: 2 });
    expect(screen.getByRole('status').textContent).toBe('Synced 5 min ago · 2 problems accepted');
    await click(screen.getByRole('button', { name: 'Sync now' }));
    expect(a.synced()).toBe(1);
    cleanup();
    await open(
      { handle: 'tourist', on: true },
      { state: 'error', at: NOW, error: 'handle: User with handle tourist not found' },
    );
    const st = screen.getByRole('status');
    expect(st.textContent).toBe('handle: User with handle tourist not found');
    expect(st.getAttribute('data-tone')).toBe('rose');
  });
});
