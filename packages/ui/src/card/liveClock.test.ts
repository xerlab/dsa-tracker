import { describe, expect, it } from 'vitest';
import { LiveClock, offsetMinutes } from './liveClock';
import { trayTooltip, type CardView } from './view';

describe('LiveClock', () => {
  it('extrapolates wall and monotonic time from the last backend stamp, keeping the offset', () => {
    let perf = 1000;
    const c = new LiveClock(
      { wall: '2026-12-07T23:59:59.500+02:00', monoMs: 50_000, bootId: 'b' },
      () => perf,
    );
    perf += 750;
    expect(c.now()).toEqual({ wall: '2026-12-08T00:00:00.250+02:00', monoMs: 50_750, bootId: 'b' });
    c.sync({ wall: '2026-12-08T00:00:00.300+02:00', monoMs: 50_800, bootId: 'b' });
    expect(c.now().monoMs).toBe(50_800);
    perf -= 10; // the page clock never moves time backwards
    expect(c.now().monoMs).toBe(50_800);
  });

  it('reads offsets', () => {
    expect(offsetMinutes('2026-12-07T10:00:00-05:30')).toBe(-330);
    expect(offsetMinutes('2026-12-07T10:00:00Z')).toBe(0);
  });
});

describe('trayTooltip (taskbar pill copy)', () => {
  const v = (p: Partial<CardView>) =>
    ({
      phase: 'untouched',
      elapsedMs: 0,
      target: 1800,
      acceptedToday: 1,
      dailyTarget: 3,
      problem: { name: 'Summation of Four' },
      ...p,
    }) as CardView;
  it('mirrors the card', () => {
    expect(trayTooltip(null).tooltip).toBe('DSA Tracker');
    expect(trayTooltip(v({}))).toEqual({ state: 'idle', tooltip: '1/3 today' });
    expect(trayTooltip(v({ phase: 'solving', elapsedMs: 2_000 }))).toEqual({
      state: 'running',
      tooltip: '29:58 · Summation of Four',
    });
    expect(trayTooltip(v({ phase: 'solving', elapsedMs: 1865_000 }))).toEqual({
      state: 'overtime',
      tooltip: '1:05 over · Summation of Four',
    });
    expect(trayTooltip(v({ phase: 'solving', elapsedMs: 65_000, target: undefined })).tooltip).toBe(
      '1:05 · Summation of Four',
    );
    expect(trayTooltip(v({ phase: 'paused', elapsedMs: 5_000 }))).toEqual({
      state: 'paused',
      tooltip: 'Paused · Summation of Four',
    });
  });
  it('gives the shell a clock base while running, so the tooltip keeps ticking when hidden', () => {
    expect(trayTooltip(v({ phase: 'solving', elapsedMs: 2_000 }), 50_000).live).toEqual({
      elapsedMs: 2_000,
      atMonoMs: 50_000,
      targetSec: 1800,
      name: 'Summation of Four',
    });
    expect(trayTooltip(v({ phase: 'solving', elapsedMs: 2_000, target: undefined }), 1).live?.targetSec).toBe(
      null,
    );
    expect(trayTooltip(v({ phase: 'paused', elapsedMs: 2_000 }), 50_000).live).toBeUndefined();
  });
});
