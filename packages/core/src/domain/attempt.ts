/**
 * Attempt state machine (state-management.md §2) as a pure reducer over the event log.
 * Behaviour mirrors the prototype's useAttemptSim.ts; Undo is a compensating event (§5).
 */
import { intervalMs } from './time';
import { SOLVE_PHASES, type DomainEvent, type EventType, type SolvePhase, type Stamp } from './types';

/** STARTING is presentation only (the first 1.6 s after a start), so the data model has 'running'. */
export type AttemptPhase = 'ready' | 'running' | 'paused' | 'deferred' | 'accepted';

export interface Interval {
  from: Stamp;
  to: Stamp;
  ms: number;
  phase: SolvePhase;
  sessionId: string | null;
}

interface ResetSnapshot {
  intervals: Interval[];
  phase: AttemptPhase;
  solvePhase: SolvePhase;
  verdict: string | null;
  started: boolean;
}

export interface JudgeTry {
  submissionId: number;
  /** Codeforces verdict code ("WRONG_ANSWER"). */
  verdict: string;
  test: number | null;
  submittedAt: string;
}

export interface AttemptState {
  attemptId: string;
  phase: AttemptPhase;
  /** Closed running intervals (removed by reset, restored by its undo). */
  intervals: Interval[];
  /** Start of the running interval, if any. */
  openSince: Stamp | null;
  openSessionId: string | null;
  /** The solving phase time is attributed to (G-1; default Read). */
  solvePhase: SolvePhase;
  assisted: boolean;
  verdict: string | null;
  /** Ever started (since the last reset): decides where Undo of an acceptance returns to (FR-14). */
  started: boolean;
  /** Stamp of the last `start` (from Ready or Deferred): the STARTING window is measured from it. */
  lastStartAt: Stamp | null;
  /** Stamp of the earliest acceptance still in force. */
  acceptedAt: Stamp | null;
  /** H-17: the judge that reported that acceptance ("codeforces"), or null when marked by hand. */
  acceptedVia: string | null;
  /** H-20: rejected judge submissions in this attempt, oldest first (the card's try trail). */
  judgeTries: JudgeTry[];
  /** H-19: a revision of a problem already solved; it never changes the problem's status or first acceptance. */
  revision: boolean;
  /** Stamps of leave events still in force (for History "deferred"). */
  leftAt: Stamp[];
  /** True after a reset that hasn't been undone: the attempt's time is void. */
  wasReset: boolean;
  /** Last applied seq. */
  seq: number;
  /** Per-event bookkeeping needed for compensation. */
  readonly memo: ReadonlyMap<number, { type: EventType; snapshot?: ResetSnapshot; prevPhase?: AttemptPhase }>;
}

export function initialAttempt(attemptId: string): AttemptState {
  return {
    attemptId,
    phase: 'ready',
    intervals: [],
    openSince: null,
    openSessionId: null,
    solvePhase: 'read',
    assisted: false,
    verdict: null,
    started: false,
    lastStartAt: null,
    acceptedAt: null,
    acceptedVia: null,
    revision: false,
    judgeTries: [],
    leftAt: [],
    wasReset: false,
    seq: 0,
    memo: new Map(),
  };
}

const TIMED: readonly AttemptPhase[] = ['running', 'paused', 'deferred'];

/** Which events the machine accepts in a state (the guards). `undo` is checked by `canUndo`. */
export function canApply(s: AttemptState, type: Exclude<EventType, 'undo'>): boolean {
  switch (type) {
    case 'start':
      return s.phase === 'ready' || s.phase === 'deferred';
    case 'pause':
      return s.phase === 'running';
    case 'resume':
      return s.phase === 'paused';
    case 'accept':
      return s.phase !== 'accepted';
    case 'leave':
      return s.phase === 'running' || s.phase === 'paused';
    case 'reset':
      return TIMED.includes(s.phase);
    case 'phase_changed':
      return s.phase === 'running' || s.phase === 'paused';
    case 'help_marked':
      return s.started && !s.assisted;
    case 'help_unmarked':
      return s.assisted;
    case 'verdict':
      return s.phase !== 'accepted' && s.phase !== 'ready';
    case 'unaccept':
      return s.phase === 'accepted';
  }
}

/** Undo applies to accept, leave (defer), reset and the help marks (state-management.md §2). */
export function canUndo(s: AttemptState, targetSeq: number): boolean {
  const m = s.memo.get(targetSeq);
  if (!m) return false;
  switch (m.type) {
    case 'accept':
      return s.phase === 'accepted';
    case 'leave':
      return s.phase === 'deferred';
    case 'reset':
      return s.wasReset && s.phase === 'ready';
    case 'help_marked':
      return s.assisted;
    case 'help_unmarked':
      return !s.assisted;
    default:
      return false;
  }
}

/** Whether the attempt is running after this state (mirrored to Rust as `running_after`). */
export const isRunning = (s: AttemptState) => s.openSince !== null;

function close(s: AttemptState, at: Stamp): AttemptState {
  if (!s.openSince) return s;
  const iv: Interval = {
    from: s.openSince,
    to: at,
    ms: intervalMs(s.openSince, at),
    phase: s.solvePhase,
    sessionId: s.openSessionId,
  };
  return { ...s, intervals: [...s.intervals, iv], openSince: null, openSessionId: null };
}

function open(s: AttemptState, e: DomainEvent): AttemptState {
  return { ...s, openSince: e.at, openSessionId: e.sessionId };
}

function remember(
  s: AttemptState,
  e: DomainEvent,
  extra: { snapshot?: ResetSnapshot; prevPhase?: AttemptPhase } = {},
) {
  const memo = new Map(s.memo);
  memo.set(e.seq, { type: e.type, ...extra });
  return memo;
}

/** Apply one event. Events the guards reject are ignored, so replaying any log is total and deterministic. */
export function applyEvent(s0: AttemptState, e: DomainEvent): AttemptState {
  const s: AttemptState = { ...s0, seq: e.seq, revision: s0.revision || e.payload?.revision === true };
  switch (e.type) {
    case 'start':
      if (!canApply(s0, 'start')) return s;
      return { ...open(s, e), phase: 'running', started: true, lastStartAt: e.at, memo: remember(s, e) };
    case 'pause':
      if (!canApply(s0, 'pause')) return s;
      return { ...close(s, e.at), phase: 'paused', memo: remember(s, e) };
    case 'resume':
      if (!canApply(s0, 'resume')) return s;
      return { ...open(s, e), phase: 'running', memo: remember(s, e) };
    case 'accept': {
      if (!canApply(s0, 'accept')) return s;
      const c = close(s, e.at);
      const via = typeof e.payload?.via === 'string' ? e.payload.via : null;
      return {
        ...c,
        phase: 'accepted',
        verdict: null,
        acceptedAt: s0.acceptedAt ?? acceptStamp(e),
        acceptedVia: s0.acceptedAt ? s0.acceptedVia : via,
        memo: remember(s, e, { prevPhase: s0.phase }),
      };
    }
    case 'leave':
      if (!canApply(s0, 'leave')) return s;
      return { ...close(s, e.at), phase: 'deferred', leftAt: [...s0.leftAt, e.at], memo: remember(s, e) };
    case 'reset': {
      if (!canApply(s0, 'reset')) return s;
      const c = close(s, e.at);
      const snapshot: ResetSnapshot = {
        intervals: c.intervals,
        phase: s0.phase,
        solvePhase: s0.solvePhase,
        verdict: s0.verdict,
        started: s0.started,
      };
      return {
        ...c,
        phase: 'ready',
        intervals: [],
        solvePhase: 'read',
        verdict: null,
        started: false,
        wasReset: true,
        memo: remember(s, e, { snapshot }),
      };
    }
    case 'phase_changed': {
      const phase = e.payload?.phase;
      if (!canApply(s0, 'phase_changed') || !SOLVE_PHASES.includes(phase as SolvePhase)) return s;
      if (phase === s0.solvePhase) return s;
      // Split the running interval so earlier time stays with the earlier phase.
      const c = s0.openSince ? open(close(s, e.at), e) : s;
      return { ...c, solvePhase: phase as SolvePhase, memo: remember(s, e) };
    }
    case 'help_marked':
      if (!canApply(s0, 'help_marked')) return s;
      return { ...s, assisted: true, memo: remember(s, e) };
    case 'help_unmarked':
      if (!canApply(s0, 'help_unmarked')) return s;
      return { ...s, assisted: false, memo: remember(s, e) };
    case 'verdict': {
      if (!canApply(s0, 'verdict')) return s;
      const p = e.payload;
      // H-20: a judge's verdict joins the try trail; the card words it (the latest try wins).
      if (p && typeof p.verdict === 'string' && typeof p.submissionId === 'number') {
        const tryOf: JudgeTry = {
          submissionId: p.submissionId,
          verdict: p.verdict,
          test: typeof p.test === 'number' ? p.test : null,
          submittedAt: typeof p.submittedAt === 'string' ? p.submittedAt : e.at.wall,
        };
        return { ...s, verdict: null, judgeTries: [...s.judgeTries, tryOf], memo: remember(s, e) };
      }
      const text = p?.text;
      if (typeof text !== 'string') return s;
      return { ...s, verdict: text, memo: remember(s, e) };
    }
    case 'unaccept':
      if (!canApply(s0, 'unaccept')) return s;
      return { ...s, phase: 'paused', acceptedAt: null, acceptedVia: null, memo: remember(s, e) };
    case 'undo':
      return undo(s, e);
  }
}

function undo(s: AttemptState, e: DomainEvent): AttemptState {
  const target = e.undoesSeq;
  if (target == null || !canUndo(s, target)) return s;
  const m = s.memo.get(target)!;
  const memo = new Map(s.memo);
  memo.delete(target); // an event is undone once
  const base = { ...s, memo };
  switch (m.type) {
    case 'accept':
      // FR-14: back to the problem paused, or Ready if it was never started. Time after the accept is not counted.
      return { ...base, phase: s.started ? 'paused' : 'ready', acceptedAt: null, acceptedVia: null };
    case 'leave':
      // state-management §2: Undo of a defer goes back and resumes solving.
      return { ...open(base, e), phase: 'running', leftAt: s.leftAt.slice(0, -1) };
    case 'reset': {
      const snap = m.snapshot!;
      const restored: AttemptState = {
        ...base,
        intervals: snap.intervals,
        solvePhase: snap.solvePhase,
        verdict: snap.verdict,
        started: snap.started,
        wasReset: false,
        phase: snap.phase,
      };
      // A running attempt runs again from the undo; the time it was reset is not counted.
      return snap.phase === 'running' ? open(restored, e) : restored;
    }
    case 'help_marked':
      return { ...base, assisted: false };
    case 'help_unmarked':
      return { ...base, assisted: true };
    default:
      return s;
  }
}

/**
 * When an acceptance happened: the judge's submission time (H-17) when the event carries one that
 * is not in the future, else the event's own stamp. Only the wall time is used for acceptances.
 */
function acceptStamp(e: DomainEvent): Stamp {
  const at = e.payload?.submittedAt;
  if (typeof at !== 'string') return e.at;
  const ms = Date.parse(at);
  return Number.isFinite(ms) && ms <= Date.parse(e.at.wall) ? { ...e.at, wall: at } : e.at;
}

/** Replay an attempt's events (in seq order). */
export function reduceAttempt(attemptId: string, events: readonly DomainEvent[]): AttemptState {
  let s = initialAttempt(attemptId);
  for (const e of events) if (e.attemptId === attemptId) s = applyEvent(s, e);
  return s;
}

/** Running time so far: closed intervals plus the open one up to `now` (same boot only). */
export function runningMs(s: AttemptState, now: Stamp | null): number {
  const closed = s.intervals.reduce((a, iv) => a + iv.ms, 0);
  return closed + (s.openSince && now ? intervalMs(s.openSince, now) : 0);
}

/** Running time per solving phase (FR-22), including the open interval. */
export function phaseMs(s: AttemptState, now: Stamp | null): Record<SolvePhase, number> {
  const out: Record<SolvePhase, number> = { read: 0, think: 0, code: 0, debug: 0 };
  for (const iv of s.intervals) out[iv.phase] += iv.ms;
  if (s.openSince && now) out[s.solvePhase] += intervalMs(s.openSince, now);
  return out;
}

/** All counted intervals, the open one closed at `now`. */
export function countedIntervals(s: AttemptState, now: Stamp | null): Interval[] {
  if (!s.openSince || !now) return s.intervals;
  return [
    ...s.intervals,
    {
      from: s.openSince,
      to: now,
      ms: intervalMs(s.openSince, now),
      phase: s.solvePhase,
      sessionId: s.openSessionId,
    },
  ];
}

/** Presentation: the 1.6 s "Tracking started · opening…" window after a start (FR-11). */
export const STARTING_MS = 1600;
export function isStarting(s: AttemptState, now: Stamp | null): boolean {
  return (
    s.phase === 'running' &&
    s.lastStartAt !== null &&
    now !== null &&
    s.lastStartAt.bootId === now.bootId &&
    now.monoMs - s.lastStartAt.monoMs < STARTING_MS
  );
}
