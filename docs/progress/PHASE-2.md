# Phase 2: Design system port report

| | |
|---|---|
| Dates | 2026-12-14 → 2026-12-14 |
| Commits | ae7d8fd…(this commit) (3) |
| Result | Complete with exceptions: no product-owner sign-off on the visuals yet (parity with the prototype stands in), and CI on hosted runners waits on Q-1 |

## Built
- `packages/design-system` now holds the approved components (components.md A.1–A.3), ported from `prototype/src/design-system` with the same anatomy, CSS values and copy:
  - **Icon**: Fluent 16 px as a CSS mask; the prototype's 61-icon registry, including `byTopic`, `byLevel`, `practicing` and `bookBulb`. Vite inlines the SVGs, so nothing is fetched.
  - **Primitives**: IconButton, Button, SegmentedControl, **IconSwitch** (moved here from `explore/Problems.tsx`), Switch, Stepper, Dot, **Select**, **TimeSelect** (no visible scrollbar in its columns).
  - **Surfaces**: Flyout (640 px, 6/28/14), Divider, SettingRow, Tooltip.
  - **Domain**: TimerRing (approved `display="icon"` only), TimeReadout, **Clock** (Manrope Variable 200, 56 px, `--fg2` ink, hundredths on the same baseline), Tag, KindTag, ProblemTitle (16/22, 500; subtitle "category · CF rating · judge · level"), SessionTimer. `formatDuration`/`spokenDuration` stay in `core` and are reused.
  - **Problems palettes** (`palettes.css`, Teal default, plus Green, Indigo, Amber and Sky) and the typed token mirror `tokens.ts`.
- Not ported, as components.md §C says: Chip, Tick, ExpandToggle, Popover, Inset, ListRow, RingButton, TaskbarMock, ActionsCard/ProblemActions/AttemptStatus/StatusRow, the stage-1 grids, and the non-icon TimerRing display.
- **Component gallery** `tools/visual/gallery` (`npm run gallery`, port 1430): each case shows the production component next to the prototype's own component with the same props.

## Requirements closed
None is Done yet: each one also needs its screens (P4–P7) or a Linux run. Progress is in the tracker (NFR-6, NFR-7, NFR-8, NFR-11, F-6 are In progress).

## Exit criteria
| Criterion (ROADMAP) | Met? | Evidence |
|---|---|---|
| Component tests pass | Yes | `packages/design-system/src/components.test.tsx`: 30 tests (roles, names, keyboard, states, labels, formats), plus axe with no violations in both themes (colour contrast is left to the browser checks, since jsdom has no layout) |
| Visual snapshots approved | Partly | `tools/visual/parity.spec.ts`: all 16 gallery cases are **pixel-identical** to the prototype's components in Chromium and WebKit, light and dark (popups opened, hover removed, animations off). Gallery screenshots: `docs/progress/evidence/phase-2/gallery-*.png`. The product owner has not reviewed them; the prototype is the approved reference. |
| Both themes work | Yes | Parity runs per theme; axe runs per theme |
| Reduced motion respected | Yes | `tools/visual/motion.spec.ts`: with `prefers-reduced-motion: reduce`, the pulsing Dot and the popup entry animation are `none`; without it they run |

## Visual comparison
| Shot | Light diff | Dark diff | Notes |
|---|---|---|---|
| 16 component cases (gallery vs prototype components) | 0 px | 0 px | Chromium and WebKit. The open TimeSelect's hour column can land 1 px apart after `scrollIntoView({block:'center'})` in WebKit; the spec checks that the gap is ≤ 1 px and aligns it before comparing. |
| Full screens vs `/screenshots` | — | — | Starts with the card in Phase 4 (needs the test mode and fixtures). |

## Test and CI results
- Unit + component: Vitest 91 tests in 9 files · Python 6 · Visual 8 (2 specs × 2 themes/cases × 2 engines) · Rust 17 + 1.
- `npm run ci` on Windows 10: exit 0 in 50 s.
- `npm run build:web`: the bundle contains 26 local font files and no external asset URLs (only React's error-doc string and the skeleton's problem link).
- CI: Windows ✓ (local) · Ubuntu not run (Q-1).

## Deviations from the docs
| What | Why | Doc updated? |
|---|---|---|
| SegmentedControl and IconSwitch move the selection with the arrow keys, with a single tab stop (roving tabindex) | Keyboard reachability (NFR-7) with the standard radio-group pattern; the prototype only had click and Tab. Nothing visual changes. | No (behaviour within NFR-7) |
| ProblemTitle takes plain props (name, judge, level, topic, rating, difficulty, badges, subExtra) instead of the prototype's sample `ProblemPreview` | Decouples the design system from data types; the output is the same, as parity shows | No |

## Decisions made (technical)
- TD-14: visual parity is checked against the **prototype's own components** compiled into the gallery page, not only against stored baselines. That catches any drift from the reference immediately, needs no approved baseline images, and runs the same on any OS.
- TD-15: component tests run in jsdom (opted in per file with `// @vitest-environment jsdom`), with Testing Library and axe-core; CSS modules use non-scoped class names in tests.

## OPEN seams added
None.

## Not verified
- **Ubuntu / WebKitGTK**: WebKit here is Playwright's WebKit on Windows, not WebKitGTK on Linux. Run `npx playwright install --with-deps chromium webkit && npm run test:visual` on Ubuntu (or the hosted CI after Q-1).
- **Colour contrast (WCAG AA)** is not measured yet (axe's contrast rule needs real layout). Planned with the screen checks in Phase 4 (axe in Playwright).
- **Hover, pressed and focus-ring visuals** are not part of the parity cases (only rest, on, disabled and open states). A human can check them in `npm run gallery` with the mouse and Tab; automated hover cases can be added with the card.
- **Fractional display scaling** (125 %, 150 %): the gallery runs at 100 %.

## Next
- Phase 3: SQLite schema and migrations, event log with compensating Undo, the attempt state machine, interval maths, plan generation, selectors, recovery and property tests in `core`.
