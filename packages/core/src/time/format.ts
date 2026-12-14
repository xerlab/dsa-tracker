/**
 * Duration formats. Exact copies of the prototype's behaviour
 * (prototype/src/design-system/domain/TimerRing.tsx) — CLAUDE.md §5 "Copy".
 */

/** Clock digits: "29:58", "1:05:03". Negative input is shown by magnitude (overtime has no sign, B-21). */
export function formatDuration(totalSec: number, opts: { forceHours?: boolean } = {}): string {
  const t = Math.max(0, Math.floor(Math.abs(totalSec)));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = t % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 || opts.forceHours ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

/** Spoken duration for status text and screen readers: "23 min", "1 h", "1 h 5 min". */
export function spokenDuration(totalSec: number): string {
  const m = Math.round(Math.abs(totalSec) / 60);
  const h = Math.floor(m / 60);
  if (h === 0) return `${m} min`;
  return m % 60 === 0 ? `${h} h` : `${h} h ${m % 60} min`;
}
