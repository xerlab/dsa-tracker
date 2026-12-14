# CLAUDE.md: DSA Tracker (production build)

You are building **DSA Tracker**, a production desktop app, from a design handoff. Read this file fully before writing code. Then read the source-of-truth documents in the order given.

## 1. Project context
- **What:** a calm, local-first **system-tray utility** that turns Mostafa Saad's *Junior Training Sheet V7.0* (1,158 problem rows, levels A–D3) into a daily practice companion. It shows the current problem, starts the timer and opens the problem with one click, records the result with one click, keeps unfinished effort, and shows progress by level and topic, history, a daily habit and challenges.
- **Where:** Windows 10/11 and Linux from one codebase, extensible to macOS, distributed through the **Microsoft Store as MSIX**.
- **State of things:** product and UX design are done and reviewed (**handoff v2, 14 Dec 2026**). A working **React prototype** exists (`/prototype`), with reference screenshots (`/screenshots`, 49 states × 2 themes). **There is no production code yet.** Start with `STARTER_PROMPT.md`.
- **Philosophy:** "Track comprehensively. Display selectively. Interrupt rarely." No modal dialogs during an attempt, no sounds, no gamification.

## 2. Sources of truth (read in this order; earlier wins on conflict)
1. `docs/product/decision-log.md`: approved decisions and the **status tags** (APPROVED / ACCEPTED / PROVISIONAL / CONCEPT / RECOMMENDED / OPEN / PROTOTYPE-ONLY). **§F (v2 design changes) and §G (provisional rulings) are binding.**
2. `docs/product/PRD.md`: requirements (FR, BR, NFR), flows, edge cases, acceptance criteria.
3. `docs/product/open-questions.md`: what is **not** decided.
4. `docs/design/design-system.md`, `docs/design/components.md`, `docs/design/screens-and-interactions.md`.
5. `/screenshots/{light,dark}` with `docs/design/screenshots.md`: the visual reference.
6. `/prototype`: the behavioural reference (exact copy, timings, states, CSS values).
7. `docs/technical/*`: the recommended architecture, data model, state, platform and packaging.
7a. `docs/plan/ROADMAP.md`, `docs/plan/FEATURE_TRACKER.md`, `docs/setup/ENVIRONMENT.md`: the plan, the tracking, and the toolchains.
8. `docs/product/source/concept-paper.md`: the original concept. It's superseded where the decision log says so.

## 3. How to interpret the prototype
- The prototype is the **visual and behavioural reference, not production code.** Don't copy its architecture: it's all in-memory React state with a simulator (`useAttemptSim.ts`), `setInterval` timing, a fixed date and generated history.
- **Do** reuse its **design tokens, CSS values, component anatomy, copy and interaction rules**. `prototype/src/design-system/tokens/tokens.css` and `base.css` may be ported almost verbatim.
- **Approved variants only.** Many components take props that select alternatives explored during review. The approved values are fixed in `prototype/src/explore/Explore.tsx` (`place='right'`, `nav='outlined'`, `sub='hundredths'`, `weight='200soft'`, `knowTag='inline'`, `titleSize='16m'`, `phaseUI='bar'`, `phaseSize='28'`, `info='stack'`, `watch='short'`). Build only those, and drop the rest (see `components.md` §C).
- Everything outside the flyout on the prototype page (test harness, "Recorded" log, rules table, TaskbarMock) is **PROTOTYPE-ONLY**.
- Every mock, simulation and placeholder is listed in `docs/technical/prototype-gaps.md`. Replace each one; don't ship any.
- To run the prototype: `cd prototype && npm ci && npm run dev`, then open `/explore.html`. Or `npx vite preview` over `prototype/prebuilt/`.

## 4. Development constraints
- **Don't redesign.** Don't change any APPROVED or ACCEPTED behaviour or visual without the product owner's agreement. If something seems wrong, write it down in `docs/product/open-questions.md` and ask.
- **Don't invent product requirements.** If something is OPEN or missing, implement the smallest neutral placeholder behind a clear seam, mark it `// OPEN: OQ-n`, and list it in your progress notes. Never fill gaps with "reasonable" features.
- **Never invent curriculum data.** Topics, counts, ratings and metadata come only from the sheet or the Codeforces API. Importer totals must match `docs/technical/data-model.md` §1.1.
- **Isolate the platform.** `core` and `ui` must not import Tauri or OS APIs; use the `PlatformServices` interface only (`architecture.md` §3). No `if (os === …)` outside the platform layer.
- **Timing correctness first.** Store time as timestamped events (monotonic plus wall clock), with a heartbeat at least once a second. Never rely on WebView timers for recorded time.
- **Local-first and private.** No network except opening links and, later, opt-in judge APIs. No telemetry.
- **Bundle every asset.** Fonts: IBM Plex Sans Arabic, IBM Plex Sans, and Manrope Variable for the clock. No CDN at runtime. Don't ship the comparison fonts listed in the prototype's `package.json`.
- **Accessibility:** keyboard reachable, visible focus ring, targets at least 24 px, colour never the only signal, `aria-label`s as in the prototype.
- The technical recommendations (Tauri 2, SQLite, etc.) are **RECOMMENDED**, not mandated. If you depart from them, record the reason in `docs/product/decision-log.md` → "Technical decisions".

## 5. Design fidelity requirements
- Match the screenshots in **both themes** at a 640 px flyout width: layout, spacing, sizes, colours, type, icons, states and copy.
- **Measurements to respect exactly:**
  - Flyout: 640 px with 6/28/14 padding.
  - Top row: 36 px with an 8 px gap below.
  - Ring: 40 px with a 20 px ✓ badge.
  - Title: 16/22, weight 500.
  - Clock: Manrope 200, 56 px, ink `--fg2`, plus hundredths.
  - Phase circles: 28 px with 16 px icons.
  - Grid cells: 14 px with a 2 px gap; Problems grid 12 rows; History 7 rows, Saturday first.
  - Topics sidebar: 232 px with 13 px text and 30 px rows, no visible scrollbar; the Learning path fills the remaining width. History day column: 124 px. Challenge list: 196 px.
  - Info lines: 12/16 in `--fg3`. Scrollbars: 3 px, in the identity colour (none in the time picker).
- **Colours:** Sky for History and the card; the Problems block uses the user's Problems colour, default **Teal**; attention is **rose** (never red); accepted is **ok green**.
- **Motion:**
  - Problem change is a sequential slide (not a crossfade).
  - The accept beat is 650 ms.
  - The upper area expands in 260 ms.
  - The flash/Undo stays 6 s.
  - Opening → solving takes 1.6 s.
  - Respect reduced motion.
- **Copy:** use the prototype's exact strings: sentence case, "·" separators, and durations formatted by `spokenDuration` ("23 min", "1 h 5 min").
- Fidelity is checked by visual regression against `/screenshots` (see `testing-strategy.md` §2 for fixture parity).

## 6. Testing and validation requirements
- **Core domain:** unit and property tests for the attempt state machine, undo, status derivation, unique done counts, interval maths (pause, suspend, reboot, midnight), challenge pace and history thresholds. Aim for ≥90% branch coverage on `core`.
- **Importer:** snapshot tests on the sheet totals.
- **Persistence:** migration, crash and recovery tests (≤1 s loss).
- **UI:** component state tests, visual regression against the screenshots (light and dark), axe accessibility checks.
- **E2E** on Windows and Linux with `tauri-driver`; **packaging** tests (MSIX install, upgrade and uninstall; WACK; Linux packages).
- A feature is **done** only when its PRD acceptance criteria pass, the visuals match, it runs on Windows and one Linux desktop, and the docs are updated.

## 7. Implementation phases and tracking
The detailed plan is **`docs/plan/ROADMAP.md`**: 11 phases, 0–10, with task checklists, exit criteria and requirement coverage.

| Phase | Scope |
|---|---|
| 0 | Repo, toolchains, CI, `PlatformServices`, **walking skeleton** (tray → flyout → persisted timing → kill and recover) on Windows and Ubuntu |
| 1 | Catalog importer (incl. subtopics and lesson groups) checked against the expected facts |
| 2 | Design system port (tokens, primitives incl. IconSwitch, Select, TimeSelect) |
| 3 | Core domain and persistence (event log, clock, state machine, plan, selectors, recovery) |
| 4 | Actions Card |
| 5 | Tray shell and platform integration |
| 6 | Upper area: Problems (Learning and Practicing) and History (year view) |
| 7 | Settings (habit, session, challenges, appearance) |
| 8 | Notifications and scheduling (only what's decided) |
| 9 | Hardening (a11y, performance, soak, resilience, both WebView engines) |
| 10 | Packaging and release candidates (MSIX, AppImage, deb, rpm) and the final acceptance run |
| Later | Codeforces sync, session summary, revision mode, import/export, macOS (each needs product decisions) |

**Tracking, so that nothing is missed:**
- `docs/plan/FEATURE_TRACKER.md` maps all 188 IDs (FR, BR, EC, NFR, AC, plus decisions F and G) to phases. Keep the Status, Tests and Evidence columns current. `python3 tools/check-tracker.py` must pass at the end of every phase.
- `docs/progress/STATUS.md` holds the current state, `QUESTIONS.md` the escalations (and answers), `PHASE-<n>.md` one report per phase (from the template), `CHANGELOG.md` one line per task, and `TECH_DECISIONS.md` lasting technical choices.
- **Autonomy rules** (what you decide yourself, and the short list of things you escalate) are in **`STARTER_PROMPT.md` §4–5**. Work continuously through the phases; between phases, don't wait for approval.

## 8. Working agreements
- Keep `docs/` current. When the product owner decides an open question, move it to the decision log and update the PRD.
- Small, reviewable commits, one concern each, with tests.
- When unsure whether something is product scope: it isn't, until it's in the PRD.
