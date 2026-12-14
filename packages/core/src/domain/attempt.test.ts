import { describe, expect, it } from 'vitest';
import {
  applyEvent,
  canApply,
  canUndo,
  initialAttempt,
  isRunning,
  isStarting,
  phaseMs,
  reduceAttempt,
  runningMs,
  type AttemptState,
} from './attempt';
import { ManualClock } from './store';
import type { DomainEvent, EventType } from './types';

/** A tiny event log builder over a manual clock. */
function log() {
  const clock = new ManualClock();
  const events: DomainEvent[] = [];
  let seq = 0;
  const api = {
    clock,
    events,
    e(type: EventType, payload: Record<string, unknown> | null = null, undoesSeq: number | null = null) {
      events.push({ seq: ++seq, attemptId: 'a', type, at: clock.now(), payload, undoesSeq, sessionId: 's1' });
      return seq;
    },
    wait(ms: number) {
      clock.advance(ms);
      return api;
    },
    state(): AttemptState {
      return reduceAttempt('a', events);
    },
    ms() {
      return runningMs(api.state(), clock.now());
    },
  };
  return api;
}

describe('attempt state machine (state-management.md §2)', () => {
  it('start → running, pause, resume, accept', () => {
    const l = log();
    l.e('start');
    expect(l.state().phase).toBe('running');
    l.wait(60_000).e('pause');
    expect(l.state().phase).toBe('paused');
    l.wait(30_000); // paused time is not counted
    l.e('resume');
    l.wait(15_000).e('accept');
    const s = l.state();
    expect(s.phase).toBe('accepted');
    expect(l.wait(99_000).ms()).toBe(75_000);
    expect(isRunning(s)).toBe(false);
  });

  it('guards reject events that do not apply, and replay ignores them', () => {
    const s = initialAttempt('a');
    expect(canApply(s, 'pause')).toBe(false);
    expect(canApply(s, 'resume')).toBe(false);
    expect(canApply(s, 'reset')).toBe(false); // ↺ hidden in READY
    expect(canApply(s, 'leave')).toBe(false);
    expect(canApply(s, 'phase_changed')).toBe(false); // phases only during an attempt
    expect(canApply(s, 'help_marked')).toBe(false);
    expect(canApply(s, 'accept')).toBe(true); // ✓ from any non-accepted state
    const l = log();
    l.e('pause');
    l.e('resume');
    expect(l.state().phase).toBe('ready');
  });

  it('accepted: no reset, no phase keys, no second accept; unaccept → paused', () => {
    const l = log();
    l.e('start');
    l.wait(1000).e('accept');
    const s = l.state();
    for (const t of ['reset', 'phase_changed', 'accept', 'pause', 'leave', 'verdict'] as const)
      expect(canApply(s, t), t).toBe(false);
    l.e('unaccept');
    expect(l.state().phase).toBe('paused');
    expect(l.state().acceptedAt).toBeNull();
  });

  it('leave defers with time kept; ▶ resumes the same attempt (FR-15, FR-16)', () => {
    const l = log();
    l.e('start');
    l.wait(120_000).e('leave');
    expect(l.state().phase).toBe('deferred');
    expect(l.wait(500_000).ms()).toBe(120_000);
    l.e('start');
    expect(l.state().phase).toBe('running');
    expect(l.wait(10_000).ms()).toBe(130_000);
  });

  it('reset removes the time and returns to Ready (FR-17, BR-5)', () => {
    const l = log();
    l.e('start');
    l.wait(90_000).e('reset');
    const s = l.state();
    expect(s.phase).toBe('ready');
    expect(s.wasReset).toBe(true);
    expect(l.ms()).toBe(0);
  });

  it('phase time follows the selected phase, frozen while paused (FR-22, G-1)', () => {
    const l = log();
    l.e('start');
    l.wait(10_000).e('phase_changed', { phase: 'think' });
    l.wait(20_000).e('pause');
    l.e('phase_changed', { phase: 'code' }); // allowed while paused, no time attributed
    l.wait(50_000).e('resume');
    l.wait(5_000);
    expect(phaseMs(l.state(), l.clock.now())).toEqual({ read: 10_000, think: 20_000, code: 5_000, debug: 0 });
    l.e('phase_changed', { phase: 'nonsense' });
    expect(l.state().solvePhase).toBe('code');
  });

  it('verdicts show without ending the attempt (FR-21) and clear on accept', () => {
    const l = log();
    l.e('start');
    l.e('verdict', { text: 'Wrong answer on test 4' });
    expect(l.state()).toMatchObject({ phase: 'running', verdict: 'Wrong answer on test 4' });
    l.e('accept');
    expect(l.state().verdict).toBeNull();
  });

  it('marks help on a started attempt only, and unmarks it', () => {
    const l = log();
    l.e('help_marked');
    expect(l.state().assisted).toBe(false);
    l.e('start');
    l.e('help_marked');
    expect(l.state().assisted).toBe(true);
    l.e('help_unmarked');
    expect(l.state().assisted).toBe(false);
  });
});

describe('undo is a compensating event (state-management.md §5, FR-14, G-2)', () => {
  it('undo of an acceptance returns to Paused with no time counted after the accept', () => {
    const l = log();
    l.e('start');
    const acc = l.wait(60_000).e('accept');
    l.wait(3_000).e('undo', null, acc);
    expect(l.state().phase).toBe('paused');
    expect(l.wait(10_000).ms()).toBe(60_000);
    expect(l.state().acceptedAt).toBeNull();
  });

  it('undo of an acceptance from Ready (never started) returns to Ready', () => {
    const l = log();
    const acc = l.e('accept');
    l.e('undo', null, acc);
    expect(l.state().phase).toBe('ready');
  });

  it('undo of a defer goes back to solving', () => {
    const l = log();
    l.e('start');
    const leave = l.wait(30_000).e('leave');
    l.wait(4_000).e('undo', null, leave);
    expect(l.state().phase).toBe('running');
    expect(l.state().leftAt).toEqual([]);
    expect(l.wait(10_000).ms()).toBe(40_000); // away time is not counted
  });

  it('undo of a reset restores the time and the running state', () => {
    const l = log();
    l.e('start');
    l.wait(45_000).e('phase_changed', { phase: 'debug' });
    const reset = l.wait(15_000).e('reset');
    l.wait(2_000).e('undo', null, reset);
    const s = l.state();
    expect(s.phase).toBe('running');
    expect(s.solvePhase).toBe('debug');
    expect(l.wait(5_000).ms()).toBe(65_000);
  });

  it('undo of a reset from Paused stays paused', () => {
    const l = log();
    l.e('start');
    l.wait(20_000).e('pause');
    const reset = l.e('reset');
    l.e('undo', null, reset);
    expect(l.state().phase).toBe('paused');
    expect(l.wait(9_000).ms()).toBe(20_000);
  });

  it('undo of the help mark removes it; an event is undone only once; others cannot be undone', () => {
    const l = log();
    const start = l.e('start');
    const help = l.e('help_marked');
    l.e('undo', null, help);
    expect(l.state().assisted).toBe(false);
    expect(canUndo(l.state(), help)).toBe(false);
    expect(canUndo(l.state(), start)).toBe(false);
    l.e('undo', null, start);
    expect(l.state().phase).toBe('running');
  });

  it('an acceptance undone after unaccept is a no-op', () => {
    const l = log();
    const acc = l.e('accept');
    l.e('unaccept');
    l.e('undo', null, acc);
    expect(l.state().phase).toBe('paused');
  });
});

describe('timing (state-management.md §4, EC-4, EC-6)', () => {
  it('sleep is never counted (monotonic clock excludes suspend)', () => {
    const l = log();
    l.e('start');
    l.wait(10_000);
    l.clock.sleep(3_600_000);
    l.wait(5_000);
    expect(l.ms()).toBe(15_000);
  });

  it('wall-clock changes never change durations', () => {
    const l = log();
    l.e('start');
    l.clock.shiftWall(-7_200_000);
    l.wait(8_000).e('pause');
    expect(l.ms()).toBe(8_000);
  });

  it('an interval that spans a reboot counts nothing past it', () => {
    const l = log();
    l.e('start');
    l.wait(4_000);
    l.clock.reboot('boot-2');
    l.e('pause');
    expect(l.ms()).toBe(0);
  });

  it('STARTING lasts 1.6 s after a start, not after a resume', () => {
    const l = log();
    l.e('start');
    expect(isStarting(l.state(), l.clock.now())).toBe(true);
    l.wait(1_599);
    expect(isStarting(l.state(), l.clock.now())).toBe(true);
    l.wait(1);
    expect(isStarting(l.state(), l.clock.now())).toBe(false);
    l.e('pause');
    l.e('resume');
    expect(isStarting(l.state(), l.clock.now())).toBe(false);
  });

  it('applyEvent keeps unrelated state untouched', () => {
    const s = initialAttempt('a');
    const next = applyEvent(s, {
      seq: 1,
      attemptId: 'a',
      type: 'undo',
      at: { wall: '2026-12-07T19:00:00.000+02:00', monoMs: 1, bootId: 'b' },
      payload: null,
      undoesSeq: 99,
      sessionId: null,
    });
    expect(next.phase).toBe('ready');
    expect(next.seq).toBe(1);
  });
});
