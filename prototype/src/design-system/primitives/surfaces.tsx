import type { ButtonHTMLAttributes, CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { Icon, type IconName } from '../icons/Icon';
import s from './surfaces.module.css';

export function Flyout({ children, style, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={s.flyout} style={style} {...rest}>
      {children}
    </div>
  );
}

export function Popover({ children, style, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div role="dialog" className={s.popover} style={style} {...rest}>
      {children}
    </div>
  );
}

export function Inset({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <div className={s.inset} style={style}>{children}</div>;
}

export function Divider({ weak, bleed }: { weak?: boolean; bleed?: boolean }) {
  return <hr className={s.divider} data-weak={weak ? 'true' : undefined} data-bleed={bleed ? 'true' : undefined} />;
}

export function SectionCaption({ children }: { children: ReactNode }) {
  return <div className={s.caption}>{children}</div>;
}

/* ------------------------------------------------------------------ */
/* ListRow — Mawaqeet's prayer row, generalised.                       */
/* past → fg3 · upcoming → fg2 · current → accBg + acc trailing        */
/* ------------------------------------------------------------------ */
export interface ListRowProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  label: ReactNode;
  leading?: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
  state?: 'upcoming' | 'past' | 'current' | 'done';
  dense?: boolean;
  interactive?: boolean;
}

export function ListRow({ label, leading, meta, trailing, state = 'upcoming', dense, interactive = true, ...rest }: ListRowProps) {
  const content = (
    <>
      {leading}
      <span className={s.rowLabel}>{label}</span>
      {meta}
      {trailing != null && <span className={s.rowTrailing}>{trailing}</span>}
    </>
  );
  if (!interactive) {
    return (
      <div className={s.row} data-state={state} data-dense={dense ? 'true' : undefined}>
        {content}
      </div>
    );
  }
  return (
    <button type="button" className={s.row} data-state={state} data-dense={dense ? 'true' : undefined} aria-current={state === 'current' ? 'true' : undefined} {...rest}>
      {content}
    </button>
  );
}

export function SettingRow({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children?: ReactNode }) {
  return (
    <div className={s.settingRow}>
      <span className={s.settingLabel}>
        <span>{label}</span>
        {hint && <span className={s.settingHint}>{hint}</span>}
      </span>
      {children}
    </div>
  );
}

export function Tooltip({ content, children, open }: { content: ReactNode; children: ReactNode; open?: boolean }) {
  return (
    <span className={s.tipWrap}>
      {children}
      <span role="tooltip" className={s.tip} data-open={open ? 'true' : undefined}>
        {content}
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* RingButton — Mawaqeet's 32px Manhaj ring: conic progress, 3px stroke */
/* ------------------------------------------------------------------ */
export function RingButton({ value, label, center, color = 'var(--acc)', onClick }: {
  value: number; label: string; center?: ReactNode; color?: string; onClick?: () => void;
}) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <button type="button" className={s.ringBtn} aria-label={label} title={label} onClick={onClick}>
      <span className={s.ring} style={{ background: `conic-gradient(${color} 0 ${pct}%, var(--track) ${pct}% 100%)` }} />
      <span className={s.core}>{center}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* TaskbarMock — preview only; production uses the real tray.          */
/* ------------------------------------------------------------------ */
export function TaskbarMock({ pill, icon, clock, date }: { pill: ReactNode; icon?: IconName; clock: string; date: string }) {
  return (
    <div className={s.taskbar}>
      <span className={s.tbPill}>
        {icon && <Icon name={icon} size={12} />}
        {pill}
      </span>
      <span className={s.tbClock}>
        <span>{clock}</span>
        <span>{date}</span>
      </span>
    </div>
  );
}
