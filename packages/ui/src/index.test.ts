import { expect, it } from 'vitest';
import { readyStatus } from './index';

it('Ready status says "(sheet pace)" only when adjusting by difficulty (F-8)', () => {
  expect(readyStatus(30 * 60, false)).toBe('Ready · target 30 min');
  expect(readyStatus(40 * 60, true)).toBe('Ready · target 40 min (sheet pace)');
});
