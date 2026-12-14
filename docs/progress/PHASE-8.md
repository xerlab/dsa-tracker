# Phase 8: Notifications and scheduling report

| | |
|---|---|
| Dates | 2026-12-14 → 2026-12-14 |
| Commits | c46b948, b276f3e, and the docs commit (3) |
| Result | Complete with exceptions: only what is decided is built. The habit reminder works on Windows, end to end in the real app. What the habit does at its start time (OQ-25) and which other notifications ship (OQ-26) are escalated as Q-6 and Q-7. Linux was not run (Q-1/Q-2). |

## Built
- **Notification service (P8.1)**, behind `PlatformServices::notify` in Rust:
  - **Windows:** a toast through `tauri-winrt-notification`, with no audio element, so it is silent (FR-80). Windows applies Focus Assist / Do not disturb itself.
    - A packaged app uses its package's AppUserModelID (`<family>!App`; `// OPEN` for P10: match the manifest's Application Id).
    - A debug build borrows PowerShell's AUMID, so a toast can be checked without a package.
  - **Linux:** `org.freedesktop.Notifications` through `notify-rust`, with the `suppress-sound` hint.
  - **Fake platform:** records notifications for the tests.
  - **App side:** the TS `notify` now calls `platform_notify`.
- **Habit reminder scheduler (P8.2)** in `src-tauri/src/scheduler.rs`:
  - **When it fires:** once per habit day, from N minutes before the start time until the start time (FR-81).
  - **Missed reminders:** if the app wasn't running or the machine slept through the whole window, the reminder is skipped, never shown late.
  - **Days:** habit days are Saturday-first (BR-14). A start just after midnight reminds the evening before, on behalf of the next day.
  - **When it checks:** on every heartbeat tick (500 ms) against local wall time, so it works while the flyout is hidden and its timers are throttled.
  - **Where the settings come from:** the card sends the effective habit settings (core's defaults merged) at launch and on every change (`scheduleHabit` → `platform_set_habit`).
  - **Copy:** a neutral placeholder: the app name, then "Practice starts at 8:00 PM." (`// OPEN: OQ-26`).
  - **Debug seam:** `DSA_NOTIFY_LOG` records notifications to a file, for E2E.
- **Session-ended event (P8.3):** `Tracker.onSessionEnded` has existed since Phase 3 (G-16). Nothing consumes it until the summary screen is designed (OQ-27).

## Requirements closed
| ID | Test(s) | Evidence |
|---|---|---|
| FR-80 | `platform/windows.rs` `real_toast_shows_silently` (ignored, run by hand); FakePlatform | `evidence/phase-8/toast-windows.png` (a real toast on Windows 10, no sound) |
| FR-81 | `scheduler.rs` (6 tests: the window and once per day, late start, days off / reminder off / habit off, across midnight, time format, the settings JSON); `App.test.tsx` "sends the habit to the shell …"; Windows E2E step 8 | E2E: "DSA Tracker \| Practice starts at 9:00 PM." recorded exactly once from the real app |
| EC-22 | — | Blocked (Q-6) |

## Exit criteria
| Criterion (ROADMAP) | Met? | Evidence |
|---|---|---|
| The reminder works on both OSs [W][U][H] | Windows: yes. Ubuntu: no (Q-1/Q-2) | Windows E2E step 8, plus a real toast seen on screen |
| The open items are recorded | Yes | Q-6 (OQ-25, EC-22), Q-7 (OQ-26: scope, copy, click action, on by default) |

## Test and CI results
- **Vitest:** 229 tests (one new app test).
- **Core coverage:** 102 core tests, above the 90 % gate.
- **Playwright:** 16 tests, unchanged and passing.
- **Rust:** 40 unit tests (6 new) plus 2 kill/recover; 1 ignored manual toast test. Clippy and fmt are clean.
- **Tracker check:** OK, with 170 In progress, 17 Todo and 1 Blocked.
- **CI:** `npm run ci` exited 0 on Windows (local run). Ubuntu was not run.
- **Windows E2E** (`tools/e2e/kill-recover.ps1`) on a fresh debug build: PASS. The new step 8:
  1. opens Settings in the real app;
  2. sets Remind me to 5 min and Start at to the next 5-minute mark;
  3. reads exactly one reminder from the notification log.

## Deviations from the docs
None. FR-81 is built as written: the reminder fires whether or not an attempt is running. Q-6 asks whether that should change.

## Decisions made (technical)
- **TD-31: notifications and the scheduler.**
  - It calls the crates `tauri-plugin-notification` uses, directly from the Rust platform layer, always silent.
  - The scheduler runs on the heartbeat, in local time.
  - The WebView sends the merged habit settings.
  - A reminder fires once per habit day and is skipped if missed.
- **New dependencies:**
  - `tauri-winrt-notification` 0.8 (Windows only);
  - `notify-rust` 4 (Linux only, pulling `zbus`).
  - Both are the official notification plugin's own desktop backends.

## OPEN seams added
- `scheduler.rs`: `// OPEN: OQ-26`, the reminder copy.
- `platform/windows.rs`: `// OPEN (P10)`, the packaged AUMID `<family>!App` must match the manifest's Application Id.
- Nothing happens at the habit start time (OQ-25). "Start the session timer by itself" is stored and has no effect.

## Questions raised
- **Q-6:** what happens at the habit start time, including EC-22 (an attempt already running) and missed days. I recommend opening the flyout and starting a session when auto-start is on, but never a problem attempt, and doing nothing if one is running.
- **Q-7:** which notifications ship, what they say, what a click does, and whether the reminder should be on by default. With the accepted defaults, a fresh install reminds at 7:50 PM on habit days, while the app is running.

## Not verified
- **Linux notifications** (libnotify on GNOME/KDE, Wayland and X11). Not even compiled here: the Linux code was not built or Clippy-checked on this Windows machine.
- **A toast under the real package identity (MSIX).** Only the debug AUMID was shown, and the toast's source then reads "Windows PowerShell". This comes in P10.
- **An unpackaged release build's toast.** Without a registered AUMID, Windows may drop it. This is not a distribution target.
- **Focus Assist / Do not disturb.** Not tested; Windows applies it to toasts by itself.
- **The reminder at its real default time** (19:50), and **across sleep and wake**. The E2E puts "now" inside the window; the skip rule is unit-tested.
- **A duplicate reminder after a restart** inside the same window. The "fired" mark is kept in memory, so restarting the app between 19:50 and 20:00 would remind again. This is accepted for now and noted here.

## Next phase
- **Phase 9, Hardening:**
  - accessibility (axe, keyboard-only, focus, contrast, reduced motion);
  - performance (idle CPU, memory, flyout open time) and an 8-hour soak;
  - resilience;
  - both WebView engines.
