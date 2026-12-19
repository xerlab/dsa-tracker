# Changelog

One line per completed task: `YYYY-MM-DD · P<n>.<task> · <what> · <commit sha>`.

2026-12-14 · P0.— · Imported the handoff package as the baseline; first-session STATUS, Q-1 (GitHub/CI) and Q-2 (Linux machine) · e616174, 2cd1b1f
2026-12-14 · P0.1 · npm-workspaces monorepo: apps/desktop, packages/{core,design-system,ui,catalog}; prototype kept in place (TD-1) · 9d38229
2026-12-14 · P0.2 · Pinned Node 22 (.nvmrc, engines), Rust 1.99.1 (rust-toolchain.toml), Tauri 2.13 CLI, lockfiles, strict TS 6.0 · 9d38229
2026-12-14 · P0.3 · ESLint + Prettier + cargo fmt + Clippy; import-boundary rule verified to fire · 9d38229
2026-12-14 · P0.4 · Vitest (19 tests across 6 files) and cargo test; a sample test per package · 9d38229, 69642f2
2026-12-14 · P0.5 · PlatformServices TS interface + fake; Rust trait with windows/linux modules + FakePlatform · 69642f2, 3021614
2026-12-14 · P0.6 · GitHub Actions workflow (windows-latest, ubuntu-22.04); jobs green locally on Windows; hosted run waits on Q-1 · 09f8d68
2026-12-14 · P0.7 · Walking skeleton: tray + flyout, start/pause/resume as SQLite events, 500 ms heartbeat, kill → Paused (488 ms lost) · fa1b53a, 3e7de7b
2026-12-14 · P0.8 · Windows checks (rendering, hidden-window timing, single instance, placement maths); tray click + Ubuntu Not verified · 3e7de7b, 4814a5d
2026-12-14 · P0.9 · PHASE-0.md · 6bedaca
2026-12-14 · P1.1 · Build-time importer (Python + openpyxl) → deterministic jts-7.0.json: 1,158 placements, 1,146 problems, FR-66 subtopics, 35 lesson groups, FAQ pacing · 67d2b0d
2026-12-14 · P1.2 · Hand-written expected-facts.json from data-model §1.1; sheet differences listed with rows; Q-3 raised · 67d2b0d
2026-12-14 · P1.3 · Facts tests (failures name bucket + rows), FR-66 checks, Python determinism and freshness tests; CI step · 67d2b0d
2026-12-14 · P1.4 · Codeforces ratings cache with provenance (616 of 759 rated); offline builds · 69ea45c
2026-12-14 · P1.5 · Typed catalog loader in core, sheetPaceMinutes, subtopicLabel · 6129b91
2026-12-14 · P1.6 · PHASE-1.md, tracker, STATUS · fbafb08
2026-12-14 · P2.1 · Tokens/base (from P0), Problems palettes (Teal default), Manrope Variable bundled for the clock · ae7d8fd
2026-12-14 · P2.2 · Icon (Fluent 16 px CSS mask) with the 61-icon registry incl. byTopic, byLevel, practicing, bookBulb · ae7d8fd
2026-12-14 · P2.3 · IconButton, Button, SegmentedControl, IconSwitch, Switch, Stepper, Dot, Select, TimeSelect, Flyout, Divider, SettingRow, Tooltip · ae7d8fd
2026-12-14 · P2.4 · TimerRing (icon), TimeReadout, Clock (Manrope 200/56/--fg2 + hundredths), Tag, KindTag, ProblemTitle, SessionTimer · ae7d8fd
2026-12-14 · P2.5 · Gallery + Playwright pixel parity with the prototype components (16 cases, 0 px diff) and reduced-motion check · b62310a
2026-12-14 · P2.6 · PHASE-2.md, tracker, STATUS · 3d4ba5d
2026-12-14 · P3.1 · SQLite schema v2 + migrations (v1 backfilled), WAL, VACUUM INTO backups before migrations and daily (keep 7); settings defaults merged in core · f5818bc
2026-12-14 · P3.2 · Append-only event log with compensating undo events; Rust stamps and persists each event in one transaction · 2a9e4b9, f5818bc
2026-12-14 · P3.3 · Rust clock stamps every event; heartbeat for every running attempt via running_after; pause_running("suspend") hook (OS wiring in P5) · f5818bc
2026-12-14 · P3.4 · Attempt state machine and guards incl. G-1, G-2 (✓ again = same undo) and G-11 (6 s) · 2a9e4b9
2026-12-14 · P3.5 · Interval maths: pause, leave, reset, sleep, reboot, wall shift, midnight split · 2a9e4b9
2026-12-14 · P3.6 · Today's plan per G-9/G-10 (next unsolved in sheet order, target 3, remove/restore, next-day rebuild) · 2a9e4b9
2026-12-14 · P3.7 · Selectors: status, done counts, level/topic/subtopic/challenge progress, History aggregates, session ring · 2a9e4b9
2026-12-14 · P3.8 · Recovery → Paused at the last heartbeat for any running attempt; domain kill/recover test · f5818bc
2026-12-14 · P3.9 · fast-check properties; core branch coverage 92 % with a 90 % gate in CI · 2a9e4b9
2026-12-14 · P3.10 · PHASE-3.md, tracker, STATUS, TD-16…19 · (this commit)
2026-12-14 · P4.1 · Actions Card layout (approved CardV3 variants): top row, 40 px ring + ✓ badge, title/subtitle/video/knowledge, Manrope 200 56 px clock + hundredths, ↺ · 6822d92
2026-12-14 · P4.2 · Bottom bar: status (flash > watch-first > status), phase circles 28/16 + keys 1–4, outlined ‹ ›, session time and ring · 6822d92
2026-12-14 · P4.3 · Behaviours over Tracker: start opens the URL, accept beat 650 ms → Ready, defer/skip, reset, video help, verdict, overtime, sheet pace · 6822d92
2026-12-14 · P4.4 · Watch-first line with persisted watched state (lesson_watched) · 6822d92
2026-12-14 · P4.5 · Problem-actions menu (FR-20, items only when they apply); blind mode seam (OQ-7, G-15) · 6822d92, a664fea
2026-12-14 · P4.6 · 20 card component tests incl. axe; 16 card parity cases (0 px, Chromium + WebKit, both themes); Windows E2E on the real card (start → kill → relaunch Paused) · 6822d92, ed06753, d470b28, e77deff, 02cdaf4
2026-12-14 · P4.7 · PHASE-4.md, tracker, roadmap, STATUS, TD-20…23 · (this commit)
2026-12-14 · P5.1 · Tray tooltip ticks in Rust from the card's clock base (FR-82, EC-2); menu Open · Start/Pause · Settings · Quit; per-state icon seam (`// OPEN: icons`) · 2bfaf30
2026-12-14 · P5.2 · Flyout resize keeps the tray-side edge; cursor placement without a tray rect (G-4) · 2bfaf30
2026-12-14 · P5.3 · Sleep detected by the heartbeat → Paused at the last heartbeat (G-12, EC-4); card reload; Copy link via the WebView clipboard (EC-1) · 2bfaf30
2026-12-14 · P5.4 · Autostart adapter, off by default (G-6): HKCU Run, XDG autostart, MSIX StartupTask stub · 2bfaf30
2026-12-14 · P5.5 · Windows E2E: Esc hides while timing and the tooltip continue (AC-61), kill/recover (AC-62), accept after recovery · c2e2576
2026-12-14 · P5.6 · PHASE-5.md, tracker, roadmap, STATUS, TD-24…27 · (this commit)
2026-12-14 · P6.1 · Upper area above the card: 260 ms expand/collapse, persisted with the Problems mode, level and History metric; Problems colour scoped to the Problems block (fix) · c30cd9d
2026-12-14 · P6.2 · Problems header: Learning/Practicing and By topic/By level icon switches; head stat with level-hover preview · 4775a7b
2026-12-14 · P6.3 · Practicing: 232 px sidebar (30 px rows, rings, hidden scrollbar, fade), 12-row grid with current ring, level picker, hover line, ⓘ popup + filter chip, challenge button · 4775a7b
2026-12-14 · P6.4 · Learning: topics with started/total subtopics, path in sheet order with Next up, "+N smaller subtopics", key · 4775a7b
2026-12-14 · P6.5 · History year view: half-year pages, Saturday-first grid, Solved/Time thresholds, 124 px day column, summary + legend · 4775a7b
2026-12-14 · P6.6 · Live updates from one log (useUpperArea over Tracker); watch-first offered on the whole lesson set (fix) · 4775a7b, abc4c44
2026-12-14 · P6.7 · AC-30…43 tests; upper-area parity (17 shots) and test-mode whole-flyout parity (shots 01–04), 0 px in Chromium + WebKit, both themes; Windows E2E PASS · 4775a7b, c30cd9d, 8ce0c76
2026-12-14 · P6.8 · PHASE-6.md, tracker, roadmap, STATUS, TD-28…29 · (this commit)
2026-12-14 · P7.1 · Settings replaces the card and the upper area; gear, tray "Settings" (open-settings) and ← back keep the card state; four tabs with the fade; a first Escape closes an open Select or time picker · a7f1f72, d1fed46
2026-12-14 · P7.2 · Daily habit tab: switch, TimeSelect, length, Sa–Fr, reminder, auto-start, summary line; stored only (OQ-25) · a7f1f72
2026-12-14 · P7.3 · Session tab incl. Open and "Keep going quietly" (core); problem timer settings drive the Ready countdown at once; settings apply before the write ends · 9d21975, a7f1f72
2026-12-14 · P7.4 · Challenges: list, detail, delete (EC-16), New challenge with "N left", disabled empty topics, presets, pace preview (EC-14); pre-filled from the Problems button (AC-55) · a7f1f72, d1fed46
2026-12-14 · P7.5 · Appearance: theme and Problems colour swatches; History stays Sky · a7f1f72
2026-12-14 · P7.6 · AC-50…56 tests (17 Settings + 6 app) and axe; shots 50–59 0 px vs the prototype in Chromium + WebKit, both themes; Windows E2E Settings step PASS · a7f1f72, d1fed46, 54b035d
2026-12-14 · P7.7 · PHASE-7.md, tracker, roadmap, STATUS, TD-30, Q-5 · (this commit)
2026-12-14 · P8.1 · Silent notifications through PlatformServices::notify: Windows toast (package AUMID / debug PowerShell AUMID), Linux org.freedesktop.Notifications with suppress-sound; real toast checked on Windows · c46b948
2026-12-14 · P8.2 · Habit reminder scheduler in Rust (heartbeat, local time, once per habit day, skipped when missed); the card sends the habit; OQ-25 escalated as Q-6, OQ-26 as Q-7 · c46b948, b276f3e
2026-12-14 · P8.3 · Session-ended event confirmed on Tracker.onSessionEnded (since P3); no summary screen (OQ-27) · —
2026-12-14 · P8.4 · PHASE-8.md, tracker, roadmap, STATUS, TD-31, Q-6, Q-7 · (this commit)
2026-12-14 · P9.1 · Accessibility: axe with contrast over 9 states in 3 engines × 2 themes, Tab walk with focus rings, targets, reduced motion; fixed focus ring on checked segments, Select names, three moving transitions, a HYPERLINK() problem name; Q-8 · ad0f5f1, 5cc5c73, ada7d8c
2026-12-14 · P9.2 · WebView rests while hidden; perf.ps1 (CPU 0.22 %, open 58 ms, 204 MB private) and the 8 h soak tool · 87808f0
2026-12-14 · P9.3 · Damaged-DB recovery from the newest good backup, backups safe on a full disk, DST tests; Q-9 · 554fdf1, df338f8
2026-12-14 · P9.4 · Strings in S/M/R catalogs with a guard test; web-preview fallback out of release builds; check:bundle in CI · e354cce, 4d29964
2026-12-14 · P9.5 · Visual suite also in Edge (WebView2's engine); tolerances documented · 6659d75
2026-12-14 · P9.6 · PHASE-9.md, tracker, roadmap, STATUS, TD-32…36 · (this commit)
2026-12-14 · P10.1 · MSIX x64 via makeappx (unsigned, development identity, StartupTask disabled by default); packaged launch at login through WinRT StartupTask; install and WACK blocked (Q-10) · 3f798ee
2026-12-14 · P10.2 · Linux bundle config: AppStream metainfo for deb/rpm/AppImage, rpm depends; build waits on Q-2 · 3f798ee
2026-12-14 · P10.3 · Install/upgrade/uninstall tests not run (Q-10 admin or Developer Mode; Q-2 Linux) · —
2026-12-14 · P10.4 · Escalated release identity, signing, Partner Center, icons and an install test machine (Q-10) · 3f798ee
2026-12-14 · P10.5 · Final acceptance run: CI exit 0, E2E 2/2, parity at 125/150/200 %; tracker reconciled (BR-7, G-16 tests); PHASE-10.md, FINAL_REPORT.md · 69a1a83, (this commit)
2026-12-15 · P9.2 · 8 h Windows soak passed: 0 ms/h drift, 256 ms lost at the kill (inside the 1 s heartbeat window); recorded in PHASE-9/10, FINAL_REPORT, tracker · (this commit)
2026-12-15 · P5 · Flyout corners: transparent window, room for the CSS shadow trimmed at the taskbar, margin click hides (TD-37); seen rounded on Windows 10 · (this commit)
2026-12-15 · Q-4 · Open-ended sessions end at the day change (running timer pauses, next starts from 0); limited sessions still cross midnight (H-1) · (this commit)
2026-12-15 · Q-5 · "Open DSA Tracker when I sign in" switch in Settings › Daily habit, wired to the launch-at-login adapter (H-2) · (this commit)
2026-12-15 · Q-6 · Habit start default 7:00 AM; the flyout opens at the start time on habit days (H-3) · (this commit)
2026-12-15 · Q-7 · Reminder toast click opens the flyout (Windows on_activated, Linux default action) (H-4) · (this commit)
2026-12-15 · Q-8 · Design-caused a11y findings accepted as designed (H-5) · (this commit)
2026-12-15 · Q-9 · Recovery note beside the database; Settings › Appearance › "Your data" shows the last restore (H-6) · (this commit)
2026-12-15 · Q-3 · Easier = sheet legend's FF00FF00 (67 rows), all 249 videos, adhoc 158; catalog re-imported, expected facts updated (H-7) · (this commit)
2026-12-15 · Q-6 · "Start the session timer by itself" removed: at the habit time only the flyout opens (H-3) · (this commit)
2026-12-15 · P10 · Bundle id com.dsatracker.app (H-8); NSIS per-user installer (`npm run build:installer`); MSIX identity from Partner Center via pack-msix.ps1 parameters; docs/release/WINDOWS.md · (this commit)
2026-12-15 · P5 · Flyout shadow fits the window (TD-38); 12 px gap to the taskbar; no jump on opening (show waits for the page's insets); version 0.1.1 · (this commit)
2026-12-15 · P6 · Grid boxes tint on hover/focus instead of a ring (H-9); Problems bottom row fixed at 28 px (H-10); parity specs apply approved changes to the prototype (tools/visual/poChanges.ts) · (this commit)
2026-12-15 · P5 · After opening the problem the flyout stays up and refocuses (H-11); version 0.1.2 · (this commit)
2026-12-15 · P5/P6 · Flyout opens in place after a hide (H-12: hidden view sleeps 8 s later, one-step move and resize); selected box tinted (H-13); 12 px above the upper area (H-14); debug builds use com.dsatracker.dev; version 0.1.3 · (this commit)
2026-12-15 · P10 · App icon: Fluent tree of three nodes on the Sky tile (H-15), all sizes generated from icons/app-icon.svg; version 0.1.4 · (this commit)
2026-12-15 · P10 · App icon without the tile, in Sky; tray icon white or black following the taskbar theme and scale (H-15); version 0.1.5 · (this commit)
2026-12-15 · P7 · EC-15: an overdue challenge shows "Overdue by N days" and can be extended from today (H-16) · (this commit)
2026-12-15 · P0/P10 · CI workflow: packages job (Linux deb/AppImage/rpm with content checks, Windows installer); Q-1 on hold, Q-2 via the Ubuntu runner · (this commit)
2026-12-15 · Later · Backup (JSON of every table), restore (in-place confirm, database copied first) and CSV export in Settings → Your data (H-18); H-17 and H-19 recorded · (this commit)
2026-12-15 · Later · Codeforces auto-sync (H-17): handle and switch in Settings, sync every 10 min and on show, accepts dated to the submission, auto-accept of the timed problem with Undo, "CF" mark in the Problems grid · (this commit)
2026-12-15 · Later · Revision tab (H-19): deferred, helped and slow problems with reason filters; choosing one puts it on the card; revision attempts keep the status and first acceptance; OQ-39 lists the provisional details · (this commit)
2026-12-15 · P10 · Version 0.1.6 (Codeforces sync, Revision tab) · (this commit)
2026-12-15 · Later · Codeforces verdicts on the card (H-20): the latest rejected verdict of the timed problem with a try trail (one pip per rejected try, compile errors hollow, times on hover); four options previewed, C chosen · (this commit)
2026-12-15 · Later · Revision tab: a running or paused problem is no longer listed as Deferred; narrower level column · (this commit)
2026-12-15 · P10 · Version 0.1.7 (Codeforces verdicts with the try trail, Revision tab fix) · (this commit)
2026-12-15 · Later · History reaches previous years: pager back to the first active day, a year list and a Today button (H-21, answers OQ-35) · (this commit)
2026-12-15 · Later · Problems grid: the selected problem's line has an Open problem link (H-22) · (this commit)
2026-12-15 · P10 · Version 0.1.8 (History years and Today, Open problem link) · (this commit)
2026-12-15 · P10 · First Linux CI run on GitHub: LF checkouts (.gitattributes), a11y contrast measured after fades end (WebKitGTK was mid-fade), PHASE-0 script path fixed · (this commit)
2026-12-15 · Later · Linux flyout opens in the panel corner (top-right under GNOME's bar), through XWayland on Wayland (H-23) · (this commit)
2026-12-15 · P10 · Version 0.1.9 (Linux flyout placement) · (this commit)
2026-12-16 · Docs · README rewritten as the project page; the handoff text moved to docs/HANDOFF.md · (this commit)
2026-12-16 · Docs · The sheet .xlsx and the Mawaqeet design zip are kept locally, out of the public repo (catalog tests skip without the sheet; verify-package knows the local-only paths) · (this commit)
2026-12-18 · P10 · New app and tray icon: a five-node binary tree in one colour (H-24), all sizes generated · (this commit)
2026-12-18 · P10 · Version 0.1.10 (new icon, in bright blue) · (this commit)
2026-12-18 · Later · Solve now: any problem from the grid on the card, apart from the daily plan and session (H-25) · (this commit)
2026-12-18 · P10 · Version 0.1.11 (Solve now) · (this commit)
2026-12-19 · P10 · First public GitHub release, v0.1.11 (Windows setup, deb, AppImage, rpm); README install steps point to it · (this commit)
