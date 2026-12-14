import type { CSSProperties, ReactNode } from 'react';
import s from './progress.module.css';

/* ------------------------------------------------------------------ */
/* Activity grid (calendar time) — Mawaqeet progress band cells        */
/* ------------------------------------------------------------------ */
export type ActivityLevel = 0 | 1 | 2 | 3 | 4 | 'future' | 'today';

export function ActivityCell({ level, label, onClick }: { level: ActivityLevel; label?: string; onClick?: () => void }) {
  const props = { className: s.cell, 'data-a': String(level), title: label, 'aria-label': label };
  return onClick ? <button type="button" {...props} onClick={onClick} /> : <span role="img" {...props} />;
}

/** GitHub-style grid: columns = weeks, rows = weekdays. */
export function ActivityGrid({ days, rows = 7, cellSize, label }: { days: { level: ActivityLevel; label: string }[]; rows?: number; cellSize?: number; label: string }) {
  const style: CSSProperties = { gridTemplateRows: `repeat(${rows}, ${cellSize ?? 13}px)`, gridAutoFlow: 'column', gridAutoColumns: `${cellSize ?? 13}px` };
  return (
    <div className={s.grid} style={style} role="img" aria-label={label}>
      {days.map((d, i) => (
        <span key={i} className={s.cell} data-a={String(d.level)} title={d.label} style={cellSize ? { width: cellSize, height: cellSize } : undefined} />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Curriculum grid (problem space)                                     */
/* ------------------------------------------------------------------ */
export type CurriculumState = 'untouched' | 'attempted' | 'deferred' | 'accepted' | 'assisted' | 'current';

export const curriculumLabels: Record<CurriculumState, string> = {
  untouched: 'Not started',
  current: 'Current',
  attempted: 'Attempted',
  deferred: 'Deferred',
  assisted: 'Accepted with help',
  accepted: 'Accepted',
};

export function CurriculumCell({ state, label, dim, onClick }: { state: CurriculumState; label?: string; dim?: boolean; onClick?: () => void }) {
  const props = { className: s.cell, 'data-c': state, 'data-dim': dim ? 'true' : undefined, title: label ?? curriculumLabels[state], 'aria-label': label ?? curriculumLabels[state] };
  return onClick ? <button type="button" {...props} onClick={onClick} /> : <span role="img" {...props} />;
}

export function CurriculumGrid({ cells, columns = 20, label }: { cells: { state: CurriculumState; label?: string; dim?: boolean }[]; columns?: number; label: string }) {
  return (
    <div className={s.grid} style={{ gridTemplateColumns: `repeat(${columns}, 13px)` }} role="group" aria-label={label}>
      {cells.map((c, i) => <CurriculumCell key={i} {...c} />)}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Legends                                                             */
/* ------------------------------------------------------------------ */
export function ActivityLegend({ less = 'Less', more = 'More' }: { less?: string; more?: string }) {
  return (
    <div className={s.legend}>
      <span className={s.scale}>
        {less}
        {([0, 1, 2, 3, 4] as const).map((l) => <span key={l} className={s.cell} data-a={String(l)} style={{ width: 10, height: 10, borderRadius: 2 }} />)}
        {more}
      </span>
    </div>
  );
}

export function CurriculumLegend({ states = ['accepted', 'assisted', 'attempted', 'deferred', 'untouched'] }: { states?: CurriculumState[] }) {
  return (
    <div className={s.legend}>
      {states.map((st) => (
        <span key={st} className={s.legendItem}>
          <span className={s.cell} data-c={st} />
          {curriculumLabels[st]}
        </span>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* LevelRing — circular progress around a level id                     */
/* ------------------------------------------------------------------ */
export interface LevelRingProps {
  id: string;
  done: number;
  total: number;
  /** Accepted-with-help, drawn as a lighter second arc after `done`. */
  assisted?: number;
  selected?: boolean;
  current?: boolean;
  size?: number;
  onSelect?: () => void;
}

export function LevelRing({ id, done, total, assisted = 0, selected, current, size = 40, onSelect }: LevelRingProps) {
  const sw = 3.5;
  const r = (size - sw) / 2;
  const c = size / 2;
  const len = 2 * Math.PI * r;
  const f1 = total ? done / total : 0;
  const f2 = total ? assisted / total : 0;
  const complete = done + assisted >= total && total > 0;
  return (
    <button type="button" className={s.level} aria-pressed={!!selected} onClick={onSelect} aria-label={`Level ${id}: ${done + assisted} of ${total} accepted${current ? ', current level' : ''}`}>
      <span className={s.levelRing} style={{ width: size, height: size }}>
        <svg width={size} height={size} aria-hidden="true">
          <circle cx={c} cy={c} r={r} fill="none" stroke="var(--track)" strokeWidth={sw} />
          {f2 > 0 && (
            <circle cx={c} cy={c} r={r} fill="none" stroke="var(--ramp-2)" strokeWidth={sw}
              strokeDasharray={`${len * f2} ${len}`} strokeDashoffset={-len * f1} transform={`rotate(-90 ${c} ${c})`} />
          )}
          {f1 > 0 && (
            <circle cx={c} cy={c} r={r} fill="none" stroke={complete ? 'var(--ok-fg)' : 'var(--acc)'} strokeWidth={sw}
              strokeDasharray={`${len * f1} ${len}`} transform={`rotate(-90 ${c} ${c})`} />
          )}
        </svg>
        <span className={s.levelId}>{id}</span>
        {current && <span className={s.levelHere} aria-hidden="true" />}
      </span>
      <span className={s.levelMeta}>{done + assisted}/{total}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* ProgressBar — thin, for topic rows                                  */
/* ------------------------------------------------------------------ */
export function ProgressBar({ segments, label }: { segments: { value: number; color: string }[]; label: string }) {
  return (
    <span className={s.bar} role="img" aria-label={label}>
      {segments.map((g, i) => <span key={i} style={{ width: `${Math.max(0, Math.min(1, g.value)) * 100}%`, background: g.color }} />)}
    </span>
  );
}

export function Legend({ children }: { children: ReactNode }) {
  return <div className={s.legend}>{children}</div>;
}
