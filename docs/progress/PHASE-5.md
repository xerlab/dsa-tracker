# Phase 5: Tray shell and platform integration report

| | |
|---|---|
| Dates | 2026-12-14 → 2026-12-14 |
| Commits | 2bfaf30, c2e2576, and the docs commit (3) |
| Result | Complete with exceptions: Windows only. Nothing ran on Linux (Q-1/Q-2), so the exit criterion "AC-60…62 on Ubuntu GNOME" is open. A real tray click and a real sleep were not automated. |

## Built
- **Sleep → Paused (G-12, EC-4)**:
  - `PlatformServices::since_boot_ms` is a clock that **includes** suspend: `GetTickCount64` on Windows, `CLOCK_BOOTTIME` on Linux.
  - On each tick, the heartbeat compares it with the suspend-excluding clock. If it ran more than 2 s ahead, the machine slept. Every running attempt is then closed at its **last heartbeat** (`Store::close_open_at_last_durable("suspend")`, the same routine as crash recovery) and left Paused.
  - The card gets `power` and `domain-reload` events, and `Tracker.reload()` re-reads the store (TD-24).
- **Tray (FR-82, EC-2)**:
  - While running, the card sends a clock base (`TrayStatus.live`: elapsed at a backend monotonic time, target, name) once per change. The 500 ms heartbeat formats the tooltip exactly like `trayTooltip` ("29:58 · name", "1:05 over · name"), so it keeps counting while the hidden WebView is throttled (TD-25).
  - Menu: **Open DSA Tracker · Start / Pause · Settings · Quit**. Settings shows the flyout and emits `open-settings`; Phase 7 builds the page.
  - The per-state icon is a seam: the state is stored, and one placeholder icon is shown (`// OPEN: icons`).
- **Flyout (platform-integration.md §2)**:
  - Resizing keeps the tray-side edge fixed: when growing, it moves first, then resizes; when shrinking, the reverse.
  - With no tray rect (Linux AppIndicator, `trayClickSupported=false`), it opens at the cursor, clamped to the work area.
  - Hide on blur and Esc, the blur-click guard and single instance stay from Phase 0.
- **Autostart (G-6)**, off by default, changed only by an explicit call (the Settings toggle arrives in P7):
  - unpackaged Windows: an HKCU `…\Run` value;
  - Linux: `$XDG_CONFIG_HOME/autostart/<id>.desktop`, starting the AppImage itself when `$APPIMAGE` is set;
  - MSIX: reports off and refuses to write a Run key, as a packaged app must not (`// OPEN`: StartupTask arrives with the package in P10).
- **Copy link (EC-1)** now works in the app through the WebView clipboard API. The Phase 0 stub command is removed.
- **Windows E2E** (`tools/e2e/kill-recover.ps1`), PASS. Steps:
  1. launch hidden;
  2. second launch shows the flyout;
  3. start (URL opened through the stub);
  4. **Esc hides it; the tooltip keeps ticking while hidden; the clock moved on when shown again**;
  5. hard kill and relaunch → Paused with "Resume", ≤ 1 s lost;
  6. **accept with a real mouse click** → flash, then the tooltip reads "1/3 today".

## Requirements closed
None is Done: every one needs Ubuntu (Q-1/Q-2). Updated with P5 tests and evidence: FR-82, FR-35, EC-2, EC-4, EC-19, AC-60, AC-61, AC-62, G-4, G-6, G-12, NFR-1. FR-82 and AC-61 moved from Todo to In progress. Tracker: In progress 107 · Todo 81.

## Exit criteria
| Criterion (ROADMAP) | Met? | Evidence |
|---|---|---|
| AC-60…62 pass on Windows | Yes, except the real tray click | `tools/e2e/kill-recover.ps1` PASS:<br>• 4 of the last 5 runs passed; the one failure was during interactive use of the desktop;<br>• `hiddenAtLaunch`, `escHides`, `timingContinued`, `restoredPaused`, `withinBudget` (ran 7.4 s, clock 29:53), `acceptedFlash`, `tooltipToday`;<br>• placement and resize: `shell.rs` unit tests for every taskbar edge, plus the edge kept fixed when the height changes;<br>• evidence: `evidence/phase-5/{ready,solving,recovered}.png`. |
| AC-60…62 pass on Ubuntu GNOME (or are documented as limitations) | **No** | No Linux machine and no CI (Q-1/Q-2). The Linux paths compile only on Linux and were neither built nor run. Limitations already documented: G-4 menu-first, Wayland placement (R3). |

## Test and CI results
- Rust: 34 unit tests, up from 26. New:
  - sleep pauses at the last heartbeat;
  - scheduling delays are not sleep;
  - the live tooltip counts down, then shows "over";
  - a taller flyout keeps the tray edge;
  - 3 XDG autostart tests;
  - a registry round trip on a throwaway HKCU key.
- Rust also: 2 kill/recover tests; clippy `-D warnings` clean.
- Vitest: 176 tests (`Tracker.reload`, the live tooltip base). Core branch coverage stays at or above the 90 % gate.
- `npm run ci` on Windows 10: exit 0 in 103 s.

## Deviations from the docs
| What | Why | Doc updated? |
|---|---|---|
| Sleep is **detected by the heartbeat** (clock divergence) instead of `WM_POWERBROADCAST` / logind `PrepareForSleep` (platform-integration.md §7) | Same outcome on both OSes with no new dependency (no message window, no D-Bus crate). It also catches hibernate and suspends the OS reports late, and it is testable with the fake platform. The interval closes at the last heartbeat, as G-12 asks. | TD-24 |
| E2E uses **UI Automation from PowerShell** with debug-only seams, not `tauri-driver` | `tauri-driver` on Windows needs an `msedgedriver` matching WebView2 (a download). UIA drives the real window, and real mouse clicks are used where UIA's own actions move focus. `tauri-driver` + Xvfb stays the plan for Linux CI once Q-1 is answered. | TD-26 |
| The tray tooltip is formatted in **both** TS (`trayTooltip`) and Rust (`live_tooltip`) | The hidden WebView is throttled, so Rust must tick it. Both are unit-tested against the same strings. | TD-25 |

## Decisions made (technical)
- **TD-24:** sleep detection by comparing suspend-including and suspend-excluding clocks in the heartbeat; close at the last durable timestamp; the card reloads.
- **TD-25:** the tray tooltip ticks in Rust from a clock base the card sends only when that base changes.
- **TD-26:** the Windows E2E uses UI Automation with debug-only seams (`DSA_DATA_DIR`, `DSA_STUB_OPENER`, `DSA_TRAY_LOG`) and real mouse clicks.
- **TD-27:** autostart through HKCU Run (unpackaged), XDG (Linux) and MSIX StartupTask (P10); the clipboard goes through the WebView API, with no plugin.

## OPEN seams added
- `// OPEN: icons`: one placeholder tray icon for idle, running, paused and overtime. The state is passed through and stored.
- `// OPEN`: the MSIX StartupTask (P10). A packaged build reports autostart off and refuses to turn it on.
- The tray menu's "Settings" opens the flyout and emits `open-settings`; the Settings page is P7.

## Not verified
- **Ubuntu / any Linux** (Q-1/Q-2) was not tested:
  - the tray menu and fallback;
  - cursor placement on X11 and compositor placement on Wayland;
  - `CLOCK_BOOTTIME` sleep detection;
  - XDG autostart in a real session;
  - the GNOME AppIndicator extension case;
  - **linux-ksni direct activation (G-4)** was not tried.
- **A real tray-icon click.** The notification-area toolbar does not expose its icons to UI Automation, so the click-toggle and the blur-click guard were tested by unit tests and by hand in Phase 0 only.
- **A real sleep or hibernate.** Detection is unit-tested with the fake platform; the machine was not put to sleep.
- **Multi-monitor and mixed DPI:** placement works in physical pixels on the monitor under the icon (unit-tested), but only one monitor was available.
- **Autostart actually starting the app at login** (Windows Run value, XDG) was not tested; it would need a logoff/logon. Only writing and removing the entries was tested.
- **The tooltip seen by a user:** the E2E reads it from the debug log written next to `set_tooltip`. That the OS shows it was checked by eye in Phase 0 only.
- **High contrast** (platform-integration.md §2) is not handled yet; it is with the P9 a11y pass.
- **E2E stability on a busy desktop:** another window taking focus hides the flyout (by design). The script re-shows it before accepting, but one run in five failed while the desktop was in use.

## Next
- Phase 6, the upper area:
  - expand/collapse (260 ms);
  - Problems: Learning and Practicing, by level and by topic, the 14 px grid, sidebar, popups;
  - History: the year view;
  - live updates;
  - the AC-30…43 tests and the test mode, with whole-screen comparison against `/screenshots`.
