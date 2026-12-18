/**
 * Today's plan (G-9, G-10, [PROVISIONAL]): the next unsolved problems in sheet order, daily target 3.
 * Skipped and deferred items stay in today's plan; unfinished items come back the next day because the
 * plan is rebuilt in sheet order. "Remove from today" drops today's item only and keeps all effort.
 */
import type { Catalog } from '../catalog/model';
import type { StatusIndex } from './progress';

/** G-9: daily target = 3 unique solves (drives the session ring). */
export const DAILY_TARGET = 3;

export interface PlanItem {
  /** Position in today's plan. */
  seq: number;
  problemId: string;
  /** Global sheet order of the placement that put it in the plan. */
  globalSeq: number;
  /**
   * sheet: today's plan from the sheet. H-19, chosen in the Revision tab: revision (a solved problem,
   * revised in a new attempt) or resume (an unfinished one, continued). H-25, "Solve now" in the
   * Problems grid: extra (outside today's plan) or extra-revision (the same, for a solved problem).
   */
  origin: 'sheet' | 'revision' | 'resume' | 'extra' | 'extra-revision';
}

/** H-25: solved on its own, outside today's plan: it counts in no session and not in the daily target. */
export const isExtra = (x: PlanItem) => x.origin === 'extra' || x.origin === 'extra-revision';

/** The next (1) or previous (-1) planned item from `from`, passing over extras; null at the end. */
export function plannedNeighbor(plan: readonly PlanItem[], from: number, dir: 1 | -1): number | null {
  for (let i = from + dir; i >= 0 && i < plan.length; i += dir) if (!isExtra(plan[i]!)) return i;
  return null;
}

/**
 * Build a plan for a new day: walk the sheet in global order and take the first `size` problems that are not
 * done, skipping duplicates of a code and anything removed today.
 */
export function buildPlan(
  catalog: Catalog,
  status: StatusIndex,
  opts: { size?: number; exclude?: ReadonlySet<string> } = {},
): PlanItem[] {
  const size = opts.size ?? DAILY_TARGET;
  const out: PlanItem[] = [];
  const seen = new Set<string>();
  for (const p of catalog.placements) {
    if (out.length >= size) break;
    if (seen.has(p.problemId) || status.done(p.problemId) || opts.exclude?.has(p.problemId)) continue;
    seen.add(p.problemId);
    out.push({ seq: out.length, problemId: p.problemId, globalSeq: p.globalSeq, origin: 'sheet' });
  }
  return out;
}

/** Remove one problem from today's plan (G-10); positions are renumbered, attempts are untouched. */
export function removeFromPlan(plan: readonly PlanItem[], problemId: string): PlanItem[] {
  return plan.filter((x) => x.problemId !== problemId).map((x, i) => ({ ...x, seq: i }));
}

/** Where the card starts on open: the first planned item that isn't done, else the last planned one. */
export function initialIndex(plan: readonly PlanItem[], status: StatusIndex): number {
  const i = plan.findIndex((x) => !isExtra(x) && !status.done(x.problemId));
  return i >= 0 ? i : (plannedNeighbor(plan, plan.length, -1) ?? 0);
}
