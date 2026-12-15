/**
 * Problems block data (FR-50…59a, FR-66…69b): one row per sheet placement with its status and time, and
 * the pure selections the panel shows. Ported from prototype/src/explore/Problems.tsx; the rows come from
 * the catalog and the ledger here (problemRows), or from a fixture in the parity gallery.
 */
import {
  revisionList,
  runningMs,
  type Catalog,
  type RevisionReason,
  type Ledger,
  type LevelId,
  type ProblemStatus,
  type Stamp,
  type StatusIndex,
} from '@dsa/core';
import { S, M } from '../strings';

export const LEVELS: readonly LevelId[] = ['A', 'B', 'C1', 'C2', 'D1', 'D2', 'D3'];
export const UNTAGGED = 'untagged';

export interface ProblemRow {
  /** Global sheet order of the placement (unique). */
  i: number;
  problemId: string;
  name: string;
  level: LevelId;
  /** Topic family id (first tag), or 'untagged'. */
  topic: string;
  judge: string;
  /** Subtopic tags as written (FR-66). */
  subs: readonly string[];
  status: ProblemStatus;
  /** Whole minutes of practice on this problem, all attempts. */
  minutes: number;
  /** H-17: the judge that reported the acceptance ("codeforces"), or null. */
  via: string | null;
  /** H-22: the problem's page, from the sheet; null when the row has no link. */
  url?: string | null;
}

/** Rows in sheet order from the catalog, the status index and the ledger (BR-15: one source of progress). */
export function problemRows(
  catalog: Catalog,
  status: StatusIndex,
  ledger: Ledger,
  now: Stamp | null,
): ProblemRow[] {
  const minutes = new Map<string, number>();
  const via = new Map<string, string>();
  for (const rec of ledger.byProblem.values()) {
    const ms = rec.attempts.reduce((a, x) => a + runningMs(x.state, now), 0);
    minutes.set(rec.problemId, Math.floor(ms / 60_000));
    const judged = rec.attempts.find((x) => x.state.phase === 'accepted' && x.state.acceptedVia);
    if (judged) via.set(rec.problemId, judged.state.acceptedVia!);
  }
  return catalog.placements.map((p) => {
    const prob = catalog.problem(p.problemId);
    return {
      i: p.globalSeq,
      problemId: p.problemId,
      name: p.name,
      level: p.level,
      topic: prob.family,
      judge: prob.judge,
      subs: prob.subtopics,
      status: status.status(p.problemId),
      minutes: minutes.get(p.problemId) ?? 0,
      via: via.get(p.problemId) ?? null,
      url: p.url,
    };
  });
}

export const STATUS_LABEL: Record<ProblemStatus, string> = {
  todo: S.notStarted,
  deferred: 'Deferred',
  helped: S.acceptedWithHelp,
  accepted: 'Accepted',
};
export const STATUS_SHORT: Record<ProblemStatus, string> = {
  todo: S.toDo,
  deferred: 'Deferred',
  helped: S.withHelp,
  accepted: 'Accepted',
};
/** Box colour step per status (the shared 0–4 ramp). */
export const STATUS_L: Record<ProblemStatus, 0 | 1 | 2 | 4> = {
  todo: 0,
  deferred: 1,
  helped: 2,
  accepted: 4,
};

export const isDoneRow = (r: ProblemRow) => r.status === 'accepted' || r.status === 'helped';

export interface Stat {
  done: number;
  n: number;
  helped: number;
  deferred: number;
}

export function statOf(rows: readonly ProblemRow[]): Stat {
  const s: Stat = { done: 0, n: rows.length, helped: 0, deferred: 0 };
  for (const r of rows) {
    if (isDoneRow(r)) s.done++;
    if (r.status === 'helped') s.helped++;
    if (r.status === 'deferred') s.deferred++;
  }
  return s;
}

/** Topics of the rows, biggest first, Untagged always last (G-7). */
export function topicList(rows: readonly ProblemRow[]): [string, Stat][] {
  const m = new Map<string, ProblemRow[]>();
  for (const r of rows) {
    const list = m.get(r.topic);
    if (list) list.push(r);
    else m.set(r.topic, [r]);
  }
  return [...m.entries()]
    .map(([t, rs]) => [t, statOf(rs)] as [string, Stat])
    .sort((a, b) => (a[0] === UNTAGGED ? 1 : b[0] === UNTAGGED ? -1 : b[1].n - a[1].n));
}

export type SubState = 'y' | 'l' | 'c';
export interface Sub {
  tag: string;
  n: number;
  done: number;
  /** Sheet order of its first problem. */
  first: number;
  level: LevelId;
}

/** Subtopics in the order the sheet teaches them (FR-68). */
export function subtopicsOf(rows: readonly ProblemRow[]): Sub[] {
  const m = new Map<string, Sub>();
  for (const r of rows) {
    for (const t of r.subs) {
      const x = m.get(t) ?? { tag: t, n: 0, done: 0, first: r.i, level: r.level };
      x.n++;
      if (isDoneRow(r)) x.done++;
      m.set(t, x);
    }
  }
  return [...m.values()].sort((a, b) => a.first - b.first);
}

/** Not yet · Learning · Covered (FR-69; the "all solved" rule is OPEN OQ-36). */
export const subState = (x: { done: number; n: number }): SubState =>
  x.done === 0 ? 'y' : x.done === x.n ? 'c' : 'l';

/** Main list: subtopics with 3+ problems (at least the 8 biggest); the rest fold away (FR-69a). */
export function splitSubs(subs: readonly Sub[]): { main: Sub[]; rest: Sub[] } {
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

/** Learning sidebar: every topic with subtopics, biggest first, "started / total subtopics" (FR-67). */
export function learnTopics(rows: readonly ProblemRow[]): [string, Stat][] {
  const m = new Map<string, ProblemRow[]>();
  for (const r of rows) {
    if (r.topic === UNTAGGED || !r.subs.length) continue;
    const list = m.get(r.topic);
    if (list) list.push(r);
    else m.set(r.topic, [r]);
  }
  return [...m.entries()]
    .map(([t, rs]) => {
      const subs = subtopicsOf(rs);
      return [t, { done: subs.filter((x) => x.done > 0).length, n: subs.length, helped: 0, deferred: 0 }] as [
        string,
        Stat,
      ];
    })
    .sort((a, b) => b[1].n - a[1].n);
}

/* ---------------- Challenge scope (FR-56, FR-57) ---------------- */

export interface ChallengeScope {
  kind: 'level' | 'topic' | 'topicLevel';
  level: LevelId | null;
  topic: string | null;
}

export const sameScope = (a: ChallengeScope, b: ChallengeScope) =>
  a.kind === b.kind &&
  (a.kind === 'topic' || a.level === b.level) &&
  (a.kind === 'level' || a.topic === b.topic);

export function challengeTitle(c: ChallengeScope, topicLabel: (id: string) => string): string {
  return c.kind === 'level'
    ? M.finishLevel(c.level ?? '')
    : c.kind === 'topic'
      ? M.finishTopic(topicLabel(c.topic ?? ''))
      : M.topicInLevel(topicLabel(c.topic ?? ''), c.level ?? '');
}

/* ---------------- Revision (H-19) ---------------- */

export interface RevisionRow {
  problemId: string;
  name: string;
  level: LevelId;
  topic: string;
  reason: RevisionReason;
  /** Whole minutes on the problem's own attempts. */
  minutes: number;
  /** Target in whole minutes, or null. */
  targetMin: number | null;
  revisions: number;
}

export const REASONS: readonly RevisionReason[] = ['deferred', 'helped', 'slow'];
export const REASON_LABEL: Record<RevisionReason, string> = {
  deferred: S.reasonDeferred,
  helped: S.reasonHelped,
  slow: S.reasonSlow,
};

/** The Revision tab's rows (sheet order), from the ledger; `targetOf` fills in a stopwatch attempt's target. */
export function revisionRows(
  catalog: Catalog,
  ledger: Ledger,
  now: Stamp | null,
  targetOf?: (problemId: string) => number | null,
): RevisionRow[] {
  return revisionList(catalog, ledger, now, targetOf).map((x) => {
    const prob = catalog.problem(x.problemId);
    const pl = prob.placements[0]!;
    return {
      problemId: x.problemId,
      name: pl.name,
      level: pl.level,
      topic: prob.family,
      reason: x.reason,
      minutes: Math.floor(x.ms / 60_000),
      targetMin: x.targetSec === null ? null : Math.round(x.targetSec / 60),
      revisions: x.revisions,
    };
  });
}
