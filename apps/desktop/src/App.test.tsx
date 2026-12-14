// @vitest-environment jsdom
import { createFakePlatform, ManualClock, MemoryDomainStore, type UiSettings } from '@dsa/core';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from './App';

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
