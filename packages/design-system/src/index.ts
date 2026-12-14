/** Phase 2 ports tokens.css, base.css, icons and primitives here. */

/** Flyout measurements that must be respected exactly (CLAUDE.md §5). */
export const FLYOUT = {
  width: 640,
  padding: { top: 6, inline: 28, bottom: 14 },
} as const;

export const contentWidth = FLYOUT.width - 2 * FLYOUT.padding.inline;
