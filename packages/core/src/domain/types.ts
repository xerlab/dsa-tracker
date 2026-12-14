/**
 * Domain event model (data-model.md §3, state-management.md §2–§5).
 * Events are append-only; the Rust side stamps them with its clock. Undo is a compensating `undo` event.
 */

/** A moment as recorded by the Rust clock: wall time with offset (dates) + monotonic ms and boot id (durations). */
export interface Stamp {
  /** ISO-8601 with offset, e.g. "2026-12-07T19:42:00.000+02:00". */
  wall: string;
  /** Monotonic milliseconds that exclude suspend (TD-5). */
  monoMs: number;
  bootId: string;
}

export type EventType =
  | 'start'
  | 'pause'
  | 'resume'
  | 'accept'
  | 'leave'
  | 'reset'
  | 'phase_changed'
  | 'help_marked'
  | 'help_unmarked'
  | 'verdict'
  | 'unaccept'
  | 'undo';

export type SolvePhase = 'read' | 'think' | 'code' | 'debug';
export const SOLVE_PHASES: readonly SolvePhase[] = ['read', 'think', 'code', 'debug'];

export type PauseReason = 'user' | 'suspend' | 'recovered' | 'quit';

export interface DomainEvent {
  seq: number;
  attemptId: string;
  type: EventType;
  at: Stamp;
  /** { reason } for pause, { phase } for phase_changed, { text } for verdict. */
  payload: Record<string, unknown> | null;
  undoesSeq: number | null;
  /** The practice session the event happened in (G-12). */
  sessionId: string | null;
}

export type ClockMode = 'countdown' | 'stopwatch';

export interface Attempt {
  id: string;
  problemId: string;
  createdAt: string;
  /** Frozen when the attempt is created at its first start (BR-10). Null in stopwatch-only attempts. */
  targetSec: number | null;
  targetSource: 'default' | 'sheet' | null;
  clockMode: ClockMode;
  catalogVersion: string;
}

export interface Session {
  id: string;
  startedAt: string;
  endedAt: string | null;
}
