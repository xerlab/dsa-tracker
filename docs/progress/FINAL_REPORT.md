# DSA Tracker: final report (phases 0–10)

**Written for:** the product owner and whoever takes the release through signing and the Store.
**Date:** 2026-12-14. **Build machine:** Windows 10 Pro x64, WebView2 159.

## Where things stand
The app works end to end on Windows as a tray utility. Every designed screen is built, in both themes, pixel-identical to the prototype in the engines tested. Timing is stored as events and survives a kill. An unsigned x64 MSIX builds from the release binary.

**It is not yet a finished release**, for three reasons that need people, not code:
1. **Nothing has run on Linux.** There's no Linux machine or CI runner (Q-1, Q-2). Almost every tracker row is "In progress" only for this reason.
2. **No package has been installed or certified.** This machine has no administrator rights and no Developer Mode, so the MSIX install/upgrade/uninstall tests and WACK couldn't run (Q-10).
3. **The release identity, signing certificate, Store reservation and icons don't exist yet** (Q-10).

Ten questions are open in `QUESTIONS.md`. None blocks the code, but several block parts of the product (see "Decisions needed").

## What was built
| Area | What | Phase report |
|---|---|---|
| Skeleton | Tauri 2 shell; React/TS UI; pure TS `core`; `PlatformServices` isolation, enforced by lint | PHASE-0 |
| Catalog | Sheet importer (Python, committed JSON): 1,158 placements, 1,146 problems, lesson groups, subtopics, Codeforces ratings from a cache | PHASE-1 |
| Design system | Tokens ported verbatim, primitives, icons, fonts bundled | PHASE-2 |
| Core | Event log, attempt state machine with Undo, selectors, plan, sessions, challenges; SQLite with WAL, migrations, backups, crash recovery (≤ 1 s loss) | PHASE-3 |
| Actions Card | Ring, clock with hundredths, status line, phases, switcher, session ring, menus, 6 s Undo flash | PHASE-4 |
| Tray shell | Tray icon and tooltip ticking in Rust, flyout placement, hide on blur, single instance, sleep detection, autostart seam | PHASE-5 |
| Upper area | Problems (Learning path, Practicing by level and by topic) and History (half-year view) | PHASE-6 |
| Settings | Daily habit, Session, Challenges, Appearance; changes apply at once | PHASE-7 |
| Notifications | Silent habit reminder from a Rust scheduler; Windows toast, Linux libnotify | PHASE-8 |
| Hardening | Accessibility pass, the WebView rests while hidden, damaged-database recovery, string catalogs, release-bundle check, visual suite in three engines | PHASE-9 |
| Packaging | MSIX x64 (unsigned), StartupTask, Linux AppStream metadata | PHASE-10 |

## Test evidence (Windows, local)
- **`npm run ci`** exits 0. It runs:
  - ESLint (with the platform-isolation rule), Prettier and TypeScript;
  - Vitest (236 tests) and the core branch-coverage gate (≥ 90 %);
  - 6 catalog importer tests;
  - Playwright: 38 tests in Chromium, WebKit and Microsoft Edge (Edge is WebView2's engine);
  - Clippy, and the Rust tests (45 unit plus 2 kill/recover);
  - the release-bundle check and the tracker check.
- **Visual parity.** 0 differing pixels against the prototype's own components and pages (16 component cases, 17 upper-area shots, 14 whole-flyout shots), in both themes and three engines. One documented exception is listed in `tools/visual/README.md`.
- **Windows E2E** (`tools/e2e/kill-recover.ps1`) drives the real debug app through UI Automation: second launch, start, hide while timing, kill and relaunch (restored Paused, under 1 s lost), accept, Settings, and the habit reminder. Phase 9's runs: 3 of 4 passed (1 flake, cause not captured). The final run is in PHASE-10.md.
- **Performance** (debug build, Windows, `evidence/phase-9/perf.json`):
  - hidden idle CPU: 0.22 % of 8 cores;
  - open time from show: median 58 ms (target < 150 ms);
  - private memory: 204 MB. That's **over** the "ideally < 150 MB" target; it is the WebView2 runtime, as the app's own process uses 6 MB.
- **Soak.** Passed on Windows: 8 h soak (Windows, 21:20–05:20): ran 8.00 h, recorded 28,799,746 of 28,800,002 ms, 256 ms short, which is the kill's heartbeat window; 0 ms per hour drift; no sleep.

## Known limitations
- **Linux** has not been built, run or tested anywhere (Q-1/Q-2).
- **MSIX:** unsigned, development identity, placeholder icons; not installed, not certified; x64 only.
- **Memory** is over the NFR-4 ideal because of the WebView2 runtime.
- **Accessibility:** contrast of the `--faint` text and the 14 px grid cells fall short of WCAG AA / 2.5.8. Both are approved design values, escalated as Q-8. There has been no screen-reader pass.
- **Placeholders where the product isn't decided:**
  - reminder copy (OQ-26);
  - behaviour at the habit start time (OQ-25);
  - the session summary screen (OQ-27);
  - the restored-database notice (Q-9);
  - the launch-at-login switch placement (Q-5);
  - Blind mode entry (OQ-7).

  Each is marked `// OPEN:` in code.

## Remaining human steps
1. **Answer Q-10:**
   - reserve the name in Partner Center;
   - send the Identity Name, Publisher and PublisherDisplayName;
   - commission the icon set;
   - choose a signing route for any non-Store build.
2. **Provide test environments:**
   - a Windows 11 machine or VM with administrator rights, or Developer Mode, for install/upgrade/uninstall and WACK;
   - a Linux machine or VM (Ubuntu GNOME Wayland/X11, KDE) (Q-2);
   - ideally a GitHub repository with Windows and Ubuntu runners (Q-1).
3. **Rule on the product questions:**
   - Q-3 (sheet data);
   - Q-4 (old open sessions);
   - Q-6 (habit start time);
   - Q-7 (notifications);
   - Q-8 (contrast and target size);
   - Q-9 (restore notice).
4. **Then:**
   1. put the identity into `apps/desktop/msix/AppxManifest.xml` and the AppStream file;
   2. run `npm run pack:msix` and WACK;
   3. upload the unsigned MSIX to Partner Center (the Store signs it);
   4. build the Linux packages with `npm run build` on Linux.

## Decisions needed (from `QUESTIONS.md`)
| Q | Topic | What it blocks |
|---|---|---|
| Q-1 | GitHub repository and CI | Hosted CI on Windows and Ubuntu |
| Q-2 | Linux machine | Every Linux check |
| Q-3 | Sheet vs documented facts | Final values for three catalog facts |
| Q-4 | A session left open on an earlier day | Nothing (built as G-12) |
| Q-5 | Launch-at-login switch placement | The switch's place in the UI |
| Q-6 | Habit start time (OQ-25, EC-22) | Start-time behaviour |
| Q-7 | Notifications and copy (OQ-26) | Final reminder copy and click action |
| Q-8 | Design-caused accessibility findings | A clean axe run |
| Q-9 | Restored-database notice | Nothing (logged) |
| Q-10 | Identity, signing, Store, icons, install machine | Store submission; install tests; WACK |

## After this: the "Later" list
The roadmap ends at Phase 10. Its "Later" items each need a product decision before any work: Codeforces sync (OQ-13), the session summary (OQ-27), revision and custom practice modes (OQ-7), import/export (OQ-31), and macOS.
