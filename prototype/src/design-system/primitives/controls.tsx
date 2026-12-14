import { useEffect, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';
import { Icon, type IconName } from '../icons/Icon';
import s from './controls.module.css';

/* ------------------------------------------------------------------ */
/* IconButton                                                          */
/* ------------------------------------------------------------------ */
export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: IconName;
  /** Accessible name — required, icon buttons have no visible text. */
  label: string;
  size?: 22 | 24 | 26 | 28 | 30 | 32;
  iconSize?: number;
  /** Toggled-on state (e.g. Mawaqeet bell on). */
  on?: boolean;
  tone?: 'acc' | 'ok';
  round?: boolean;
  outline?: boolean;
}

export function IconButton({ icon, label, size = 28, iconSize = 16, on, tone = 'acc', round, outline, title, ...rest }: IconButtonProps) {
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
      aria-pressed={on === undefined ? undefined : on}
      style={{ width: size, height: size }}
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
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}

export function SegmentedControl<T extends string>({ options, value, onChange, label }: SegmentedProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className={s.segmented}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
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
/* Switch                                                              */
/* ------------------------------------------------------------------ */
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} className={s.switch} onClick={() => onChange(!checked)}>
      <span className={s.knob} />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Stepper                                                             */
/* ------------------------------------------------------------------ */
export function Stepper({ value, onChange, min = 0, max = 99, step = 1, format, label }: {
  value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; format?: (v: number) => string; label: string;
}) {
  return (
    <span className={s.stepper} role="group" aria-label={label}>
      <button type="button" className={s.stepBtn} aria-label={`Decrease ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>
        <Icon name="subtract" size={12} />
      </button>
      <span className={s.stepValue} aria-live="polite">{format ? format(value) : value}</span>
      <button type="button" className={s.stepBtn} aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}>
        <Icon name="add" size={12} />
      </button>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Chip                                                                */
/* ------------------------------------------------------------------ */
export function Chip({ selected, tone = 'acc', size = 'medium', leading, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & {
  selected?: boolean; tone?: 'acc' | 'ok' | 'attention'; size?: 'medium' | 'small'; leading?: ReactNode;
}) {
  return (
    <button type="button" className={s.chip} aria-pressed={!!selected} data-tone={tone} data-size={size} {...rest}>
      {leading}
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Tick — 14px completion circle                                       */
/* ------------------------------------------------------------------ */
export function Tick({ state = 'todo' }: { state?: 'todo' | 'done' | 'next' | 'optional' }) {
  return (
    <span className={s.tick} data-state={state} aria-hidden="true">
      {state === 'done' && <Icon name="check12" size={9} />}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Dot — 8px state dot                                                 */
/* ------------------------------------------------------------------ */
export function Dot({ color, variant = 'solid', pulse, size = 8 }: { color?: string; variant?: 'solid' | 'pending' | 'outline'; pulse?: boolean; size?: number }) {
  return (
    <span
      className={s.dot}
      data-variant={variant}
      data-pulse={pulse ? 'true' : undefined}
      aria-hidden="true"
      style={{ width: size, height: size, background: variant === 'solid' ? color ?? 'var(--acc)' : 'transparent' }}
    />
  );
}

/* ------------------------------------------------------------------ */
/* ExpandToggle — the chevron at the top edge of the flyout            */
/* ------------------------------------------------------------------ */
export function ExpandToggle({ expanded, onToggle, label = 'Show more' }: { expanded: boolean; onToggle: () => void; label?: string }) {
  return (
    <button type="button" className={s.expandToggle} aria-expanded={expanded} aria-label={label} title={label} onClick={onToggle}>
      <Icon name={expanded ? 'chevronDown' : 'chevronUp'} size={16} />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Select — trigger + menu in the Mawaqeet popover style.              */
/* Replaces the native <select>: same row height as Stepper / inputs,  */
/* checkmark on the chosen item, optional muted meta on the right.     */
/* Keys: ↑ ↓ move, Enter picks, Esc closes.                            */
/* ------------------------------------------------------------------ */
export interface SelectOption<T extends string> { value: T; label: string; meta?: string; disabled?: boolean }
export function Select<T extends string>({ value, options, onChange, label, width = 160 }: { value: T; options: SelectOption<T>[]; onChange: (v: T) => void; label: string; width?: number }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(() => Math.max(0, options.findIndex((o) => o.value === value)));
  const ref = useRef<HTMLSpanElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const cur = options.find((o) => o.value === value);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);
  useEffect(() => {
    if (open) listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);
  const move = (d: number) => {
    let i = active;
    for (let n = 0; n < options.length; n++) { i = (i + d + options.length) % options.length; if (!options[i].disabled) break; }
    setActive(i);
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!open) { setOpen(true); setActive(Math.max(0, options.findIndex((o) => o.value === value))); } else move(e.key === 'ArrowDown' ? 1 : -1); }
    else if ((e.key === 'Enter' || e.key === ' ') && open) { e.preventDefault(); const o = options[active]; if (o && !o.disabled) { onChange(o.value); setOpen(false); } }
    else if (e.key === 'Escape') setOpen(false);
  };
  return (
    <span className={s.selectWrap} ref={ref} style={{ width }}>
      <button type="button" className={s.selectTrigger} aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={() => { setOpen((o) => !o); setActive(Math.max(0, options.findIndex((o) => o.value === value))); }} onKeyDown={onKey}>
        <span className={s.selectValue}>{cur?.label ?? '—'}</span>
        <Icon name="chevronDown12" size={12} />
      </button>
      {open && (
        <div className={s.selectMenu} role="listbox" aria-label={label} ref={listRef}>
          {options.map((o, i) => (
            <button key={o.value} type="button" role="option" aria-selected={o.value === value} data-idx={i} data-active={i === active ? 'true' : undefined} disabled={o.disabled}
              className={s.selectItem} onMouseEnter={() => setActive(i)} onClick={() => { onChange(o.value); setOpen(false); }}>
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
/* TimeSelect — replaces <input type="time">. Same trigger as Select;  */
/* the popover has three short columns: hour · minute · AM/PM.         */
/* value is "HH:MM" (24 h). Minutes step by `step` (default 5).        */
/* ------------------------------------------------------------------ */
export function TimeSelect({ value, onChange, label, step = 5, width = 128 }: { value: string; onChange: (v: string) => void; label: string; step?: number; width?: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const [h24, m] = value.split(':').map(Number);
  const pm = h24 >= 12;
  const h12 = ((h24 + 11) % 12) + 1;
  const text = `${h12}:${String(m).padStart(2, '0')} ${pm ? 'PM' : 'AM'}`;
  const set = (hh12: number, mm: number, isPm: boolean) => onChange(`${String((hh12 % 12) + (isPm ? 12 : 0)).padStart(2, '0')}:${String(mm).padStart(2, '0')}`);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const k = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', h); document.addEventListener('keydown', k);
    // bring the chosen hour/minute into view
    requestAnimationFrame(() => ref.current?.querySelectorAll<HTMLElement>('[aria-selected="true"]').forEach((el) => el.scrollIntoView({ block: 'center' })));
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, [open]);
  const hours = Array.from({ length: 12 }, (_, i) => i + 1);
  const mins = Array.from({ length: Math.ceil(60 / step) }, (_, i) => i * step);
  return (
    <span className={s.selectWrap} ref={ref} style={{ width }}>
      <button type="button" className={s.selectTrigger} aria-haspopup="dialog" aria-expanded={open} aria-label={`${label}: ${text}`} onClick={() => setOpen((o) => !o)}>
        <Icon name="clock" size={14} color="var(--fg3)" />
        <span className={`${s.selectValue} ds-tabular`}>{text}</span>
        <Icon name="chevronDown12" size={12} />
      </button>
      {open && (
        <div className={s.timeMenu} role="dialog" aria-label={label}>
          <div className={s.timeCol} role="listbox" aria-label="Hour">
            {hours.map((hh) => <button key={hh} type="button" role="option" aria-selected={hh === h12} className={s.timeItem} onClick={() => set(hh, m, pm)}>{hh}</button>)}
          </div>
          <div className={s.timeCol} role="listbox" aria-label="Minute">
            {mins.map((mm) => <button key={mm} type="button" role="option" aria-selected={mm === m} className={s.timeItem} onClick={() => set(h12, mm, pm)}>{String(mm).padStart(2, '0')}</button>)}
          </div>
          <div className={s.timeCol} role="listbox" aria-label="AM or PM" data-short="true">
            {[false, true].map((isPm) => <button key={String(isPm)} type="button" role="option" aria-selected={isPm === pm} className={s.timeItem} onClick={() => set(h12, m, isPm)}>{isPm ? 'PM' : 'AM'}</button>)}
          </div>
        </div>
      )}
    </span>
  );
}
