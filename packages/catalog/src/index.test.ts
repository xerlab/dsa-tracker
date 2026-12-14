import { expect, it } from 'vitest';
import { LEVELS } from './index';

it('level tabs add up to 1,158 placements', () => {
  expect(LEVELS.map((l) => l.id)).toEqual(['A', 'B', 'C1', 'C2', 'D1', 'D2', 'D3']);
  expect(LEVELS.reduce((s, l) => s + l.rows, 0)).toBe(1158);
});
