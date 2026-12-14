# Phase 1: Curriculum catalog report

| | |
|---|---|
| Dates | 2026-12-14 → 2026-12-14 |
| Commits | 67d2b0d…(this commit) (4) |
| Result | Complete with exceptions (see below): three documented facts differ from the sheet (Q-3); hosted CI waits on Q-1 |

## Built
- **Importer** `packages/catalog/scripts/import_sheet.py` (Python 3.12 + openpyxl 3.1.5, pinned in `requirements.txt`). It reads `source-data/Junior_Training_Sheet_V7.0.xlsx` at build time and writes `packages/catalog/data/jts-7.0.json` (deterministic, ~0.8 MB, committed). It holds:
  - 1,158 placements in sheet order, each with its level, `seq`, `globalSeq` and source row;
  - name (null when the sheet has none), URL, raw fill and kind, video URL with its source (`formula` or `hyperlink`), resources, and lesson group;
  - 1,146 problems, one per canonical code (spaces removed, upper case), each with its judge, Topics-tab row, raw tags, family, FR-66 subtopics, difficulty, quality, category code, Codeforces rating, and the indexes of its placements;
  - topics with the prototype's labels (Untagged last), 35 ordered lesson groups (63 "Watch" videos), the FAQ pacing table parsed from FAQ row 5, the tab list, and `notes` for rows that need a human eye.
- **Expected facts** `packages/catalog/expected-facts.json`, written by hand from `data-model.md` §1.1 and G-3/G-7/G-8. Where the sheet disagrees, the documented value stays and the difference is listed under `pendingDeltas` with its rows and Q-3.
- **Codeforces ratings** `packages/catalog/scripts/fetch_cf_ratings.py` (run by hand) → `data/codeforces-ratings.json`, with `source`, `fetchedAt`, and 616 of 759 Codeforces problems rated. Gym and SGU problems have no rating. Builds and tests read the committed cache and work offline.
- **Typed loader** in `packages/core/src/catalog/`: `loadCatalog()` (levels, placements with the code as the name fallback, problems, topics, lesson groups with stable video ids, lookups), `sheetPaceMinutes()` (FAQ table; null without a difficulty) and `subtopicLabel()` (the FR-66 display tidy-up, ported from the prototype).
- `npm run catalog` regenerates; `npm run test:catalog` runs the Python tests; CI installs openpyxl and runs them.

## Requirements closed
None is closed yet: each needs its UI (P4/P6) or the Ubuntu CI run (Q-1). The data side is done for FR-1…8, FR-66, AC-35, AC-39, EC-9/10/11, G-3, G-7 and G-8; see the tracker rows (all In progress, with tests).

## Exit criteria
| Criterion (ROADMAP) | Met? | Evidence |
|---|---|---|
| CI regenerates the catalog | Yes, locally | `test_committed_catalog_is_up_to_date` regenerates and compares with the committed JSON; the step is in `ci.yml`. Hosted run waits on Q-1. |
| All fact checks pass | Yes, with documented deltas | `facts.test.ts` 14 checks pass. Two facts pass through `pendingDeltas` (videos 213 → 249, adhoc 157 → 158), each with exact rows; 213 formula videos still match the documented figure exactly. |
| Regenerating twice gives identical output | Yes | `test_regenerating_twice_is_identical` |
| A failure names the bucket and source rows | Yes | Tried by changing POJ to 5: `judges bucket "POJ": expected 5, got 4. Rows: D1:95, D2:4, D2:148, D3:40` (then restored). |
| No bracketed notes or "NA" among subtopics; no invented topics | Yes | FR-66 suite in `facts.test.ts`: subtopics come from the same problem's raw tags; families are the first tags (with the 4 documented aliases) |

## Visual comparison (if UI)
No UI in this phase.

## Test and CI results
- Unit: Vitest 61 tests in 8 files (catalog 18, core catalog 29 incl. pacing table and label cases); Python 6; Rust 17 + kill/recover 1.
- `npm run ci` on Windows 10: exit 0 in 33 s (lint, Prettier, typecheck, Vitest, Python catalog tests, rustfmt, Clippy, cargo test, tracker check).
- CI: Windows ✓ (local) · Ubuntu not run (Q-1).

## Deviations from the docs
| What | Why | Doc updated? |
|---|---|---|
| 249 rows have a video, not 213 | 36 rows carry the YouTube link as a plain cell hyperlink; the prototype read formulas only | No: Q-3 (b). Placements carry `videoSource`; UI will show `formula` only until answered |
| adhoc family = 158, not 157 | Documented buckets add up to 1,157 against 1,158 rows; per-row families equal the prototype extraction | No: Q-3 (c) |
| "Easier" colour | The doc maps FFD9EAD3; the sheet's legend (Info rows 59–62) defines FF00FF00 as "easier level than current sheet page" | No: Q-3 (a). Documented mapping built; raw fill stored |
| Lesson videos: 63 in 35 groups | The doc only says "35 headings, re-verify"; G-3 asks for the count with rows | Rows recorded in `expected-facts.json` → `lessonVideos` |

## Decisions made (technical)
- TD-11: the importer is Python + openpyxl (pinned), run at build time; the generated JSON is committed so app builds and TS tests need no Python. CI checks freshness.
- TD-12: the Codeforces ratings cache is refreshed by hand (`fetch_cf_ratings.py`) and committed; the runtime never calls the API in this phase.
- TD-13: lesson video ids are `${level}:r${row}c${col}`, stable within jts-7.0. A future catalog version needs a mapping for watched state.

## OPEN seams added
- `# OPEN: Q-3` at `import_sheet.py` `KIND_BY_FILL`: documented colour mapping until Q-3 (a) is answered.

## Not verified
- **Ubuntu**: the importer and the tests have run on Windows only. To verify, run `pip install -r packages/catalog/requirements.txt && npm ci && npm run test:catalog && npm test` on Ubuntu 22.04, or the hosted CI after Q-1.
- **Codeforces ratings freshness**: fetched once on 2026-12-14. Ratings can change; re-run `fetch_cf_ratings.py` before a release.
- **Exact meaning of the 16 unlabelled video rows** (catalog `notes`): treated as not lessons under G-3's label rule; a human could confirm by reading those rows.

## Next
- Phase 2: port the design system (tokens done in P0), primitives (Button, IconButton, IconSwitch, Select, TimeSelect, Ring, …) with component tests and visual checks against the screenshots.
