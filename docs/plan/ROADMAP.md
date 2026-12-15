# Roadmap: phases, tasks and exit criteria

The status tag of this plan is **[RECOMMENDED]**. The order may be adjusted with a recorded reason (`docs/progress/TECH_DECISIONS.md`). Scope may not change without the product owner.

- Each phase lists the requirement IDs it closes. `FEATURE_TRACKER.md` is the authoritative mapping.
- Tick tasks as `- [x]` as you go.
- A phase is done only when all its exit criteria have evidence in `docs/progress/PHASE-<n>.md`.

Legend: **[W]** verify on Windows · **[U]** verify on Ubuntu · **[H]** needs a human or real hardware (list it under "Not verified" if you can't do it yourself).

---

## Phase 0: Repository, toolchain, CI, walking skeleton
**Goal:** prove the risky platform parts in week one, before building on top of them.

- [x] P0.1 Create the monorepo:
  - `apps/desktop` (Vite + React + TS UI entry, `src-tauri/`);
  - `packages/{core,design-system,ui,catalog}`;
  - `reference/prototype` (a copy of `/prototype`, unchanged and runnable);
  - keep `docs/`, `screenshots/`, `source-data/` and `tools/` from this package.
  - _Done 2026-12-14. `prototype/` kept in place as the reference instead of a copy (TD-1)._
- [x] P0.2 Pin the toolchains: Node LTS, a Rust stable toolchain file, Tauri 2 CLI, npm workspaces, lockfiles. Strict TypeScript.
- [x] P0.3 Lint and format: ESLint, Prettier, `cargo fmt`, Clippy. Add an import-boundary rule: `core` and `ui` must not import `@tauri-apps/*` or OS modules (dependency-cruiser or an ESLint rule).
- [x] P0.4 Test harnesses: Vitest (TS) and `cargo test`. Add one sample test per package.
- [x] P0.5 Define the `PlatformServices` TS interface and the Rust trait (`docs/technical/architecture.md` §3). Add stubs for windows, linux and a test fake.
- [x] P0.6 CI workflow (GitHub Actions) for windows-latest and ubuntu-22.04/24.04: lint, typecheck, tests, `tauri build` (debug). **Ask the product owner once (QUESTIONS.md) to create the GitHub repository and allow pushing.** Until then, run the same jobs locally and record the results.
  - _Done 2026-12-14: workflow written; Q-1 raised; same jobs green locally on Windows (PHASE-0.md). Hosted run pending Q-1._
- [x] P0.7 **Walking skeleton** (unstyled):
  - a real tray icon that shows and hides the single flyout window;
  - one hard-coded problem with ▶/❚❚;
  - time persisted as events in SQLite with a heartbeat;
  - kill the process, relaunch, and the attempt is restored Paused.
- [ ] P0.8 Run the skeleton on Windows and Ubuntu (GNOME). Record per platform:
  - tray activation (left-click, menu);
  - flyout placement;
  - hidden-window timing;
  - WebView rendering of `tokens.css` (incl. `color-mix`, the 3 px scrollbar, Manrope Variable).
  [W][U][H]
  - _Partial 2026-12-14: Windows rendering, hidden-window timing, single instance verified; tray click on hardware and all Ubuntu checks Not verified (Q-2). See PHASE-0.md._
- [x] P0.9 Write `PHASE-0.md`.

**Exit:**
- CI (or the local equivalent) is green on both OSs.
- The skeleton passes the kill-and-recover test.
- The platform findings are recorded, and any deviations from `G-4` are raised in QUESTIONS.md.

**Covers:** NFR-1 (partial), AC-60/62 (partial), G-4, G-6 (interface), G-17 (dev bundle ID).

---

## Phase 1: Curriculum catalog
- [x] P1.1 Build-time importer (Python + openpyxl, or Node) reading `/source-data/Junior_Training_Sheet_V7.0.xlsx` and emitting a deterministic, versioned `jts-7.0` catalog (JSON and/or an SQLite seed) with:
  - source row, level order and global order;
  - stable identity (canonical code) and all placements;
  - name (falls back to the code), URL, judge, difficulty, kind (row colour), video URL, resources;
  - raw tags, topic family (first tag, aliases: impl → implementation, bf → brute force, adhock → adhoc, datastructures → data structures);
  - **subtopics (FR-66 rules)**;
  - **ordered lesson groups (G-3)**.
- [x] P1.2 Expected-facts file maintained independently (`packages/catalog/expected-facts.json`), from `data-model.md` §1.1:
  - the 11 tabs;
  - level counts 205/177/162/167/147/144/156;
  - 1,158 placements and 1,146 codes;
  - 226 missing names and 249 videos (213 formulas + 36 cell links, H-7);
  - 897 matched and 261 untagged;
  - every judge bucket and every family bucket;
  - the 3 documented fills and the FAQ pacing boundaries;
  - Graph has 84 subtopics;
  - the lesson count with its source rows.
- [x] P1.3 Tests:
  - regenerating twice gives identical output;
  - the facts match and a failure names the bucket and source rows;
  - no bracketed notes or "NA" among subtopics;
  - no invented topics.
- [x] P1.4 Codeforces ratings: an optional cache (`problemset.problems`) with provenance. Builds and tests work offline.
- [x] P1.5 Catalog loader in `core`, with typed models.
- [x] P1.6 `PHASE-1.md`.

> Done 2026-12-14 (PHASE-1.md). Three documented facts differ from the sheet and are escalated as Q-3 with their rows; the facts file keeps the documented values and lists the deltas. Hosted CI waits on Q-1; the same jobs pass locally on Windows.

**Exit:** CI regenerates the catalog and all fact checks pass. **Covers:** FR-1…8, FR-66 (data), AC-35, AC-39, G-3, G-7, G-8.

---

## Phase 2: Design system port
- [x] P2.1 Port `tokens.css`, `base.css` (focus ring, 3 px identity scrollbars, no-scrollbar exceptions) and the Problems palettes. Bundle the fonts locally (IBM Plex Sans Arabic and IBM Plex Sans; Manrope Variable for the clock only).
- [x] P2.2 Icon component (Fluent 16 px via CSS mask) with the registry in `docs/design/icons-fonts-assets.md`, plus `byTopic`, `byLevel`, `practicing` and `bookBulb`.
- [x] P2.3 Primitives, with every state from `components.md` A.1/A.2:
  - IconButton, Button, SegmentedControl, **IconSwitch**, Switch, Stepper, **Select**, **TimeSelect** (no scrollbar), Dot;
  - Flyout, Divider, SettingRow, Tooltip (session ring style).
- [x] P2.4 Domain pieces: TimerRing (`display="icon"`), TimeReadout, ProblemTitle, Tag, `formatDuration` and `spokenDuration` (exact formats).
- [x] P2.5 A component gallery (Storybook or a simple page) in both themes, plus visual snapshots against the prototype's components.
- [x] P2.6 `PHASE-2.md`.

> Done 2026-12-14 (PHASE-2.md). Visual check = pixel parity with the prototype's own components (16 cases, both themes, Chromium + WebKit); product-owner review of the gallery still open. Ubuntu waits on Q-1.

**Exit:** component tests pass, visual snapshots are approved, both themes work, and reduced motion is respected. **Covers:** NFR-6, NFR-11, design-system.md, F-6.

---

## Phase 3: Core domain and persistence
- [x] P3.1 SQLite schema and migrations (`data-model.md` §3 + `problem_subtopic`), WAL, backups (P4), and the settings store with the defaults in §3.1 (default problem length 30 min).
- [x] P3.2 Event log, with compensating-event Undo (`state-management.md` §5).
- [x] P3.3 Rust clock: monotonic and wall time, boot id, a ≥1 Hz heartbeat, and suspend/resume hooks (G-12).
- [x] P3.4 Attempt state machine and guards (`state-management.md` §2), including G-1 (phases while paused), G-2 (single undo that cancels the advance) and G-11 (6 s undo).
- [x] P3.5 Interval maths: pause, defer, reset, suspend gaps, reboot (boot id), midnight split.
- [x] P3.6 Plan generation per G-9 and G-10 (next unsolved in sheet order, target 3, skip/defer/remove rules).
- [x] P3.7 Selectors: problem status (accept beats a later deferral), level, topic, subtopic and challenge progress, history day aggregates, session progress (G-14 rules).
- [x] P3.8 Recovery: crash → Paused at the last heartbeat (FR-92, EC-3), with tests.
- [x] P3.9 Property tests (fast-check) on the timing and counting invariants. Aim for ≥90% branch coverage on `core`.
- [x] P3.10 `PHASE-3.md`.

**Exit:** the core test suite is green with coverage met; kill-and-recover loses ≤1 s; migrations are tested from an empty DB and from v1. **Covers:** FR-30…36, FR-90…92, BR-1…16, EC-3…6, NFR-3, NFR-5, NFR-9, NFR-10.

---

## Phase 4: Actions Card
- [x] P4.1 Card layout:
  - top row (problem-actions clipboard menu, countdown/stopwatch toggle, theme, settings gear, centred chevron);
  - 40 px ring + ✓ badge;
  - title (16/500), subtitle order, inline video icon, knowledge marker;
  - Manrope 200 56 px clock with hundredths;
  - ↺ reset on the baseline.
- [x] P4.2 Bottom bar: status line (priority flash > watch-first > status), phase circles (28/16, keys 1–4), outlined ‹ ›, session time, session ring and tooltip.
- [x] P4.3 Behaviours:
  - start opens the URL (via the platform);
  - accept, then the 650 ms beat, then the slide to Ready (no timer);
  - defer and skip;
  - reset;
  - video help;
  - verdict display (injected event);
  - overtime with no "+";
  - "(sheet pace)" only when adjusting by difficulty.
- [x] P4.4 Watch-first lesson line, with a persisted watched state.
- [x] P4.5 Problem-actions menu items (FR-20). Blind mode behind a seam (G-15).
- [x] P4.6 Unit, component and e2e tests for AC-1…15 and AC-20, plus visual regression for shots 02–21 (both themes). *(Done with exceptions: 16 card states are pixel-identical to the prototype component; the hover shots 03/08/17/21 and whole-screen comparison against `/screenshots` wait for the P6 test mode. See PHASE-4.md.)*
- [x] P4.7 `PHASE-4.md`.

**Exit:** the ACs pass and the visuals match. **Covers:** FR-10…26, FR-40…42, AC-1…15, AC-20, EC-1, EC-7, EC-8, EC-12, EC-17, EC-18, EC-20, EC-21, F-8.

---

## Phase 5: Tray shell and platform integration
- [x] P5.1 Tray icon with state (idle, running, paused, overtime) and a tooltip mirroring the prototype pill. The context menu has Open, Start/Pause, Settings and Quit. Use placeholder icons (`// OPEN: icons`).
- [x] P5.2 Flyout window:
  - anchored at the tray, growing away from the tray edge, keeping that edge fixed while it resizes;
  - hides on blur and on Esc;
  - single instance;
  - DPI and multi-monitor aware.
  Do it on Windows first, then Linux (G-4 fallbacks).
- [x] P5.3 Power events → pause (G-12). Opening URLs, with the failure path (EC-1).
- [x] P5.4 Autostart through the adapter, off by default (G-6): MSIX StartupTask stub and XDG autostart.
- [x] P5.5 E2E with `tauri-driver` on Windows and Linux (Xvfb): tray → flyout, start, accept, kill and recover. *(Done with exceptions: Windows E2E through UI Automation (TD-26); Linux waits on Q-1/Q-2; a real tray click is not automatable. See PHASE-5.md.)*
- [x] P5.6 `PHASE-5.md`, with a per-platform matrix of what was verified [W][U][H].

**Exit:** AC-60…62 pass on Windows and on Ubuntu GNOME (or are documented as limitations, with a QUESTIONS.md entry if they deviate from G-4). **Covers:** FR-82, AC-60…62, EC-2, EC-19, NFR-1.

---

## Phase 6: Upper area: Problems (Learning and Practicing) and History
- [x] P6.1 Upper area expand/collapse (260 ms) and the stacked layout.
- [x] P6.2 Problems header: icon switches (Learning/Practicing far right; By topic/By level under Practicing) and the head stat with level-hover preview.
- [x] P6.3 Practicing:
  - sidebar (232 px, 30 px rows, rings, no scrollbar, fade);
  - grid (14 px, 12 rows, column-wise; status colours; current-problem ring);
  - level picker in By topic;
  - hover line;
  - ⓘ popup and filter chip;
  - challenge button (hover fills).
- [x] P6.4 **Learning**:
  - topics with started/total subtopics;
  - the learning path (full width, sheet order, first level, SubRing, done/total, Next up);
  - "+N smaller subtopics";
  - the key;
  - the challenge button for the topic.
- [x] P6.5 History (year view only):
  - half-year pages;
  - Saturday-first grid with month labels;
  - Solved/Time thresholds;
  - day stat column (124 px);
  - summary and legend (legend typography).
- [x] P6.6 Live updates: an accept updates every view immediately (BR-15).
- [x] P6.7 Tests: AC-30…43 plus visual regression for shots 01, 30–38, 40–43 and 45–48 (both themes). *(Done: component and whole-flyout parity against the live prototype, 0 px in both engines (TD-28); Ubuntu waits on Q-1/Q-2. See PHASE-6.md.)*
- [x] P6.8 `PHASE-6.md`.

**Exit:** the ACs pass and the visuals match. **Covers:** FR-50…59a, FR-60…65, FR-66…69b, AC-30…43, EC-13, F-1…F-7, F-9.

---

## Phase 7: Settings
- [x] P7.1 Settings view replaces the flyout content; ← back preserves the card state; four tabs with fade.
- [x] P7.2 Daily habit: switch, TimeSelect, length, Sa–Fr toggles, reminder, auto-start, summary line (persisted).
- [x] P7.3 Session: ends-by and length or count, when it ends; problem timer (default 30, adjust by difficulty, clock default) wired to new attempts.
- [x] P7.4 Challenges:
  - list + detail;
  - new challenge with Select ("N left", disabled empty), duration presets and pace preview;
  - pre-fill from the Problems button;
  - delete.
  Progress follows BR-11…13.
- [x] P7.5 Appearance: theme and Problems colour swatches (History stays Sky).
- [x] P7.6 Tests: AC-50…56 plus visual regression for shots 50–59.
- [x] P7.7 `PHASE-7.md`.

**Exit:** the ACs pass and the visuals match. **Covers:** FR-70…76, AC-50…56, EC-14, EC-16, BR-11…13.

---

## Phase 8: Notifications and scheduling (only what is decided)
- [x] P8.1 Notification service through the platform adapter: Windows toast (needs package identity, so test via an MSIX dev build or `winapp run`) and libnotify on Linux. Silent by default.
- [x] P8.2 Scheduler in Rust: the habit reminder N minutes before on habit days (FR-81 setting). **What happens at the habit start time is OQ-25, so escalate it and implement only the reminder.**
- [x] P8.3 Expose a session-ended event (G-16). No summary screen.
- [x] P8.4 `PHASE-8.md`.

**Exit:** the reminder works on both OSs [W][U][H], and the open items are recorded. **Covers:** FR-80, FR-81 (reminder), EC-22 (escalated).

---

## Phase 9: Hardening
- [x] P9.1 Accessibility: an axe pass, keyboard-only walkthrough, focus order, names, contrast in both themes, reduced motion (NFR-7).
- [x] P9.2 Performance: idle CPU, memory under the target, flyout open under 150 ms warm (NFR-4). An 8-hour soak: drift under 1 s/h (NFR-5).
- [x] P9.3 Resilience: corrupt-DB handling, backup rotation, disk full, clock change, DST, midnight (EC-5, EC-6).
- [x] P9.4 Strings externalised (NFR-12); no mock data or test harness in release builds (`prototype-gaps.md`).
- [x] P9.5 Full visual regression in both WebView engines (WebView2 and WebKitGTK); document the tolerances.
- [x] P9.6 `PHASE-9.md`.

**Exit:** all of the above pass with evidence. **Covers:** NFR-4…8, NFR-12, EC-5, EC-6.

---

## Phase 10: Packaging and release candidates
- [ ] P10.1 Windows: MSIX via winapp CLI (x64; Arm64 if feasible), manifest identity placeholders (dev ID until G-17 is resolved), the StartupTask extension, WebView2 handling. Run WACK [W][H].
- [ ] P10.2 Linux: AppImage and .deb (and .rpm with a Fedora smoke test); a `.desktop` file, icons (placeholder) and AppStream metadata [U][H].
- [ ] P10.3 Install, launch, upgrade (data kept) and uninstall tests on Windows 11, Ubuntu LTS (GNOME, Wayland and X11) and KDE Plasma [H].
- [x] P10.4 **Escalate:** the release identity (app name, bundle ID, publisher), the code-signing certificate, the Partner Center reservation, and the icons and Store assets.
- [x] P10.5 A final acceptance run of every AC (automated plus the manual checklist). Write `PHASE-10.md` and `FINAL_REPORT.md`.

**Exit:** the definition of done in `STARTER_PROMPT.md` §7. **Covers:** NFR-2, AC-63.
