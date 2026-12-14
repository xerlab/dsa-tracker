# Phase 7: Settings report

| | |
|---|---|
| Dates | 2026-12-14 → 2026-12-14 |
| Commits | 9d21975, a7f1f72, d1fed46, 54b035d, and the docs commit (5) |
| Result | Complete with exceptions: Windows only (Ubuntu waits on Q-1/Q-2). Shots 50–59 match the prototype pixel for pixel in both themes and both engines, with one documented allowance. What the habit does at its start time (OQ-25) and the session summary screen (OQ-27) stay open; the settings for them are stored. |

## Built
- **Settings in the flyout (P7.1)**:
  - The top row's gear and the tray menu's "Settings" (`open-settings`) open Settings in place of the card and the upper area.
  - ← back returns to the card with its state unchanged, because the card's controller stays mounted above the view.
  - The four tabs (Daily habit · Session · Challenges · Appearance) fade in at 180 ms, with no animation under reduced motion.
  - Each opening starts fresh: on Daily habit, or on Challenges when opened from the Problems block.
  - A first Escape closes an open Select or time picker. A second Escape hides the flyout, as before.
- **Daily habit (P7.2)**:
  - the switch, which dims the rows when off;
  - Start at, with a TimeSelect in 5-minute steps;
  - Length, 15–240 min;
  - the Sa–Fr toggles;
  - Remind me (Off / 5 / 10 / 15 min);
  - "Start the session timer by itself";
  - the summary line, or "Habit is off."
  - All of it is stored. Nothing runs at the habit time yet (OQ-25; the reminder is Phase 8).
- **Session and Problem timer (P7.3)**:
  - **Ends:** after a time (15–300 min), after N problems (1–12), or Open. Each choice has its own hint and control.
  - **When it ends:** "Show a summary" or "Keep going quietly".
  - **Problem timer:** the default length (5–180 min in 5-minute steps), Adjust by difficulty, and Clock shows (Time left / Time spent).
  - **Core changes:**
    - `SessionSettings.ends` gains `'open'`, a session that never ends by itself.
    - `onEnd` gains `'quiet'`.
    - `Tracker.updateSettings` shows a new value before the write finishes, so a Stepper clicked twice keeps both steps. A failed write restores the old value.
  - The Ready countdown follows the default length at once (AC-52). An attempt already started keeps its frozen target (BR-10).
- **Challenges (P7.4)**:
  - **The list:** a mini ring, the name, the % and a rose dot when behind. "New challenge" is at the end.
  - **The detail:**
    - the 44 px ring with the %;
    - the badge: On track / Ahead by N / Behind by N / Done;
    - "done of total · left" and "Due ‹date› · N days left";
    - Today, the daily or weekly target, Sessions and Time;
    - the last 14 days, with days before the start outlined and today ringed;
    - delete.
  - **New challenge:**
    - the goal;
    - Level and Topic Selects showing "N left", with topics that have none disabled;
    - Finish within, showing the due date;
    - the pace preview from the habit's practice days;
    - Cancel and Start challenge. Start is disabled when the scope is empty or already done (EC-14).
  - Deleting selects the first remaining challenge, or New challenge after the last one (EC-16).
  - The Problems block's challenge button opens the form pre-filled with its scope, or the existing challenge for that scope (AC-55).
  - The numbers come from core's `challengeProgress`, built in Phase 3 (BR-11…13).
- **Appearance (P7.5):**
  - Theme: Light or Dark.
  - Problems colour: Teal (the default), Green, Indigo, Amber or Sky. It colours the Problems block and Settings, while History and the card stay Sky (AC-56).
- **Code:**
  - `packages/ui/src/settings/`: `settingsData.ts` (pure helpers), `SettingsView.tsx` (presentational) and `useSettings.ts` (controller).
  - `settings.module.css` is ported from the prototype, minus the unused habit strip and native inputs.

## Requirements closed
All are "In progress" in the tracker, because the Ubuntu run is missing (CLAUDE.md §6).

| ID | Test(s) | Evidence |
|---|---|---|
| AC-50, FR-70 | `apps/desktop/src/App.test.tsx` "AC-50", "opens from the tray menu's Settings item" | shot 50; `evidence/phase-7/settings.png` (real app, Windows E2E) |
| AC-51, FR-71 | `SettingsView.test.tsx` "AC-51", the habit tests; `App.test.tsx` "a first Escape …" | shots 50, 51 |
| AC-52, FR-73 | `App.test.tsx` "AC-52"; Windows E2E step 7 (35:00 on the real Ready card) | shots 52, 53 |
| FR-72 | `SettingsView.test.tsx` "switches between a time, a count and open-ended"; `tracker.test.ts` "never ends an open-ended session" | shot 52 |
| AC-53, FR-74, BR-11…13 | `SettingsView.test.tsx` "lists each challenge …", "deletes …"; `selectors.test.ts` (Phase 3) | shots 54, 55 |
| AC-54, FR-75, EC-14 | "Selects show "N left" …", "Start creates …", the two EC-14 tests | shots 56, 57 |
| EC-16 | "deletes: the next challenge opens, then New challenge after the last one" | — |
| AC-55, FR-56 | `App.test.tsx` "AC-55"; `SettingsView.test.tsx` "AC-55" | shot 59 |
| AC-56, FR-76 | `App.test.tsx` "AC-56"; `SettingsView.test.tsx` "sets the theme and the Problems colour" | shot 58 |

## Exit criteria
| Criterion (ROADMAP) | Met? | Evidence |
|---|---|---|
| The ACs pass | Yes (Windows) | 17 Settings tests, 6 new app tests and 2 new core tests; axe is clean on all four tabs |
| The visuals match | Yes, with one documented allowance | `flyout.spec.ts`: shots 50–59 are 0 px against the prototype's Explore page, in Chromium and WebKit, light and dark |
| Runs on one Linux desktop | No | Q-1/Q-2 |

## Visual comparison
The method is TD-28: the production `App` in test mode against the prototype's own Explore page. Both use the same fixture, the same click paths as `tools/capture-screenshots.py` (one fresh page per section, as the script does) and a pixel-by-pixel comparison.

| Shot | Light | Dark | Notes |
|---|---|---|---|
| 01–04 | 0 px | 0 px | As in Phase 6. The gear is now the real one. |
| 50–53, 58 | 0 px | 0 px | Daily habit, the time picker, Session, Adjust by difficulty, Appearance. |
| 54–56, 59 | 0 px | 0 px | The challenge numbers follow G-8 on both sides (deviation 1). |
| 57 | 0 px | 0 px | WebKit only: an 8 × 190 px box over the Topic list's scrollbar is allowed, because the thumb is shorter with 20 topics than with 15 (deviation 2). The rows, text and counts match. |

Two harness fixes keep the comparison honest:
- **The time picker (51):** the prototype's picker scrolls its chosen hour into view, which also scrolls the page under a still mouse and shows a hover on "05". The reference PNG has no hover there, so both sides now move the mouse away after opening the picker.
- **The "%" in the challenge list:** the design renders "21" and "%" as two text runs, and so does the app now. As one string, Chromium placed the "%" a fraction of a pixel differently.

## Test and CI results
- **Vitest:** 228 tests in 20 files. This adds 17 Settings tests, 6 app tests and 2 core tests: open-ended sessions, and settings applied at once with a revert on a failed write.
- **Core coverage:** above the 90 % branch gate (102 core tests).
- **Playwright:** 16 tests. `flyout.spec.ts` now covers shots 01–04 and 50–59, in 2 themes × 2 engines.
- **Rust:** 34 unit + 2 kill/recover tests.
- **Tracker check:** OK, with 168 In progress and 20 Todo.
- **CI:** `npm run ci` exited 0 on Windows (local run). Ubuntu was not run.
- **Windows E2E** (`tools/e2e/kill-recover.ps1`) on a fresh debug build: PASS. The new step 7 opens Settings with the gear in the real window, raises the default length by 5 minutes, goes back, and reads 35:00 on the Ready card. Screenshots are in `evidence/phase-7/`.

## Deviations from the prototype
| What | Why | Doc updated? |
|---|---|---|
| **1. Challenge totals count each code once.** "Finish level C1" is out of 161 problems, against the prototype's 162 (UVA 11628 appears twice in C1). In the C1 Topic list, Math shows 27 left against 28. | G-8 and data-model.md ("Done count … unique by problem id") count a code once. The prototype counts sheet rows. Phase 3's `challengeScope` already followed the documents. For the comparison, the prototype's Settings module (only that module) reads the rows with each code once per level (`tools/visual/gallery/settingsProblems.ts`, a resolve hook in `vite.config.ts`). The Problems block's boxes still show every placement, as designed. | This report; tracker BR-11 |
| **2. The Topic Select lists 20 topics.** These are the design's 15 in its order (Graph first), then RMQ, Simulation, BST, Search and Untagged. | The prototype hard-codes 15 topic names. The sheet has 20 families, and the Problems block can open a challenge for any of them (an RMQ or Untagged scope would otherwise have no entry in the list). No topic is invented: ids and labels come from the catalog. | This report; tracker FR-75 |
| **3. No sample challenges on first launch.** | The prototype's two challenges are its own sample data (prototype-gaps). The app starts with none, and the test mode seeds the same two. | — |

## Decisions made (technical)
- **TD-30: the Settings flow.**
  - The view is presentational, `useSettings` is its controller, and the challenge numbers come from core through `ChallengeData`.
  - Settings apply in memory before the store write.
  - The card's controller stays mounted while Settings is open.

## OPEN seams added
- `SettingsView.tsx`: `// OPEN: OQ-25`. The habit settings are stored, but nothing happens at the habit time yet. Phase 8 adds only the reminder.
- `SettingsView.tsx`: `// OPEN: OQ-27 / G-16`. "Show a summary" is stored, but there is no summary screen. The session-ended event exists (Phase 3).

## Questions raised
- **Q-5:** where the "Launch at login" switch goes. G-6 needs an opt-in, and the approved Settings screens have no place for it. Until then launch at login stays off, with no way to turn it on. I recommend a row under Daily habit.
- **Still open:** Q-1, Q-2, Q-3 and Q-4.

## Not verified
- **Linux (Ubuntu):** nothing ran there (Q-1/Q-2).
- **The tray menu's "Settings" in the real shell.** It is covered by an app test through the same subscription, but the tray menu was not clicked (UIA doesn't expose the tray here, TD-8).
- **Persistence across a real restart for every Settings value.** The store and Rust round trips are tested (Phase 3), and the in-memory tests check the stored values. The E2E checks only the default length, live.
- **The Settings height on small screens.** The Challenges tab with the Topic list open is about 510 px tall, which fits, but it was not checked at 1366×768 with the taskbar.
- **Screen reader walkthrough** of the four tabs: axe only.
- **Copy, kept as designed:** with all seven days on, the summary reads "Every every day at …", exactly as the prototype composes it. It is worth a look from the product owner.

## Next phase
- **Phase 8, Notifications and scheduling (only what is decided):**
  - the notification service through the platform adapter;
  - the habit reminder N minutes before, on habit days;
  - escalate OQ-25, what happens at the start time itself.
