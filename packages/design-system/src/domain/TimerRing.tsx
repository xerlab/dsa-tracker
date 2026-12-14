/**
 * Timer ring and clock readouts, ported from prototype/src/design-system/domain/TimerRing.tsx.
 * Only the approved `display="icon"` ring is built (components.md A.3); time is shown by TimeReadout.
 */
import { formatDuration, spokenDuration } from '@dsa/core';
import type { CSSProperties } from 'react';
import { Icon } from '../icons/Icon';
import s from './timer.module.css';

export type TimerState = 'ready' | 'starting' | 'running' | 'paused' | 'overtime' | 'accepted' | 'lesson';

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
}

/** Accessible name per state (prototype copy). */
export function timerLabel(state: TimerState, elapsed: number, target?: number): string {
  switch (state) {
    case 'ready':
      return 'Start problem — opens it in your browser and starts the timer';
    case 'starting':
      return 'Tracking started';
    case 'running':
      return `Pause timer, ${spokenDuration(elapsed)} so far`;
    case 'paused':
      return `Resume timer, paused at ${spokenDuration(elapsed)}`;
    case 'overtime':
      return `Pause timer, ${spokenDuration(elapsed - (target ?? 0))} over target`;
    case 'accepted':
      return `Accepted in ${spokenDuration(elapsed)}`;
    case 'lesson':
      return 'Open lesson video';
  }
}

/** Arc share and colour: countdown depletes, stopwatch is full; overtime rose, accepted ok, paused muted. */
export function timerArc(
  state: TimerState,
  elapsed: number,
  target?: number,
): { frac: number; color: string } {
  const left = target ? Math.max(0, 1 - elapsed / target) : 1;
  switch (state) {
    case 'running':
    case 'starting':
      return { frac: left, color: 'var(--acc)' };
    case 'paused':
      return { frac: left, color: 'var(--faint)' };
    case 'overtime':
      return { frac: 1, color: 'var(--rose)' };
    case 'accepted':
      return { frac: 1, color: 'var(--ok-fg)' };
    default:
      return { frac: 0, color: 'var(--acc)' };
  }
}

/** Circular timer with the Start / Pause / Resume control inside; the glyph is the action a click performs. */
export function TimerRing({
  state,
  elapsed,
  target,
  size = 40,
  stroke,
  onActivate,
  disabled,
}: TimerRingProps) {
  const sw = stroke ?? Math.max(3, Math.round(size / 15));
  const r = (size - sw) / 2;
  const c = size / 2;
  const len = 2 * Math.PI * r;
  const { frac, color } = timerArc(state, elapsed, target);
  const label = timerLabel(state, elapsed, target);
  const g = Math.round(size * 0.36);
  const glyph =
    state === 'ready' ? (
      <Icon name="play" size={g} />
    ) : state === 'paused' ? (
      <Icon name="play" size={g} color="var(--acc)" />
    ) : state === 'running' || state === 'starting' ? (
      <Icon name="pause" size={g} color="var(--acc)" />
    ) : state === 'overtime' ? (
      <Icon name="pause" size={g} color="var(--rose)" />
    ) : state === 'accepted' ? (
      <Icon name="check" size={g} />
    ) : (
      <Icon name="lesson" size={g} />
    );

  return (
    <button
      type="button"
      className={s.timer}
      data-state={state}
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
            data-arc=""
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
      <span className={s.center} style={{ inset: sw + 2 }}>
        {glyph}
      </span>
    </button>
  );
}

export type ReadoutTone = 'default' | 'muted' | 'attention' | 'ok';

const toneColor = (tone: ReadoutTone) =>
  tone === 'muted'
    ? 'var(--fg3)'
    : tone === 'attention'
      ? 'var(--rose)'
      : tone === 'ok'
        ? 'var(--ok-fg)'
        : 'var(--clock-ink, var(--fg1))';

/** Big-clock digits in `--font-digits`; colour from `--clock-ink`, or the tone. */
export function TimeReadout({
  seconds,
  sign,
  tone = 'default',
  caption,
  size = 56,
}: {
  seconds: number;
  sign?: '+' | '';
  tone?: ReadoutTone;
  caption?: string;
  size?: number;
}) {
  return (
    <span className={s.readout} data-tone={tone}>
      <span
        className={`${s.bigTime} ds-ltr-isolate`}
        style={{ fontSize: size, lineHeight: `${Math.round(size * 1.1)}px`, color: toneColor(tone) }}
        aria-live="off"
      >
        {sign}
        {formatDuration(seconds)}
      </span>
      {caption && <span className={s.caption}>{caption}</span>}
    </span>
  );
}

/**
 * The approved card clock: Manrope Variable 200, 56 px, ink `--fg2`, with hundredths small and dim on
 * the same baseline. `hundredths` is 0–99 (the caller drives it per frame while running; null hides it).
 */
export function Clock({
  seconds,
  hundredths,
  tone = 'default',
  size = 56,
}: {
  seconds: number;
  hundredths: number | null;
  tone?: ReadoutTone;
  size?: number;
}) {
  const h = hundredths === null ? null : Math.min(99, Math.max(0, Math.floor(hundredths)));
  return (
    <span className={s.clock}>
      <TimeReadout seconds={seconds} tone={tone} size={size} />
      {h !== null && (
        <span
          className={s.subInline}
          data-tone={tone}
          style={{ fontSize: Math.round(size * 0.36) }}
          aria-hidden="true"
        >
          .{String(h).padStart(2, '0')}
        </span>
      )}
    </span>
  );
}
