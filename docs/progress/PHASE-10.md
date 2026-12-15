# Phase 10: Packaging and release candidates report

| | |
|---|---|
| Dates | 2026-12-14 → 2026-12-14 |
| Commits | 69a1a83, 3f798ee, and the docs commit (3) |
| Result | **Partly complete.** An unsigned x64 MSIX builds from the release binary, and `makeappx` accepts its manifest. The packaged launch-at-login path (StartupTask) is written, and the Linux bundles are configured with AppStream metadata. Nothing was installed, upgraded or uninstalled, and WACK didn't run: this machine has neither administrator rights nor Developer Mode (Q-10). No Linux package was built (Q-1/Q-2). The release identity, signing, Store reservation and icons are escalated (Q-10). |

## Built
- **MSIX (P10.1).** `tools/release/pack-msix.ps1` (`npm run pack:msix`) does three things:
  1. builds the release exe with `tauri build --no-bundle`, which skips Tauri's NSIS/MSI bundlers and their tool downloads;
  2. stages the exe, the manifest and the placeholder assets;
  3. packs with `makeappx` from Windows SDK 10.0.26100, which validates the manifest.

  The output is `DSATracker_0.1.0.0_x64.msix`: 3.2 MB, unsigned, for a Store upload. The winapp CLI that the docs suggest isn't needed: the SDK tools are already installed.
- **Manifest** (`apps/desktop/msix/AppxManifest.xml`):
  - identity: the development placeholders `DSATracker.Development` / `CN=DSA Tracker Development` (G-17, `OPEN: Q-10`);
  - capability: `runFullTrust`;
  - Windows 10 1809+;
  - Application Id `App`, which the toast AUMID `<family>!App` relies on;
  - launch at login: `windows.startupTask` `DsaTrackerStartup`, disabled until the user opts in (G-6).
- **Packaged launch at login.** `platform/windows.rs` reads and sets the StartupTask through WinRT (`windows` 0.62, already in the dependency tree). It reports a clear error when the user or a policy turned it off in Windows. A packaged build never writes a Run key (TD-27).
- **Release binary hygiene.** The release exe contains none of the debug seams (`DSA_DATA_DIR`, `DSA_STUB_OPENER`, `DSA_TRAY_LOG`, `DSA_NOTIFY_LOG`, `DSA_PERF_LOG`). The web bundle passes `check:bundle`.
- **Linux (P10.2).**
  - AppStream metadata (`apps/desktop/linux/local.dsatracker.dev.metainfo.xml`) is installed to `/usr/share/metainfo` by the deb, rpm and AppImage.
  - rpm dependencies are declared.
  - Tauri generates the `.desktop` file.
  - The icons are the neutral placeholders.
- **Acceptance reconciliation (P10.5).** Eleven tracker rows still read Todo although they had been built and tested: FR-30/32/33, BR-4/7/8/9/14, G-13/15/16. They now cite their tests. Two tests were added: BR-7 (overtime never ends an attempt) and G-16 (a box click only selects).
- **Escalation (P10.4):** Q-10, covering the release identity, the code-signing certificate, the Partner Center reservation, the icons, and a machine with admin rights or Developer Mode for install tests and WACK.

## Requirements closed
| ID | Test(s) | Evidence |
|---|---|---|
| NFR-2 | `pack-msix.ps1` | MSIX built and validated by `makeappx`. No Linux package yet (Q-2). Stays In progress. |
| AC-63 | — | Not run: installing needs admin rights or Developer Mode (Q-10). Stays Todo. |
| BR-7, G-16 | `ActionsCard.test.tsx` (BR-7), `UpperArea.test.tsx` (G-16) | New tests |

## Exit criteria (STARTER_PROMPT §7, definition of done)
| Criterion | Met? | Evidence / reason |
|---|---|---|
| Every tracker row Done or Deferred (approved) | **No** | 184 In progress, 3 Todo (EC-15 OPEN, AC-63, G-5), 1 Blocked (EC-22, Q-6). Rows stay In progress mainly because nothing has run on Ubuntu (Q-1/Q-2). |
| All ACs pass (automated, or the manual checklist) | Automated on Windows: yes, except AC-63. Manual checklist: partly | See the checklist below |
| Visual regression matches the references, light and dark | Yes, against the prototype's own components and pages (TD-14, TD-28), in Chromium, WebKit and Edge | `tools/visual/README.md` |
| CI green on Windows and Ubuntu | Windows (local): yes. Ubuntu: no runner (Q-1) | `npm run ci` exit 0 |
| Release candidates installed, launched, upgraded and uninstalled | **No** | MSIX built only. Install needs admin or Developer Mode (Q-10); Linux packages need Linux (Q-2). |
| 8-hour soak and kill-and-recover pass | Kill-and-recover: yes. Soak: yes on Windows, 0 ms/h over 8 h | `tests/kill_recover.rs`; Windows E2E; soak log |
| `docs/` describes the product as built; no unresolved blocking questions | Docs: yes. Questions: Q-1…Q-10 open | `QUESTIONS.md` |
| `FINAL_REPORT.md` | Yes | `docs/progress/FINAL_REPORT.md` |

## Manual review checklist (testing-strategy.md §4)
| Item | Result |
|---|---|
| Flows UF-1…UF-10 on Windows 11 and Ubuntu | **Not done.** This machine is Windows 10. The Windows E2E covers start, pause, kill/recover, accept, Settings and the reminder. No Ubuntu run. |
| EC-1…EC-22 spot-checked (sleep, crash, midnight) | Automated: crash (E2E kill), midnight and DST (core), sleep (fake platform, TD-24), browser failure (EC-1 test). No real sleep/wake cycle by hand. |
| Both themes; reduced motion; 100/125/150/200 % scaling | Yes in the browser engines: both themes, reduced motion, and parity at 125/150/200 % (device scale factor). Not checked on real monitors. |
| Copy matches the prototype | Yes: pixel parity in three engines, and the string catalogs keep the prototype's text runs |
| No mock data or test harness in release builds | Yes: `check:bundle` on the web bundle; debug seams absent from the release exe |

## Test and CI results (final acceptance run)
- **`npm run ci`** exited 0 on Windows (local run). It covered:
  - lint, format and typecheck;
  - Vitest: 236 tests;
  - core coverage: 103 core tests, above the 90 % gate;
  - catalog: 6 importer tests;
  - Playwright: 38 passed and 1 skipped, in Chromium, WebKit and Edge;
  - Clippy;
  - Rust: 45 unit and 2 kill/recover tests;
  - the bundle check, clean;
  - the tracker check: OK, with 184 In progress, 3 Todo and 1 Blocked.
- **Windows E2E** on a fresh debug build: 2 of 2 PASS.
- **Display scaling.** The whole-flyout and upper-area parity passes at 125 %, 150 % and 200 % (`DSA_VISUAL_DSF`) in Edge, with 0 px against the prototype at the same scale.
- **Ubuntu:** not run (Q-1/Q-2).

## Deviations from the docs
- **No winapp CLI.** The MSIX is packed with the Windows SDK's `makeappx`; the docs suggest the winapp CLI. The manifest is hand-written and committed, which is what `winapp init` would have produced (cross-platform-and-packaging.md §4.3).
- **No Arm64 MSIX.** It needs the `aarch64-pc-windows-msvc` Rust target and the MSVC ARM64 build tools, which need administrator rights to install.

## Decisions made (technical)
- **MSIX via `makeappx`.** It is in the installed SDK and needs no new download; the manifest is in the repo.
- **The packaged autostart uses the WinRT StartupTask**, with the `windows` crate that was already in the tree.

## OPEN seams added
- `AppxManifest.xml` and `metainfo.xml`: `OPEN: Q-10`, the identity, developer name and icons.

## Questions raised
- **Q-10:** the release identity, signing certificate, Partner Center reservation, icons, and an admin or Developer Mode machine for install tests and WACK.

## Not verified
- **MSIX install, launch, upgrade (data kept) and uninstall (AC-63), and WACK.** None ran: both need administrator rights or Developer Mode.
- **The packaged StartupTask and the packaged toast AUMID.** They're written and compile, but haven't run under package identity.
- **The release exe has not been launched.** Its data directory would be your real profile: the override exists only in debug builds. All runtime checks used the debug build.
- **Linux packages.** No AppImage, deb or rpm was built, installed or smoke-tested; Linux code has not even been compiled here (Q-1/Q-2). The `.desktop` id in the metainfo (`dsa-tracker.desktop`) needs checking against what Tauri generates.
- **Arm64.**
- **Display scaling on a real monitor.** The scaling checks are emulated through the browser's device scale factor; the tray icon and flyout placement at those scales haven't been checked on real displays.
