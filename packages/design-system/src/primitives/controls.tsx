/**
 * Primitives ported from prototype/src/design-system/primitives/controls.tsx (approved components only;
 * components.md A.1). IconSwitch comes from explore/Problems.tsx.
 */
import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { Icon, type IconName } from '../icons/Icon';
import s from './controls.module.css';
import { S, M } from '../strings';

/* ------------------------------------------------------------------ */
/* IconButton                                                          */
/* ------------------------------------------------------------------ */
export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: IconName;
  /** Accessible name; icon buttons have no visible text. */
  label: string;
  size?: 22 | 24 | 26 | 28 | 30 | 32;
  iconSize?: number;
  /** Toggled-on state; sets aria-pressed. */
  on?: boolean;
  tone?: 'acc' | 'ok';
  round?: boolean;
  outline?: boolean;
}

export function IconButton({
  icon,
  label,
  size = 28,
  iconSize = 16,
  on,
  tone = 'acc',
  round,
  outline,
  title,
  style,
  ...rest
}: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={title ?? label}
      className={s.iconButton}
      data-on={on ? 'true' : undefined}
      data-tone={tone}
      data-round={round ? 'true' : undefined}
      data-outline={outline ? 'true' : undefined}
      aria-pressed={on}
      style={{ width: size, height: size, ...style }}
      {...rest}
    >
      <Icon name={icon} size={iconSize} />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Button                                                              */
/* ------------------------------------------------------------------ */
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'text' | 'accent' | 'subtle' | 'outline' | 'danger';
  icon?: IconName;
}

export function Button({ variant = 'subtle', icon, children, ...rest }: ButtonProps) {
  return (
    <button type="button" className={s.button} data-variant={variant} {...rest}>
      {icon && <Icon name={icon} size={16} />}
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* SegmentedControl                                                    */
/* ------------------------------------------------------------------ */
export interface SegmentedProps<T extends string> {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}

/** Roving radios: Arrow keys move the selection, as for native radio groups. */
function radioKeys<T>(values: readonly T[], value: T, onChange: (v: T) => void) {
  return (e: KeyboardEvent<HTMLElement>) => {
    const d =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0;
    if (!d || values.length === 0) return;
    e.preventDefault();
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
    const step = rtl && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') ? -d : d;
    const i = (values.indexOf(value) + step + values.length) % values.length;
    const next = values[i]!;
    onChange(next);
    const group = e.currentTarget;
    requestAnimationFrame(() => group.querySelectorAll<HTMLElement>('[role="radio"]')[i]?.focus());
  };
}

export function SegmentedControl<T extends string>({ options, value, onChange, label }: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={s.segmented}
      onKeyDown={radioKeys(
        options.map((o) => o.value),
        value,
        onChange,
      )}
    >
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value || (i === 0 && !options.some((x) => x.value === value)) ? 0 : -1}
          className={s.segItem}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* IconSwitch: icon-only segmented switch (components.md B.3)          */
/* ------------------------------------------------------------------ */
export interface IconSwitchProps<T extends string> {
  label: string;
  value: T;
  onChange: (v: T) => void;
  /** `added`: marks an item added after the reference screenshots (data-added, hidden in parity runs). */
  items: readonly { value: T; icon: IconName; title: string; added?: string }[];
}

export function IconSwitch<T extends string>({ label, value, onChange, items }: IconSwitchProps<T>) {
  return (
    <span
      className={s.iconSwitch}
      role="radiogroup"
      aria-label={label}
      onKeyDown={radioKeys(
        items.map((it) => it.value),
        value,
        onChange,
      )}
    >
      {items.map((it, i) => (
        <button
          key={it.value}
          type="button"
          role="radio"
          aria-checked={value === it.value}
          tabIndex={value === it.value || (i === 0 && !items.some((x) => x.value === value)) ? 0 : -1}
          aria-label={it.title}
          title={it.title}
          data-added={it.added}
          onClick={() => onChange(it.value)}
        >
          <Icon name={it.icon} size={16} />
        </button>
      ))}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Switch                                                              */
/* ------------------------------------------------------------------ */
export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={s.switch}
      onClick={() => onChange(!checked)}
    >
      <span className={s.knob} />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Stepper                                                             */
/* ------------------------------------------------------------------ */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 99,
  step = 1,
  format,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  format?: (v: number) => string;
  label: string;
}) {
  return (
    <span className={s.stepper} role="group" aria-label={label}>
      <button
        type="button"
        className={s.stepBtn}
        aria-label={M.decrease(label)}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - step))}
      >
        <Icon name="subtract" size={12} />
      </button>
      <span className={s.stepValue} aria-live="polite">
        {format ? format(value) : value}
      </span>
      <button
        type="button"
        className={s.stepBtn}
        aria-label={M.increase(label)}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + step))}
      >
        <Icon name="add" size={12} />
      </button>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Dot: 8 px state dot                                                 */
/* ------------------------------------------------------------------ */
export function Dot({
  color,
  variant = 'solid',
  pulse,
  size = 8,
}: {
  color?: string;
  variant?: 'solid' | 'pending' | 'outline';
  pulse?: boolean;
  size?: number;
}) {
  return (
    <span
      className={s.dot}
      data-variant={variant}
      data-pulse={pulse ? 'true' : undefined}
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        background: variant === 'solid' ? (color ?? 'var(--acc)') : 'transparent',
      }}
    />
  );
}

/** Close a popup on a mouse-down outside `ref`. */
function useOutsideClose(open: boolean, ref: RefObject<HTMLElement | null>, setOpen: (v: false) => void) {
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open, ref, setOpen]);
}

/* ------------------------------------------------------------------ */
/* Select: trigger + listbox menu. Keys: ↑ ↓ move, Enter/Space pick,   */
/* Esc closes; outside click closes.                                   */
/* ------------------------------------------------------------------ */
export interface SelectOption<T extends string> {
  value: T;
  label: string;
  meta?: string;
  disabled?: boolean;
}

export function Select<T extends string>({
  value,
  options,
  onChange,
  label,
  width = 160,
}: {
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (v: T) => void;
  label: string;
  width?: number;
}) {
  const [open, setOpen] = useState(false);
  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const [active, setActive] = useState(selectedIndex);
  const ref = useRef<HTMLSpanElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const cur = options.find((o) => o.value === value);
  useOutsideClose(open, ref, setOpen);
  useEffect(() => {
    if (open)
      listRef.current
        ?.querySelector<HTMLElement>(`[data-idx="${active}"]`)
        ?.scrollIntoView?.({ block: 'nearest' });
  }, [open, active]);
  const openAt = () => {
    setOpen(true);
    setActive(selectedIndex);
  };
  const move = (d: number) => {
    let i = active;
    for (let n = 0; n < options.length; n++) {
      i = (i + d + options.length) % options.length;
      if (!options[i]?.disabled) break;
    }
    setActive(i);
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) openAt();
      else move(e.key === 'ArrowDown' ? 1 : -1);
    } else if ((e.key === 'Enter' || e.key === ' ') && open) {
      e.preventDefault();
      const o = options[active];
      if (o && !o.disabled) {
        onChange(o.value);
        setOpen(false);
      }
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation();
      setOpen(false);
    }
  };
  return (
    <span className={s.selectWrap} ref={ref} style={{ width }}>
      <button
        type="button"
        className={s.selectTrigger}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${cur?.label ?? '—'}`}
        aria-activedescendant={open ? `${label}-opt-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : openAt())}
        onKeyDown={onKey}
      >
        <span className={s.selectValue}>{cur?.label ?? '—'}</span>
        <Icon name="chevronDown12" size={12} />
      </button>
      {open && (
        <div className={s.selectMenu} role="listbox" aria-label={label} ref={listRef}>
          {options.map((o, i) => (
            <button
              key={o.value}
              id={`${label}-opt-${i}`}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={o.value === value}
              data-idx={i}
              data-active={i === active ? 'true' : undefined}
              disabled={o.disabled}
              className={s.selectItem}
              onMouseEnter={() => setActive(i)}
              onClick={() => {
                onChange(o.value);
                setOpen(false);
              }}
            >
              <span className={s.selectCheck}>{o.value === value && <Icon name="check" size={12} />}</span>
              <span className={s.selectLabel}>{o.label}</span>
              {o.meta && <span className={s.selectMeta}>{o.meta}</span>}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* TimeSelect: value "HH:MM" (24 h); popover with hour · minute ·      */
/* AM/PM columns, minutes stepped by `step` (default 5).               */
/* ------------------------------------------------------------------ */
export function parseTime(value: string): { h12: number; m: number; pm: boolean } {
  const [hRaw, mRaw] = value.split(':');
  const h24 = Math.min(23, Math.max(0, Number(hRaw) || 0));
  const m = Math.min(59, Math.max(0, Number(mRaw) || 0));
  return { h12: ((h24 + 11) % 12) + 1, m, pm: h24 >= 12 };
}

export function formatTime12(value: string): string {
  const { h12, m, pm } = parseTime(value);
  return `${h12}:${String(m).padStart(2, '0')} ${pm ? 'PM' : 'AM'}`;
}

export function toTime24(h12: number, m: number, pm: boolean): string {
  return `${String((h12 % 12) + (pm ? 12 : 0)).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function TimeSelect({
  value,
  onChange,
  label,
  step = 5,
  width = 128,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  step?: number;
  width?: number;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const { h12, m, pm } = parseTime(value);
  const text = formatTime12(value);
  useOutsideClose(open, ref, setOpen);
  useEffect(() => {
    if (!open) return;
    const k = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', k);
    // Bring the chosen hour and minute into view.
    const raf = requestAnimationFrame(() =>
      ref.current
        ?.querySelectorAll<HTMLElement>('[aria-selected="true"]')
        .forEach((el) => el.scrollIntoView?.({ block: 'center' })),
    );
    return () => {
      document.removeEventListener('keydown', k);
      cancelAnimationFrame(raf);
    };
  }, [open]);
  const hours = Array.from({ length: 12 }, (_, i) => i + 1);
  const mins = Array.from({ length: Math.ceil(60 / step) }, (_, i) => i * step);
  return (
    <span className={s.selectWrap} ref={ref} style={{ width }}>
      <button
        type="button"
        className={s.selectTrigger}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${label}: ${text}`}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="clock" size={14} color="var(--fg3)" />
        <span className={`${s.selectValue} ds-tabular`}>{text}</span>
        <Icon name="chevronDown12" size={12} />
      </button>
      {open && (
        <div className={s.timeMenu} role="dialog" aria-label={label}>
          <div className={s.timeCol} role="listbox" aria-label={S.hour}>
            {hours.map((hh) => (
              <button
                key={hh}
                type="button"
                role="option"
                aria-selected={hh === h12}
                className={s.timeItem}
                onClick={() => onChange(toTime24(hh, m, pm))}
              >
                {hh}
              </button>
            ))}
          </div>
          <div className={s.timeCol} role="listbox" aria-label={S.minute}>
            {mins.map((mm) => (
              <button
                key={mm}
                type="button"
                role="option"
                aria-selected={mm === m}
                className={s.timeItem}
                onClick={() => onChange(toTime24(h12, mm, pm))}
              >
                {String(mm).padStart(2, '0')}
              </button>
            ))}
          </div>
          <div className={s.timeCol} role="listbox" aria-label={S.amOrPm} data-short="true">
            {[false, true].map((isPm) => (
              <button
                key={String(isPm)}
                type="button"
                role="option"
                aria-selected={isPm === pm}
                className={s.timeItem}
                onClick={() => onChange(toTime24(h12, m, isPm))}
              >
                {isPm ? 'PM' : 'AM'}
              </button>
            ))}
          </div>
        </div>
      )}
    </span>
  );
}
