# Feature tracker

Every requirement, acceptance criterion, edge case, business rule, NFR and binding decision in this package, mapped to a roadmap phase. **Keep it current**: update Status, Tests and Evidence as you work. `python3 tools/check-tracker.py` fails if anything in the PRD or decision log is missing here or has an invalid status.

Status values: `Todo` · `In progress` · `Done` · `Blocked (Q-n)` · `Deferred (approved)` · `N/A (reason)`.

Generated from PRD v2 and decision-log §F/§G on 14 Dec 2026. If the PRD gains new IDs, add rows here (the checker will tell you).

## Functional requirements (PRD §4)

| ID | Summary | Phase | Status | Tests | Evidence / notes |
|---|---|---|---|---|---|
| FR-1 | Import the problem bank from Junior Training Sheet V7.0: level tabs A, B, C1, C2, D1, D2, D3 (205, 177, 162, 1… | 1 | In progress | `packages/catalog/src/facts.test.ts`; `packages/core/src/catalog/load.test.ts` | P1: 7 level tabs, 205/177/162/167/147/144/156 = 1,158 placements in sheet order (seq + globalSeq). Windows only; Ubuntu CI run waits on Q-1. |
| FR-2 | Per problem, keep: name (fall back to the code when the name is empty), code, URL, judge, level, sheet row col… | 1 | In progress | `facts.test.ts`; `load.test.ts` | P1: name (code fallback), code, URL, judge, level, fill/kind, tags, difficulty, resources, video kept per placement/problem. UI display in P4/P6. |
| FR-3 | Row colour gives the kind, using the author's legend: pink = basic knowledge problem, purple = harder knowledg… | 1 | In progress | `facts.test.ts` (fills) | P1: documented mapping built (FFEAD1DC/FFD5A6BD/FFD9EAD3); the sheet legend says FF00FF00 = easier. Raw fill stored. Q-3 (a). |
| FR-4 | The topic family is the first tag of the Topics-tab classification. Problems with no Topics-tab entry are Unta… | 1 | In progress | `facts.test.ts` (families, no invented topics) | P1: family = first tag with aliases; every bucket matches except adhoc 158 vs documented 157 (Q-3 (c), doc sum is 1,157). |
| FR-5 | Import the "Watch –" lesson video rows and attach each to the problem set that follows it. | 1 | In progress | `facts.test.ts` (lesson rows); `load.test.ts` | P1: 63 'Watch' videos in 35 ordered groups attached to the following problem, source rows in expected-facts.json. Display in P4. |
| FR-6 | Codeforces problems show their Codeforces rating. Problems on other judges show none. | 1 | In progress | `packages/catalog/src/index.test.ts`; `load.test.ts` | P1: optional cache from problemset.problems (616 of 759 rated, fetchedAt recorded); Codeforces only; builds offline. Display in P4/P6. |
| FR-7 | The source sheet is never modified. Personal progress lives only in the app's store. | 1 | In progress | `scripts/test_import_sheet.py` | P1: the sheet is only read at build time (openpyxl, never saved); progress lives in the app store (P3). |
| FR-8 | A problem has one identity and one personal history, even if it appears more than once. | 1 | In progress | `load.test.ts` (one problem per canonical code) | P1: 1,146 canonical codes, 12 repeated, all placements kept. One personal history per code in P3. |
| FR-10 | The card shows exactly one current problem: title, subtitle, ring, clock, status and session information. | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx`; `tools/visual/parity.spec.ts` (15 card cases) | P4: one current problem with title, subtitle, ring, clock, status, session; pixel-identical to the prototype CardV3 (approved variants), both themes, Chromium + WebKit. Chevron/upper area P6, gear P7. Windows only; Ubuntu waits on Q-1/Q-2. |
| FR-11 | ▶ in the ring starts the attempt: tracking starts immediately, the status shows "Tracking started · opening ‹j… | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` (AC-1); `tools/e2e/kill-recover.ps1` | P4: ▶ starts, opens the URL through PlatformServices, "Tracking started · opening ‹judge›…", Solving after 1.6 s; real app: URL opened (stub) on Windows. Windows only; Ubuntu waits on Q-1/Q-2. |
| FR-12 | While running, the ring shows ❚❚ and pauses. While paused, it shows ▶ and resumes. | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` (AC-2); `tools/e2e/kill-recover.ps1` | P4: ring ❚❚ pauses / ▶ resumes; tray click toggles the same handler (tray-toggle event). Windows only; Ubuntu waits on Q-1/Q-2. |
| FR-13 | The ✓ badge on the ring records acceptance. After a short beat the card advances to the next problem in Ready … | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` (AC-3) | P4: ✓ records acceptance, 650 ms beat, slides to the next problem in Ready (no auto-start). Windows only; Ubuntu waits on Q-1/Q-2. |
| FR-14 | Undo of an acceptance returns to that problem, paused (or Ready if it was never started). Clicking the filled … | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` (AC-4, G-2) | P4: Undo returns paused (Ready if never started); ✓ again inside the window = the same Undo, later = unaccept. Windows only; Ubuntu waits on Q-1/Q-2. |
| FR-15 | ‹ › move between today's problems. Leaving an attempt that has time defers it (time kept, no dialog, Undo). Mo… | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` (AC-5/AC-6) | P4: › / ‹ defer an attempt with time (Undo) or skip an untouched one (nothing recorded). Windows only; Ubuntu waits on Q-1/Q-2. |
| FR-16 | A deferred problem shows "Deferred · ‹time› kept · ▶ to resume". ▶ resumes the same attempt. | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` (FR-16); `tools/visual/parity.spec.ts` (card-deferred) | P4: "Deferred · ‹time› kept · ▶ to resume"; ▶ resumes the same attempt and reopens the problem. Windows only; Ubuntu waits on Q-1/Q-2. |
| FR-17 | ↺ reset (beside the clock, visible only while the attempt has time and isn't accepted) returns the problem to … | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` (AC-7); `tools/visual/parity.spec.ts` (card-reset-flash) | P4: ↺ only with time and not accepted; back to Ready, time removed, flash with Undo. Windows only; Ubuntu waits on Q-1/Q-2. |
| FR-18 | Title click opens the problem URL only. It never starts, stops or resets timing. | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` (AC-11) | P4: title opens the URL only. Windows only; Ubuntu waits on Q-1/Q-2. |
| FR-19 | The video icon beside the title opens the video solution and marks the attempt with help, offering Undo. It's … | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` (AC-10); `tools/visual/parity.spec.ts` (card-video-help) | P4: video icon opens the video, marks help, flash with Undo; hidden without a video. Windows only; Ubuntu waits on Q-1/Q-2. |
| FR-20 | The problem-actions menu contains Defer for later, Mark as solved with help / independently, Solutions & edito… | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` (FR-20, menuItems); `tools/visual/parity.spec.ts` (card-menu-open) | P4: items shown only when they apply (defer while active, resources when the row has links, copy with a URL). Resources opens the first link (`// OPEN` presentation); remove from today `// OPEN: OQ-8`. Windows only; Ubuntu waits on Q-1/Q-2. |
| FR-21 | Unaccepted verdicts from sync show in the status line (rose) without ending the attempt. | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` (AC-9); `tools/visual/parity.spec.ts` (card-verdict) | P4: verdict events render rose with "· still solving"; no sync source yet (Later), injected in tests. Windows only; Ubuntu waits on Q-1/Q-2. |
| FR-22 | Solving-phase circles (Read, Think, Code, Debug; keys 1–4) are shown only while an attempt is under way and ar… | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` (AC-12/EC-20); `tools/visual/parity.spec.ts` (card-solving-thinking, card-paused) | P4: circles while starting/solving/paused, keys 1–4 (ignored in inputs and when Ready). Windows only; Ubuntu waits on Q-1/Q-2. |
| FR-23 | The session progress ring at the far right has no text. Its tooltip shows "N of M accepted · K to go · time pr… | 4 | In progress | `tools/visual/parity.spec.ts` (all card cases) | P4: text-less session ring rendered pixel-identical; tooltip copy ported. Hover tooltip (shot 21) not screenshot-tested. Windows only; Ubuntu waits on Q-1/Q-2. |
| FR-24 | The session time is shown at the right of the bottom bar and is not duplicated anywhere else in the card. | 4 | In progress | `tools/visual/parity.spec.ts` | P4: session time only at the right of the bottom bar. Windows only; Ubuntu waits on Q-1/Q-2. |
| FR-25 | Blind mode hides topic classification in the card ("topic hidden"). | 4 | In progress | `tools/visual/parity.spec.ts` (card-blind) | P4: `blind` prop renders "topic hidden" pixel-identical to the prototype; behind a seam, never on in the app (`// OPEN: OQ-7`, G-15). Windows only; Ubuntu waits on Q-1/Q-2. |
| FR-26 | Theme toggle (☾/☀) in the top row switches light and dark immediately and persists the choice. | 4 | In progress | `tools/visual/parity.spec.ts` (both themes) | P4: ☾/☀ in the top row writes `settings.appearance.theme` (persisted via domain_set_setting); every gallery case matches in light and dark. No automated persistence-across-restart test. Windows only; Ubuntu waits on Q-1/Q-2. |
| FR-30 | The problem timer runs in countdown (time left to target) or stopwatch (time spent) display. The top-row toggl… | 3,4 | Todo | `packages/core/src/domain/tracker.test.ts` | P3: the clock mode is recorded per attempt (`clockMode`); the display toggle is P4. |
| FR-31 | The target is the default problem length (30 min, set in Settings) or, when "Adjust by difficulty" is on, the … | 3,4 | In progress | `packages/core/src/domain/tracker.test.ts` | P3: `targetFor` = 30 min default or the sheet pace with "Adjust by difficulty" (missing difficulty → default). UI in P4/P7. Windows only; Ubuntu run waits on Q-1/Q-2. |
| FR-32 | Overtime: past the target the clock turns rose and shows the time past the target with no "+" sign. The status… | 3,4 | Todo |  |  |
| FR-33 | The clock shows hundredths of a second (small, dim, same baseline), animated per frame while running and stati… | 3,4 | Todo |  |  |
| FR-34 | Session time adds up active attempt time across problems. It excludes paused time and time when no attempt is … | 3,4 | In progress | `packages/core/src/domain/tracker.test.ts`; `packages/core/src/domain/properties.test.ts` | P3: session time = running time of the session's intervals; paused time excluded; reset removes it, Undo restores it. Windows only; Ubuntu run waits on Q-1/Q-2. |
| FR-35 | Timing continues while the flyout is closed. Closing the flyout never pauses. | 3,4 | In progress | `tests/kill_recover.rs` | P3: Rust owns the clock and the heartbeat; nothing in the domain depends on the WebView being visible. Hidden-flyout run is P5. Windows only; Ubuntu run waits on Q-1/Q-2. |
| FR-36 | Time is measured from a monotonic clock and stored as timestamped intervals, so a crash, sleep or reboot never… | 3,4 | In progress | `packages/core/src/domain/attempt.test.ts`; `packages/core/src/domain/time.test.ts`; `packages/core/src/domain/properties.test.ts`; `tests/kill_recover.rs` | P3: events stamped wall + monotonic (suspend-excluding) + boot id; intervals never span boots; sleep/reboot/wall-shift tests. Windows only; Ubuntu run waits on Q-1/Q-2. |
| FR-40 | When the current problem is Ready and has unwatched lesson videos before it, the status line shows the next vi… | 1,4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` (AC-20); `tools/visual/parity.spec.ts` (card-watch) | P4: next unwatched short title in the status line for Ready problems with lesson videos. Windows only; Ubuntu waits on Q-1/Q-2. |
| FR-41 | A camera-in-circle control turns into a ✓ on hover. Clicking it marks the video watched (animated) and the nex… | 1,4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` (AC-20) | P4: camera circle → ✓ on hover; click marks watched (persisted via tracker.setWatched / lesson_watched). Windows only; Ubuntu waits on Q-1/Q-2. |
| FR-42 | Lesson videos never block starting the problem. Once all are watched or the problem is started, the line retur… | 1,4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` (AC-15, AC-20) | P4: videos never block ▶; line returns to the normal status once all are watched or the problem starts. Windows only; Ubuntu waits on Q-1/Q-2. |
| FR-50 | The block has two areas, switched by an icon pair at the far right: Learning (book-with-bulb icon) and Practic… | 6 | Todo |  |  |
| FR-51 | Practicing · By level: level tabs A–D3. The topic sidebar lists that level's topics, "All topics" first and "U… | 6 | Todo |  |  |
| FR-52 | Practicing · By topic: the sidebar lists every topic in the sheet, with sheet-wide done/total and a ring. Ther… | 6 | Todo |  |  |
| FR-53 | The grid: one 14 px box per problem in sheet order, filled column by column, 12 rows (more rows when a list ex… | 6 | Todo |  |  |
| FR-54 | Hovering a box replaces the bottom line with: name · topic (Levels mode) or level (Topics mode) · judge · stat… | 6 | Todo |  |  |
| FR-55 | The ⓘ popup lists each box colour with its count in the current view. Clicking one dims every other status (a … | 6 | Todo |  |  |
| FR-56 | The challenge button shows "Start challenge · ‹scope›", "Challenge · ‹scope›" when a challenge for that exact … | 6 | Todo |  |  |
| FR-57 | Scope rules: Levels + All topics → *Finish level X*. Levels + topic → *Topic in X*. Topics + All levels → *Fin… | 6 | Todo |  |  |
| FR-58 | Clicking a box: OQ-6. The prototype only selects it. | 6 | Todo |  |  |
| FR-59 | The block uses the user's Problems colour (default Teal) for boxes, rings, the challenge button and scrollbars… | 6 | Todo |  |  |
| FR-59a | The topics sidebar scrolls without a visible scrollbar; a soft fade over the last 18 px signals more content (… | 6 | Todo |  |  |
| FR-66 | Subtopics of a topic are the tags after a problem's first tag in the sheet's Topics tab, as written (lower-cas… | 6 | In progress | `facts.test.ts` (FR-66 suite); `load.test.ts` (subtopicLabel) | P1 data: subtopics = tags after the first, notes/NA skipped; Graph 84 (DFS 38, Max-flow 26, BFS 19). Learning view in P6. |
| FR-67 | Learning sidebar: every topic that has subtopics, biggest first, each row "‹started›/‹total› subtopics" with a… | 6 | Todo |  |  |
| FR-68 | Learning path (right of the sidebar, taking all remaining width): the selected topic's subtopics in the order … | 6 | Todo |  |  |
| FR-69 | Subtopic state: Not yet (0 solved) → empty ring; Learning (≥1 solved) → partial arc; Covered (all solved) → fi… | 6 | Todo |  |  |
| FR-69a | Main vs. smaller subtopics: the main list holds subtopics with ≥3 problems (at least the 8 biggest); the rest … | 6 | Todo |  |  |
| FR-69b | The challenge button in Learning targets the whole topic ("Start challenge · Finish ‹Topic›"). No ⓘ status pop… | 6 | Todo |  |  |
| FR-60 | Year view only (half-year pages: Jan–Jun, Jul–Dec). Week and Month views were removed. The header starts with … | 6 | Todo |  |  |
| FR-61 | Calendar grid: weeks are columns and days are rows, Saturday first, with month labels and no weekday labels. F… | 6 | Todo |  |  |
| FR-62 | Solved / Time colouring. Solved uses accepted problems (incl. with help) per day; Time uses minutes per day, o… | 6 | Todo |  |  |
| FR-63 | The right column shows the hovered, else selected, else today's day: Solved, Time, Avg each, With help, Deferr… | 6 | Todo |  |  |
| FR-64 | The summary line shows the period's accepted count, time practised and active days. | 6 | Todo |  |  |
| FR-65 | Today's live activity (accepts, deferrals, time) appears in History immediately. | 6 | Todo |  |  |
| FR-70 | Settings opens in place of the card, with a ← back button and four tabs. Changes apply immediately (there's no… | 7 | Todo |  |  |
| FR-71 | Daily habit: on/off; start time (TimeSelect, 5-min steps); length (15–240 min in 15-min steps, default 1 h); d… | 7 | Todo |  |  |
| FR-72 | Session: ends after a time (15–300 min, default 1 h 30), after N problems (1–12, default 3), or open-ended; wh… | 7 | Todo |  |  |
| FR-73 | Problem timer: default length per problem (5–180 min in 5-min steps, default 30 min); adjust by difficulty (de… | 7 | Todo |  |  |
| FR-74 | Challenges: the list (name, ring, %, a rose dot when behind) sits left of the detail pane. The detail shows %,… | 7 | Todo |  |  |
| FR-75 | New challenge: goal (a level / a topic / topic in a level), Level (Select, shows "N left"), Topic (Select, sho… | 7 | Todo |  |  |
| FR-76 | Appearance: theme (Light/Dark); Problems colour (Teal default, Green, Indigo, Amber, Sky). History stays Sky. | 7 | Todo |  |  |
| FR-80 | Notifications are optional and quiet, never with a sound by default. Routine events get silent visual feedback… | 8 | Todo |  |  |
| FR-81 | The habit reminder (if enabled) fires N minutes before the habit start time on habit days. | 8 | Todo |  |  |
| FR-82 | The tray icon or tooltip reflects the running state and time. The prototype's taskbar pill shows "‹clock› · ‹p… | 5 | Todo |  |  |
| FR-90 | All personal data is stored locally and survives restarts. No account is required. | 3 | In progress | `src-tauri/src/domain.rs` tests; `src-tauri/src/store.rs` tests | P3: SQLite schema v2 in the OS app-data dir; all personal data local; survives reopen. Windows only; Ubuntu run waits on Q-1/Q-2. |
| FR-91 | Attempts, events, settings and challenges persist immediately (write-through). A crash loses at most the last … | 3 | In progress | `src-tauri/src/domain.rs` tests; `tests/kill_recover.rs` | P3: every command is one write-through transaction; heartbeat 500 ms; kill loses < 1 s. Windows only; Ubuntu run waits on Q-1/Q-2. |
| FR-92 | After an unexpected exit, the running attempt is restored as paused, with time up to the last persisted heartb… | 3 | In progress | `src-tauri/src/store.rs` tests; `src-tauri/src/domain.rs` tests; `tests/kill_recover.rs` | P3: recovery for every attempt with an open interval (`running_after`), closed at the last heartbeat with a `pause {reason:"recovered"}`; idempotent. Windows only; Ubuntu run waits on Q-1/Q-2. |

## Business rules (PRD §5)

| ID | Summary | Phase | Status | Tests | Evidence / notes |
|---|---|---|---|---|---|
| BR-1 | A problem is done when it has an accepted attempt (with or without help). Done counts once per problem, whatev… | 3 | In progress | `packages/core/src/domain/tracker.test.ts`; `packages/core/src/domain/selectors.test.ts` | P3: done = accepted or helped, unique per canonical code (level, topic, global, challenge counts). Windows only; Ubuntu run waits on Q-1/Q-2. |
| BR-2 | With help is an attribute of an attempt, not a failure. Done counts include with-help problems. | 3 | In progress | `packages/core/src/domain/tracker.test.ts`; `packages/core/src/domain/selectors.test.ts` | P3: help is an attempt flag; helped counts as done (G-14). Windows only; Ubuntu run waits on Q-1/Q-2. |
| BR-3 | Deferred never counts as done. Deferred time is kept and counts toward session and history time. | 3 | In progress | `packages/core/src/domain/tracker.test.ts`; `packages/core/src/domain/selectors.test.ts` | P3: deferred is not done; its time counts in session and history. Windows only; Ubuntu run waits on Q-1/Q-2. |
| BR-4 | Skipped (moved past while untouched) records nothing. | 3 | Todo |  | P3: skip has no command and records nothing by construction; the ‹ › switcher is P4. |
| BR-5 | Reset removes the attempt's time from the attempt and the session. Undo restores both. | 3 | In progress | `packages/core/src/domain/tracker.test.ts`; `packages/core/src/domain/attempt.test.ts` | P3: reset removes attempt and session time; Undo restores both, and a running attempt reopens. Windows only; Ubuntu run waits on Q-1/Q-2. |
| BR-6 | Accepting never starts the next timer. Starting always needs an explicit ▶. | 3 | In progress | `packages/core/src/domain/tracker.test.ts` | P3: accept never appends a start; the next attempt starts only on an explicit toggle. Windows only; Ubuntu run waits on Q-1/Q-2. |
| BR-7 | Overtime never ends, fails or defers an attempt automatically. | 3 | Todo |  | P3: no automatic event exists (overtime is display only); test with the clock in P4. |
| BR-8 | Opening the title link never changes timing. Opening the video solution marks with help, which can be undone. | 3 | Todo | `packages/core/src/domain/tracker.test.ts` | P3: help mark / unmark with Undo exist; opening links (and the video → help) is P4. |
| BR-9 | Switching countdown and stopwatch never changes recorded time. | 3 | Todo |  | P3: recorded time never depends on the display mode by construction; toggle test in P4. |
| BR-10 | The countdown target is fixed when the attempt starts. Changing the setting later doesn't retarget a running a… | 3 | In progress | `packages/core/src/domain/tracker.test.ts` | P3: target and source frozen on the attempt at its first start; later setting changes don't retarget. Windows only; Ubuntu run waits on Q-1/Q-2. |
| BR-11 | Challenge scope (level / topic / topicLevel) selects problems by level and/or topic family. Progress = done pr… | 7 | Todo |  |  |
| BR-12 | Challenge "Today" counts problems in scope first accepted today. Sessions = days with time on in-scope problem… | 7 | Todo |  |  |
| BR-13 | Challenge daily target = ceil(left / days left). Below 1 a day it's shown as "N a week". The pace rule is OQ-2… | 7 | Todo |  |  |
| BR-14 | Week starts on Saturday (Cairo locale). | 6 | Todo |  |  |
| BR-15 | All solving activity, whatever its mode or challenge, updates every progress view (levels, topics, challenges,… | 3 | In progress | `packages/core/src/domain/tracker.test.ts` | P3: one event log; every view is derived from it; `subscribe` notifies on every change. Windows only; Ubuntu run waits on Q-1/Q-2. |
| BR-16 | Undoable events stay undoable for a limited time (6 s in the prototype, OQ-5). After that, use the menu equiva… | 3 | In progress | `packages/core/src/domain/tracker.test.ts` | P3: `activeUndo` holds the last undoable event for 6 s (OQ-5 value from the prototype). Windows only; Ubuntu run waits on Q-1/Q-2. |

## Edge cases (PRD §8)

| ID | Summary | Phase | Status | Tests | Evidence / notes |
|---|---|---|---|---|---|
| EC-1 | The browser fails to open the URL | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` (EC-1) | P4: tracking stays started; status offers "Copy link" (wording `// OPEN`). Windows only; Ubuntu waits on Q-1/Q-2. |
| EC-2 | The flyout closes during an attempt | 5 | Todo |  |  |
| EC-3 | Crash, kill, power loss | 3 | In progress | `src-tauri/src/store.rs` tests; `src-tauri/src/domain.rs` tests; `tests/kill_recover.rs` | P3: real process kill → Paused, ≤1 s lost, for the skeleton and a domain attempt. Windows only; Ubuntu run waits on Q-1/Q-2. |
| EC-4 | The system sleeps or hibernates during an attempt | 3,5 | In progress | `packages/core/src/domain/attempt.test.ts`; `src-tauri/src/store.rs` tests; `packages/core/src/domain/properties.test.ts` | P3: the monotonic clock excludes sleep (TD-5); `pause_running("suspend")` hook; OS notification wiring in P5. Windows only; Ubuntu run waits on Q-1/Q-2. |
| EC-5 | An attempt runs past midnight | 3 | In progress | `packages/core/src/domain/time.test.ts`; `packages/core/src/domain/properties.test.ts` | P3: running time split at local midnight into History days; a session may cross midnight. Windows only; Ubuntu run waits on Q-1/Q-2. |
| EC-6 | The system clock changes or a DST shift happens | 3 | In progress | `packages/core/src/domain/attempt.test.ts` | P3: durations use monotonic time only, so a wall-clock or DST change never alters them; days use the recorded offset. Windows only; Ubuntu run waits on Q-1/Q-2. |
| EC-7 | Accepting the last problem in today's list | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` (EC-7) | P4: "Accepted · ‹time› · last problem today", no advance. Windows only; Ubuntu waits on Q-1/Q-2. |
| EC-8 | Undo after the card has advanced | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` (AC-3/AC-4/EC-8) | P4: Undo after the advance returns to the problem, paused. Windows only; Ubuntu waits on Q-1/Q-2. |
| EC-9 | A problem has no difficulty (261 rows) | 1,4 | In progress | `load.test.ts` (sheetPaceMinutes) | P1: 261 untagged rows have difficulty null; sheetPaceMinutes returns null so callers use the default length (P3/P4). |
| EC-10 | A problem has no topic | 1,4 | In progress | `facts.test.ts`; `load.test.ts` | P1: 261 rows family 'untagged', listed last as 'Untagged'. Blind mode in P4. |
| EC-11 | A problem has no name (226 rows) | 1,4 | In progress | `facts.test.ts`; `load.test.ts` | P1: 226 nameless rows; Placement.name falls back to the code. Display in P4. |
| EC-12 | A problem has no video solution | 4 | In progress | `tools/visual/parity.spec.ts` (card-ready-sheet, card-reset-flash) | P4: no video → no video icon; resources item still per FR-20. Windows only; Ubuntu waits on Q-1/Q-2. |
| EC-13 | A Topics-mode level with no problems in that topic | 6 | Todo |  |  |
| EC-14 | A challenge scope that's empty or already complete | 7 | Todo |  |  |
| EC-15 | A challenge past its deadline | 7 (OPEN) | Todo |  |  |
| EC-16 | Deleting the last challenge | 7 | Todo |  |  |
| EC-17 | Mode switched after acceptance | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` (AC-13/EC-17) | P4: mode toggle disabled after acceptance. Windows only; Ubuntu waits on Q-1/Q-2. |
| EC-18 | ↺ on an accepted problem | 4 | In progress | `tools/visual/parity.spec.ts` (card-accepted) | P4: ↺ hidden on an accepted problem. Windows only; Ubuntu waits on Q-1/Q-2. |
| EC-19 | Two instances launched | 5 | In progress | `tools/e2e/kill-recover.ps1` (secondLaunchShowsFlyout) | P0: single-instance plugin; a second launch shows the existing flyout (verified on Windows). |
| EC-20 | Phase keys 1–4 pressed with no attempt running | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` (AC-12/EC-20) | P4: keys 1–4 do nothing with no attempt under way. Windows only; Ubuntu waits on Q-1/Q-2. |
| EC-21 | A very long problem name | 4 | In progress | `tools/visual/parity.spec.ts` (card-long-name) | P4: long names truncate exactly like the prototype. Windows only; Ubuntu waits on Q-1/Q-2. |
| EC-22 | Habit time arrives while an attempt is already running | 8 (OPEN) | Todo |  |  |

## Non-functional requirements (PRD §9)

| ID | Summary | Phase | Status | Tests | Evidence / notes |
|---|---|---|---|---|---|
| NFR-1 | Platforms: Windows 10 (1809+) and 11, and Linux, from one shared codebase, and extensible to macOS. | 0,5,10 | In progress | `tools/e2e/kill-recover.ps1`; CI matrix `.github/workflows/ci.yml` | P0: one codebase builds and runs on Windows 10 (local). Linux build/run not yet verified (Q-1/Q-2). |
| NFR-2 | Distribution: Microsoft Store via MSIX, plus Linux packages. | 10 | Todo |  |  |
| NFR-3 | Local-first and offline: every feature except judge sync and opening links works with no network. | 3 | In progress | `src-tauri/src/domain.rs` tests | P3: the domain and store make no network call; catalog and ratings are bundled. Windows only; Ubuntu run waits on Q-1/Q-2. |
| NFR-4 | Lightweight: idle memory ideally under 150 MB, idle CPU about 0%, and the flyout opens in under 150 ms after w… | 9 | Todo |  |  |
| NFR-5 | Reliable timing: drift under 1 s per hour; persisted at least every second while running. | 3,9 | In progress | `tests/kill_recover.rs` | P3: heartbeat every 500 ms; durations from the monotonic clock. Drift soak in P9. Windows only; Ubuntu run waits on Q-1/Q-2. |
| NFR-6 | Calm: no modal dialogs during an attempt, no sounds by default, no flashing; motion respects prefers-reduced-m… | 2,4 | In progress | `tools/visual/motion.spec.ts` | P2: reduced motion stops the Dot pulse and popup entry animations (Chromium + WebKit). Card motion (slide, accept beat, 260 ms expand) in P4/P6. |
| NFR-7 | Accessibility: keyboard-reachable controls; a visible focus ring (2 px plus 1 px inner); targets at least 24 p… | 2–9 | In progress | `packages/design-system/src/components.test.tsx` (roles, names, keyboard, axe) | P2: primitives have accessible names, radio/switch/listbox roles, arrow-key radios, Esc/outside close; axe clean in both themes (contrast not yet measured). Screens in P4–P9. |
| NFR-8 | Design fidelity: matches the prototype screenshots in both themes (see CLAUDE.md § Design fidelity). | 2,4,6,7 | In progress | `tools/visual/parity.spec.ts` | P2: 16 component cases pixel-identical to the prototype components, both themes, Chromium + WebKit (`docs/progress/evidence/phase-2/`). Screen comparison vs /screenshots from P4. |
| NFR-9 | Privacy: no telemetry by default, and no data leaves the machine except calls to judge APIs the user enables. | 3 | In progress |  | P3: no telemetry code or network client in core or the store. |
| NFR-10 | Data durability: schema migrations are versioned; there's a backup before each migration; the store is never c… | 3 | In progress | `src-tauri/src/store.rs` tests | P3: versioned migrations (v1 → v2 tested), `VACUUM INTO` backup before each migration and daily, keep 7. Windows only; Ubuntu run waits on Q-1/Q-2. |
| NFR-11 | Fonts and assets bundled: no CDN at runtime. | 2 | In progress | `npm run build:web` scan (PHASE-2.md) | P2: fonts from @fontsource (26 files bundled), icons inlined by Vite, no external asset URL in the build. Final check on the packaged app in P10. |
| NFR-12 | Internationalisation-ready: strings externalised; logical CSS properties; digits isolated LTR. Arabic and RTL … | 9 | Todo |  |  |

## Acceptance criteria (PRD §10)

| ID | Summary | Phase | Status | Tests | Evidence / notes |
|---|---|---|---|---|---|
| AC-1 | Given a Ready problem, when the user clicks ▶, then the status shows "Tracking started · opening ‹judge›…" wit… | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx`; `tools/e2e/kill-recover.ps1` | P4: passes (component test and real app on Windows). Windows only; Ubuntu waits on Q-1/Q-2. |
| AC-2 | Given a running attempt, when the user clicks the ring, then it pauses and the status shows "Paused · ‹time› s… | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx`; `tools/e2e/kill-recover.ps1` | P4: passes; recovered state shows "Paused · 0 min so far" + Resume after a kill. Windows only; Ubuntu waits on Q-1/Q-2. |
| AC-3 | Given any non-accepted problem, when the user clicks ✓, then the badge fills green, the status shows "‹name› a… | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx`; `tools/visual/parity.spec.ts` (card-accepted) | P4: passes. Windows only; Ubuntu waits on Q-1/Q-2. |
| AC-4 | Given the accepted flash, when the user clicks Undo, then the card returns to that problem, paused (or Ready),… | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` | P4: passes. Windows only; Ubuntu waits on Q-1/Q-2. |
| AC-5 | Given an attempt with time, when the user clicks ›, then the problem is stored as deferred with its time, the … | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx`; `tools/visual/parity.spec.ts` (card-deferred) | P4: passes. Windows only; Ubuntu waits on Q-1/Q-2. |
| AC-6 | Given a Ready problem never started, when the user clicks ›, then nothing is recorded for it. | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` | P4: passes. Windows only; Ubuntu waits on Q-1/Q-2. |
| AC-7 | Given an attempt with time, when the user clicks ↺, then the problem returns to Ready, the attempt and session… | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx`; `tools/visual/parity.spec.ts` (card-reset-flash) | P4: passes. Windows only; Ubuntu waits on Q-1/Q-2. |
| AC-8 | Given a countdown of 30 min, when the elapsed time exceeds 30 min, then the clock turns rose and shows the ove… | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx`; `tools/visual/parity.spec.ts` (card-overtime-paused) | P4: passes (rose clock, no "+"). Windows only; Ubuntu waits on Q-1/Q-2. |
| AC-9 | Given a verdict event "Wrong answer on test 4", then the status shows it in rose with "· still solving", and t… | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx`; `tools/visual/parity.spec.ts` (card-verdict) | P4: passes with an injected verdict event. Windows only; Ubuntu waits on Q-1/Q-2. |
| AC-10 | Given a problem with a video, when the user clicks the video icon, then the video opens, a "helped" tag appear… | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx`; `tools/visual/parity.spec.ts` (card-video-help) | P4: passes. Windows only; Ubuntu waits on Q-1/Q-2. |
| AC-11 | Clicking the title never changes the attempt state or time. | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` | P4: passes. Windows only; Ubuntu waits on Q-1/Q-2. |
| AC-12 | Given an attempt that is starting, solving or paused, the phase circles are visible and centred (while paused,… | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx`; `tools/visual/parity.spec.ts` | P4: passes. Windows only; Ubuntu waits on Q-1/Q-2. |
| AC-13 | Countdown/stopwatch toggle: the display changes and the recorded time doesn't; the toggle is disabled after ac… | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx`; `tools/visual/parity.spec.ts` (card-stopwatch) | P4: passes. Windows only; Ubuntu waits on Q-1/Q-2. |
| AC-14 | The theme toggle switches every token in the tray immediately, and the choice persists. (all dark/ shots) | 4 | In progress | `tools/visual/parity.spec.ts` (light + dark) | P4: every card case matches the prototype in both themes; toggle persists through settings. Whole-tray dark shots compared in P6 when the upper area exists. Windows only; Ubuntu waits on Q-1/Q-2. |
| AC-15 | With "Adjust by difficulty" off, the Ready status reads "Ready · target 30 min". With it on and a known diffic… | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx`; `tools/visual/parity.spec.ts` (card-ready, card-ready-sheet) | P4: passes ("Ready · target 30 min"; "(sheet pace)" only when adjusting). Windows only; Ubuntu waits on Q-1/Q-2. |
| AC-20 | Given unwatched lesson videos before a Ready problem, the status line shows the next short title. Hovering the… | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx`; `tools/visual/parity.spec.ts` (card-watch) | P4: passes. Windows only; Ubuntu waits on Q-1/Q-2. |
| AC-30 | In Levels mode, hovering tab B shows "Level B ‹done› of ‹total›" plus with-help and deferred counts and B's ri… | 6 | Todo |  |  |
| AC-31 | Selecting a topic filters the grid to that topic in the level, and the sidebar row is highlighted. Hovering a … | 6 | Todo |  |  |
| AC-32 | ⓘ lists four statuses with counts that add up to the shown total. Clicking one dims every other status and sho… | 6 | Todo |  |  |
| AC-33 | In Practicing · By topic the sidebar lists every topic with sheet-wide totals, and the level choice disables l… | 6 | Todo |  |  |
| AC-34 | The challenge button label follows FR-56 and FR-57. On hover it fills with the identity colour and has no bord… | 6 | Todo |  |  |
| AC-36 | The icon switches: Learning/Practicing always visible at the far right; By topic/By level visible only under P… | 6 | Todo |  |  |
| AC-37 | Learning shows every topic with subtopics, with started/total; selecting Graph shows its subtopics in sheet or… | 6 | Todo |  |  |
| AC-38 | "+N smaller subtopics" expands and collapses in place; the path list uses the full remaining width and scrolls… | 6 | Todo |  |  |
| AC-39 | Bracketed notes and "NA" never appear as subtopics; no subtopic label differs from the sheet's tag except by t… | 6 | In progress | `facts.test.ts` (no notes/NA, subtopics from raw tags); `load.test.ts` (labels only tidy case) | P1 data side done; UI check in P6. |
| AC-35 | Every count in the Problems block matches the underlying data: no invented topics or totals. Level totals are … | 6 | In progress | `facts.test.ts` | P1: catalog counts checked against hand-written expected facts; Problems block counts in P6. |
| AC-40 | History shows only the year view (half-year pages) with Saturday-first rows, month labels and no weekday label… | 6 | Todo |  |  |
| AC-41 | Hovering a day shows its stats in the right column; leaving shows the selected day or today. (41) | 6 | Todo |  |  |
| AC-42 | The Solved/Time toggle recolours by the documented thresholds. (42) | 6 | Todo |  |  |
| AC-43 | Accepting a problem updates today's cell and the summary immediately. | 6 | Todo |  |  |
| AC-50 | ⚙ opens Settings in place of the card, ← returns, and the state of the card is unchanged. (50) | 7 | Todo |  |  |
| AC-51 | TimeSelect shows hour, minute (5-min steps) and AM/PM; picking 30 sets "8:30 PM". Esc and outside clicks close… | 7 | Todo |  |  |
| AC-52 | Changing the default length to N updates the Ready countdown to N:00 immediately for problems not yet started.… | 7 | Todo |  |  |
| AC-53 | The challenge list shows %, and a rose dot when behind; selecting a challenge shows its detail; deleting selec… | 7 | Todo |  |  |
| AC-54 | The New challenge Selects show "N left" and disable empty topics; the preview computes the pace; Start creates… | 7 | Todo |  |  |
| AC-55 | The Problems challenge button pre-fills the form for its scope, or opens the existing challenge. (59) | 7 | Todo |  |  |
| AC-56 | Changing the Problems colour recolours the Problems block, the challenge UI and their scrollbars, while Histor… | 7 | Todo |  |  |
| AC-60 | The app lives in the tray only: no taskbar window and no main window. The tray icon click toggles the flyout, … | 5 | In progress | `tools/e2e/kill-recover.ps1` (hiddenAtLaunch) | P0: tray-only, skipTaskbar, flyout hidden at launch; tray left-click toggle implemented, placement unit-tested (`shell.rs` tests). Real tray click on hardware: Not verified (PHASE-0). |
| AC-61 | Closing the flyout (click outside, Esc, or the tray icon) keeps timers running. Quit is only in the tray conte… | 5 | Todo |  |  |
| AC-62 | After a forced kill during an attempt, relaunch restores the attempt paused with at most 1 s lost. | 5 | In progress | `src-tauri/tests/kill_recover.rs`; `tools/e2e/kill-recover.ps1` | P0 skeleton: real process kill → Paused, 488 ms lost (Rust test), full app PASS on Windows. P4: the same E2E now drives the real card (start → kill → relaunch → "Paused" + Resume, loss within 1 s) — PASS on Windows. Final tray check in P5. |
| AC-63 | The Windows MSIX installs, launches, survives an update and uninstalls cleanly, and the data folder follows th… | 10 | Todo |  |  |

## Design changes v2 (decision log §F)

| ID | Summary | Phase | Status | Tests | Evidence / notes |
|---|---|---|---|---|---|
| F-1 | The Problems block has two areas: Learning and Practicing, chosen by an icon switch at the far right (book-wit… | 6 | Todo |  |  |
| F-2 | Learning shows every topic with subtopics on the left (started/total subtopics + ring) and, on the right, the … | 6 | Todo |  |  |
| F-3 | Subtopics = the tags after a problem's first tag, as written. Bracketed author notes and "NA" are excluded. Di… | 6 | Todo |  |  |
| F-4 | Subtopic states Not yet / Learning / Covered (0 / ≥1 / all solved); small subtopics (<3 problems, keeping at l… | 6 | Todo |  |  |
| F-5 | History keeps only the year view (half-year pages). The Week/Month/Year control is removed; the header starts … | 6 | Todo |  |  |
| F-6 | Scrollbars are 3 px (thumb radius 1.5). No visible scrollbar in the TimeSelect columns and the topics sidebar … | 2,6 | In progress | `tools/visual/parity.spec.ts` (time-select-open) | P2: 3 px identity scrollbars in base.css; TimeSelect columns have no visible scrollbar (matches the prototype). Topics sidebar in P6. |
| F-7 | Topic rows in the sidebar are 30 px tall (was 26); in By-level mode the list shows half of the next row under … | 6 | Todo |  |  |
| F-8 | The Ready status says "(sheet pace)" only when "Adjust by difficulty" is on. | 4 | In progress | `packages/ui/src/card/ActionsCard.test.tsx` (AC-15); `tools/visual/parity.spec.ts` (card-ready-sheet) | P4: "(sheet pace)" only when Adjust by difficulty is on. Windows only; Ubuntu waits on Q-1/Q-2. |
| F-9 | Alternatives reviewed and rejected on 14 Dec: two scope pickers, a topic×level matrix selector, a level strip … | 6 | Todo |  |  |

## Provisional rulings (decision log §G)

| ID | Summary | Phase | Status | Tests | Evidence / notes |
|---|---|---|---|---|---|
| G-1 | Phase circles stay visible while paused, with phase time frozen; time is attributed only while running with a … | 3,4 | In progress | `packages/core/src/domain/attempt.test.ts` | P3: phase changes allowed while paused; phase time attributed only while running. Windows only; Ubuntu run waits on Q-1/Q-2. |
| G-2 | The filled ✓ badge and the flash Undo are one undo operation, which also cancels a pending auto-advance. Test … | 3,4 | In progress | `packages/core/src/domain/tracker.test.ts` | P3: ✓ again inside the Undo window undoes the same acceptance (one operation); after it, unaccept → Paused. Auto-advance cancel is P4. Windows only; Ubuntu run waits on Q-1/Q-2. |
| G-3 | Lessons are imported as ordered lesson groups, classified by row position and link label together (never by a … | 1,4 | In progress | `facts.test.ts` (lesson groups at their source rows) | P1: groups by row position + 'Watch' label; D2:93 UVA 10448 kept as a problem; 16 unlabelled video rows recorded in catalog notes. Watched state in P3/P4. |
| G-4 | Linux tray: try direct activation (e.g. linux-ksni); test activation and placement separately; fallback = "Ope… | 0,5 | In progress | — | P0: `PlatformInfo.trayClickSupported=false` on Linux → menu-first ('Open DSA Tracker' is the first item); positioning disabled on Wayland. Linux tray not verified (Q-2). linux-ksni direct activation to be tried in P5. |
| G-5 | Linux targets: Ubuntu LTS (GNOME + AppIndicator) and KDE Plasma primary; verify Wayland and an X11 session; sh… | 0,10 | Todo |  |  |
| G-6 | Launch at login: off by default, explicit opt-in through the platform adapter. | 5 | In progress | `packages/core/src/platform.test.ts` | P0: `autostart` in PlatformServices, off by default (fake). Real adapters in P5. |
| G-7 | Keep all raw tags; use the normalised first tag as the topic family for counts; show the 261 unmatched rows un… | 1 | In progress | `facts.test.ts`; `load.test.ts` | P1: raw tags kept, normalised first tag = family, 261 Untagged last with null difficulty. Windows only; Ubuntu CI waits on Q-1. |
| G-8 | Keep all 1,158 ordered placements; one personal history per canonical code; a solve updates every placement; g… | 1,3 | In progress | `packages/core/src/domain/tracker.test.ts`; `packages/core/src/domain/selectors.test.ts` | P1 ids + P3: one ledger record per canonical code across placements. Windows only; Ubuntu run waits on Q-1/Q-2. |
| G-9 | Today's plan = the next unsolved problems in sheet order; daily target 3 unique solves drives the session ring… | 3 | In progress | `packages/core/src/domain/tracker.test.ts` | P3: plan = next unsolved in sheet order, target 3; persisted per day. Windows only; Ubuntu run waits on Q-1/Q-2. |
| G-10 | Skipped and deferred items stay reachable in today's plan; unfinished items are reconsidered the next day in s… | 3 | In progress | `packages/core/src/domain/tracker.test.ts` | P3: remove-from-today (with restore); unfinished items return the next day in sheet order. Windows only; Ubuntu run waits on Q-1/Q-2. |
| G-11 | One 6-second Undo flash for every undoable event. | 3 | In progress | `packages/core/src/domain/tracker.test.ts` | P3: one 6 s Undo for accept, leave, reset, help marks. Windows only; Ubuntu run waits on Q-1/Q-2. |
| G-12 | A session starts at the first action that records time or acceptance; it may cross midnight (History splits ti… | 3 | In progress | `packages/core/src/domain/tracker.test.ts`; `src-tauri/src/store.rs` tests | P3: a session starts at the first start/accept and ends by time or problem count; suspend pause hook. Windows only; Ubuntu run waits on Q-1/Q-2. |
| G-13 | Countdown on first launch. Manual acceptance on every judge for the MVP; verdict rendering tested with an inje… | 3,4 | Todo | `packages/core/src/domain/tracker.test.ts` | P3: countdown default; manual acceptance; verdict event stored. Rendering in P4. |
| G-14 | Assisted solves count fully (help flag kept; revision behaviour deferred). Deferred minutes count toward pract… | 3 | In progress | `packages/core/src/domain/tracker.test.ts`; `packages/core/src/domain/selectors.test.ts` | P3: assisted solves count fully; deferred minutes count toward practice time. Windows only; Ubuntu run waits on Q-1/Q-2. |
| G-15 | Ship structured practice first; Blind mode stays behind a seam until its entry point is approved; keep the "Ea… | 4 | Todo |  |  |
| G-16 | Box clicks select only; challenges track progress without rewriting today's queue; a session-ended event is ex… | 3,6 | Todo | `packages/core/src/domain/tracker.test.ts` | P3: session-ended event (`onSessionEnded`); challenges never rewrite the plan. Box clicks are P6. |
| G-17 | Theme: light on first launch, then persist the user's choice. Bundle ID: a development-only ID until the produ… | 0 | In progress | — | P0: development-only bundle ID `local.dsatracker.dev` (tauri.conf.json). Theme part (light on first launch, persisted) in P4/P7. |
