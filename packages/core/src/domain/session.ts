/**
 * Practice sessions (G-12, FR-23, FR-34). A session starts at the first action that records time or an
 * acceptance; it may cross midnight; it ends when the configured end condition is met (a session-ended
 * signal is exposed, G-16). Session time = running time of intervals opened in the session.
 */
import { countedIntervals } from './attempt';
import type { Ledger } from './ledger';
import { localDate } from './time';
import type { SessionSettings } from './settings';
import type { Session, Stamp } from './types';
import type { StatusIndex } from './progress';
import { DAILY_TARGET } from './plan';

export function openSession(sessions: readonly Session[]): Session | null {
  const last = sessions.at(-1);
  return last && last.endedAt === null ? last : null;
}

/** Running ms in a session (paused and idle time excluded, FR-34). */
export function sessionMs(ledger: Ledger, sessionId: string, now: Stamp | null): number {
  let ms = 0;
  for (const { state } of ledger.attempts.values())
    for (const iv of countedIntervals(state, now)) if (iv.sessionId === sessionId) ms += iv.ms;
  return ms;
}

/** Problems first accepted by an event of this session. */
export function sessionAccepted(
  ledger: Ledger,
  sessionId: string,
  events: readonly { seq: number; sessionId: string | null; type: string; attemptId: string }[],
): number {
  const ids = new Set<string>();
  for (const e of events) {
    if (e.type !== 'accept' || e.sessionId !== sessionId) continue;
    const a = ledger.attempts.get(e.attemptId);
    if (a && a.state.phase === 'accepted' && !a.state.revision) ids.add(a.attempt.problemId);
  }
  return ids.size;
}

/**
 * Q-4 (answered 2026-12-15): an open-ended session (the stopwatch case: no time or problem count to
 * reach) ends when the local day changes, and today starts from 0. A session with its own end
 * condition ("After a time", "After N problems") keeps counting down across midnight (G-12).
 */
export function sessionOutlivedItsDay(cfg: SessionSettings, startedAtWall: string, nowWall: string): boolean {
  return cfg.ends === 'open' && localDate(startedAtWall) !== localDate(nowWall);
}

/** The configured end condition (session settings `ends`); an open-ended session never ends by itself. */
export function sessionEnded(cfg: SessionSettings, ms: number, accepted: number): boolean {
  if (cfg.ends === 'open') return false;
  return cfg.ends === 'time' ? ms >= cfg.minutes * 60_000 : accepted >= cfg.problems;
}

/** Session ring tooltip data (FR-23): "N of M accepted · K to go for today's target · T practised". */
export function sessionProgress(
  status: StatusIndex,
  problemIds: Iterable<string>,
  today: string,
  sessionRunningMs: number,
  target = DAILY_TARGET,
) {
  let n = 0;
  for (const id of problemIds) if (status.firstAccepted(id) === today) n++;
  return { accepted: n, target, toGo: Math.max(0, target - n), complete: n >= target, ms: sessionRunningMs };
}

/** Today's unique first acceptances anywhere in the sheet. */
export function acceptedOn(status: StatusIndex, problemIds: Iterable<string>, date: string): number {
  let n = 0;
  for (const id of problemIds) if (status.firstAccepted(id) === date) n++;
  return n;
}

export const todayOf = (now: Stamp) => localDate(now.wall);
