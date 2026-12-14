# Phase 9: Hardening report

| | |
|---|---|
| Dates | 2026-12-14 → 2026-12-14 |
| Commits | 87808f0, 5cc5c73, ad0f5f1, 554fdf1, ada7d8c, df338f8, e354cce, 4d29964, 6659d75, and the docs commit (10) |
| Result | Complete with exceptions. Accessibility, performance, resilience, strings and both-engine visual regression pass on Windows, with evidence. The exceptions: three design-caused accessibility findings (Q-8); idle private memory over the "ideally under 150 MB" target, because of the WebView2 runtime; the 8-hour soak still running at the time of writing; Linux not run (Q-1/Q-2). |

## Built

**Accessibility (P9.1, NFR-7).** `tools/visual/a11y.spec.ts` runs in the real engines, in both themes:
- **axe** (WCAG 2.0–2.2 A/AA plus best practice, contrast included) across nine states: the flyout, the info popup, Learning, collapsed, and the four Settings tabs plus the new-challenge form.
- **A keyboard-only walk** with Tab through the flyout and each Settings tab. Every control is reached (356 in the flyout, all 39 in Settings), and each shows a focus ring.
- **Target sizes:** reported.
- **Reduced motion:** nothing moves or resizes when the OS asks for less motion.

It found and fixed four code problems:
- **No ring on checked segments.** Checked segment and IconSwitch items (C1, By level, Practicing…) showed no focus ring: their elevation shadow overrode it. Both now show.
- **Select names.** The Select triggers were named only "Level"/"Topic" while showing a value (label-content-name-mismatch). They're now named "Level: C1", as TimeSelect already did.
- **Reduced motion.** It didn't stop the phase-circle press scale, the Select chevron turn, or the Settings fade, whose override sat above the rule it was meant to beat.
- **A catalog bug.** A problem title showed a raw `=HYPERLINK(…)` formula (SRM149-D1-500, "MessageMess"). The Topics-tab reader now reads formula text like the level tabs; only that one name changes.

**Performance (P9.2, NFR-4/5).**
- **While hidden,** the WebView rests: WebView2 is set invisible with LOW memory target, and the page stops its frame loop and slows the clock sync (TD-32).
- `tools/e2e/perf.ps1` measures the process tree, shown and hidden, and the open time.
- `src-tauri/tests/soak.rs` (ignored by default) runs the heartbeat probe for 8 hours with the machine kept awake, kills it, recovers, and checks the drift.

**Resilience (P9.3, NFR-10, EC-5, EC-6).**
- **Damaged database.** `Store::open` checks integrity first. `open_or_recover` keeps a damaged file aside (never deleted), then restores the newest good backup or starts empty (TD-33).
- **Backups.** The daily backup can no longer stop the app from opening, and a cut-short backup never counts.
- **Disk full** fails a write cleanly; writing resumes when space returns.
- **Tests:** DST spring-forward and fall-back tests were added to the existing midnight and clock-change tests.

**Strings and release hygiene (P9.4, NFR-12).**
- **Catalogs.** All UI copy now lives in catalogs: `S` (plain), `M` (with values) and `R` (with bold parts) (TD-34).
- **Guard test.** `tools/i18n/strings.test.ts` fails on copy written in place.
- **Physical CSS properties:** none are left.
- **Release build.** It no longer carries the web-preview fallback. `npm run check:bundle` (in CI) scans the built JavaScript for test and prototype markers (TD-35).

**Visual regression in both engines (P9.5).**
- A third Playwright project runs in Microsoft Edge, the same Chromium build as the WebView2 runtime (TD-36).
- Tolerances are documented in `tools/visual/README.md`: 0 differing pixels at pixelmatch threshold 0.1, plus one documented box.

## Requirements closed
| ID | Test(s) | Evidence |
|---|---|---|
| NFR-4 | `tools/e2e/perf.ps1` | `evidence/phase-9/perf.json`: idle CPU 0.22 % hidden / 0.34 % shown (of 8 cores); open from show median 58 ms, max 85 ms; private memory 204 MB (over the 150 MB "ideally" target, see below) |
| NFR-5 | `tests/soak.rs` (ignored; run by hand); `tests/kill_recover.rs` | 20 s trial: 461 ms lost at the kill, inside the 1 s budget. The 8-hour run's line is to be added below when it finishes. |
| NFR-6 | `a11y.spec.ts` "reduced motion" (3 engines); `motion.spec.ts` | Nothing moves under reduced motion |
| NFR-7 | `a11y.spec.ts` (axe, keyboard walk, targets), component axe tests | `test-results/a11y/*.json` per run; design-caused findings listed and escalated (Q-8) |
| NFR-8 | `parity.spec.ts`, `upper.spec.ts`, `flyout.spec.ts` in Chromium, WebKit and Edge | 0 px in all three engines, both themes |
| NFR-10 | `store.rs` recovery, full-disk and backup tests; real app launched on a damaged file | The app started, kept `dsa-tracker.corrupt-<time>.sqlite3`, and started fresh |
| NFR-12 | `tools/i18n/strings.test.ts`; logical CSS scan | No copy in place across ui, design-system and the app; no physical CSS properties |
| EC-5 | `time.test.ts`, `properties.test.ts` | Midnight split |
| EC-6 | `time.test.ts` (DST), `attempt.test.ts` (wall-clock change) | Durations unchanged; days by recorded offset |

## Exit criteria
| Criterion (ROADMAP) | Met? | Evidence |
|---|---|---|
| P9.1 a11y: axe, keyboard, focus, names, contrast, reduced motion | Yes, with Q-8 | `a11y.spec.ts` in 3 engines × 2 themes |
| P9.2 idle CPU, memory, open < 150 ms; 8 h soak < 1 s/h | CPU and open time: yes. Memory: no (204 MB private). Soak: running | `perf.json`; soak log pending |
| P9.3 corrupt DB, backup rotation, disk full, clock change, DST, midnight | Yes | Rust store tests; core time tests; real-app launch on a damaged file |
| P9.4 strings externalised; no mock or harness in release builds | Yes | Guard test; `check:bundle` |
| P9.5 visual regression in both engines; tolerances documented | WebView2 (Edge) and Chromium: yes. WebKitGTK: only through Playwright WebKit (Q-2) | `tools/visual/README.md` |

## Test and CI results
- **Vitest:** 234 tests (the strings guard and the formula-name check are new).
- **Core coverage:** 103 core tests, above the 90 % gate.
- **Catalog:** 6 importer tests.
- **Playwright:** 38 passed and 1 skipped, across Chromium, WebKit and Edge. The skipped test is the keyboard walk in WebKit: WebKit leaves buttons out of the Tab order unless an OS setting is on.
- **Rust:** 45 unit tests (5 new store tests) and 2 kill/recover tests. 2 are ignored and run by hand: the toast and the soak. Clippy and fmt are clean.
- **Tracker check:** OK, with 172 In progress, 15 Todo and 1 Blocked.
- **CI:** `npm run ci` exited 0 on Windows (local run). It now includes `check:bundle`.
- **Windows E2E** (`tools/e2e/kill-recover.ps1`) on a fresh debug build: 3 of 4 runs passed. The first failed on a check whose name scrolled out of the captured output, and three reruns all passed. That is recorded as a flake under Not verified.

## Deviations from the docs
- **Select names.** Select triggers are named "Label: value" instead of "Label" alone, so the visible text is part of the name (WCAG 2.5.3). The prototype names them by label only. TimeSelect already used this pattern.
- **Reduced motion** now also stops three small transitions the prototype left moving.

## Decisions made (technical)
TD-32 (the WebView rests while hidden), TD-33 (damaged-database recovery), TD-34 (string catalogs), TD-35 (release bundle hygiene), TD-36 (Edge as the WebView2 engine in visual tests).

## OPEN seams added
- `lib.rs`: `// OPEN: Q-9`. Nothing tells the user that the database was restored; it is only logged.
- `strings.ts`: `// OPEN: NFR-12`, plural rules per locale.

## Questions raised
- **Q-8:** contrast of `--faint` text and the rose chip; 14 px grid cells and the 20 px badge against the 24 px target.
- **Q-9:** whether and how to tell the user that the database was restored from a backup.

## Not verified
- **Memory target.** The app's own process uses 6 MB, but the WebView2 runtime's processes bring the total to about 204 MB private. That's over the "ideally under 150 MB" of NFR-4. Getting under it would need a different UI technology.
- **The measurements came from a debug build.** The release build hasn't been measured; it should be lighter, if anything.
- **The 8-hour soak result.** It was running at the time of writing (started 21:20, due about 05:20). The result line goes here when it finishes.
- **Linux:** WebKitGTK rendering, the a11y pass and the soak have not run on Linux (Q-1/Q-2). Playwright's WebKit stands in for WebKitGTK.
- **Screen readers:** no NVDA or Orca pass. axe and the accessible names are checked; actual speech output isn't.
- **A real full disk and a real clock change on the machine.** These are simulated: `max_page_count` for the disk, and the fake clock's wall shift for the clock.
- **One E2E flake:** 1 of 4 runs failed, and its failing check wasn't captured. If it recurs, the script should write its results table to a file.
- **Commit hygiene:** the release-only guard in `main.tsx`/`platform/index.ts` landed in the i18n commit (e354cce), not the build commit.
