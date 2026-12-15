# Phase 0: Repository, toolchain, CI, walking skeleton report

| | |
|---|---|
| Dates | 2026-12-14 → 2026-12-14 |
| Commits | e616174…4814a5d (10, incl. the handoff baseline) |
| Result | **Complete with exceptions**: everything on Windows is done with evidence; hosted CI and every Ubuntu check are blocked by Q-1/Q-2; the tray icon click on hardware needs a human (see "Not verified"). |

## Built
- A real **tray icon** (placeholder art, `// OPEN: icons`) with a menu — *Open DSA Tracker · Start / Pause · Quit* — and a left-click toggle of the single **flyout** window (created once, hidden on blur/Esc/close, never destroyed; skip-taskbar, always-on-top, undecorated, 640 px).
- **Flyout placement** anchored to the tray icon rect on the work-area side facing away from the taskbar, clamped to the work area; bottom-right fallback without a rect; disabled where the platform can't position windows (Wayland flag).
- A **walking skeleton** card: one hard-coded problem (UVa 10168 *Summation of Four*) with ▶ / ❚❚, a Manrope-200 clock with per-frame hundredths, a status line. ▶ opens the problem URL (through the platform layer).
- **Time as events** in SQLite (WAL): `start` / `pause` / `resume` with wall time + suspend-excluding monotonic ms + boot id; a **500 ms heartbeat**; **recovery** that closes any open interval at the last heartbeat and restores the attempt **Paused** ("restored after an unexpected exit"). Quit pauses cleanly.
- The tray **tooltip** mirrors the prototype pill while running ("1:02 · Summation of Four" / "Paused · …"), updated from Rust, so it works with the WebView hidden.
- **Single instance**: a second launch shows the existing flyout (EC-19).
- Monorepo, toolchains, lint/format, boundary rule, tests, CI workflow, Windows E2E script.

## Requirements closed
Nothing is closed in Phase 0 — its coverage is partial by design (ROADMAP "Covers: … (partial)"). Rows moved to **In progress** with evidence:

| ID | Test(s) | Evidence |
|---|---|---|
| AC-62, EC-3, FR-92 | `apps/desktop/src-tauri/tests/kill_recover.rs`; `store.rs` recovery tests; `tools/e2e/kill-recover.ps1` (named `skeleton-kill-recover.ps1` until Phase 4, when it moved to the Actions Card) | Real `TerminateProcess` after 2.5 s → Paused, **488 ms lost**; full-app run PASS (status "Paused · 0:03 so far · restored after an unexpected exit") |
| AC-60 | E2E `hiddenAtLaunch`; `shell.rs` placement tests | Tray-only; flyout hidden at launch; placement maths for all four taskbar edges |
| EC-19 | E2E `secondLaunchShowsFlyout` | Second launch shows the flyout |
| NFR-1, G-4, G-6, G-17 | see tracker | One codebase; Linux capability flags; autostart off in the interface; dev bundle ID `local.dsatracker.dev` |

## Exit criteria
| Criterion (ROADMAP) | Met? | Evidence |
|---|---|---|
| CI (or the local equivalent) is green on both OSs | **Windows: met. Ubuntu: NOT MET — blocked by Q-1/Q-2** | `npm run ci` exit 0 in 38 s (lint, Prettier, typecheck, 19 Vitest tests, rustfmt, Clippy `-D warnings`, 17 Rust unit tests + kill-recover, tracker check) and `npm run build:debug` OK. The workflow runs the same jobs on `ubuntu-22.04` once a remote exists. |
| The skeleton passes the kill-and-recover test | **Met** | `kill_recover.rs` (488 ms lost, ≤1 s budget, no inflation, paused time not counted); E2E PASS on the real app |
| Platform findings recorded; deviations from G-4 raised | **Met for Windows; Linux pending Q-2** | Findings below. No deviation from G-4 found yet (Linux is menu-first by default, as G-4's fallback). |

## Platform findings (P0.8)
| Check | Windows 10 Pro 19045 (this machine) | Ubuntu GNOME |
|---|---|---|
| Tray icon created, tooltip set | ✓ (no error from `TrayIconBuilder`; tooltip updates from the heartbeat thread) | Not verified (Q-2) |
| Tray left-click → flyout | Implemented; **not verified by automation** (the legacy notification-area toolbar exposes no icon elements to UI Automation; new icons start in the overflow on Windows 10) → manual | Not verified; AppIndicator has no click events (R1) — menu "Open DSA Tracker" first |
| Tray menu | Implemented | Not verified |
| Flyout placement | Maths unit-tested for bottom/top/left/right taskbars and multi-monitor negative coordinates; second-launch path uses the bottom-right fallback (seen in E2E captures) | Not verified; Wayland → compositor placement |
| Hidden-window timing | ✓ The flyout hid on blur right after ▶ (focus went back to the terminal) and time kept counting; re-shown it read "Solving" with the time advanced | Not verified |
| Single instance | ✓ | Not verified |
| WebView2 159 rendering of tokens | ✓ IBM Plex Sans Arabic UI text, **Manrope Variable 200** clock digits, `color-mix(in srgb, var(--acc) 35%, transparent)` swatch, **3 px identity scrollbar** thumb, live dot (`docs/progress/evidence/phase-0/p0-*.png`) | WebKitGTK 4.1 not verified (R4) |

## Test and CI results
- Unit (TS): 19 passed in 6 files · Rust: 17 unit + 1 integration (kill-recover) passed · E2E (Windows, UIA): PASS · Coverage: not measured yet (Phase 3 sets the ≥90 % `core` gate).
- CI: Windows ✓ (local `npm run ci`, 2026-12-14) · Ubuntu ✗ not run (Q-1/Q-2).

## Deviations from the docs
| What | Why | Doc updated? |
|---|---|---|
| `prototype/` stays in place instead of `reference/prototype` | All docs/tools link to `/prototype` (TD-1) | ROADMAP P0.1 note; TECH_DECISIONS TD-1 |
| The skeleton keeps interval maths in Rust | Phase 3 decides the canonical split (TD-10) | TECH_DECISIONS TD-10 |

## Decisions made (technical)
TD-1 … TD-10 in `TECH_DECISIONS.md` (versions, source-first packages, boundary rule, suspend-excluding clock + boot id, 500 ms heartbeat, debug-only test seams, UIA-based Windows E2E, verbatim tokens, Rust/TS maths split).

## OPEN seams added
- `// OPEN: icons` at `apps/desktop/src-tauri/src/shell.rs` and `icons/placeholder-source.svg`: a neutral Sky ring placeholder for the app and tray icon (all generated sizes).
- Notifications and autostart return "not implemented until phase 8/5" in `tauriPlatform.ts` (autostart reports off, G-6).

## Not verified
1. **Ubuntu (all [U] items)** — no Linux available (Q-2). When Q-1 is answered, the CI `ubuntu-22.04` job covers build, lint and tests. On a real Ubuntu 24.04 GNOME session (Wayland, then X11):
   `sudo apt install libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev build-essential`, then `npm ci && npm run build:debug` and run `apps/desktop/src-tauri/target/debug/dsa-tracker`. Check: the tray icon appears (Ubuntu's AppIndicator extension); its menu shows *Open DSA Tracker* first; *Open* shows the flyout; ▶ starts the clock; close the flyout, wait 10 s, reopen — time kept counting; `kill -9 <pid>`, relaunch — "Paused · … restored after an unexpected exit"; the clock digits are thin (Manrope 200) and the small grey bar at the right is a 3 px scrollbar.
2. **Windows tray click on hardware** — on this machine (or Windows 11): run `npm run build:debug`, start `apps\desktop\src-tauri\target\debug\dsa-tracker.exe`, drag the icon out of the "^" overflow onto the taskbar, then left-click it: the flyout should open just above the taskbar, horizontally centred on the icon (clamped to the screen edge); a second click hides it; right-click shows *Open DSA Tracker · Start / Pause · Quit*.
3. **Multi-monitor and 125–200 % DPI placement** — needs a second screen / scaling change; same steps as 2.
4. **Hosted CI** — waits on Q-1.

## Next
Phase 1 (catalog): the build-time importer for `Junior_Training_Sheet_V7.0.xlsx` (openpyxl), the independent expected-facts file, determinism and fact tests, subtopics (FR-66), lesson groups (G-3), the optional Codeforces ratings cache, and the typed loader in `core`.
