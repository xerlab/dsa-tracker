/**
 * H-19: the Revision tab lists problems worth another go: deferred (left unfinished; one still running
 * or paused is in progress, not deferred), solved with help, or solved slowly (over twice the target).
 * A problem leaves the list once a revision attempt is accepted on its own (no help) within twice the
 * target; an unfinished one leaves it when it is accepted.
 */
import type { Catalog } from '../catalog/model';
import { runningMs } from './attempt';
import { problemStatus, type Ledger } from './ledger';
import type { Stamp } from './types';

export type RevisionReason = 'deferred' | 'helped' | 'slow';

/** "Solved slowly": more than this many times the target. */
export const SLOW_FACTOR = 2;

export interface RevisionItem {
  problemId: string;
  reason: RevisionReason;
  /** Running time of the problem's own attempts (revisions not included). */
  ms: number;
  /** The target those attempts had, in seconds; null when none was set. */
  targetSec: number | null;
  /** Revision attempts begun so far. */
  revisions: number;
  /** Sheet order of the problem's first placement. */
  globalSeq: number;
}

/**
 * The revision list in sheet order. `targetOf` gives the target for an attempt that has none (the
 * stopwatch keeps no target), so "slow" still means something there; null skips the check.
 */
export function revisionList(
  catalog: Catalog,
  ledger: Ledger,
  now: Stamp | null,
  targetOf: (problemId: string) => number | null = () => null,
): RevisionItem[] {
  const out: RevisionItem[] = [];
  for (const rec of ledger.byProblem.values()) {
    const own = rec.attempts.filter((x) => !x.state.revision);
    const revs = rec.attempts.filter((x) => x.state.revision);
    const status = problemStatus(rec, now);
    const ms = own.reduce((a, x) => a + runningMs(x.state, now), 0);
    const solvedAt = own.find((x) => x.state.phase === 'accepted');
    const targetSec = solvedAt?.attempt.targetSec ?? own.at(-1)?.attempt.targetSec ?? targetOf(rec.problemId);
    const slow = (t: number | null, spent: number) => t !== null && t > 0 && spent > SLOW_FACTOR * t * 1000;
    const latest = own.at(-1)?.state.phase;
    const inProgress = latest === 'running' || latest === 'paused';
    let reason: RevisionReason | null = null;
    if (status === 'deferred' && !inProgress) reason = 'deferred';
    else if (status === 'helped') reason = 'helped';
    else if (status === 'accepted' && slow(targetSec, ms)) reason = 'slow';
    if (!reason) continue;
    // Revised: an accepted revision on its own, in time.
    const revised = revs.some(
      (x) =>
        x.state.phase === 'accepted' &&
        !x.state.assisted &&
        !slow(x.attempt.targetSec ?? targetOf(rec.problemId), runningMs(x.state, now)),
    );
    if (revised) continue;
    const placement = catalog.problem(rec.problemId).placements[0];
    out.push({
      problemId: rec.problemId,
      reason,
      ms,
      targetSec,
      revisions: revs.filter((x) => x.state.started || x.state.phase === 'accepted').length,
      globalSeq: placement?.globalSeq ?? Number.MAX_SAFE_INTEGER,
    });
  }
  return out.sort((a, b) => a.globalSeq - b.globalSeq);
}
