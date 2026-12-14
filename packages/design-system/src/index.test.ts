import { expect, it } from 'vitest';
import { contentWidth, FLYOUT } from './index';

it('flyout content width is 584 px (640 − 2 × 28)', () => {
  expect(FLYOUT.width).toBe(640);
  expect(contentWidth).toBe(584);
});
