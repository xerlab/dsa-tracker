# Phase 6: Upper area — Problems (Learning and Practicing) and History report

| | |
|---|---|
| Dates | 2026-12-14 → 2026-12-14 |
| Commits | abc4c44, 4775a7b, c30cd9d, 8ce0c76, and the docs commit (5) |
| Result | Complete with exceptions: Windows only (Ubuntu waits on Q-1/Q-2). Every listed shot matches the prototype pixel for pixel in both themes and both engines. The challenge button and the Settings gear wait for Settings (Phase 7). |

## Built
- **Upper area in the flyout (P6.1)**:
  - Problems, a divider and History sit above the card.
  - The chevron expands and collapses the area with the card's 260 ms grid-rows transition, which is off under reduced motion.
  - The window follows the content height. The Phase 5 resize keeps the tray edge fixed.
  - The expanded state persists (`UiSettings.expanded`), and so do the Problems mode, the level and the History metric.
- **Problems block (P6.2–P6.4)** in `packages/ui/src/upper/ProblemsPanel.tsx`, a port of the prototype's markup, copy and CSS (approved variants only):
  - **Header:** the Learning/Practicing switch sits at the far right. By topic/By level appears only under Practicing. The head stat previews the hovered level tab, or the level in By topic.
  - **Practicing:**
    - the topic sidebar is 232 px wide with 30 px rows and rings, has no visible scrollbar, and fades over its last 18 px;
    - the grid has 14 px boxes in 12 rows, filled column by column, coloured by status, with the card's problem ringed;
    - the level picker above the grid disables levels with no problems (EC-13);
    - hovering a box shows the hover line;
    - the ⓘ popup lists the colours with counts, a status filter dims the rest, and an active filter shows as a removable chip;
    - the challenge button is labelled by scope.
  - **Learning:**
    - topics with started/total subtopics;
    - the path in sheet order: first level, state ring, done/total, and "Next up";
    - "+N smaller subtopics", which expands and collapses in place;
    - the three-state key;
    - "Finish ‹Topic›" as the challenge scope.
- **History block (P6.5)** in `HistoryPanel.tsx`:
  - half-year pages ("Jul – Dec 2026");
  - Saturday-first weeks with month labels and no weekday labels;
  - future days outlined, today ringed;
  - the Solved/Time thresholds;
  - the 124 px day column: hovered, else selected, else today;
  - the summary line and the Less → More legend.
- **One source of progress (P6.6, BR-15, FR-65):**
  - `useUpperArea` builds the rows from the catalog and the Tracker's status and ledger, and the days from the ledger's day index.
  - It rebuilds on every tracker change and once a minute, so running time adds up, but not on every clock frame.
  - An accept updates the grid, today's cell, the day column and the summary in the same render.
- **Test mode and whole-flyout parity (P6.7):**
  - `tools/visual/gallery/app.html` runs the production `App` over an in-memory store. It is seeded with the prototype's fixture: 495 practice items replayed as real start/help/leave/accept events, the 3-problem plan with the C1 lesson videos, the two challenges, and now fixed at 2026-12-07 19:42 (+02:00).
  - It lives with the visual tools, outside `apps/desktop`, so no app or Store build can include it (testing-strategy.md §2).
- **Fixes found on the way:**
  - **Problems colour:** it was set on the whole document (Phase 4), which recoloured the card and History. It now sits on the Problems block only (FR-59).
  - **Watch-first videos:** these were offered only on the first problem after a lesson group. FR-5/FR-40 attach them to the whole set that follows (UVA 10168 is the prototype's example). This was found by the whole-flyout comparison.

## Requirements closed
All of these are "In progress" in the tracker, because the Ubuntu run is missing (CLAUDE.md §6).

| ID | Test(s) | Evidence |
|---|---|---|
| AC-30 | `UpperArea.test.tsx` "starts on By level C1 … hovering tab B previews B" | `upper.spec.ts` shot 31 |
| AC-31 | "filters the grid to a topic in the level and shows the hover line" | shot 32 |
| AC-32 | "ⓘ lists four statuses that add up; a status filter dims the rest …" | shots 33, 34 |
| AC-33, EC-13 | "By topic lists every topic sheet-wide and disables empty levels" | shots 36–38 |
| AC-34 | "labels the challenge button by scope …", "shows "Challenge ·" when one exists" | shot 35 (hover fill) |
| AC-35 | `upperData.test.ts` "documented level totals", "counts only from the catalog" | — |
| AC-36 | "keeps Learning/Practicing at the far right …" | shots 30, 36, 45 |
| AC-37 | "shows Graph's subtopics with Next up …"; `upperData.test.ts` "Graph 84 subtopics" | shot 45 |
| AC-38 | same test (expand/collapse in place) | shot 46 |
| AC-39 | `upperData.test.ts` (no notes or NA; labels differ only by the tidy-up) | — |
| AC-40 | "shows only the half-year view, pages back once and not past today" | shots 40, 43 |
| AC-41 | "shows the hovered day, then the selected day or today" | shot 41 |
| AC-42 | `upperData.test.ts` "colours by the documented thresholds"; AC-43 test (Time) | shot 42 |
| AC-43, FR-65, BR-15 | "an accept updates today's cell, the summary and the Problems counts at once" | — |
| FR-50, FR-59 | `apps/desktop/src/App.test.tsx` (collapse persists; colour on Problems only; view state persists) | `evidence/phase-6/solving.png` (real window) |

## Exit criteria
| Criterion (ROADMAP) | Met? | Evidence |
|---|---|---|
| The ACs pass | Yes (Windows) | 23 upper-area tests + 3 app tests; axe clean |
| The visuals match | Yes, against the prototype's own panels and page | `upper.spec.ts` (17 shots) and `flyout.spec.ts` (shots 01–04): 0 px in Chromium and WebKit, light and dark |
| Runs on one Linux desktop | No | Q-1/Q-2 |

## Visual comparison
The method is TD-14 and TD-28: the production components (or the whole app) against the prototype's own, on the same data and the same click paths as `tools/capture-screenshots.py`, compared pixel by pixel.

| Shot | Light | Dark | Notes |
|---|---|---|---|
| 01, 02, 03, 04 (whole flyout) | 0 px | 0 px | Real `App` in test mode vs the prototype's Explore page; both engines. |
| 30–38 | 0 px | 0 px | Upper area, both engines. |
| 40–43 | 0 px | 0 px | History. |
| 45–48 | 0 px | 0 px | Learning. In 48 the tooltip is the native `title`, which is not in an element screenshot; the row hover background is. |

These are not literal comparisons against the PNGs in `/screenshots`. Those were taken at 1.5× scale, including the taskbar mock, from a page whose sample data contradicts itself (see Deviations). The prototype rendered live is the same source at 1×. For the upper area, shot 32 was checked by eye against the reference: the same counts, hover line, summary and day column.

## Test and CI results
- **Vitest:** 203 tests in 19 files (26 new for Phase 6, plus the watch-first regression test).
- **Core coverage:** above the 90 % branch gate.
- **Playwright:** 16 tests:
  - `parity.spec.ts`;
  - `motion.spec.ts`;
  - `upper.spec.ts`: 17 shots × 2 themes × 2 engines;
  - `flyout.spec.ts`: 4 shots × 2 themes × 2 engines.
- **Rust:** 34 unit + 2 kill/recover.
- **Tracker check:** OK, with 149 In progress and 39 Todo.
- **CI:** `npm run ci` exit 0 on Windows (local). Ubuntu not run.
- **Windows E2E** (`tools/e2e/kill-recover.ps1`) on the new debug build: PASS twice. The flyout is now the full height with the upper area. Screenshots are in `evidence/phase-6/`.

## Deviations from the docs
| What | Why | Doc updated? |
|---|---|---|
| **Inconsistent prototype data.** The test-mode fixture leaves out the plan's three problems (UVA 10168, CF515-D2-C, CF437-D2-B) from the sample history. | The prototype's sample history has all three accepted in November, while its card shows them as fresh. Its simulator and its history are separate. The app derives everything from one log (BR-15), so a Ready card for an accepted problem can't exist. Both sides of the whole-flyout comparison use the consistent fixture (`tools/visual/gallery/fixtureHistory.ts`). The component comparison in `upper.spec` uses it too. | TD-28 |
| **Hovering "All" in By topic** previews the whole topic. | The prototype parsed the tab text "All" as a level and showed "Graph · All 0 of 0". This is a bug fix; no shot hovers "All". | This report |
| **One outcome per problem and day.** A problem deferred and then accepted on the same day counts as accepted only, in that day's column. | This is the documented rule (data-model §4, `outcomeOf`). The prototype listed both items, so its "Deferred" count was one higher on 5 sample days. No shot shows those days. | This report |
| **Sessions carry over.** A session still open from an earlier day keeps its time on the card until its end condition. | This is G-12 (no idle detection) as built in Phase 3. The fixture replay ends each session at its accept so that "today" starts without one, as in the prototype. Flagged for the product owner below. | This report |

## Decisions made (technical)
- **TD-28: test mode and whole-flyout parity.**
  - The test mode is a page of the visual tools that runs the production `App` over `MemoryDomainStore`, seeded by replaying the prototype's fixture as Tracker events.
  - It is compared live with the prototype's own Explore page.
  - It is never part of the app build.
- **TD-29: upper-area data flow.**
  - The panels are presentational, fed by pure data helpers (`problemRows`, `halfYear`, `weekGrid`).
  - `useUpperArea` memoises them on `Tracker.version` plus the current minute.
  - Panel view state lives in the panels. The persisted choices go through `UiSettings`.

## OPEN seams added
- `ProblemsPanel.tsx`: `// OPEN: OQ-6 → G-16`. A box click only selects the box.
- `HistoryPanel.tsx`: `// OPEN: OQ-35`. The pager reaches one half-year back, as in the prototype.
- `App.tsx` (Phase 7):
  - `onChallenge` is a no-op until Settings → Challenges exists (FR-56);
  - `onOpenSettings` is not passed, so the app shows no gear yet (the test mode passes one).
- Unchanged and still OPEN:
  - **OQ-36:** the Covered rule (all solved);
  - **OQ-37:** no level filter in Learning;
  - **OQ-34:** subtopic tags shown as written.

## Not verified
- **Ubuntu / WebKitGTK in the real app.** Nothing ran on Linux (Q-1/Q-2). The WebKit engine was checked in Playwright only.
- **Small screens.** The expanded flyout is about 750 px tall, so on a 768 px screen minus the taskbar it may not fit. Nothing clamps or scrolls it. Neither the prototype nor the docs define this. To check, open the flyout on a 1366×768 display.
- **Keyboard walk-through** of the whole upper area with a screen reader. Only axe and the accessible-name tests ran.
- **Literal pixel comparison against the `/screenshots` PNGs.** As explained above, the comparison is against the live prototype.
- **Performance with years of history.** The rows and the day index are rebuilt on each change. With the fixture's 495 items this is instant; years of daily use were not measured (Phase 9 soak).

## For the product owner
- **The prototype's sample data contradicts itself**: the plan's three problems are both accepted in its history and fresh on its card. The app can't show both. It shows the history and the card from one log. Nothing to decide unless the reference screenshots must be reproduced literally.
- **A session left open yesterday shows its time on today's card**, until the session's end condition is met (G-12 has no idle or day boundary). Raised as **Q-4** in `QUESTIONS.md`, non-blocking.

## Next
- **Phase 7, Settings:**
  - Daily habit with TimeSelect;
  - Session and Problem timer, including adjust by difficulty;
  - Challenges: list, detail and new;
  - Appearance: theme and Problems colour;
  - the gear and the tray menu's `open-settings`;
  - the Problems challenge button opening Challenges with the scope filled in (shot 59);
  - the autostart toggle.
