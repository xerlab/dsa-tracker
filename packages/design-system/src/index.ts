/** Design system: tokens, base CSS, icons and primitives ported from prototype/src/design-system. */
import './tokens/base.css';
import './tokens/palettes.css';
import '@fontsource-variable/manrope/wght.css';

export * from './tokens/tokens';
export * from './icons/Icon';
export * from './primitives/controls';
export * from './primitives/surfaces';
export * from './domain/TimerRing';
export * from './domain/problem';

/** Flyout measurements that must be respected exactly (CLAUDE.md §5). */
export const FLYOUT = {
  width: 640,
  padding: { top: 6, inline: 28, bottom: 14 },
} as const;

export const contentWidth = FLYOUT.width - 2 * FLYOUT.padding.inline;

/** Problems block colour (user setting, default Teal; design-system.md §1.5). Sky = the base ramp. */
export const PALETTES = ['teal', 'green', 'indigo', 'amber', 'sky'] as const;
export type Palette = (typeof PALETTES)[number];
export const DEFAULT_PALETTE: Palette = 'teal';
