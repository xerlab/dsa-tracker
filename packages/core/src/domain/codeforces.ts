/**
 * Codeforces auto-sync (H-17): reads a handle's public submissions (`user.status`, no key) and
 * finds the sheet problems they accepted. Pure: the caller fetches and the tracker records.
 */
import type { Catalog } from '../catalog/model';
import { formatWall } from './store';

export const CF_API = 'https://codeforces.com/api/user.status';

/** The request for a handle: everything on the first sync, then the latest 200 submissions. */
export function codeforcesUrl(handle: string, full: boolean): string {
  const q = new URLSearchParams({ handle: handle.trim(), from: '1', count: full ? '100000' : '200' });
  return `${CF_API}?${q.toString()}`;
}

export interface CfSubmission {
  id: number;
  contestId: number;
  index: string;
  /** Seconds since the epoch. */
  creationTimeSeconds: number;
  verdict: string | null;
  /** Tests passed before the verdict (the failing test is the next one); null when not given. */
  passedTestCount: number | null;
}

/** The API's answer, or an Error with its message ("handle: User with handle … not found"). */
export function parseCodeforces(json: unknown): CfSubmission[] {
  const r = json as { status?: unknown; comment?: unknown; result?: unknown };
  if (r?.status !== 'OK' || !Array.isArray(r.result)) {
    throw new Error(typeof r?.comment === 'string' ? r.comment : 'Codeforces did not answer as expected.');
  }
  const out: CfSubmission[] = [];
  for (const x of r.result as Record<string, unknown>[]) {
    const p = x.problem as Record<string, unknown> | undefined;
    const contestId = p?.contestId ?? x.contestId;
    if (typeof x.id !== 'number' || typeof contestId !== 'number' || typeof p?.index !== 'string') continue;
    if (typeof x.creationTimeSeconds !== 'number') continue;
    out.push({
      id: x.id,
      contestId,
      index: p.index,
      creationTimeSeconds: x.creationTimeSeconds,
      verdict: typeof x.verdict === 'string' ? x.verdict : null,
      passedTestCount: typeof x.passedTestCount === 'number' ? x.passedTestCount : null,
    });
  }
  return out;
}

const URL_RE =
  /codeforces\.com\/(?:contest|gym)\/(\d+)\/problem\/([A-Za-z]\d?)|codeforces\.com\/problemset\/problem\/(\d+)\/([A-Za-z]\d?)/i;
const CODE_RE = /^CF(\d+)-(?:D\d+|GYM)-([A-Za-z]\d?)$/i;

/** "contestId/INDEX" → sheet problem id, for every Codeforces problem of the catalog. */
export function codeforcesIndex(catalog: Catalog): Map<string, string> {
  const map = new Map<string, string>();
  for (const p of catalog.placements) {
    const prob = catalog.problem(p.problemId);
    if (prob.judge !== 'Codeforces') continue;
    const m = p.url ? URL_RE.exec(p.url) : null;
    const c = CODE_RE.exec(prob.code);
    const key = m
      ? `${m[1] ?? m[3]}/${(m[2] ?? m[4])!.toUpperCase()}`
      : c
        ? `${c[1]}/${c[2]!.toUpperCase()}`
        : null;
    if (key && !map.has(key)) map.set(key, prob.id);
  }
  return map;
}

export interface JudgeAccept {
  problemId: string;
  submissionId: number;
  /** Local wall time of the submission, with offset (the acceptance's date, H-17). */
  submittedAt: string;
}

/**
 * The first accepted submission of each sheet problem that is not done yet and whose submission
 * has not been used before (so an Undo of an automatic acceptance sticks). Oldest first.
 */
export function newAccepts(
  index: ReadonlyMap<string, string>,
  subs: readonly CfSubmission[],
  isDone: (problemId: string) => boolean,
  used: ReadonlySet<number>,
): JudgeAccept[] {
  const first = new Map<string, CfSubmission>();
  for (const s of subs) {
    if (s.verdict !== 'OK') continue;
    const id = index.get(`${s.contestId}/${s.index.toUpperCase()}`);
    if (!id) continue;
    const prev = first.get(id);
    if (!prev || s.creationTimeSeconds < prev.creationTimeSeconds) first.set(id, s);
  }
  const out: JudgeAccept[] = [];
  for (const [problemId, s] of first) {
    if (isDone(problemId) || used.has(s.id)) continue;
    const ms = s.creationTimeSeconds * 1000;
    out.push({
      problemId,
      submissionId: s.id,
      submittedAt: formatWall(ms, -new Date(ms).getTimezoneOffset()),
    });
  }
  return out.sort((a, b) => Date.parse(a.submittedAt) - Date.parse(b.submittedAt));
}

/**
 * H-20: verdicts that end a submission without acceptance. TESTING (still in the queue), OK and an
 * unknown verdict are left out; the card's copy for each lives in the UI strings.
 */
export const CF_REJECTED = [
  'WRONG_ANSWER',
  'TIME_LIMIT_EXCEEDED',
  'MEMORY_LIMIT_EXCEEDED',
  'RUNTIME_ERROR',
  'IDLENESS_LIMIT_EXCEEDED',
  'PRESENTATION_ERROR',
  'SECURITY_VIOLATED',
  'COMPILATION_ERROR',
  'CHALLENGED',
  'SKIPPED',
  'REJECTED',
  'PARTIAL',
  'FAILED',
  'CRASHED',
  'INPUT_PREPARATION_CRASHED',
] as const;
export type CfRejected = (typeof CF_REJECTED)[number];
const REJECTED = new Set<string>(CF_REJECTED);

/** Verdicts that name the test they failed on. */
export const CF_ON_TEST: ReadonlySet<string> = new Set([
  'WRONG_ANSWER',
  'TIME_LIMIT_EXCEEDED',
  'MEMORY_LIMIT_EXCEEDED',
  'RUNTIME_ERROR',
  'IDLENESS_LIMIT_EXCEEDED',
  'PRESENTATION_ERROR',
  'SECURITY_VIOLATED',
]);

export interface JudgeVerdict {
  problemId: string;
  submissionId: number;
  submittedAt: string;
  verdict: CfRejected;
  /** The failing test (1-based) for the verdicts in CF_ON_TEST; else null. */
  test: number | null;
}

/**
 * H-20: rejected submissions on one problem made at or after `sinceMs` (the attempt's start) and not
 * recorded yet. Oldest first.
 */
export function newRejections(
  index: ReadonlyMap<string, string>,
  subs: readonly CfSubmission[],
  problemId: string,
  sinceMs: number,
  used: ReadonlySet<number>,
): JudgeVerdict[] {
  const out: JudgeVerdict[] = [];
  for (const s of subs) {
    if (!s.verdict || !REJECTED.has(s.verdict) || used.has(s.id)) continue;
    if (index.get(`${s.contestId}/${s.index.toUpperCase()}`) !== problemId) continue;
    const ms = s.creationTimeSeconds * 1000;
    if (ms < sinceMs) continue;
    out.push({
      problemId,
      submissionId: s.id,
      submittedAt: formatWall(ms, -new Date(ms).getTimezoneOffset()),
      verdict: s.verdict as CfRejected,
      test: CF_ON_TEST.has(s.verdict) && s.passedTestCount !== null ? s.passedTestCount + 1 : null,
    });
  }
  return out.sort((a, b) => Date.parse(a.submittedAt) - Date.parse(b.submittedAt));
}
