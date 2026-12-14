import type { CSSProperties } from 'react';
import { Icon } from '../icons/Icon';
import s from './timer.module.css';

/** Format seconds as m:ss or h:mm:ss. */
export function formatDuration(totalSec: number, opts: { forceHours?: boolean } = {}): string {
  const t = Math.max(0, Math.floor(Math.abs(totalSec)));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = t % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 || opts.forceHours ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

/** Human-readable duration for screen readers and status text: "1 h 4 min". */
export function spokenDuration(totalSec: number): string {
  const m = Math.round(Math.abs(totalSec) / 60);
  const h = Math.floor(m / 60);
  if (h === 0) return `${m} min`;
  return m % 60 === 0 ? `${h} h` : `${h} h ${m % 60} min`;
}

export type TimerState =
  | 'ready' //      not started — centre is the Start control
  | 'starting' //   one-shot confirmation while the browser opens
  | 'running' //    stopwatch or countdown ticking
  | 'paused'
  | 'overtime' //   countdown target passed; attempt continues
  | 'accepted'
  | 'lesson'; //    structured mode: next item is a "Watch –" lesson, not a problem

export interface TimerRingProps {
  state: TimerState;
  /** Active seconds on this attempt. */
  elapsed: number;
  /** Countdown target in seconds; omit for stopwatch mode. */
  target?: number;
  size?: number;
  stroke?: number;
  onActivate?: () => void;
  disabled?: boolean;
  /** 'icon': the ring holds only the action glyph (time is shown elsewhere, e.g. TimeReadout). */
  display?: 'time' | 'icon';
}

/**
 * Circular problem timer with the Start / Pause / Resume control inside it.
 * Geometry & colours follow Mawaqeet's day ring (track = ring base, stroke
 * scales with size). Hover swaps the time for the action glyph, so the
 * control is discoverable without a separate button.
 */
export function TimerRing({ state, elapsed, target, size = 60, stroke, onActivate, disabled, display = 'time' }: TimerRingProps) {
  const sw = stroke ?? Math.max(3, Math.round(size / 15));
  const r = (size - sw) / 2;
  const c = size / 2;
  const len = 2 * Math.PI * r;

  // Arc meaning by state:
  //  stopwatch running  → full acc ring (tracking is on)
  //  countdown running  → remaining fraction, depleting clockwise
  //  paused             → same geometry, muted
  //  overtime           → full rose ring
  //  accepted           → full ok ring
  let frac = 0;
  let color = 'var(--acc)';
  if (state === 'running' || state === 'starting') frac = target ? Math.max(0, 1 - elapsed / target) : 1;
  if (state === 'paused') { frac = target ? Math.max(0, 1 - elapsed / target) : 1; color = 'var(--faint)'; }
  if (state === 'overtime') { frac = 1; color = 'var(--rose)'; }
  if (state === 'accepted') { frac = 1; color = 'var(--ok-fg)'; }

  const over = target != null && elapsed > target && state !== 'accepted';
  // countdown shows time remaining; overtime shows time past target; stopwatch shows elapsed
  const shown = target != null && state !== 'accepted' ? (over ? elapsed - target : target - elapsed) : elapsed;
  let timeText = formatDuration(shown);
  // Small rings can't fit h:mm:ss — drop seconds past the hour (full value stays in the label).
  if (shown >= 3600 && size < 64) timeText = `${Math.floor(shown / 3600)}h${String(Math.floor((shown % 3600) / 60)).padStart(2, '0')}`;
  if (over) timeText = '+' + timeText;
  const fontSize = Math.round(size * (timeText.length > 5 ? 0.18 : 0.22));

  const label = (() => {
    switch (state) {
      case 'ready': return 'Start problem — opens it in your browser and starts the timer';
      case 'starting': return 'Tracking started';
      case 'running': return `Pause timer, ${spokenDuration(elapsed)} so far`;
      case 'paused': return `Resume timer, paused at ${spokenDuration(elapsed)}`;
      case 'overtime': return `Pause timer, ${spokenDuration(elapsed - (target ?? 0))} over target`;
      case 'accepted': return `Accepted in ${spokenDuration(elapsed)}`;
      case 'lesson': return 'Open lesson video';
    }
  })();

  const swapGlyph = state === 'running' || state === 'overtime' ? 'pause' : state === 'paused' ? 'play' : null;

  let centre;
  if (display === 'icon') {
    // Icon-only: the glyph is always the action the click will perform.
    const g = Math.round(size * 0.36);
    const glyph =
      state === 'ready' ? <Icon name="play" size={g} /> :
      state === 'paused' ? <Icon name="play" size={g} color="var(--acc)" /> :
      state === 'running' || state === 'starting' ? <Icon name="pause" size={g} color="var(--acc)" /> :
      state === 'overtime' ? <Icon name="pause" size={g} color="var(--rose)" /> :
      state === 'accepted' ? <Icon name="check" size={g} /> :
      <Icon name="lesson" size={g} />;
    centre = glyph;
  } else if (state === 'ready') centre = <Icon name="play" size={Math.round(size * 0.3)} />;
  else if (state === 'lesson') centre = <Icon name="lesson" size={Math.round(size * 0.32)} />;
  else if (state === 'accepted') centre = <Icon name="check" size={Math.round(size * 0.32)} />;
  else
    centre = (
      <>
        <span className={`${s.time} ds-ltr-isolate`} style={{ fontSize }}>{timeText}</span>
        {swapGlyph && <span className={s.swap}><Icon name={swapGlyph} size={Math.round(size * 0.28)} color={state === 'overtime' ? 'var(--rose)' : 'var(--acc)'} /></span>}
      </>
    );

  return (
    <button
      type="button"
      className={s.timer}
      data-state={state}
      data-swap={swapGlyph && display === 'time' ? 'true' : undefined}
      aria-label={label}
      title={label}
      disabled={disabled}
      aria-disabled={state === 'accepted' || undefined}
      onClick={state === 'accepted' ? undefined : onActivate}
      style={{ width: size, height: size, ['--len' as string]: len } as CSSProperties}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className={s.track} cx={c} cy={c} r={r} strokeWidth={sw} />
        {frac > 0 && (
          <circle
            className={s.arc}
            cx={c}
            cy={c}
            r={r}
            strokeWidth={sw}
            stroke={color}
            strokeDasharray={len}
            strokeDashoffset={len * (1 - frac)}
            transform={`rotate(-90 ${c} ${c})`}
            strokeLinecap={frac >= 1 ? 'butt' : 'round'}
          />
        )}
      </svg>
      <span className={s.center} style={{ inset: sw + 2 }}>{centre}</span>
    </button>
  );
}

/** Large time readout — Mawaqeet countdown style (Plex Sans 300, seconds faint). */
export function TimeDisplay({ seconds, size = 56 }: { seconds: number; size?: number }) {
  const full = formatDuration(seconds);
  const i = full.lastIndexOf(':');
  return (
    <span className={`${s.bigTime} ds-ltr-isolate`} style={{ fontSize: size, lineHeight: `${Math.round(size * 1.28)}px` }}>
      {full.slice(0, i)}
      <span className={s.sec} style={{ fontSize: Math.round(size * 0.5) }}>{full.slice(i)}</span>
    </span>
  );
}

/**
 * Live time readout for the Actions Card — the Foundations display style
 * ("24:08": IBM Plex Sans 300, tabular, seconds in faint), with a small caption.
 */
export function TimeReadout({ seconds, sign, tone = 'default', caption, size = 48 }: {
  seconds: number;
  sign?: '+' | '';
  tone?: 'default' | 'muted' | 'attention' | 'ok';
  caption?: string;
  size?: number;
}) {
  const full = formatDuration(seconds);
  const color = tone === 'muted' ? 'var(--fg3)' : tone === 'attention' ? 'var(--rose)' : tone === 'ok' ? 'var(--ok-fg)' : 'var(--clock-ink, var(--fg1))';
  return (
    <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 10, minWidth: 0 }}>
      <span className={`${s.bigTime} ds-ltr-isolate`} style={{ fontSize: size, lineHeight: `${Math.round(size * 1.1)}px`, color }} aria-live="off">
        {sign}{full}
      </span>
      {caption && <span style={{ fontSize: 12, lineHeight: '16px', color: tone === 'attention' ? 'var(--rose)' : tone === 'ok' ? 'var(--ok-fg)' : 'var(--fg3)', whiteSpace: 'nowrap' }}>{caption}</span>}
    </span>
  );
}
