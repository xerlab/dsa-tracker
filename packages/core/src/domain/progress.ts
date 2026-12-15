/**
 * Progress selectors: levels, topics, subtopics (Learning) and challenges (BR-1, BR-11…13, BR-15, FR-66…69a).
 * Counts are over sheet placements within a level or topic; global done counts each code once (G-8).
 */
import type { Catalog, LevelId, Placement } from '../catalog/model';
import { firstAcceptance, isDone, problemStatus, type Ledger, type ProblemStatus } from './ledger';
import { addDays, dayDiff, localDate } from './time';
import type { DayIndex } from './history';

export interface StatusIndex {
  status(problemId: string): ProblemStatus;
  done(problemId: string): boolean;
  /** Local date of the first acceptance still in force, if done. */
  firstAccepted(problemId: string): string | null;
}

export function statusIndex(catalog: Catalog, ledger: Ledger): StatusIndex {
  const st = new Map<string, ProblemStatus>();
  const first = new Map<string, string>();
  for (const id of catalog.problems.keys()) {
    const rec = ledger.byProblem.get(id);
    st.set(id, problemStatus(rec));
    const f = firstAcceptance(rec);
    if (f) first.set(id, localDate(f.wall));
  }
  return {
    status: (id) => st.get(id) ?? 'todo',
    done: (id) => isDone(st.get(id) ?? 'todo'),
    firstAccepted: (id) => first.get(id) ?? null,
  };
}

export interface Tally {
  total: number;
  done: number;
  helped: number;
  deferred: number;
}

function tally(placements: readonly Placement[], s: StatusIndex): Tally {
  const t: Tally = { total: placements.length, done: 0, helped: 0, deferred: 0 };
  for (const p of placements) {
    const st = s.status(p.problemId);
    if (isDone(st)) t.done++;
    if (st === 'helped') t.helped++;
    if (st === 'deferred') t.deferred++;
  }
  return t;
}

/** Unique problems done across the whole sheet (BR-1, G-8). */
export function globalDone(catalog: Catalog, s: StatusIndex): number {
  let n = 0;
  for (const id of catalog.problems.keys()) if (s.done(id)) n++;
  return n;
}

export function levelProgress(catalog: Catalog, s: StatusIndex, level: LevelId): Tally {
  return tally(catalog.level(level).placements, s);
}

export function topicPlacements(catalog: Catalog, topic: string, level?: LevelId): Placement[] {
  return catalog.placements.filter(
    (p) => catalog.problem(p.problemId).family === topic && (level === undefined || p.level === level),
  );
}

export function topicProgress(catalog: Catalog, s: StatusIndex, topic: string, level?: LevelId): Tally {
  return tally(topicPlacements(catalog, topic, level), s);
}

export type SubtopicState = 'not-yet' | 'learning' | 'covered';

export interface Subtopic {
  tag: string;
  n: number;
  done: number;
  /** Global sheet order of its first problem. */
  first: number;
  /** Level of first appearance. */
  level: LevelId;
  state: SubtopicState;
}

/** Subtopics of a family in the order the sheet teaches them (prototype subtopicsOf, FR-66…69). */
export function subtopicsOf(catalog: Catalog, s: StatusIndex, family: string): Subtopic[] {
  const m = new Map<string, Omit<Subtopic, 'state'>>();
  for (const p of catalog.placements) {
    const prob = catalog.problem(p.problemId);
    if (prob.family !== family) continue;
    for (const tag of prob.subtopics) {
      const x = m.get(tag) ?? { tag, n: 0, done: 0, first: p.globalSeq, level: p.level };
      x.n++;
      if (s.done(p.problemId)) x.done++;
      m.set(tag, x);
    }
  }
  return [...m.values()]
    .sort((a, b) => a.first - b.first)
    .map((x) => ({ ...x, state: x.done === 0 ? 'not-yet' : x.done === x.n ? 'covered' : 'learning' }));
}

/** Main list = subtopics with 3+ problems, at least the 8 biggest; the rest fold away (FR-69a, F-4). */
export function splitSubtopics(subs: readonly Subtopic[]) {
  let main = subs.filter((x) => x.n >= 3);
  if (main.length < 8) {
    const keep = new Set(
      [...subs]
        .sort((a, b) => b.n - a.n)
        .slice(0, 8)
        .map((x) => x.tag),
    );
    main = subs.filter((x) => keep.has(x.tag));
  }
  const set = new Set(main.map((x) => x.tag));
  return { main, rest: subs.filter((x) => !set.has(x.tag)) };
}

/** "Next up": the first not-started subtopic of the main list. */
export function nextUpSubtopic(main: readonly Subtopic[]): Subtopic | null {
  return main.find((x) => x.state === 'not-yet') ?? null;
}

export interface Challenge {
  id: string;
  kind: 'level' | 'topic' | 'topicLevel';
  level: LevelId | null;
  topic: string | null;
  /** "YYYY-MM-DD". */
  start: string;
  due: string;
}

/** Problem ids in a challenge's scope (BR-11), unique, in sheet order. */
export function challengeScope(catalog: Catalog, c: Pick<Challenge, 'kind' | 'level' | 'topic'>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const p of catalog.placements) {
    const fam = catalog.problem(p.problemId).family;
    if (
      (c.kind === 'topic' || p.level === c.level) &&
      (c.kind === 'level' || fam === c.topic) &&
      !seen.has(p.problemId)
    ) {
      seen.add(p.problemId);
      out.push(p.problemId);
    }
  }
  return out;
}

/** Port of the prototype's progressOf() (Settings.tsx): pace, today, sessions and the last 14 days. */
export function challengeProgress(
  catalog: Catalog,
  s: StatusIndex,
  days: DayIndex,
  c: Challenge,
  today: string,
) {
  const ids = challengeScope(catalog, c);
  const inScope = new Set(ids);
  const done = ids.filter((id) => s.done(id)).length;
  const doneAtStart = ids.filter((id) => {
    const f = s.firstAccepted(id);
    return f !== null && f < c.start;
  }).length;
  const totalDays = Math.max(1, dayDiff(c.start, c.due));
  const elapsed = Math.min(totalDays, Math.max(0, dayDiff(c.start, today)));
  const expected = Math.round(doneAtStart + ((ids.length - doneAtStart) * elapsed) / totalDays);
  const left = ids.length - done;
  const daysLeft = Math.max(0, dayDiff(today, c.due));
  const mine = (date: string) =>
    [...(days.get(date)?.values() ?? [])].filter((x) => inScope.has(x.problemId));
  const last14 = Array.from({ length: 14 }, (_, i) => {
    const date = addDays(today, i - 13);
    const items = mine(date);
    return {
      date,
      solved: items.filter((x) => s.firstAccepted(x.problemId) === date).length,
      minutes: Math.floor(items.reduce((a, x) => a + x.ms, 0) / 60_000),
      before: date < c.start,
    };
  });
  let sessions = 0;
  let minutes = 0;
  for (const date of days.keys()) {
    if (date < c.start) continue;
    const items = mine(date);
    if (items.length) {
      sessions++;
      minutes += Math.floor(items.reduce((a, x) => a + x.ms, 0) / 60_000);
    }
  }
  // EC-15: days past the due date while problems are left (0 otherwise).
  const overdue = left > 0 ? Math.max(0, dayDiff(c.due, today)) : 0;
  const perDay = daysLeft ? left / daysLeft : left;
  const todaySolved = ids.filter((id) => s.firstAccepted(id) === today).length;
  return {
    n: ids.length,
    done,
    left,
    expected,
    daysLeft,
    overdue,
    last14,
    sessions,
    minutes,
    perDay,
    delta: done - expected,
    today: todaySolved,
  };
}

/** BR-13: daily target ceil(left / days left); below 1 a day it reads "N a week". */
export function dailyTargetLabel(perDay: number): string {
  return perDay < 1 ? `${Math.round(perDay * 7)} a week` : `${Math.max(1, Math.ceil(perDay))} a day`;
}
