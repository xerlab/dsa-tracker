/**
 * History block data (FR-60…65): half-year pages, the Saturday-first week grid, the day line and the
 * period summary. Ported from prototype/src/explore/History.tsx (year view only, F-5).
 */
import { hm, intensity, type HistoryMetric } from '@dsa/core';
import { M } from '../strings';

export interface DayView {
  /** "YYYY-MM-DD", local. */
  key: string;
  date: Date;
  /** Accepted without help. */
  solved: number;
  helped: number;
  deferred: number;
  minutes: number;
  /** Minutes on the problems accepted that day (for "Avg each"). */
  solvedMinutes: number;
  future: boolean;
  today: boolean;
}

/** Counts of one local day; the source is the ledger in the app and a fixture in the gallery. */
export type DayCounts = Pick<DayView, 'solved' | 'helped' | 'deferred' | 'minutes' | 'solvedMinutes'>;
export type DaySource = (key: string) => DayCounts;

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const DOW = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseDay = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
};
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** Saturday-first week (FR-61). */
export const dowIdx = (d: Date) => (d.getDay() + 1) % 7;

export function dayView(source: DaySource, today: string, d: Date): DayView {
  const key = iso(d);
  return { key, date: d, today: key === today, future: key > today, ...source(key) };
}

/** Half-year page `offset` back from the one containing today (FR-60). */
/** Half-years counted from year 0: `year * 2 + (0 for Jan–Jun, 1 for Jul–Dec)`. */
export function halfIndex(day: string): number {
  const t = parseDay(day);
  return t.getFullYear() * 2 + (t.getMonth() < 6 ? 0 : 1);
}

/**
 * H-21: how far back the pager goes: to the half-year of the first day with activity, and never less
 * than `minBack` pages (the prototype's one half-year). The years to choose from, newest first.
 */
export function historyReach(today: string, firstDay: string | null | undefined, minBack: number) {
  const cur = halfIndex(today);
  const maxOffset = Math.max(minBack, firstDay ? cur - halfIndex(firstDay) : 0);
  const firstYear = Math.floor((cur - maxOffset) / 2);
  const lastYear = Math.floor(cur / 2);
  const years: number[] = [];
  for (let y = lastYear; y >= firstYear; y--) years.push(y);
  return { maxOffset, years };
}

/** H-21: the page for a year: the current half for this year, else that year's Jul–Dec (clamped). */
export function offsetForYear(today: string, year: number, maxOffset: number): number {
  const cur = halfIndex(today);
  if (year >= Math.floor(cur / 2)) return 0;
  return Math.min(maxOffset, cur - (year * 2 + 1));
}

export function halfYear(today: string, offset: number) {
  const t = parseDay(today);
  const idx = t.getFullYear() * 2 + (t.getMonth() < 6 ? 0 : 1) - offset;
  const y = Math.floor(idx / 2);
  const half = idx % 2;
  const start = new Date(y, half * 6, 1);
  const end = new Date(y, half * 6 + 6, 0);
  return { start, end, label: `${MONTHS[start.getMonth()]} – ${MONTHS[end.getMonth()]} ${y}` };
}

export function collectDays(source: DaySource, today: string, r: { start: Date; end: Date }): DayView[] {
  const out: DayView[] = [];
  for (let d = r.start; d <= r.end; d = addDays(d, 1)) out.push(dayView(source, today, d));
  return out;
}

/** Weeks as columns, Saturday first, padded with blanks; month label on each week where the month changes. */
export function weekGrid(days: readonly DayView[]) {
  const first = days[0];
  const lead = first ? dowIdx(first.date) : 0;
  const cells: (DayView | null)[] = [...Array.from({ length: lead }, () => null), ...days];
  while (cells.length % 7) cells.push(null);
  const weeks: (DayView | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  const firstOf = (w: (DayView | null)[]) => w.find((x): x is DayView => x !== null)!;
  const monthLabels = weeks.map((w, i) => {
    const m = firstOf(w).date.getMonth();
    return i === 0 || m !== firstOf(weeks[i - 1]!).date.getMonth() ? MONTHS[m]! : '';
  });
  return { weeks, monthLabels };
}

export const level = (s: DayView, metric: HistoryMetric) => intensity(s, metric);

export const dayLabel = (d: Date) => `${DOW[dowIdx(d)]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;

export function dayTip(s: DayView): string {
  if (s.future) return dayLabel(s.date);
  const solved = s.solved + s.helped;
  if (!s.minutes && !solved) return M.noPractice(dayLabel(s.date));
  return M.dayTip(dayLabel(s.date), solved, s.helped, s.deferred, hm(s.minutes));
}

/** Summary line over the page's past days (FR-64). Active = any practice time that day (G-14). */
export function periodSummary(days: readonly DayView[]) {
  const past = days.filter((d) => !d.future);
  return {
    solved: past.reduce((a, d) => a + d.solved + d.helped, 0),
    minutes: past.reduce((a, d) => a + d.minutes, 0),
    active: past.filter((d) => d.minutes > 0).length,
  };
}
