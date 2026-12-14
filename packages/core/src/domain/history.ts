/** History selectors (components.md B.4; prototype explore/History.tsx statsFor/level/summary). */
import { dayIndex, type DayItem, type Ledger } from './ledger';
import type { Stamp } from './types';

export type DayOutcome = 'accepted' | 'helped' | 'deferred' | null;

export interface DayStat {
  date: string;
  /** Accepted without help (first acceptance that day). */
  solved: number;
  helped: number;
  deferred: number;
  minutes: number;
  items: { problemId: string; outcome: DayOutcome; minutes: number }[];
}

/** One outcome per problem and day, as in the prototype: acceptance wins over a deferral. */
export function outcomeOf(it: DayItem): DayOutcome {
  if (it.solved) return it.helped ? 'helped' : 'accepted';
  return it.deferred ? 'deferred' : null;
}

export type DayIndex = ReturnType<typeof dayIndex>;

export function historyIndex(ledger: Ledger, now: Stamp | null): DayIndex {
  return dayIndex(ledger, now);
}

/** Minutes are whole minutes of running time that day (rounded down per day total). */
export function dayStats(index: DayIndex, date: string): DayStat {
  const items = [...(index.get(date)?.values() ?? [])];
  const ms = items.reduce((a, i) => a + i.ms, 0);
  const rows = items.map((i) => ({
    problemId: i.problemId,
    outcome: outcomeOf(i),
    minutes: Math.floor(i.ms / 60_000),
  }));
  return {
    date,
    solved: rows.filter((r) => r.outcome === 'accepted').length,
    helped: rows.filter((r) => r.outcome === 'helped').length,
    deferred: rows.filter((r) => r.outcome === 'deferred').length,
    minutes: Math.floor(ms / 60_000),
    items: rows,
  };
}

export type HistoryMetric = 'solved' | 'time';

/** Box intensity 0–4 (components.md B.4 thresholds). */
export function intensity(
  s: Pick<DayStat, 'solved' | 'helped' | 'minutes'>,
  metric: HistoryMetric,
): 0 | 1 | 2 | 3 | 4 {
  if (metric === 'solved') {
    const n = s.solved + s.helped;
    return n === 0 ? (s.minutes > 0 ? 1 : 0) : n === 1 ? 2 : n === 2 ? 3 : 4;
  }
  const m = s.minutes;
  return m === 0 ? 0 : m <= 30 ? 1 : m <= 60 ? 2 : m <= 120 ? 3 : 4;
}

/** Summary line "N accepted · T practised · D active days" over [from, to] inclusive. */
export function historySummary(index: DayIndex, from: string, to: string) {
  let accepted = 0;
  let minutes = 0;
  let activeDays = 0;
  for (const date of index.keys()) {
    if (date < from || date > to) continue;
    const s = dayStats(index, date);
    accepted += s.solved + s.helped;
    minutes += s.minutes;
    if (s.minutes > 0 || s.solved + s.helped > 0) activeDays++;
  }
  return { accepted, minutes, activeDays };
}

/** "1 h 5 min" from minutes (prototype hm()). */
export function hm(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
}
