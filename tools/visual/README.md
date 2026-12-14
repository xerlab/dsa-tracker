# Visual and accessibility checks

`npm run test:visual` (Playwright, `playwright.config.ts`) compares the production UI with the prototype's own components and pages. It also runs the accessibility pass.

## Engines
| Project | Engine | Stands for |
|---|---|---|
| `chromium` | Playwright's Chromium | WebView2 (Windows) |
| `webkit` | Playwright's WebKit | WebKitGTK (Linux) until a Linux machine runs the suite (Q-2) |
| `webview2` | Microsoft Edge (`channel: 'msedge'`) | WebView2 itself. Edge and the WebView2 runtime ship the same Chromium build (both 159.0.4402.55 on the build machine). This project runs only on Windows with Edge installed; set `DSA_VISUAL_EDGE=0` to skip it. |

## Display scaling
`DSA_VISUAL_DSF=1.25` (or 1.5, 2) runs every project at that device scale factor. Both sides scale together, so the same 0 px bar applies. Passed at 1.25, 1.5 and 2 in Edge on 2026-12-14.

## Tolerances
Both sides render in the same engine, at the same size and scale (deviceScaleFactor 1), with reduced motion emulated. So the bar is exact.

- **Per pixel:** `pixelmatch` with `threshold: 0.1`. This is the library's default perceptual colour distance. It absorbs anti-aliasing noise within one engine, not layout or colour changes.
- **Per image:** **0 differing pixels.** Any difference fails and writes `test-results/visual/*-diffs/<engine>-<theme>-<shot>-diff.png`.
- **Documented exception:** one box, ignored in one engine only (`ALLOW` in `flyout.spec.ts`):

  | Shot | Engine | Box (x, y, w, h) | Why |
  |---|---|---|---|
  | 57 settings Select open | WebKit | 432, 322, 8, 190 | The Topic list shows the sheet's 20 topics, while the prototype hard-codes 15 (PHASE-7.md, deviation 2). WebKit's always-visible scrollbar thumb is therefore shorter. The rows and text match. |

  Add a box only with a written reason, and never across text.

## Specs
| Spec | What |
|---|---|
| `parity.spec.ts` | 16 component cases against the prototype's components (gallery) |
| `upper.spec.ts` | the upper area: Problems, Learning and History (17 shots) |
| `flyout.spec.ts` | the whole flyout in test mode against the prototype's Explore page (shots 01–04, 50–59) |
| `motion.spec.ts` | the reduced-motion stops for the Dot pulse and popups |
| `a11y.spec.ts` | axe (WCAG 2.2 AA plus best practice) with contrast, across nine states; a keyboard-only Tab walk with focus-ring check; target sizes; and nothing moving under reduced motion. The findings caused by approved design values are listed in `DESIGN` and escalated as Q-8. |
