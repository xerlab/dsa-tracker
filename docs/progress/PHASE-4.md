# Phase 4: Actions Card report

| | |
|---|---|
| Dates | 2026-12-14 → 2026-12-14 |
| Commits | 6822d92, ed06753, d470b28, e77deff, a664fea, 02cdaf4, and the docs commit (7) |
| Result | Complete with exceptions: Windows only (Ubuntu waits on Q-1/Q-2); whole-screen comparison against `/screenshots` and the hover shots wait for the P6 test mode; chevron and gear are not shown in the app until P6/P7 |

## Built
- **`packages/ui/src/card`**:
  - `view.ts`: the pure view model. `buildCardView(tracker, catalog, now, index)` locates today's plan item, derives the phase (Ready / opening / solving / paused / deferred / accepted), elapsed time, target (frozen once started, BR-10; prospective before), "(sheet pace)" only when adjusting (F-8), verdict, help, phase times, session time and ring, position and watch-first videos. It also holds `clockInfo`, `trayTooltip` (taskbar-pill copy) and `menuItems` (FR-20, items only when they apply).
  - `ActionsCard.tsx`: the presentational card, a port of the prototype's CardV3 with the approved variants only (place right, nav outlined, sub hundredths, weight 200soft, knowTag inline, titleSize 16m, phaseUI bar, phaseSize 28, watch short), with `card.module.css` ported from v3/explore.
  - `useActionsCard.ts`: the controller over `Tracker`.
    - Start/resume opens the problem through `PlatformServices`; on failure it shows "Couldn’t open ‹judge›" with Copy link (EC-1).
    - Accept: 650 ms beat, then the slide to Ready; "last problem today" when it was the last (EC-7).
    - ✓ again inside the window = the same Undo (G-2); otherwise unaccept.
    - Defer/skip, reset, video help and the 6 s flash/Undo (G-11).
    - Keys 1–4; mode toggle (locked after acceptance).
    - rAF while running (1 s interval with reduced motion).
  - `liveClock.ts`: display-only extrapolation from the last Rust stamp (TD-21).
- **`apps/desktop`**:
  - The flyout renders the card over the Rust domain store (`tauriDomainStore`) or, in a plain browser, `MemoryDomainStore`.
  - The clock is re-synced every second and on focus/visibility, and today's plan is ensured then.
  - The theme writes `settings.appearance`. Esc hides the flyout unless a menu is open. The window height follows the content.
  - A tray left-click emits `tray-toggle` to the card (TD-22). The tooltip comes from `trayTooltip` via `platform.tray.setStatus`.
  - The Rust skeleton no longer creates an attempt at launch. Heartbeat and recovery stay in Rust.
- **`tools/visual/gallery/cardCases.tsx`**: 16 card states built from one spec for both our card and the prototype's CardV3:
  - watch-first, Ready, Ready with sheet pace, opening, solving/thinking;
  - verdict, video help, paused, overtime paused, deferred;
  - accepted with flash, reset flash, stopwatch, blind;
  - menu open, long name.
- **`tools/e2e/kill-recover.ps1`** (was `skeleton-kill-recover.ps1`) drives the real card through UI Automation: start, hard kill, relaunch, then checks for "Paused" and "Resume timer…" within 1 s.

## Requirements closed
None is Done: each needs an Ubuntu run (Q-1/Q-2). 45 rows moved to In progress with tests and evidence: FR-10…26, FR-40…42, AC-1…15, AC-20, EC-1/7/8/12/17/18/20/21, F-8.

## Exit criteria
| Criterion (ROADMAP) | Met? | Evidence |
|---|---|---|
| The ACs pass | Yes (Windows) | `packages/ui/src/card/ActionsCard.test.tsx`: 20 jsdom tests with the real `Tracker`, `MemoryDomainStore`, `ManualClock` and the fake platform, covering AC-1…13, AC-15, AC-20, G-2, EC-1, EC-7, EC-8, EC-17, EC-20, FR-16, FR-20 and axe in Ready and while running. AC-14 by the light/dark parity cases. `tools/e2e/kill-recover.ps1` on the debug app: **PASS** (ran 3.9 s, clock 29:56, restored "Paused · 0 min so far" with "Resume timer, paused at 0 min"). |
| The visuals match | Yes, against the prototype component; partly against `/screenshots` | `tools/visual/parity.spec.ts`: all 16 card cases (and the 16 Phase 2 cases) are **0 px different** from the prototype's CardV3 with the approved variants, in Chromium and WebKit, light and dark. Shots covered by a parity state: 02, 04, 05, 07 (and 06), 09/11, 10, 12, 13, 14, 16, 18, 19, 20. Gallery evidence: `evidence/phase-4/gallery-{light,dark}-chromium.png`. Real app captures: `evidence/phase-4/{ready,solving,recovered}.png`. |

## Test and CI results
- Vitest: 174 tests in 16 files, including core's 99 with branch coverage 92.07 % (gate 90 %).
- Python: 6 tests.
- Playwright: 8 tests over 32 parity cases.
- Rust: 26 unit tests plus 2 kill/recover tests; clippy `-D warnings` clean.
- `npm run ci` on Windows 10: exit 0 in 114 s.
- E2E `tools/e2e/kill-recover.ps1`: PASS.

## Deviations from the docs
| What | Why | Doc updated? |
|---|---|---|
| Visual regression for shots 02–21 compares against the **prototype's component**, not the PNGs in `/screenshots` | The reference shots use the prototype's sample data, its fixed date, the chevron/gear (P6/P7) and the PROTOTYPE-ONLY taskbar mock; the whole-screen test mode (testing-strategy.md §2) needs the History fixtures from P6. The component comparison is exact and deterministic (TD-14, TD-23). | TD-23; this report |
| Our clock's hundredths come from real elapsed time; the prototype freezes a running countdown at `.99` under reduced motion | The prototype's sub-second digits are an animation, not data. The parity case gives our side 4.01 s, which shows the same frame. | TD-23 |
| The menu lists "Solutions & editorials" only when the row has links (the prototype always lists it) | FR-20: items that apply only | No (FR-20 already says so) |

## Decisions made (technical)
- **TD-20:** split the card into a view model, a presentational component and a controller hook over `Tracker`.
- **TD-21:** `LiveClock` handles display-only time extrapolation; Rust still stamps every event.
- **TD-22:** a tray click is routed to the card (`tray-toggle`); the card sets the tray tooltip; the skeleton creates no attempt at launch.
- **TD-23:** parity runs with reduced motion emulated and aligned running-clock frames; the parity test has a 120 s budget.

## OPEN seams added
- `// OPEN: OQ-7`: Blind mode (FR-25, G-15). The card has a `blind` prop; the app passes `false`.
- `// OPEN: OQ-8`: "Remove from today" in the problem-actions menu.
- `// OPEN`, EC-1 wording: "Couldn’t open ‹judge›" with Copy link (the PRD gives the behaviour, not the copy).
- `// OPEN`, resources presentation: "Solutions & editorials" opens the first link.
- `// OPEN`, the empty plan: "No problems left in today’s plan." (no designed state).

## Not verified
- **Ubuntu**: nothing in this phase ran on Linux (Q-1/Q-2).
- **Whole screens against `/screenshots`:** shots 02–21 were not compared as images. This needs the P6 test mode (fixed 2026-12-07 19:42, sample plan, History fixtures) plus the chevron and gear. *Update (Phase 6): the test mode exists (TD-28). Whole-flyout shots 01–04 match the live prototype pixel for pixel; the comparison also found a watch-first bug, fixed in abc4c44. Shots 05–21 need the prototype simulator's timed steps (1.6 s opening, +10 min, Simulate WA), so they stay covered by the Phase 4 card cases.*
- **Hover states 03, 08, 17 and 21** (watch circle, phase tooltip, reset hover, session ring tooltip) are not screenshot-tested. Their CSS and copy are ported, but no hover case is in the gallery.
- **The chevron and the settings gear are not shown in the app.** The component supports them, and the parity cases render them. The app leaves them out until the upper area (P6) and Settings (P7) exist.
- **The tray tooltip set from the WebView may be throttled while the flyout is hidden.** WebView2 slows timers in hidden windows, so the tooltip can lag; P5 will check it and may move the tooltip to the Rust heartbeat.
- **A real tray click** toggling the timer was not exercised on hardware. The E2E uses the ring, which runs the same handler.
- **The theme choice persisting across a restart** was not tested end to end. It is stored through `domain_set_setting`, and settings persistence has Rust tests.
- **The session ring tooltip text** has no assertion.
- **Screen reader output** beyond axe, and keyboard-only use in the real WebView, were not tested; that is P9.
- **The product owner has not reviewed** the card in the running app.

## Next
- Phase 5, tray shell and platform integration:
  - tray icon state and context menu;
  - anchored flyout that hides on blur, DPI-aware;
  - power events → pause (G-12);
  - autostart stub;
  - E2E for tray → flyout → start → accept → kill/recover;
  - a per-platform verification matrix.
