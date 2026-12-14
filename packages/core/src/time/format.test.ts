import { describe, expect, it } from 'vitest';
import { formatDuration, spokenDuration } from './format';

describe('formatDuration', () => {
  it.each([
    [0, '0:00'],
    [1798, '29:58'],
    [1800, '30:00'],
    [3903, '1:05:03'],
    [-600, '10:00'], // overtime shows magnitude, no sign (B-21)
    [59.99, '0:59'],
  ])('%s s → %s', (sec, expected) => {
    expect(formatDuration(sec)).toBe(expected);
  });

  it('forces hours for the session timer', () => {
    expect(formatDuration(2, { forceHours: true })).toBe('0:00:02');
  });
});

describe('spokenDuration', () => {
  it.each([
    [0, '0 min'],
    [23 * 60, '23 min'],
    [3600, '1 h'],
    [3900, '1 h 5 min'],
    [40 * 60 + 20, '40 min'],
  ])('%s s → %s', (sec, expected) => {
    expect(spokenDuration(sec)).toBe(expected);
  });
});
