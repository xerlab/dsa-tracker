/** Surfaces ported from prototype/src/design-system/primitives/surfaces.tsx (approved ones; components.md A.2). */
import type { HTMLAttributes, ReactNode } from 'react';
import s from './surfaces.module.css';

/** The tray window's content surface: 640 px, radius 12, padding 6/28/14. */
export function Flyout({ children, className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={className ? `${s.flyout} ${className}` : s.flyout} {...rest}>
      {children}
    </div>
  );
}

/** 1 px `--line`; `weak` = `--line2`; `bleed` extends to the flyout edges. */
export function Divider({ weak, bleed }: { weak?: boolean; bleed?: boolean }) {
  return (
    <hr className={s.divider} data-weak={weak ? 'true' : undefined} data-bleed={bleed ? 'true' : undefined} />
  );
}

/** Min 40 px; label + optional hint on the left, the control on the right. */
export function SettingRow({
  label,
  hint,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  children?: ReactNode;
}) {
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

/** Custom tooltip shown on hover or focus (used by the session ring; other places use native `title`). */
export function Tooltip({
  content,
  children,
  open,
}: {
  content: ReactNode;
  children: ReactNode;
  open?: boolean;
}) {
  return (
    <span className={s.tipWrap}>
      {children}
      <span role="tooltip" className={s.tip} data-open={open ? 'true' : undefined}>
        {content}
      </span>
    </span>
  );
}
