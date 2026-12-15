/**
 * Per-problem view over all attempts (G-8: one personal history per canonical code) and the
 * status and day derivations of data-model.md §4.
 */
import { countedIntervals, reduceAttempt, runningMs, type AttemptState } from './attempt';
import { localDate, splitByDay } from './time';
import type { Attempt, DomainEvent, Stamp } from './types';

export type ProblemStatus = 'todo' | 'deferred' | 'helped' | 'accepted';

export interface ProblemRecord {
  problemId: string;
  /** Oldest first. */
  attempts: { attempt: Attempt; state: AttemptState }[];
}

export interface Ledger {
  readonly byProblem: ReadonlyMap<string, ProblemRecord>;
  readonly attempts: ReadonlyMap<string, { attempt: Attempt; state: AttemptState }>;
}

/** Replay the whole log. Events are applied in seq order per attempt. */
export function buildLedger(attempts: readonly Attempt[], events: readonly DomainEvent[]): Ledger {
  const byAttempt = new Map<string, DomainEvent[]>();
  for (const e of [...events].sort((a, b) => a.seq - b.seq)) {
    const list = byAttempt.get(e.attemptId);
    if (list) list.push(e);
    else byAttempt.set(e.attemptId, [e]);
  }
  const all = new Map<string, { attempt: Attempt; state: AttemptState }>();
  const byProblem = new Map<string, ProblemRecord>();
  const ordered = [...attempts].sort(
    (a, b) => firstSeq(byAttempt, a.id) - firstSeq(byAttempt, b.id) || a.createdAt.localeCompare(b.createdAt),
  );
  for (const a of ordered) {
    const entry = { attempt: a, state: reduceAttempt(a.id, byAttempt.get(a.id) ?? []) };
    all.set(a.id, entry);
    const rec = byProblem.get(a.problemId) ?? { problemId: a.problemId, attempts: [] };
    rec.attempts.push(entry);
    byProblem.set(a.problemId, rec);
  }
  return { byProblem, attempts: all };
}

function firstSeq(by: Map<string, DomainEvent[]>, id: string): number {
  return by.get(id)?.[0]?.seq ?? Number.MAX_SAFE_INTEGER;
}

/** The attempt the card works on: the latest one. */
export function currentAttempt(rec: ProblemRecord | undefined) {
  return rec?.attempts.at(-1);
}

/**
 * Status (data-model §4): accepted (helped when that attempt had help) beats a later deferral; else
 * deferred when the latest attempt with time is unfinished; else todo.
 */
export function problemStatus(rec: ProblemRecord | undefined, now: Stamp | null = null): ProblemStatus {
  if (!rec) return 'todo';
  // H-19: revision attempts leave the status as it was.
  const own = rec.attempts.filter((x) => !x.state.revision);
  const accepted = own.filter((x) => x.state.phase === 'accepted');
  if (accepted.length) return accepted.some((x) => x.state.assisted) ? 'helped' : 'accepted';
  const withTime = [...own].reverse().find((x) => runningMs(x.state, now) > 0);
  return withTime ? 'deferred' : 'todo';
}

export const isDone = (st: ProblemStatus) => st === 'accepted' || st === 'helped';

/** Earliest acceptance still in force for a done problem (revisions don't count, H-19). */
export function firstAcceptance(rec: ProblemRecord | undefined): Stamp | null {
  if (!rec) return null;
  let best: Stamp | null = null;
  for (const x of rec.attempts) {
    const at = x.state.phase === 'accepted' && !x.state.revision ? x.state.acceptedAt : null;
    if (at && (!best || Date.parse(at.wall) < Date.parse(best.wall))) best = at;
  }
  return best;
}

export interface DayItem {
  problemId: string;
  ms: number;
  solved: boolean;
  helped: boolean;
  deferred: boolean;
}

/**
 * Per local day: running time split at midnight (EC-5), first acceptance (solved / helped) and deferrals.
 * Reset attempts contribute nothing (their time is removed, BR-5).
 */
export function dayIndex(ledger: Ledger, now: Stamp | null): Map<string, Map<string, DayItem>> {
  const days = new Map<string, Map<string, DayItem>>();
  const item = (date: string, problemId: string) => {
    let d = days.get(date);
    if (!d) days.set(date, (d = new Map()));
    let it = d.get(problemId);
    if (!it) d.set(problemId, (it = { problemId, ms: 0, solved: false, helped: false, deferred: false }));
    return it;
  };
  for (const rec of ledger.byProblem.values()) {
    for (const { state } of rec.attempts) {
      for (const iv of countedIntervals(state, now)) {
        for (const part of splitByDay(iv.from.wall, iv.ms)) item(part.date, rec.problemId).ms += part.ms;
      }
      for (const at of state.leftAt) item(localDate(at.wall), rec.problemId).deferred = true;
    }
    const first = firstAcceptance(rec);
    if (first) {
      const it = item(localDate(first.wall), rec.problemId);
      it.solved = true;
      it.helped = problemStatus(rec) === 'helped';
    }
  }
  return days;
}
