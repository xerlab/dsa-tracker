// @vitest-environment jsdom
import {
  createFakePlatform,
  ManualClock,
  MemoryDomainStore,
  type FakePlatform,
  type UiSettings,
} from '@dsa/core';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App, type Subscribe } from './App';

const flush = () => act(async () => {});
async function mount(store: MemoryDomainStore) {
  const ui = render(<App store={store} platform={createFakePlatform()} />);
  await flush();
  await flush();
  return ui;
}
const ui = (s: MemoryDomainStore) => s.settings.ui as UiSettings | undefined;

afterEach(() => {
  delete document.documentElement.dataset.theme;
});

describe('the flyout with the upper area (P6.1)', () => {
  it('opens expanded, collapses with the chevron and remembers it (FR-50, 260 ms CSS transition)', async () => {
    const store = new MemoryDomainStore(new ManualClock());
    const first = await mount(store);
    const chevron = screen.getByRole('button', { name: 'Collapse history' });
    expect(chevron.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('region', { name: 'Problems' })).toBeTruthy();
    await act(async () => {
      fireEvent.click(chevron);
    });
    expect(
      screen.getByRole('button', { name: 'Show activity & history' }).getAttribute('aria-expanded'),
    ).toBe('false');
    expect(ui(store)?.expanded).toBe(false);
    first.unmount();
    await mount(store);
    expect(screen.getByRole('button', { name: 'Show activity & history' })).toBeTruthy();
  });

  it('keeps the Problems colour on the Problems block only; History and the card stay Sky (FR-59)', async () => {
    const store = new MemoryDomainStore(new ManualClock());
    await mount(store);
    expect(document.documentElement.dataset.pal).toBeUndefined();
    expect(screen.getByRole('region', { name: 'Problems' }).dataset.pal).toBe('teal');
    expect(screen.getByRole('region', { name: 'History' }).closest('[data-pal]')).toBeNull();
    expect(screen.getByRole('region', { name: 'Current problem' }).closest('[data-pal]')).toBeNull();
  });

  it('remembers By topic / By level, the level and Solved / Time across launches', async () => {
    const store = new MemoryDomainStore(new ManualClock());
    const first = await mount(store);
    const problems = within(screen.getByRole('region', { name: 'Problems' }));
    await act(async () => {
      fireEvent.click(problems.getByRole('radio', { name: 'B' }));
    });
    await act(async () => {
      fireEvent.click(problems.getByRole('radio', { name: 'By topic' }));
    });
    await act(async () => {
      fireEvent.click(
        within(screen.getByRole('region', { name: 'History' })).getByRole('radio', { name: 'Time' }),
      );
    });
    expect(ui(store)).toMatchObject({
      problemsMode: 'topic',
      level: 'B',
      historyMetric: 'time',
      expanded: true,
    });
    first.unmount();
    await mount(store);
    expect(screen.getByRole('radio', { name: 'By topic' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('radio', { name: 'Time' }).getAttribute('aria-checked')).toBe('true');
  });
});

const click = (el: Element) =>
  act(async () => {
    fireEvent.click(el);
  });
const card = () => screen.getByRole('region', { name: 'Current problem' });

describe('Settings in the flyout (P7.1, P7.6)', () => {
  it('AC-50: ⚙ opens Settings in place of the card and the upper area; ← returns with the card unchanged', async () => {
    const store = new MemoryDomainStore(new ManualClock());
    await mount(store);
    await click(screen.getByRole('button', { name: 'Next problem' }));
    await act(() => new Promise((r) => setTimeout(r, 400))); // the sequential slide (340 ms)
    const before = card().textContent;
    expect(before).toContain('Anton and Danik'); // the second problem of the plan
    await click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('region', { name: 'Settings' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Current problem' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Problems' })).toBeNull();
    expect(screen.getByRole('radio', { name: 'Daily habit' }).getAttribute('aria-checked')).toBe('true');
    await click(screen.getByRole('button', { name: 'Back to the tray' }));
    expect(screen.queryByRole('region', { name: 'Settings' })).toBeNull();
    expect(card().textContent).toBe(before);
  });

  it("opens from the tray menu's Settings item (open-settings)", async () => {
    const store = new MemoryDomainStore(new ManualClock());
    let fire: (() => void) | undefined;
    const onOpenSettings: Subscribe = (fn) => {
      fire = fn;
      return () => (fire = undefined);
    };
    render(<App store={store} platform={createFakePlatform()} onOpenSettings={onOpenSettings} />);
    await flush();
    await flush();
    await act(async () => fire?.());
    expect(screen.getByRole('region', { name: 'Settings' })).toBeTruthy();
  });

  it('AC-52: a new default length shows on the Ready countdown at once', async () => {
    const store = new MemoryDomainStore(new ManualClock());
    await mount(store);
    expect(card().textContent).toContain('30:00');
    await click(screen.getByRole('button', { name: 'Settings' }));
    await click(screen.getByRole('radio', { name: 'Session' }));
    for (let i = 0; i < 3; i++)
      await click(screen.getByRole('button', { name: 'Increase default length per problem' }));
    await click(screen.getByRole('button', { name: 'Back to the tray' }));
    expect(card().textContent).toContain('45:00');
    expect(store.settings.session).toMatchObject({ problemMin: 45 });
  });

  it('AC-55: the Problems challenge button opens New challenge for its scope, then the challenge itself', async () => {
    const store = new MemoryDomainStore(new ManualClock());
    await mount(store);
    const problems = within(screen.getByRole('region', { name: 'Problems' }));
    await click(
      problems.getByRole('button', { name: /^Start challenge · Graph in A|^Start challenge · Finish level/ }),
    );
    const scope = screen.getByRole('button', { name: /^Level:/ }).textContent;
    expect(screen.getByRole('radio', { name: 'Challenges' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('radio', { name: 'A level' }).getAttribute('aria-checked')).toBe('true');
    expect(scope).toContain('Level C1');
    await click(screen.getByRole('button', { name: 'Start challenge' }));
    expect(screen.getByRole('article', { name: 'Finish level C1' })).toBeTruthy();
    await click(screen.getByRole('button', { name: 'Back to the tray' }));
    const again = within(screen.getByRole('region', { name: 'Problems' })).getByRole('button', {
      name: /^Challenge · Finish level C1/,
    });
    await click(again);
    expect(screen.getByRole('article', { name: 'Finish level C1' })).toBeTruthy();
  });

  it('AC-56: the Problems colour recolours Problems and Settings; History and the card stay Sky', async () => {
    const store = new MemoryDomainStore(new ManualClock());
    await mount(store);
    await click(screen.getByRole('button', { name: 'Settings' }));
    await click(screen.getByRole('radio', { name: 'Appearance' }));
    await click(screen.getByRole('radio', { name: 'amber' }));
    expect(screen.getByRole('region', { name: 'Settings' }).dataset.pal).toBe('amber');
    await click(screen.getByRole('button', { name: 'Back to the tray' }));
    expect(screen.getByRole('region', { name: 'Problems' }).dataset.pal).toBe('amber');
    expect(screen.getByRole('region', { name: 'History' }).closest('[data-pal]')).toBeNull();
    expect(card().closest('[data-pal]')).toBeNull();
    expect(store.settings.appearance).toMatchObject({ palette: 'amber' });
  });

  it('a first Escape closes an open Select or time picker, not the flyout (AC-51)', async () => {
    const store = new MemoryDomainStore(new ManualClock());
    const platform = createFakePlatform() as FakePlatform;
    render(<App store={store} platform={platform} />);
    await flush();
    await flush();
    await click(screen.getByRole('button', { name: 'Settings' }));
    await click(screen.getByRole('button', { name: /^Start time/ }));
    await act(async () => {
      fireEvent.keyDown(document, { key: 'Escape' });
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(platform.calls.filter((c) => c.method === 'flyout.hide')).toHaveLength(0);
    await act(async () => {
      fireEvent.keyDown(document, { key: 'Escape' });
    });
    expect(platform.calls.filter((c) => c.method === 'flyout.hide')).toHaveLength(1);
  });
});

describe('the habit reminder (P8.2)', () => {
  it('sends the habit to the shell at launch and after every change (FR-81)', async () => {
    const store = new MemoryDomainStore(new ManualClock());
    const platform = createFakePlatform() as FakePlatform;
    render(<App store={store} platform={platform} />);
    await flush();
    await flush();
    const sent = () => platform.calls.filter((c) => c.method === 'scheduleHabit').map((c) => c.args[0]);
    expect(sent()).toEqual([
      {
        on: true,
        time: '07:00', // Q-6
        minutes: 60,
        days: [true, true, true, true, true, true, false],
        remind: '10',
        autoStart: true,
      },
    ]);
    await click(screen.getByRole('button', { name: 'Settings' }));
    await click(screen.getByRole('radio', { name: '5 min' }));
    expect(sent().at(-1)).toMatchObject({ remind: '5' });
    await click(screen.getByRole('switch', { name: 'Daily practice habit' }));
    expect(sent().at(-1)).toMatchObject({ on: false, remind: '5' });
  });
});
