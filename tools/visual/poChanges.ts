/**
 * Changes the product owner approved after the prototype and its reference screenshots were made
 * (decision log, section H). The parity specs add this CSS to the *prototype* pages, so the rest of
 * the design still compares pixel for pixel. Each rule names its decision.
 */
export const PROTOTYPE_PO_CHANGES = [
  // H-9: hover and keyboard focus tint a grid box instead of drawing a ring around it.
  `button[class*="_cell_"]:hover:not(:disabled) {
     box-shadow: none;
     background-image: linear-gradient(color-mix(in srgb, var(--fg1) 16%, transparent), color-mix(in srgb, var(--fg1) 16%, transparent));
   }`,
  `button[class*="_cell_"][data-today='true']:hover:not(:disabled) { box-shadow: inset 0 0 0 1.5px var(--acc); }`,
  // H-13: the selected box is the strongest tint, with no ring.
  `button[class*="_cell_"][aria-pressed='true'], button[class*="_cell_"][aria-pressed='true']:hover:not(:disabled) {
     box-shadow: none;
     background-image: linear-gradient(color-mix(in srgb, var(--fg1) 40%, transparent), color-mix(in srgb, var(--fg1) 40%, transparent));
   }`,
  `button[class*="_cell_"][aria-pressed='true'][data-today='true'],
   button[class*="_cell_"][aria-pressed='true'][data-today='true']:hover:not(:disabled) { box-shadow: inset 0 0 0 1.5px var(--acc); }`,
  // H-10: the Problems block's bottom row keeps the challenge button's 28 px when the hover line
  // replaces it.
  `[class*="_below_"]:has(> [class*="_challengeBtn_"], > [class*="_hoverLine_"]) { height: 28px; }`,
  // H-14: the upper area's blocks have 12 px above them (6 px in the prototype).
  `[class*="_panel_"] { padding-top: 12px; }`,
].join('\n');
