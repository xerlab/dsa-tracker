/**
 * Settings view data (FR-70…76, BR-11…13): pure helpers over core's challenge selectors, with the copy and
 * the arithmetic of prototype/src/explore/Settings.tsx. No React, no platform.
 */
import {
  addDays,
  challengeProgress,
  challengeScope,
  dailyTargetLabel,
  hm,
  type Catalog,
  type Challenge,
  type DayIndex,
  type HabitSettings,
  type LevelId,
  type StatusIndex,
} from '@dsa/core';
import { formatTime12 } from '@dsa/design-system';
import { DOW, MONTHS, dowIdx, parseDay } from '../upper/historyData';
import { challengeTitle, type ChallengeScope } from '../upper/problemsData';
import { S, M } from '../strings';

/** "Sun 27 Dec" (the prototype's short date). */
export function shortDate(date: string): string {
  const d = parseDay(date);
  return `${DOW[dowIdx(d)]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/* ---------------- Daily habit (FR-71) ---------------- */

export interface HabitSummary {
  days: string;
  time: string;
  length: string;
}

/** The one-line summary: "Every Sat, Sun, … at 8:00 PM for 1 h", or null when the habit is off. */
export function habitSummary(h: HabitSettings): HabitSummary | null {
  if (!h.on) return null;
  return {
    days: h.days.every(Boolean) ? S.everyDay : DOW.filter((_, i) => h.days[i]).join(', '),
    time: formatTime12(h.time),
    length: hm(h.minutes),
  };
}

/* ---------------- Challenges (FR-74, BR-11…13) ---------------- */

/** The New challenge Topic order of the design (prototype Settings.tsx `TOPICS`, Graph first). */
const TOPIC_ORDER = [
  'graph',
  'math',
  'adhoc',
  'dp',
  'geometry',
  'greedy',
  'implementation',
  'segment tree',
  'brute force',
  'string processing',
  'binary search',
  'data structures',
  'two pointers',
  'backtrack',
  'game theory',
];

/**
 * The topics the form offers: the design's order first, then the sheet's other topics in catalog order
 * (the prototype lists 15; the sheet has a few more and Untagged, and the Problems block can open any of them).
 */
export function challengeTopics(catalog: Catalog): string[] {
  const ids = catalog.topics.map((t) => t.id);
  const first = TOPIC_ORDER.filter((t) => ids.includes(t));
  return [...first, ...ids.filter((t) => !first.includes(t))];
}

/** What the Settings view needs to know about the user's progress; built by the controller hook. */
export interface ChallengeData {
  /** Today's local date ("YYYY-MM-DD"). */
  today: string;
  topicLabel: (id: string) => string;
  /** Topics in the order of the Problems block's topic list. */
  topics: readonly string[];
  progress: (c: Challenge) => ChallengeProgress;
  /** Problems in scope and how many are still not done. */
  scope: (s: ChallengeScope) => { n: number; left: number };
}

export type ChallengeProgress = ReturnType<typeof challengeProgress>;

export function challengeData(opts: {
  catalog: Catalog;
  status: StatusIndex;
  days: DayIndex;
  today: string;
  topicLabel: (id: string) => string;
  topics: readonly string[];
}): ChallengeData {
  const { catalog, status, days, today } = opts;
  const scopeIds = new Map<string, string[]>();
  const idsOf = (s: ChallengeScope) => {
    const key = `${s.kind}|${s.level ?? ''}|${s.topic ?? ''}`;
    let ids = scopeIds.get(key);
    if (!ids) scopeIds.set(key, (ids = challengeScope(catalog, s)));
    return ids;
  };
  return {
    today,
    topicLabel: opts.topicLabel,
    topics: opts.topics,
    progress: (c) => challengeProgress(catalog, status, days, c, today),
    scope: (s) => {
      const ids = idsOf(s);
      return { n: ids.length, left: ids.filter((id) => !status.done(id)).length };
    },
  };
}

export type PaceTone = 'ok' | 'rose';

export interface ChallengeCell {
  date: string;
  /** 0…4 as in History's Solved ramp; undefined before the challenge started. */
  l: 0 | 1 | 2 | 3 | 4 | undefined;
  before: boolean;
  today: boolean;
  title: string;
}

export interface ChallengeView {
  id: string;
  title: string;
  /** Done fraction 0…1. */
  f: number;
  pct: string;
  done: number;
  n: number;
  left: number;
  /** Shows the rose dot in the list (FR-74). */
  behind: boolean;
  /** "On track" / "Ahead by N" / "Behind by N" / "Done". */
  pace: { text: string; tone: PaceTone };
  due: string;
  daysLeft: number;
  /** EC-15: days past the due date with problems left; 0 otherwise. */
  overdue: number;
  todayText: string;
  targetText: string;
  sessions: number;
  time: string;
  cells: ChallengeCell[];
}

export function challengeView(c: Challenge, data: ChallengeData): ChallengeView {
  const pr = data.progress(c);
  const f = pr.n ? pr.done / pr.n : 0;
  const todayCell = pr.last14[pr.last14.length - 1]!;
  // BR-13: ceil(left / days left); below 1 a day it reads "N a week".
  const dailyTarget = Math.max(1, Math.ceil(pr.perDay));
  const pace =
    pr.left === 0
      ? { text: 'Done', tone: 'ok' as const }
      : pr.overdue > 0
        ? { text: M.overdueBy(pr.overdue), tone: 'rose' as const }
        : pr.delta >= 0
          ? { text: pr.delta > 0 ? M.aheadBy(pr.delta) : S.onTrack, tone: 'ok' as const }
          : { text: M.behindBy(-pr.delta), tone: 'rose' as const };
  return {
    id: c.id,
    title: challengeTitle(c, data.topicLabel),
    f,
    pct: `${Math.round(f * 100)}%`,
    done: pr.done,
    n: pr.n,
    left: pr.left,
    behind: pr.left > 0 && (pr.delta < 0 || pr.overdue > 0),
    pace,
    due: shortDate(c.due),
    daysLeft: pr.daysLeft,
    overdue: pr.overdue,
    todayText:
      pr.perDay < 1 || pr.overdue > 0 ? M.solvedN(todayCell.solved) : M.nOfM(todayCell.solved, dailyTarget),
    // EC-15: past the due date there is no pace to keep until the challenge is extended.
    targetText: pr.overdue > 0 ? '—' : dailyTargetLabel(pr.perDay),
    sessions: pr.sessions,
    time: hm(pr.minutes),
    cells: pr.last14.map((d) => ({
      date: d.date,
      l: d.before
        ? undefined
        : d.solved >= 3
          ? 4
          : d.solved === 2
            ? 3
            : d.solved === 1
              ? 2
              : d.minutes > 0
                ? 1
                : 0,
      before: d.before,
      today: d.date === data.today,
      title: d.before
        ? M.beforeChallenge(shortDate(d.date))
        : M.challengeDay(shortDate(d.date), d.solved, d.minutes ? hm(d.minutes) : null),
    })),
  };
}

/* ---------------- New challenge (FR-75, EC-14) ---------------- */

export const FINISH_WITHIN = [
  { value: '1', label: '1 week' },
  { value: '2', label: '2 weeks' },
  { value: '4', label: '1 month' },
  { value: '12', label: '3 months' },
] as const;
export type FinishWithin = (typeof FINISH_WITHIN)[number]['value'];

/** The Select's meta text: "N left", or "none" when the sheet has nothing in that scope. */
export function leftText(data: ChallengeData, s: ChallengeScope): string {
  const { n, left } = data.scope(s);
  return n ? M.left(left) : S.none;
}

export type Preview =
  | { kind: 'empty'; topic: string; level: string }
  | { kind: 'complete'; n: number }
  | { kind: 'pace'; title: string; left: number; n: number; habitDays: number; rate: string };

/** The pace preview: practice days in the period from the habit's days, then about K a day or a week. */
export function newChallengePreview(
  data: ChallengeData,
  s: ChallengeScope,
  weeks: FinishWithin,
  habitDays: number,
): Preview {
  const { n, left } = data.scope(s);
  if (n === 0) return { kind: 'empty', topic: data.topicLabel(s.topic ?? ''), level: s.level ?? '' };
  if (left === 0) return { kind: 'complete', n };
  const practiceDays = Math.max(1, Math.round((Number(weeks) * 7 * habitDays) / 7));
  const perDay = left / practiceDays;
  return {
    kind: 'pace',
    title: challengeTitle(s, data.topicLabel),
    left,
    n,
    habitDays,
    rate: perDay < 1 ? M.perWeek(Math.max(1, Math.round(perDay * habitDays))) : M.perDay(Math.ceil(perDay)),
  };
}

export function dueDate(today: string, weeks: FinishWithin): string {
  return addDays(today, Number(weeks) * 7);
}

/** EC-15: the challenge with a new due date `weeks` from today; start and scope are kept. */
export function extendChallenge(c: Challenge, today: string, weeks: FinishWithin): Challenge {
  return { ...c, due: dueDate(today, weeks) };
}

/** The challenge the form creates: starts today, scope fields cleared where the goal does not use them. */
export function newChallenge(
  id: string,
  today: string,
  kind: ChallengeScope['kind'],
  level: LevelId,
  topic: string,
  weeks: FinishWithin,
): Challenge {
  return {
    id,
    kind,
    level: kind === 'topic' ? null : level,
    topic: kind === 'level' ? null : topic,
    start: today,
    due: dueDate(today, weeks),
  };
}

/* ---------------- Your data (H-18) ---------------- */

/** The local date a backup was made, from its wall time. */
export const backupDate = (exportedAt: string) => shortDate(exportedAt.slice(0, 10));

/** Reads a chosen file as a backup: its date and attempt count, or null if it isn't one. */
export function peekBackup(text: string): { date: string; attempts: number } | null {
  try {
    const b = JSON.parse(text) as {
      format?: unknown;
      exportedAt?: unknown;
      tables?: { attempt?: unknown };
    };
    if (b.format !== 'dsa-tracker-backup' || typeof b.exportedAt !== 'string') return null;
    return {
      date: backupDate(b.exportedAt),
      attempts: Array.isArray(b.tables?.attempt) ? b.tables.attempt.length : 0,
    };
  } catch {
    return null;
  }
}
