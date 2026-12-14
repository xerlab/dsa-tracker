/**
 * Interval maths (state-management.md §4, EC-4…EC-6). Durations come only from the monotonic clock within
 * one boot; wall time is used only to place time on local calendar days.
 */
import type { Stamp } from './types';

/** Monotonic ms from `a` to `b`; 0 across a reboot (boot ids differ) or if `b` is not after `a`. */
export function intervalMs(a: Stamp, b: Stamp): number {
  if (a.bootId !== b.bootId) return 0;
  return Math.max(0, b.monoMs - a.monoMs);
}

const WALL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|[+-]\d{2}:?\d{2})?$/;

/** Local calendar date ("YYYY-MM-DD") of a wall stamp, in the offset it was recorded with. */
export function localDate(wall: string): string {
  const m = WALL.exec(wall);
  if (!m) throw new Error(`bad wall time: ${wall}`);
  return `${m[1]}-${m[2]}-${m[3]}`;
}

/** Milliseconds since local midnight of a wall stamp. */
export function msOfDay(wall: string): number {
  const m = WALL.exec(wall);
  if (!m) throw new Error(`bad wall time: ${wall}`);
  const frac = m[7] ? Number(`0.${m[7]}`) * 1000 : 0;
  return ((Number(m[4]) * 60 + Number(m[5])) * 60 + Number(m[6])) * 1000 + Math.floor(frac);
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Whole days from `a` to `b` (both "YYYY-MM-DD"). */
export function dayDiff(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** 0 = Saturday … 6 = Friday (BR-14: weeks start on Saturday). */
export function weekdayFromSaturday(date: string): number {
  return (new Date(`${date}T00:00:00Z`).getUTCDay() + 1) % 7;
}

const DAY_MS = 86_400_000;

/**
 * Split `durationMs` of running time that began at wall time `startWall` across local midnights (EC-5).
 * The end is start + duration (monotonic), so wall-clock jumps never stretch or shrink it (EC-6).
 */
export function splitByDay(startWall: string, durationMs: number): { date: string; ms: number }[] {
  const out: { date: string; ms: number }[] = [];
  let date = localDate(startWall);
  let left = Math.max(0, durationMs);
  let room = DAY_MS - msOfDay(startWall);
  while (left > 0) {
    const take = Math.min(left, room);
    out.push({ date, ms: take });
    left -= take;
    date = addDays(date, 1);
    room = DAY_MS;
  }
  return out;
}
