# Status

| | |
|---|---|
| Current phase | **Phase 9 · Hardening** (in progress) |
| Last updated | 2026-12-14 |
| Overall | Phases 0–8 done with exceptions (Ubuntu runs wait on Q-1/Q-2; see each `PHASE-n.md`) · tracker: In progress 170 · Todo 17 · Blocked 1 (EC-22 → Q-6) |
| Blockers | none blocking. Q-1 (GitHub repo + CI), Q-2 (Linux test machine), Q-3, Q-4, Q-5 (launch-at-login entry point), Q-6 (habit start time, OQ-25) and Q-7 (notifications and copy, OQ-26) are open; work continues with local runs. |

## Understanding
1. DSA Tracker is a calm, local-first **tray-only** desktop utility (Windows 10/11 + Linux, macOS later) for practising Mostafa Saad's Junior Training Sheet V7.0 (1,158 placements, 1,146 unique problems, levels A–D3).
2. One 640 px flyout anchored at the tray: an always-visible **Actions Card** (current problem, 40 px ring with ▶/❚❚ and a ✓ badge, Manrope-200 clock with hundredths, status line, phase circles, ‹ › switcher, session time and ring).
3. ▶ starts timing *and* opens the problem in the browser; ✓ accepts with a 650 ms beat then slides to the next problem in Ready (never auto-starts); ‹ › defer (time kept) or skip (nothing recorded); ↺ resets; every undoable event gets one 6 s Undo flash.
4. Above the card, an expandable upper area: **Problems** (Learning subtopic path ⇄ Practicing by level / by topic, 14 px status grid, ⓘ filter, challenge button; Teal identity) and **History** (half-year calendar, Solved/Time colouring, day stats; Sky identity).
5. **Settings** replaces the card: Daily habit, Session (incl. problem timer default 30 min, adjust-by-difficulty), Challenges (list + detail + new form), Appearance (theme, Problems colour).
6. Time is truth-by-events: Rust owns a monotonic clock + boot id, a ≥1 Hz heartbeat, write-through SQLite; a crash or kill restores the attempt **Paused** with ≤1 s loss; suspend pauses.
7. Progress (status, counts, history, challenges) is always **derived** from the event log; one personal history per canonical code; accepted beats a later deferral.
8. Today's plan = next unsolved problems in sheet order, target 3 unique solves (G-9/G-10); lessons are ordered groups attached to the following set (G-3).
9. Design fidelity is strict (both themes, exact sizes, copy from the prototype); the prototype is the reference for visuals/behaviour only — its simulator, fixed date and mock history must not ship.
10. Distribution: MSIX for the Microsoft Store (via winapp CLI), AppImage/deb/rpm for Linux; release identity, icons, signing and Store steps are human escalations.

## Environment
| Tool | Status |
|---|---|
| OS | Windows 10 Pro 10.0.19045 (x64) |
| Node / npm | v22.23.4 / 10.9.9 |
| Rust | rustc 1.99.1, cargo 1.99.1, rustup 1.29.3, default `stable-x86_64-pc-windows-msvc` |
| MSVC | Visual Studio Build Tools 2022 with the VC x86/x64 tools |
| WebView2 | 159.0.4402.55 (Evergreen) |
| Python | 3.12.10 (pip 25.0.1); `openpyxl` not yet installed |
| Git / gh | 2.56.0 / 2.103.3 (no remote configured) |
| Tauri CLI | to be installed as an npm dev dependency (Phase 0) |
| Playwright | not installed yet (Phase 2 visual regression) |
| winapp CLI | **missing** (Phase 10, MSIX) |
| WSL / Linux | **no WSL distribution installed; no Linux machine available** → every [U] check is "Not verified" until Q-2 is answered (CI on ubuntu runners would cover builds/tests once Q-1 is answered) |

## Current phase plan (Phase 9)
- [ ] P9.1 Accessibility: axe pass, keyboard-only walkthrough, focus order, names, contrast in both themes, reduced motion (NFR-7)
- [ ] P9.2 Performance: idle CPU, memory, flyout open < 150 ms warm (NFR-4); 8-hour soak, drift < 1 s/h (NFR-5)
- [ ] P9.3 Resilience: corrupt DB, backup rotation, disk full, clock change, DST, midnight (EC-5, EC-6)
- [ ] P9.4 Strings externalised (NFR-12); no mock data or harness in release builds
- [ ] P9.5 Visual regression in both WebView engines; document tolerances
- [ ] P9.6 `PHASE-9.md`

Phase 8 (done with exceptions): P8.1–P8.4 ✓ · silent notifications (Windows toast seen on screen; Linux libnotify not built here) · habit reminder in the Rust scheduler, once per habit day, skipped when missed · Windows E2E: Settings → one reminder in the real app · OQ-25 → Q-6, OQ-26 → Q-7 (placeholder copy) · Ubuntu Not verified.
Phase 7 (done with exceptions): P7.1–P7.7 ✓ · AC-50…56 tests + axe on all four tabs · shots 50–59 0 px vs the prototype in the real App's test mode (Chromium + WebKit, both themes; WebKit 57 scrollbar thumb allowed: 20 sheet topics vs 15) · challenge totals count each code once (G-8; the prototype counts rows) · Windows E2E opens Settings and sees the new default length · Q-5 raised (launch-at-login entry point) · Ubuntu Not verified.
Phase 6 (done with exceptions): P6.1–P6.8 ✓ · AC-30…43 tests + axe · upper area 0 px vs the prototype for shots 30–38, 40–43, 45–48 and the real App in test mode 0 px for whole-flyout shots 01–04 (Chromium + WebKit, both themes) · fixes: Problems colour scoped to its block, watch-first on the whole lesson set · Ubuntu and small screens Not verified.
Phase 5 (done with exceptions): P5.1–P5.6 ✓ · sleep → Paused at the last heartbeat · tray tooltip ticks while hidden · edge-keeping resize · autostart adapter (off by default) · Windows E2E PASS (Esc/hidden timing, kill/recover, accept) · Ubuntu, real tray click and real sleep Not verified.
Phase 4 (done with exceptions): P4.1–P4.7 ✓ · 20 card component tests + axe · 16 card states 0 px vs the prototype (Chromium + WebKit, both themes) · real-app E2E start → kill → relaunch Paused PASS on Windows · whole-screen `/screenshots` comparison and hover shots wait for the P6 test mode · Ubuntu waits on Q-1/Q-2.
Phase 3 (done with exceptions): P3.1–P3.10 ✓ · core branches 92 % · kill/recover < 1 s for domain attempts · suspend hook not wired to the OS yet (P5) · Ubuntu waits on Q-1/Q-2.
Phase 2 (done with exceptions): P2.1–P2.6 ✓ · gallery pixel-identical to the prototype components · PO review of visuals and Ubuntu run open.
Phase 1 (done with exceptions): P1.1–P1.6 ✓ · three sheet-vs-doc differences escalated as Q-3 · Ubuntu run waits on Q-1.
Phase 0 (done with exceptions): P0.1–P0.7, P0.9 ✓ · P0.8 Windows ✓ / Ubuntu + tray click Not verified.

## Contradictions and notes
| # | Where | Contradiction | Resolution |
|---|---|---|---|
| N-1 | `data-model.md` §1.1 vs decision G-3 | "35 distinct lesson headings" vs "≈63 Watch links" | G-3 is binding: the importer counts lesson rows by position + link label and records the count with source rows as evidence (Phase 1). |
| N-2 | `data-model.md` §3.1 `ui.historyView:"month"` vs F-5 | History is year-only now | F-5 wins: no `historyView` setting; History always shows the year view. |
| N-3 | `design-system.md` §3 "topic rows 26 px" vs F-7 / FR-51 | Row height | F-7 wins: 30 px. |
| N-4 | `components.md` A.3 / `DESIGN_SYSTEM.stage1.md` | Stage-1 card, 13 px cells, "+m:ss" overtime | Superseded (documented in those files); build the CardV3 approved variants only. |
| N-5 | `CLAUDE.md` §5 lists "History 7 rows, Saturday first" + month labels; `screens-and-interactions.md` lists Week/Month in old shots | — | Year view only (F-5); screenshot set v2 already reflects it. |
| N-6 | Package root vs project root | README says the unzipped folder *is* the project root | The repository root is `dsa-tracker-handoff/` (this folder); `docs/`, `screenshots/`, `source-data/`, `tools/` stay in place as P0.1 requires. |
| N-7 | Git identity | No global git identity on this machine | Set repo-local `user.name`/`user.email` for commits. |
