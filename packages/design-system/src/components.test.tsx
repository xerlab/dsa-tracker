// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  Button,
  Clock,
  Divider,
  Dot,
  Flyout,
  formatTime12,
  Icon,
  IconButton,
  icons,
  IconSwitch,
  KindTag,
  parseTime,
  ProblemTitle,
  SegmentedControl,
  Select,
  SessionTimer,
  SettingRow,
  Stepper,
  Switch,
  Tag,
  TimerRing,
  TimeSelect,
  timerArc,
  toTime24,
  Tooltip,
} from './index';

describe('Icon', () => {
  it('has the 61 Fluent icons of the prototype registry, the v2 additions, and database (H-18)', () => {
    expect(Object.keys(icons)).toHaveLength(62);
    for (const name of ['byTopic', 'byLevel', 'practicing', 'bookBulb'] as const)
      expect(icons[name]).toMatch(/^data:image\/svg\+xml|\.svg$/);
  });

  it('is decorative and takes currentColor', () => {
    const { container } = render(<Icon name="play" />);
    const el = container.firstElementChild as HTMLElement;
    expect(el).toHaveAttribute('aria-hidden', 'true');
    expect(el.style.width).toBe('16px');
    expect(el.style.background).toBe('currentcolor');
  });
});

describe('IconButton', () => {
  it('uses the label as accessible name and tooltip, 28 px by default', () => {
    render(<IconButton icon="settings" label="Settings" />);
    const b = screen.getByRole('button', { name: 'Settings' });
    expect(b).toHaveAttribute('title', 'Settings');
    expect(b.style.width).toBe('28px');
    expect(b).not.toHaveAttribute('aria-pressed');
  });

  it('reports the toggled state and can be disabled', () => {
    const onClick = vi.fn();
    render(<IconButton icon="video" label="Video" on onClick={onClick} disabled />);
    const b = screen.getByRole('button', { name: 'Video' });
    expect(b).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(b);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('Button', () => {
  it('renders the variant and an optional leading icon', () => {
    render(
      <Button variant="accent" icon="trophy">
        Start challenge
      </Button>,
    );
    const b = screen.getByRole('button', { name: 'Start challenge' });
    expect(b).toHaveAttribute('data-variant', 'accent');
    expect(b.querySelector('[data-icon="trophy"]')).not.toBeNull();
  });
});

function SegHarness({ onChange }: { onChange?: (v: string) => void }) {
  const [v, setV] = useState('habit');
  return (
    <SegmentedControl
      label="Settings section"
      value={v}
      onChange={(x) => {
        setV(x);
        onChange?.(x);
      }}
      options={[
        { value: 'habit', label: 'Daily habit' },
        { value: 'session', label: 'Session' },
        { value: 'appearance', label: 'Appearance' },
      ]}
    />
  );
}

describe('SegmentedControl', () => {
  it('is a radiogroup with one checked item and one tab stop', () => {
    render(<SegHarness />);
    expect(screen.getByRole('radiogroup', { name: 'Settings section' })).toBeInTheDocument();
    const radios = screen.getAllByRole('radio');
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false']);
    expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1]);
  });

  it('selects by click and by arrow keys (wrapping)', async () => {
    const onChange = vi.fn();
    render(<SegHarness onChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Session' }));
    expect(screen.getByRole('radio', { name: 'Session' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Session' }), { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith('appearance');
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Appearance' }), { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith('habit');
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Daily habit' }), { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenLastCalledWith('appearance');
  });
});

describe('IconSwitch', () => {
  it('is an icon-only radiogroup with labelled 28 × 24 buttons', async () => {
    const onChange = vi.fn();
    render(
      <IconSwitch
        label="Learning or practicing"
        value="practice"
        onChange={onChange}
        items={[
          { value: 'learn', icon: 'bookBulb', title: 'Learning' },
          { value: 'practice', icon: 'practicing', title: 'Practicing' },
        ]}
      />,
    );
    expect(screen.getByRole('radiogroup', { name: 'Learning or practicing' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Practicing' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Learning' })).toHaveAttribute('title', 'Learning');
    await userEvent.click(screen.getByRole('radio', { name: 'Learning' }));
    expect(onChange).toHaveBeenCalledWith('learn');
  });
});

describe('Switch', () => {
  it('toggles and respects disabled', async () => {
    const onChange = vi.fn();
    const { rerender } = render(<Switch label="Daily habit" checked={false} onChange={onChange} />);
    const sw = screen.getByRole('switch', { name: 'Daily habit' });
    expect(sw).toHaveAttribute('aria-checked', 'false');
    await userEvent.click(sw);
    expect(onChange).toHaveBeenCalledWith(true);
    rerender(<Switch label="Daily habit" checked onChange={onChange} disabled />);
    expect(sw).toHaveAttribute('aria-checked', 'true');
    expect(sw).toBeDisabled();
  });
});

describe('Stepper', () => {
  it('formats the value and disables the buttons at the limits', async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <Stepper
        label="Session length"
        value={90}
        min={30}
        max={90}
        step={15}
        onChange={onChange}
        format={(v) => `${v} min`}
      />,
    );
    expect(screen.getByRole('group', { name: 'Session length' })).toHaveTextContent('90 min');
    expect(screen.getByRole('button', { name: 'Increase Session length' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Decrease Session length' }));
    expect(onChange).toHaveBeenCalledWith(75);
    rerender(<Stepper label="Session length" value={30} min={30} max={90} step={15} onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'Decrease Session length' })).toBeDisabled();
  });
});

describe('Dot', () => {
  it('is decorative; solid takes a colour, pulse is a data flag', () => {
    const { container } = render(<Dot color="var(--live)" pulse />);
    const d = container.firstElementChild as HTMLElement;
    expect(d).toHaveAttribute('aria-hidden', 'true');
    expect(d).toHaveAttribute('data-pulse', 'true');
    expect(d.style.background).toBe('var(--live)');
  });
});

function SelectHarness() {
  const [v, setV] = useState<'any' | 'A' | 'B' | 'C1'>('any');
  return (
    <>
      <Select
        label="Level"
        value={v}
        onChange={setV}
        options={[
          { value: 'any', label: 'Any level' },
          { value: 'A', label: 'A', meta: '11 left' },
          { value: 'B', label: 'B', meta: 'Done', disabled: true },
          { value: 'C1', label: 'C1', meta: '162 left' },
        ]}
      />
      <button type="button">outside</button>
    </>
  );
}

describe('Select', () => {
  it('opens a listbox with the selected option checked and meta on the right', async () => {
    render(<SelectHarness />);
    const trigger = screen.getByRole('button', { name: /^Level:/ });
    expect(trigger).toHaveTextContent('Any level');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const list = screen.getByRole('listbox', { name: 'Level' });
    expect(list).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Any level/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('option', { name: /11 left/ })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Done/ })).toBeDisabled();
  });

  it('moves with the arrow keys, skips disabled options and picks with Enter', () => {
    render(<SelectHarness />);
    const trigger = screen.getByRole('button', { name: /^Level:/ });
    fireEvent.keyDown(trigger, { key: 'ArrowDown' }); // opens on the selected option
    fireEvent.keyDown(trigger, { key: 'ArrowDown' }); // A
    fireEvent.keyDown(trigger, { key: 'ArrowDown' }); // skips B → C1
    expect(screen.getByRole('option', { name: /C1/ })).toHaveAttribute('data-active', 'true');
    fireEvent.keyDown(trigger, { key: 'Enter' });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveTextContent('C1');
  });

  it('closes on Escape and on an outside click without changing the value', async () => {
    render(<SelectHarness />);
    const trigger = screen.getByRole('button', { name: /^Level:/ });
    await userEvent.click(trigger);
    fireEvent.keyDown(trigger, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
    await userEvent.click(trigger);
    await userEvent.click(screen.getByRole('button', { name: 'outside' }));
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveTextContent('Any level');
  });
});

describe('TimeSelect', () => {
  it('converts between 24 h values and the 12 h display', () => {
    expect(parseTime('20:00')).toEqual({ h12: 8, m: 0, pm: true });
    expect(parseTime('00:05')).toEqual({ h12: 12, m: 5, pm: false });
    expect(formatTime12('12:30')).toBe('12:30 PM');
    expect(formatTime12('07:05')).toBe('7:05 AM');
    expect(toTime24(12, 0, false)).toBe('00:00');
    expect(toTime24(12, 15, true)).toBe('12:15');
    expect(toTime24(8, 0, true)).toBe('20:00');
  });

  it('shows hour, minute (step 5) and AM/PM columns with the current value selected', async () => {
    const onChange = vi.fn();
    render(<TimeSelect label="Reminder time" value="20:00" onChange={onChange} />);
    const trigger = screen.getByRole('button', { name: 'Reminder time: 8:00 PM' });
    await userEvent.click(trigger);
    const hour = screen.getByRole('listbox', { name: 'Hour' });
    const minute = screen.getByRole('listbox', { name: 'Minute' });
    expect(hour.querySelectorAll('[role="option"]')).toHaveLength(12);
    expect(minute.querySelectorAll('[role="option"]')).toHaveLength(12);
    expect(hour.querySelector('[aria-selected="true"]')).toHaveTextContent('8');
    await userEvent.click(screen.getByRole('option', { name: 'AM' }));
    expect(onChange).toHaveBeenCalledWith('08:00');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('TimerRing (display="icon")', () => {
  it.each([
    ['ready', 'Start problem — opens it in your browser and starts the timer', 'play'],
    ['running', 'Pause timer, 5 min so far', 'pause'],
    ['paused', 'Resume timer, paused at 5 min', 'play'],
    ['overtime', 'Pause timer, 2 min over target', 'pause'],
    ['lesson', 'Open lesson video', 'lesson'],
  ] as const)('%s: label and the action glyph', (state, label, glyph) => {
    const onActivate = vi.fn();
    render(
      <TimerRing
        state={state}
        elapsed={state === 'overtime' ? 32 * 60 : 300}
        target={1800}
        onActivate={onActivate}
      />,
    );
    const b = screen.getByRole('button', { name: label });
    expect(b.querySelector(`[data-icon="${glyph}"]`)).not.toBeNull();
    expect(b.style.width).toBe('40px');
    fireEvent.click(b);
    expect(onActivate).toHaveBeenCalledOnce();
  });

  it('is not actionable once accepted', () => {
    const onActivate = vi.fn();
    render(<TimerRing state="accepted" elapsed={1380} onActivate={onActivate} />);
    const b = screen.getByRole('button', { name: 'Accepted in 23 min' });
    expect(b).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(b);
    expect(onActivate).not.toHaveBeenCalled();
  });

  it('draws the countdown share left, a full stopwatch arc, and no arc when ready', () => {
    expect(timerArc('running', 450, 1800)).toEqual({ frac: 0.75, color: 'var(--acc)' });
    expect(timerArc('running', 450)).toEqual({ frac: 1, color: 'var(--acc)' });
    expect(timerArc('paused', 900, 1800)).toEqual({ frac: 0.5, color: 'var(--faint)' });
    expect(timerArc('overtime', 2000, 1800).color).toBe('var(--rose)');
    expect(timerArc('ready', 0, 1800).frac).toBe(0);
    const { container } = render(<TimerRing state="ready" elapsed={0} />);
    expect(container.querySelector('[data-arc]')).toBeNull();
  });
});

describe('Clock', () => {
  it('shows m:ss with two dim hundredths digits on the same line', () => {
    const { container } = render(<Clock seconds={2398} hundredths={7} />);
    expect(container.textContent).toBe('39:58.07');
  });

  it('switches to h:mm:ss past an hour and can hide the hundredths', () => {
    const { container } = render(<Clock seconds={3903} hundredths={null} tone="attention" />);
    expect(container.textContent).toBe('1:05:03');
  });
});

describe('ProblemTitle', () => {
  const base = {
    name: 'Vanya and Fence',
    judge: 'Codeforces',
    level: 'A',
    topic: 'Ad hoc',
    cfRating: 800,
    difficulty: 0.5,
  };

  it('orders the subtitle category · CF rating · judge · level', () => {
    const { container } = render(<ProblemTitle {...base} />);
    const sub = container.querySelectorAll('div')[2]!;
    expect(sub.textContent).toBe('Ad hoc·800·Codeforces·A');
    expect(screen.getByText('A')).toHaveAttribute('title', 'Sheet level A · author’s difficulty 0.5/10');
    expect(screen.getByRole('button', { name: 'Vanya and Fence' })).toHaveAttribute(
      'title',
      'Vanya and Fence — open on Codeforces (does not start the timer)',
    );
  });

  it('hides the category in blind mode and says "no category" without one; no rating off Codeforces', () => {
    const { rerender, container } = render(<ProblemTitle {...base} blind />);
    expect(container.textContent).toContain('topic hidden');
    expect(container.textContent).not.toContain('Ad hoc');
    rerender(<ProblemTitle {...base} topic={null} cfRating={null} judge="UVa" difficulty={null} />);
    expect(container.textContent).toContain('no category');
    expect(container.textContent).not.toContain('800');
    expect(screen.getByText('A')).toHaveAttribute('title', 'Sheet level A');
  });
});

describe('Tag, KindTag, SessionTimer', () => {
  it('renders tones and the kind labels from the sheet legend', () => {
    render(
      <>
        <Tag tone="acc" title="Help was used">
          helped
        </Tag>
        <KindTag kind="easier" />
        <KindTag kind={null} />
      </>,
    );
    expect(screen.getByText('helped')).toHaveAttribute('data-tone', 'acc');
    expect(screen.getByText('Easier')).toHaveAttribute('data-tone', 'outline');
  });

  it('shows the session as H:MM:SS with a spoken tooltip', () => {
    const { container } = render(<SessionTimer seconds={3725} running={false} />);
    expect(container.textContent).toBe('1:02:05');
    expect(container.firstElementChild).toHaveAttribute('title', 'Practice session: 1 h 2 min (paused)');
  });
});

describe('accessibility (axe)', () => {
  it('has no violations across the primitives in both themes', async () => {
    for (const theme of ['light', 'dark']) {
      const { container, unmount } = render(
        <div data-theme={theme} className="ds-root">
          <Flyout aria-label="DSA Tracker">
            <SegHarness />
            <IconSwitch
              label="Practise by"
              value="topic"
              onChange={() => {}}
              items={[
                { value: 'topic', icon: 'byTopic', title: 'By topic' },
                { value: 'level', icon: 'byLevel', title: 'By level' },
              ]}
            />
            <Divider />
            <SettingRow label="Daily habit" hint="Days and target">
              <Switch label="Daily habit" checked onChange={() => {}} />
            </SettingRow>
            <SettingRow label="Session length">
              <Stepper label="Session length" value={60} onChange={() => {}} />
            </SettingRow>
            <SelectHarness />
            <TimeSelect label="Reminder time" value="20:00" onChange={() => {}} />
            <Tooltip content="3 of 5 accepted">
              <IconButton icon="target" label="Session" />
            </Tooltip>
            <TimerRing state="ready" elapsed={0} />
            <Clock seconds={1800} hundredths={0} />
            <ProblemTitle
              name="Vanya and Fence"
              judge="Codeforces"
              level="A"
              topic="Ad hoc"
              cfRating={800}
              difficulty={0.5}
            />
            <SessionTimer seconds={60} />
          </Flyout>
        </div>,
      );
      await act(async () => {
        const result = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
        expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual(
          [],
        );
      });
      unmount();
    }
  });
});
