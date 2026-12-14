# State management requirements

The prototype keeps everything in React state, with a simulator (`prototype/src/explore/useAttemptSim.ts`). It **models the interaction rules but is not the production state machine** (its own header says so). This document turns those rules into production requirements. Behaviour marked [APPROVED] or [ACCEPTED] must match the prototype. The structure is [RECOMMENDED].

## 1. State categories

| Category | Examples | Lives in | Persisted |
|---|---|---|---|
| Catalog | problems, levels, topics, lessons | SQLite (shipped) | read-only |
| Domain | attempts and events, sessions, plan, challenges, lesson watched | SQLite (event log) and `core` | yes, write-through |
| Settings | habit, session, appearance | SQLite `settings` | yes |
| Derived | statuses, counts, history aggregates, challenge pace | `core` selectors (memoised) | no (cache only) |
| Transient UI | expanded, view or tab, hovered box or day, open menu or popup, selected box, active filter, current flash/undo | UI store | expanded, mode, level and history view: yes [RECOMMENDED]; the rest: no |
| Live clock | the running interval's elapsed time | computed from `now − start` every frame/second | no (events and heartbeat are) |

## 2. Attempt state machine [APPROVED]/[ACCEPTED]

The prototype's phase names are in brackets.

```
                 ▶ start                      (1.6 s / browser opened)
   READY ───────────────────▶ STARTING ─────────────────────────▶ SOLVING ◀──┐
  [untouched]                 [opening]                          [solving]   │
     ▲  ▲                        │ ring click                      │  │  │    │ ▶ resume
     │  │ ↺ reset (time removed) ▼                                 │  │  │    │
     │  └──────────────────── PAUSED ◀──────── ring click ─────────┘  │  │    │
     │                        [paused] ─────────────────────────────────┼──┼────┘
     │                            │ ‹ › leave                           │  │ ‹ › leave
     │                            ▼                                     │  ▼
     │                        DEFERRED ──── ▶ resume ──▶ SOLVING        │ DEFERRED
     │                        [deferred]                                │
     │  ✓ undo (never started)                                          │ ✓ accept (from any non-accepted state)
     │                                                                  ▼
     └───────────────────────────────────────────────────────────── ACCEPTED ── ✓ / Undo / "Mark as not accepted" ──▶ PAUSED
                                                                    [accepted]
```

| Event | From | To | Side effects | Undo |
|---|---|---|---|---|
| `start` | READY, DEFERRED | STARTING then SOLVING | open the URL (EC-1 on failure); begin a running interval; `attempts += 1` only when coming from READY | via ↺ reset |
| `pause` / `resume` | SOLVING ⇄ PAUSED | — | end or begin an interval | — |
| `accept` | any non-accepted | ACCEPTED | end the interval; stop the clock; mark the problem done; **auto-advance after 650 ms to the next plan item in READY, without starting it** (no advance on the last item) | 6 s flash Undo, or click the ✓ again → back to the problem as PAUSED (READY if it was never started) |
| `leave` (‹ › with time) | STARTING, SOLVING, PAUSED | DEFERRED | end the interval; time kept | flash Undo → back and SOLVING |
| `skip` (› untouched) | READY | READY (index moves) | nothing recorded | flash Undo → back |
| `reset` (↺ or menu) | not READY and not ACCEPTED | READY | remove the attempt's time from the attempt and the session; clear its phases and verdict | flash Undo restores the time and state |
| `phase_changed` | STARTING, SOLVING, PAUSED | same | start attributing running time to the phase | — |
| `help_marked` / `help_unmarked` | any started | same | toggles the attempt's with-help flag (video click or menu) | flash Undo (video) |
| `verdict` (sync) | not ACCEPTED | same | sets the visible verdict; doesn't stop the attempt | — |
| `unaccept` (menu) | ACCEPTED | PAUSED | the problem is no longer done | — |

Guards:
- The countdown/stopwatch toggle is disabled in ACCEPTED.
- ↺ is hidden in READY and ACCEPTED.
- Phase keys only work outside READY and ACCEPTED, and never while a text control is focused.
- Opening the title link never emits an event.

**Overtime is not a state.** It's a derived flag (`running_time > target`) that changes the clock and status presentation only.

**Lessons** have their own minimal state: `watched` (a toggle). They never block `start`.

## 3. Status line priority [ACCEPTED]
1. **Flash** (most recent undoable or informational event, 6 s; a new flash replaces the old one).
2. **Watch-first line** (READY, with unwatched lesson videos before this problem).
3. **Attempt status**, in this order of checks: verdict, then overtime, then the plain state text.

## 4. Timing [RECOMMENDED]
- Every state-changing event stores **both** a wall-clock timestamp (with offset, for calendar days) and a **monotonic** timestamp plus `boot_id` (for durations).
- **Running time** = the sum of the intervals between "running" events, where an interval is measured with the monotonic clock **within the same boot_id**.
- The **heartbeat** (Rust, ≥1 Hz) updates the open interval's last-seen monotonic time. After a crash, the interval ends at the last heartbeat.
- **Suspend/resume:** on suspend, emit `pause(reason:'suspend')` at the last heartbeat. On resume, show "Paused" (don't auto-resume) unless the product owner decides otherwise (OQ-10).
- The **session timer** is the sum of running time across the session's attempts (paused and idle time excluded). The session's start and end rules are [OPEN] OQ-9.
- The UI's displayed time is recomputed from the events on every animation frame while visible. The hundredths display uses `requestAnimationFrame` interpolation and is never persisted.
- The **countdown target** is frozen at `start` (BR-10).

## 5. Undo model
- Undo emits a **compensating event** (`undoes_seq`). It never deletes rows. This keeps History accurate and auditable.
- One active flash at a time. Its Undo is valid while the flash is visible (6 s, OQ-5). After that, use the menu equivalents.

## 6. Derived data and reactivity
- `core` exposes pure selectors: `problemStatus(id)`, `levelProgress(level)`, `topicProgress(topic, level?)`, `historyDays(range, metric)`, `dayStats(date)`, `challengeProgress(id)`, `sessionProgress()`.
- After each persisted event, recompute only the affected aggregates: the problem, its levels and topics, today, and the matching challenges. A full recompute over 1,158 problems is cheap enough as a fallback.
- **Everything must update live**: accepting a problem immediately updates the grid box, sidebar counts and rings, the level head stat, History's today cell and summary, the session ring, and the challenge cards (PRD BR-15).

## 7. Cross-window and tray sync
There's a single WebView window. The **Rust side mirrors a minimal state** (`idle`/`running`/`paused`/`overtime`, the current problem name, the clock) to the tray tooltip or icon (FR-82) and the scheduler (habit reminders, an optional countdown-reached notification). It must keep working while the WebView is hidden.

## 8. What the prototype does that production must not
- In-memory only; the Reset button wipes everything.
- `setInterval` ticking in the WebView (it stops when throttled).
- A fixed "today" (7 Dec 2026) and generated history.
- A plan of 3 hard-coded C1 problems.
- See `prototype-gaps.md` for the full list.
