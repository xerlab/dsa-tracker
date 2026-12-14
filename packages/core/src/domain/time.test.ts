import { describe, expect, it } from 'vitest';
import { formatWall } from './store';
import { addDays, dayDiff, intervalMs, localDate, msOfDay, splitByDay, weekdayFromSaturday } from './time';

describe('time helpers', () => {
  it('measures within one boot only', () => {
    const a = { wall: '2026-12-07T10:00:00+02:00', monoMs: 1000, bootId: 'x' };
    expect(intervalMs(a, { ...a, monoMs: 4000 })).toBe(3000);
    expect(intervalMs(a, { ...a, monoMs: 500 })).toBe(0);
    expect(intervalMs(a, { ...a, monoMs: 9000, bootId: 'y' })).toBe(0);
  });

  it('reads the local date and time of day in the recorded offset', () => {
    expect(localDate('2026-12-07T23:59:59.999+02:00')).toBe('2026-12-07');
    expect(localDate('2026-12-07T23:59:59Z')).toBe('2026-12-07');
    expect(msOfDay('2026-12-07T01:02:03.5+02:00')).toBe(3_723_500);
    expect(() => localDate('yesterday')).toThrow(/bad wall/);
    expect(() => msOfDay('nope')).toThrow(/bad wall/);
  });

  it('splits running time at local midnight (EC-5)', () => {
    expect(splitByDay('2026-12-07T23:50:00.000+02:00', 25 * 60_000)).toEqual([
      { date: '2026-12-07', ms: 10 * 60_000 },
      { date: '2026-12-08', ms: 15 * 60_000 },
    ]);
    expect(splitByDay('2026-12-07T10:00:00+02:00', 0)).toEqual([]);
    const long = splitByDay('2026-12-31T23:00:00+02:00', 26 * 3_600_000);
    expect(long.map((p) => p.date)).toEqual(['2026-12-31', '2027-01-01', '2027-01-02']);
    expect(long.reduce((a, p) => a + p.ms, 0)).toBe(26 * 3_600_000);
  });

  it('does date arithmetic with Saturday-first weeks (BR-14)', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(dayDiff('2026-12-07', '2026-12-27')).toBe(20);
    expect(weekdayFromSaturday('2026-12-05')).toBe(0); // a Saturday
    expect(weekdayFromSaturday('2026-12-11')).toBe(6); // a Friday
  });

  it('formats wall times with an offset', () => {
    expect(formatWall(Date.parse('2026-12-07T17:00:00Z'), 120)).toBe('2026-12-07T19:00:00.000+02:00');
    expect(formatWall(Date.parse('2026-12-07T17:00:00Z'), -330)).toBe('2026-12-07T11:30:00.000-05:30');
  });
});
