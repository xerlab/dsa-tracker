# Phase 3: Core domain and persistence report

| | |
|---|---|
| Dates | 2026-12-14 → 2026-12-14 |
| Commits | 2a9e4b9, f5818bc, and the docs commit (3) |
| Result | Complete with exceptions: Windows only (Ubuntu waits on Q-1/Q-2); the OS suspend notification is not wired yet (the hook exists; P5) |

## Built
- **`packages/core/src/domain`**: the canonical domain in TS (TD-16):
  - `types.ts`: append-only `DomainEvent`s (start, pause, resume, accept, leave, reset, phase_changed, help_marked/unmarked, verdict, unaccept, undo), each with a `Stamp` (wall time with offset, suspend-excluding monotonic ms, boot id) and its session.
  - `attempt.ts`: the state machine (Ready / Running / Paused / Deferred / Accepted), guards, and Undo as a compensating `undo` event. Undo of accept → Paused (Ready if never started); of leave → running again; of reset → the snapshot back (time restored, reopened if it was running); of a help mark → the flag back. Running and phase time (G-1: phases change while paused; time is attributed only while running). The 1.6 s "opening" window.
  - `time.ts`: interval maths (0 across boots or backwards), local dates in the recorded offset, the midnight split, Saturday-first weeks.
  - `ledger.ts`, `history.ts`, `progress.ts`, `session.ts`, `plan.ts`, `settings.ts`: status (accepted/helped beats a later deferral), unique done counts per canonical code, day aggregates and History intensity (components.md B.4 thresholds), level/topic/subtopic progress (FR-66…69a; Graph has 84 subtopics), challenge pace (port of `progressOf`), session ring, today's plan (G-9/G-10), settings defaults (§3.1, no `historyView` per F-5) and the frozen target (BR-10).
  - `tracker.ts`: the command layer over a `DomainStore` port: toggle, accept (✓ again inside the 6 s window = the same Undo, G-2), leave, reset, unaccept, phases, help marks, verdicts, undo, remove-from-today/restore, watched, settings, challenges, sessions (start at the first start/accept, end by time or problem count, `onSessionEnded`).
  - `store.ts`: the port, `MemoryDomainStore` and `ManualClock` (advance, wall shift, sleep, reboot) for tests.
- **Rust (`apps/desktop/src-tauri`)**:
  - Migration **v2** (data-model.md §3): session, plan_item, lesson_watched, challenge (soft delete), settings; attempt target/clock/catalog-version columns; event `session_id` and **`running_after`** (v1 rows backfilled exactly).
  - **Backups** with `VACUUM INTO` into `<data dir>/backups`: before every migration and once a day at open; the 7 newest are kept.
  - `domain.rs`: snapshot and append (one transaction; Rust stamps the event; the heartbeat is written as soon as an interval opens), sessions, settings, plan, watched, challenges, all exposed as `domain_*` Tauri commands.
  - The heartbeat and crash recovery now work for **every** running attempt, via `running_after` (also after non-timing events such as a help mark while running). `pause_running("suspend" | "quit")` is the power/quit hook.
- **`apps/desktop/src/domainStore.ts`**: `DomainStore` over `invoke`.

## Requirements closed
None is Done yet: each one also needs its UI (P4–P7) or an Ubuntu run. 38 rows moved to In progress, with tests and evidence (FR-30/31/34–36, FR-90–92, BR-1–10/15/16, EC-3–6, NFR-3/5/9/10, G-1/2/8–14/16).

## Exit criteria
| Criterion (ROADMAP) | Met? | Evidence |
|---|---|---|
| Core test suite green with coverage met | Yes | `npm run test:coverage`: 99 core tests; **branches 92.07 %** (gate 90 % in `vitest.config.ts`, part of `npm run ci`); statements 93.5 %, lines 96 % |
| Kill-and-recover loses ≤1 s | Yes | `tests/kill_recover.rs`: a real process kill (TerminateProcess) for a skeleton attempt and for a domain attempt (`domain_append` path); both restored Paused by a `recovered` pause at the last heartbeat, loss < 1 s |
| Migrations tested from an empty DB and from v1 | Yes | `store.rs`: `migrates_an_empty_database_once`, `migrates_a_v1_database_and_backfills_running_after` (and that the pre-migration backup still holds v1) |

## Test and CI results
- Vitest 152 tests in 15 files (core 99, incl. 5 fast-check properties with 100–500 runs each) · Python 6 · Playwright 8 · Rust 25 unit + 2 kill/recover · clippy `-D warnings` clean.
- `npm run ci` on Windows 10: exit 0 in 71 s.
- Property tests: random command sequences (start/pause/accept/leave/reset/help/unaccept/undo/advance/sleep/reboot) never throw anything but guard errors; running ⇔ phase Running; no attempt counts more than the machine was awake; replaying the stored log gives the same state; time never decreases without events; the History day split adds up to the counted time; the midnight split is positive, ordered and exact for any offset.

## Deviations from the docs
| What | Why | Doc updated? |
|---|---|---|
| The catalog tables of data-model.md §3 (`level`, `problem`, `problem_subtopic`, `lesson_video`, …) are **not** in SQLite; the catalog is the bundled `jts-7.0.json`, and personal data references canonical problem ids, video ids and the catalog version | The catalog is read-only and versioned with the app (TD-11); copying it into the user DB would add a sync step and a second source of truth | TD-17 |
| `plan_item` has an extra `global_seq`; `attempt` has `catalog_version` (P5) and `attempt_event` has `running_after` | The plan keeps sheet order without a catalog lookup; `running_after` lets Rust recover and heartbeat without a copy of the state machine | TD-16 |
| Settings defaults live in code (`DEFAULT_SETTINGS`) and are merged over stored values; only changed keys are stored | One place for defaults; a later default change reaches users who never changed it | No |

## Decisions made (technical)
- TD-16: the TS reducer in `core` is canonical (resolves TD-10); Rust stamps and persists events and mirrors only `running_after`.
- TD-17: the catalog stays bundled JSON; there are no catalog tables in the user DB.
- TD-18: backups via `VACUUM INTO`, before each migration and daily at open, keep 7.
- TD-19: fast-check properties plus a v8 branch-coverage gate (≥ 90 %) on `core` in CI.

## OPEN seams added
None. (The Undo window uses the prototype's 6 s per G-11; OQ-5 stays as documented.)

## Not verified
- **Ubuntu**: none of this ran on Linux (Q-1/Q-2). Run `npm run ci` on Ubuntu.
- **The OS suspend notification** is not wired: `pause_running("suspend")` / `on_suspend` exist and are tested, but nothing calls them yet (Windows `WM_POWERBROADCAST`, logind `PrepareForSleep`: P5). Sleep still cannot inflate time, because the monotonic clock excludes suspend (TD-5).
- **Power loss** (as opposed to a process kill) was not tested; WAL + `synchronous=NORMAL` can drop the last transaction, which the heartbeat bounds.
- **A real DST change or clock change** was simulated with `ManualClock.shiftWall` only.
- **The `domain_*` commands in the running app**: no UI calls them yet (the card arrives in P4). They are covered by Rust store tests and a TS contract test over a fake `invoke`, not by an E2E run.
- **Daily backups** happen only when the app opens the DB; a tray app left running for days takes no new daily backup until its next start.
- **Timing drift** (NFR-5, < 1 s/h) is not measured; the soak test is P9.

## Next
- Phase 4: the Actions Card on top of `Tracker` (layout, bottom bar, start/accept/defer/skip/reset/help behaviours, watch-first line, problem-actions menu, AC-1…15 and AC-20 tests, visual regression for shots 02–21).
