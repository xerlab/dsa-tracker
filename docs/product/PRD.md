# DSA Tracker: Product Requirements Document

| | |
|---|---|
| Version | 2.0 (design handoff v2), 14 Dec 2026. Changes since 1.0 are listed in `decision-log.md` §F. |
| Inputs | `source/concept-paper.md` (original concept), design review sessions (`decision-log.md`), the interactive prototype (`/prototype`), Junior Training Sheet V7.0 (`/source-data`) |
| Status tags | **[APPROVED] [ACCEPTED] [CONCEPT] [RECOMMENDED] [OPEN] [PROTOTYPE-ONLY]**, defined in `decision-log.md`. Every requirement carries one. |
| Rule | Where this PRD and the concept paper disagree, this PRD wins, and `decision-log.md` records why. Where this PRD is silent, the concept paper applies. Where both are silent, the question is **[OPEN]**, so don't invent an answer. |

---

## 1. Vision, objectives and scope

### 1.1 Vision [CONCEPT]
DSA Tracker is a calm, local-first **system-tray utility** for Windows and Linux. It turns Mostafa Saad's Junior Training Sheet into an active practice companion: it shows the next problem, opens it and starts timing with one action, records the outcome in a second, and makes progress across levels and topics visible without a spreadsheet.

> Track comprehensively. Display selectively. Interrupt rarely.
> The programmer should spend time solving problems, not managing their problem-solving process.

### 1.2 Objectives

| # | Objective | Measured by (see §12) |
|---|---|---|
| O1 | Daily practice can start immediately from the tray. | Time from tray open to tracking started |
| O2 | Starting a problem and timing it is one action, and it's obvious that tracking is on. | Interaction count; status feedback |
| O3 | Recording an outcome is one click and reversible. | Interaction count; undo availability |
| O4 | Unfinished effort is never lost or miscounted. | Data integrity tests |
| O5 | Curriculum coverage by level and topic is understandable at a glance. | Usability check |
| O6 | Consistency is supported by a habit, challenges and history, with no pressure mechanics. | Usage over weeks |
| O7 | The app stays in the periphery while you solve. | No modal interruptions during an attempt |

### 1.3 Scope

**In scope (product):**
- Problem bank imported from the sheet.
- Actions Card with attempt control.
- Problem and session timing.
- "Watch first" lesson videos.
- Problems block (levels, topics, status grid).
- History block.
- Settings: daily habit, session, challenges, appearance.
- Local persistence and recovery.
- Optional notifications.
- Tray integration on Windows and Linux.
- Microsoft Store (MSIX) distribution.

**Out of scope [CONCEPT §27]:**
- Code editor and online judge.
- AI help or solutions.
- Social features, leaderboards, achievements and heavy gamification.
- Mandatory accounts or cloud sync.
- A full-screen dashboard.
- Manual phase tracking as a **required** workflow. The optional phase circles are allowed (B-16).

**MVP boundary: [OPEN]** (concept OQ-15). The recommended split below is a technical recommendation, not a product decision.

| Recommended MVP [RECOMMENDED] | Recommended later [RECOMMENDED] |
|---|---|
| Everything visible in the prototype, with real persistence: Actions Card, timing, lesson line, Problems block, History, Settings (all four tabs), tray integration, recovery, packaging | Codeforces auto-sync (OQ-13), notifications beyond the habit reminder (OQ-26), session summary screen (OQ-27), progress import/export (OQ-31), revision mode (OQ-7), macOS |

---

## 2. Users and jobs [CONCEPT §4–5]

**Primary user:** a programmer following the Junior Training Sheet who solves problems in an external browser and IDE and wants a steady daily routine.

Key jobs:
- Know the next problem immediately.
- Open it and start timing in one action.
- Record AC quickly.
- Keep unfinished effort and return later.
- Practise one topic.
- See what's done and what remains.

---

## 3. Information architecture [APPROVED]

The app is **tray-only** and has no main window. Clicking the tray icon opens one **flyout** (640 px wide) anchored at the system tray. It grows **upward**.

```
┌─────────────────────────────── Flyout (640 px) ───────────────────────────────┐
│ ▲ UPPER AREA (expand/collapse with the ⌃ chevron)                              │
│   ┌ Problems block (Training overview) ─ Teal identity ───────────────────┐    │
│   │ [Level tabs | ring+count]          [🏷 | 📊] [📖 | 🏋]  (icon switches) │    │
│   │ Topics sidebar (232 px)  │  Problem grid (14 px boxes, 12 rows)        │    │
│   │ [Start challenge · scope]                                    (ⓘ)      │    │
│   └───────────────────────────────────────────────────────────────────────┘    │
│   ┌ History block ─ Sky identity ─────────────────────────────────────────┐    │
│   │ Jul – Dec 2026 (year view only)          [Solved|Time] ‹ ›            │    │
│   │ Calendar grid                              │ Day stats (hover/today)   │    │
│   │ 11 accepted · 9 h 40 min practised · 5 active days    Less ▢▢▢▢ More  │    │
│   └───────────────────────────────────────────────────────────────────────┘    │
│ ───────────────────────────────────────────────────────────────────────────── │
│ ACTIONS CARD (always visible)                                                  │
│   top row:            ⌃            [problem actions][⏳/⏱][☾/☀][⚙]             │
│   (▶)✓  Problem title  🎥            ↺  30:00.00                              │
│         category · rating · judge · level · 🎓 Knowledge                       │
│   ─────────────────────────────────────────────────────────────────────────── │
│   status · · ·        (R)(T)(C)(D)          ‹ ›  · ⏱ 0:00:00  ◯               │
└──────────────────────────────────────────────────────────────────────────────┘
   Settings view replaces the whole flyout content (⚙ → ← back)
```

- **Layer 01, Actions Card** [CONCEPT/APPROVED]: always visible.
- **Layer 02/03, upper area** [APPROVED]: Problems (the concept's "Training overview") on top, History below, stacked.
- **Settings** [APPROVED]: replaces the flyout content. It's reached from ⚙ or from the Problems challenge button.

Full layout, sizes and behaviour per screen: `../design/screens-and-interactions.md`. Reference images: `/screenshots`.

---

## 4. Functional requirements

### 4.1 Curriculum and problem bank

| ID | Requirement | Tag |
|---|---|---|
| FR-1 | Import the problem bank from Junior Training Sheet V7.0: level tabs A, B, C1, C2, D1, D2, D3 (205, 177, 162, 167, 147, 144, 156 rows). Keep the sheet's **order** within each level. | [CONCEPT][APPROVED] |
| FR-2 | Per problem, keep: name (fall back to the code when the name is empty), code, URL, judge, level, sheet row colour (kind), topic tags (Topics tab), difficulty /10, resources (solution and editorial links), and the video solution link. | [CONCEPT] |
| FR-3 | Row colour gives the **kind**, using the author's legend: pink = basic knowledge problem, purple = harder knowledge problem, green = easier problem. | [APPROVED] |
| FR-4 | The **topic family** is the first tag of the Topics-tab classification. Problems with no Topics-tab entry are **Untagged**. | [ACCEPTED] (multi-topic: [OPEN] OQ-16) |
| FR-5 | Import the "Watch –" lesson video rows and attach each to the problem set that follows it. | [APPROVED] |
| FR-6 | Codeforces problems show their **Codeforces rating**. Problems on other judges show none. | [APPROVED] |
| FR-7 | The source sheet is never modified. Personal progress lives only in the app's store. | [CONCEPT] |
| FR-8 | A problem has one identity and one personal history, even if it appears more than once. | [CONCEPT] (duplicate handling: [OPEN] OQ-18) |

### 4.2 Actions Card: current problem and attempt control

| ID | Requirement | Tag |
|---|---|---|
| FR-10 | The card shows exactly one current problem: title, subtitle, ring, clock, status and session information. | [CONCEPT] |
| FR-11 | **▶ in the ring** starts the attempt: tracking starts immediately, the status shows "Tracking started · opening ‹judge›…", and the problem URL opens in the default browser. A short confirmation window follows, then "Solving". | [APPROVED][ACCEPTED] |
| FR-12 | While running, the ring shows ❚❚ and pauses. While paused, it shows ▶ and resumes. | [CONCEPT] |
| FR-13 | The **✓ badge** on the ring records acceptance. After a short beat the card advances to the next problem in **Ready** state, and the timer **does not** start. The status offers "‹name› accepted · ‹time› · Undo". | [APPROVED] |
| FR-14 | **Undo** of an acceptance returns to that problem, paused (or Ready if it was never started). Clicking the filled ✓ again also undoes it. | [APPROVED] |
| FR-15 | **‹ ›** move between today's problems. Leaving an attempt that has time **defers** it (time kept, no dialog, Undo). Moving forward past an untouched problem **skips** it (nothing recorded, Undo). | [ACCEPTED] |
| FR-16 | A **deferred** problem shows "Deferred · ‹time› kept · ▶ to resume". ▶ resumes the same attempt. | [ACCEPTED] |
| FR-17 | **↺ reset** (beside the clock, visible only while the attempt has time and isn't accepted) returns the problem to Ready, removes that time from the attempt and the session, and offers Undo. | [APPROVED] |
| FR-18 | **Title click** opens the problem URL only. It never starts, stops or resets timing. | [CONCEPT][APPROVED] |
| FR-19 | The **video icon** beside the title opens the video solution and marks the attempt **with help**, offering Undo. It's hidden or disabled when the sheet has no video. | [APPROVED] |
| FR-20 | The **problem-actions menu** contains Defer for later, Mark as solved with help / independently, Solutions & editorial links, Copy problem link, Mark as not accepted, Reset this attempt's time, and Remove from today. Each item appears only when it applies. | [ACCEPTED] ("Remove from today" semantics [OPEN] OQ-8) |
| FR-21 | **Unaccepted verdicts** from sync show in the status line (rose) without ending the attempt. | [CONCEPT][ACCEPTED] |
| FR-22 | **Solving-phase circles** (Read, Think, Code, Debug; keys 1–4) are shown only while an attempt is under way and are optional. The selected phase accumulates the attempt's running time. Hovering a circle shows the time spent in that phase. | [APPROVED] (long-term role [OPEN] OQ-3) |
| FR-23 | The **session progress ring** at the far right has no text. Its tooltip shows "N of M accepted · K to go · time practised this session". | [APPROVED] (what M is: [OPEN] OQ-2) |
| FR-24 | The **session time** is shown at the right of the bottom bar and is not duplicated anywhere else in the card. | [CONCEPT] |
| FR-25 | **Blind mode** hides topic classification in the card ("topic hidden"). | [CONCEPT] (how it's switched on: [OPEN] OQ-7. The prototype uses a test toggle.) |
| FR-26 | **Theme toggle** (☾/☀) in the top row switches light and dark immediately and persists the choice. | [APPROVED] |

### 4.3 Timing

| ID | Requirement | Tag |
|---|---|---|
| FR-30 | The problem timer runs in **countdown** (time left to target) or **stopwatch** (time spent) display. The top-row toggle switches the display only; it's locked after acceptance. | [CONCEPT][APPROVED] |
| FR-31 | The **target** is the default problem length (30 min, set in Settings) or, when "Adjust by difficulty" is on, the sheet's FAQ pacing by difficulty: ≤2.5 → 20, ≤3.5 → 30, ≤4.5 → 40, ≤5.25 → 60, ≤5.75 → 75, otherwise 90 min. Problems with no difficulty fall back to the default length. | [APPROVED] (fallback: [RECOMMENDED]) |
| FR-32 | **Overtime**: past the target the clock turns rose and shows the time past the target with no "+" sign. The status says "‹N› past target · keep going, or › to defer". Nothing ends the attempt automatically. | [CONCEPT][ACCEPTED] |
| FR-33 | The clock shows hundredths of a second (small, dim, same baseline), animated per frame while running and static otherwise. | [APPROVED] |
| FR-34 | **Session time** adds up active attempt time across problems. It excludes paused time and time when no attempt is running. | [CONCEPT] |
| FR-35 | Timing continues while the flyout is closed. Closing the flyout never pauses. | [CONCEPT] |
| FR-36 | Time is measured from a monotonic clock and stored as timestamped intervals, so a crash, sleep or reboot never inflates or loses recorded time. | [RECOMMENDED] (policy [OPEN] OQ-10) |

### 4.4 Lesson videos ("watch first")

| ID | Requirement | Tag |
|---|---|---|
| FR-40 | When the current problem is Ready and has unwatched lesson videos before it, the status line shows the **next video's short title** as a link that opens the video. | [APPROVED] |
| FR-41 | A camera-in-circle control turns into a ✓ on hover. Clicking it marks the video watched (animated) and the next one appears. With several videos, a light segmented ring shows progress. | [APPROVED] |
| FR-42 | Lesson videos never block starting the problem. Once all are watched or the problem is started, the line returns to the normal status. | [ACCEPTED] |

### 4.5 Problems block (training overview)

| ID | Requirement | Tag |
|---|---|---|
| FR-50 | The block has two **areas**, switched by an **icon pair at the far right**: **Learning** (book-with-bulb icon) and **Practicing** (dumbbell icon). Under **Practicing**, a second icon pair appears to its left: **By topic** (tag icon) and **By level** (ascending-bars icon). All four icons have tooltips. Default: Practicing · By level. | [APPROVED] |
| FR-51 | **Practicing · By level**: level tabs A–D3. The topic sidebar lists that level's topics, "All topics" first and "Untagged" last, each with done/total and a ring (rows 30 px). The header shows a ring and "‹done› of ‹total›". **Hovering a level tab** shows that level's ring, "Level X ‹done› of ‹total›", plus with-help and deferred counts. | [APPROVED] |
| FR-52 | **Practicing · By topic**: the sidebar lists **every topic in the sheet**, with sheet-wide done/total and a ring. There is no "All topics" item. The level choice (All, A … D3) sits **above the grid**, and levels with no problems in that topic are disabled. The header shows "‹Topic› · ‹level› ‹done› of ‹total›" plus help and deferred counts, previewing the hovered level. | [APPROVED] |
| FR-53 | The **grid**: one 14 px box per problem in sheet order, filled **column by column, 12 rows** (more rows when a list exceeds 20 columns). Colour shows status: not started, deferred, with help, accepted. The current card problem is ringed. | [APPROVED] |
| FR-54 | **Hovering a box** replaces the bottom line with: name · topic (Levels mode) or level (Topics mode) · judge · status · time spent. | [ACCEPTED] |
| FR-55 | The **ⓘ popup** lists each box colour with its count in the current view. Clicking one dims every other status (a filter). An active filter shows as a removable chip. | [APPROVED] |
| FR-56 | The **challenge button** shows "Start challenge · ‹scope›", "Challenge · ‹scope›" when a challenge for that exact scope exists, or "All done here". It opens Settings → Challenges with the scope pre-filled, or opens the existing challenge. | [APPROVED] |
| FR-57 | Scope rules: Levels + All topics → *Finish level X*. Levels + topic → *Topic in X*. Topics + All levels → *Finish Topic*. Topics + level → *Topic in X*. | [APPROVED] |
| FR-58 | Clicking a box: **[OPEN] OQ-6**. The prototype only selects it. | [OPEN] |
| FR-59 | The block uses the user's **Problems colour** (default Teal) for boxes, rings, the challenge button and scrollbars. | [APPROVED] |
| FR-59a | The **topics sidebar** scrolls **without a visible scrollbar**; a soft fade over the last 18 px signals more content (and half of the next row shows). | [APPROVED] |

### 4.5b Learning area (subtopics)

| ID | Requirement | Tag |
|---|---|---|
| FR-66 | **Subtopics** of a topic are the **tags after a problem's first tag** in the sheet's Topics tab, as written (lower-cased). Bracketed author notes (e.g. "[reverse thinking]", including fragments split by commas) and "NA" placeholders are **not** subtopics. Nothing is invented or renamed; display only tidies case: known acronyms upper-case (DFS, BFS, MST, DSU, SCC, LCS, DP…), "_" → space, first letter capitalised. | [APPROVED] (tag merging: [OPEN] OQ-34) |
| FR-67 | **Learning sidebar**: every topic that has subtopics, biggest first, each row "‹started›/‹total› subtopics" with a ring (rows 30 px, no visible scrollbar). Default selection: Graph [ACCEPTED]. | [APPROVED] |
| FR-68 | **Learning path** (right of the sidebar, taking **all remaining width**): the selected topic's subtopics **in the order the sheet first teaches them**, each row: level of first appearance · state ring · name · done/total (once started). The first not-started subtopic in the main list carries a **"Next up"** badge (identity colour). Row hover tooltip: "‹name› · ‹done› of ‹n› solved · first in ‹level›". Header: ring + "‹Topic› ‹started› of ‹total› subtopics started · ‹covered› covered". | [APPROVED] |
| FR-69 | Subtopic **state**: Not yet (0 solved) → empty ring; Learning (≥1 solved) → partial arc; Covered (all solved) → filled ring with ✓. A key with the three states sits at the bottom right. | [ACCEPTED] (rule: [OPEN] OQ-36) |
| FR-69a | **Main vs. smaller subtopics**: the main list holds subtopics with ≥3 problems (at least the 8 biggest); the rest fold under "+N smaller subtopics", which expands in place ("Show main subtopics only" collapses). | [ACCEPTED] |
| FR-69b | The challenge button in Learning targets the whole topic ("Start challenge · Finish ‹Topic›"). No ⓘ status popup in Learning. No level filter in Learning (whole sheet). | [ACCEPTED] (level filter: [OPEN] OQ-37) |

### 4.6 History block

| ID | Requirement | Tag |
|---|---|---|
| FR-60 | **Year view only** (half-year pages: Jan–Jun, Jul–Dec). Week and Month views were **removed**. The header starts with the period label ("Jul – Dec 2026", 13 px/500). ‹ › page backward and forward (forward is disabled at the current period; how far back: [OPEN] OQ-35). | [APPROVED] |
| FR-61 | Calendar grid: weeks are columns and days are rows, **Saturday first**, with month labels and no weekday labels. Future days show as outlined, and today has an accent ring. | [APPROVED] |
| FR-62 | **Solved / Time** colouring. Solved uses accepted problems (incl. with help) per day; Time uses minutes per day, on a 5-step ramp. The thresholds are in `../design/screens-and-interactions.md`. | [ACCEPTED] |
| FR-63 | The right column shows the hovered, else selected, else today's day: Solved, Time, Avg each, With help, Deferred, or "Rest day / Nothing yet today / Not yet". | [APPROVED] |
| FR-64 | The summary line shows the period's accepted count, time practised and active days. | [APPROVED] |
| FR-65 | Today's live activity (accepts, deferrals, time) appears in History immediately. | [ACCEPTED] |

### 4.7 Settings

| ID | Requirement | Tag |
|---|---|---|
| FR-70 | Settings opens in place of the card, with a ← back button and four tabs. Changes apply immediately (there's no Save button) and persist. | [APPROVED] |
| FR-71 | **Daily habit**: on/off; start time (TimeSelect, 5-min steps); length (15–240 min in 15-min steps, default 1 h); days (Sat–Fri toggles, default Sat–Thu); reminder (Off / 5 / 10 / 15 min before, default 10); start the session timer by itself (default on). There's a one-line summary. | [APPROVED] (defaults [ACCEPTED]) (behaviour at the habit time: [OPEN] OQ-25) |
| FR-72 | **Session**: ends after a time (15–300 min, default 1 h 30), after N problems (1–12, default 3), or open-ended; when it ends: show a summary (default) or keep going quietly. | [APPROVED] (summary screen [OPEN] OQ-27) |
| FR-73 | **Problem timer**: default length per problem (5–180 min in 5-min steps, **default 30 min**); adjust by difficulty (default off); clock shows time left (default) or time spent. | [APPROVED] |
| FR-74 | **Challenges**: the list (name, ring, %, a rose dot when behind) sits left of the detail pane. The detail shows %, a badge (On track / Ahead by N / Behind by N / Done), "done of total · left", due date and days left, Today, the daily or weekly target, sessions, time, and the last 14 days. A challenge can be deleted. | [APPROVED][ACCEPTED] |
| FR-75 | **New challenge**: goal (a level / a topic / topic in a level), Level (Select, shows "N left"), Topic (Select, shows "N left" and disables topics with none), finish within (1 week / 2 weeks / 1 month / 3 months, showing the due date), a pace preview ("N of M left … about K a day/week"), Cancel and Start challenge. Start is disabled when the scope is empty or already complete. | [APPROVED][ACCEPTED] |
| FR-76 | **Appearance**: theme (Light/Dark); Problems colour (Teal default, Green, Indigo, Amber, Sky). History stays Sky. | [APPROVED] |

### 4.8 Notifications and peripheral awareness

| ID | Requirement | Tag |
|---|---|---|
| FR-80 | Notifications are optional and quiet, never with a sound by default. Routine events get silent visual feedback in the status line. | [CONCEPT] |
| FR-81 | The habit reminder (if enabled) fires N minutes before the habit start time on habit days. | [APPROVED] (setting) / [OPEN] (exact behaviour OQ-25) |
| FR-82 | The tray icon or tooltip reflects the running state and time. The prototype's taskbar pill shows "‹clock› · ‹problem›", "Paused · ‹problem›" or "N/3 today". | [ACCEPTED] intent / [OPEN] OQ-28 feasibility |

### 4.9 Persistence and recovery

| ID | Requirement | Tag |
|---|---|---|
| FR-90 | All personal data is stored locally and survives restarts. No account is required. | [CONCEPT] |
| FR-91 | Attempts, events, settings and challenges persist immediately (write-through). A crash loses at most the last second of timing. | [RECOMMENDED] |
| FR-92 | After an unexpected exit, the running attempt is restored as **paused**, with time up to the last persisted heartbeat. | [RECOMMENDED] (policy [OPEN] OQ-10) |

---

## 5. Business rules

| ID | Rule | Tag |
|---|---|---|
| BR-1 | A problem is **done** when it has an accepted attempt (with or without help). Done counts once per problem, whatever the number of attempts, levels or topics. | [CONCEPT] |
| BR-2 | **With help** is an attribute of an attempt, not a failure. Done counts include with-help problems. | [CONCEPT][ACCEPTED] |
| BR-3 | **Deferred** never counts as done. Deferred time is kept and counts toward session and history time. | [CONCEPT] |
| BR-4 | **Skipped** (moved past while untouched) records nothing. | [ACCEPTED] |
| BR-5 | Reset removes the attempt's time from the attempt and the session. Undo restores both. | [APPROVED] |
| BR-6 | Accepting never starts the next timer. Starting always needs an explicit ▶. | [CONCEPT][APPROVED] |
| BR-7 | Overtime never ends, fails or defers an attempt automatically. | [CONCEPT] |
| BR-8 | Opening the title link never changes timing. Opening the video solution marks with help, which can be undone. | [CONCEPT][APPROVED] |
| BR-9 | Switching countdown and stopwatch never changes recorded time. | [APPROVED] |
| BR-10 | The countdown target is fixed when the attempt starts. Changing the setting later doesn't retarget a running attempt. | [RECOMMENDED] |
| BR-11 | **Challenge scope** (`level` / `topic` / `topicLevel`) selects problems by level and/or topic family. Progress = done problems in scope / problems in scope. | [ACCEPTED] |
| BR-12 | Challenge "Today" counts problems in scope **first accepted** today. Sessions = days with time on in-scope problems since the challenge start. | [ACCEPTED] |
| BR-13 | Challenge daily target = ceil(left / days left). Below 1 a day it's shown as "N a week". The pace rule is [OPEN] OQ-23. | [ACCEPTED] |
| BR-14 | Week starts on **Saturday** (Cairo locale). | [APPROVED] |
| BR-15 | All solving activity, whatever its mode or challenge, updates every progress view (levels, topics, challenges, history). There is one source of progress data. | [CONCEPT §8] |
| BR-16 | Undoable events stay undoable for a limited time (6 s in the prototype, [OPEN] OQ-5). After that, use the menu equivalents ("Mark as not accepted", etc.). | [ACCEPTED] |

---

## 6. User flows

**UF-1: Daily start.** The user clicks the tray icon and the flyout opens on the current problem (Ready). If lesson videos come first, the status line offers the next one: open it, then ✓ watched. The user presses ▶; the status shows "Tracking started · opening Codeforces…", the browser opens the problem, and then the status shows "Solving".

**UF-2: Solve and accept.** While solving, the user can optionally pick phases (1–4) and pause or resume with the ring. After AC on the judge, they click the ✓ badge. It fills green, "accepted · 23 min · Undo" appears, and after about 0.65 s the card slides to the next problem in Ready. The timer stays stopped until ▶.

**UF-3: Stuck, then defer.** During an attempt the user presses ›. The problem is deferred with its time kept ("deferred · 14 min kept · Undo"), and the next problem shows. Later, ‹ returns to it, and ▶ resumes the same attempt.

**UF-4: Help.** The user clicks the video icon. The video opens and the attempt is marked "helped" (Undo available). Alternatively, the menu offers "Mark as solved with help" for help taken outside the app.

**UF-5: Wrong start.** The user presses ▶ by mistake, then ↺. The problem returns to Ready and the time is removed (Undo available).

**UF-6: Overtime.** The countdown reaches 0 and the clock turns rose, counting the time past the target. The user can keep going or press › to defer.

**UF-7: Explore progress.** The user expands the upper area with ⌃. In **Practicing · By level** they hover level tabs to compare levels, pick a topic to see its boxes, hover a box for details, and use ⓘ to filter (for example Deferred only). In **Learning** they pick a topic and read its subtopics in teaching order, with the next one to learn marked.

**UF-8: Start a challenge.** In Problems the user selects Graph in C1 and clicks "Start challenge · Graph in C1". Settings opens on a pre-filled New challenge form. They pick a duration, read the pace preview, and click Start challenge. The challenge opens in the detail pane.

**UF-9: Configure the habit.** ⚙ → Daily habit: the user sets 8:00 PM (the default is 7:00 AM, H-3), 1 h, Sat–Thu and a 10-min reminder.

**UF-10: Review history.** In History (year view) the user hovers a day to see its stats, switches Time colouring on, and pages to the earlier half-year.

## 7. Use cases (summary)

| UC | Actor goal | Flows | Requirements |
|---|---|---|---|
| UC-1 | Practise today's problems | UF-1, UF-2, UF-3 | FR-10…26, FR-30…36 |
| UC-2 | Learn prerequisites before a set | UF-1 | FR-40…42 |
| UC-3 | Understand coverage and learning | UF-7 | FR-50…59a, FR-66…69b |
| UC-4 | Commit to a goal | UF-8 | FR-56, FR-74…75 |
| UC-5 | Build a routine | UF-9 | FR-71…73, FR-81 |
| UC-6 | Reflect on consistency | UF-10 | FR-60…65 |
| UC-7 | Personalise the look | — | FR-26, FR-76 |

---

## 8. Edge cases

| ID | Situation | Expected behaviour | Tag |
|---|---|---|---|
| EC-1 | The browser fails to open the URL | Tracking stays started. The status shows a quiet error with "Copy link". No retry loop. | [CONCEPT §14] / wording [RECOMMENDED] |
| EC-2 | The flyout closes during an attempt | Timing continues, and the tray reflects it (FR-82). | [CONCEPT] |
| EC-3 | Crash, kill, power loss | On relaunch the attempt is restored paused, with time up to the last heartbeat (≤1 s loss). | [RECOMMENDED] |
| EC-4 | The system sleeps or hibernates during an attempt | Sleep time is not counted. Recommended: auto-pause on suspend and show "Paused · resumed after sleep?". | [RECOMMENDED] / [OPEN] OQ-10 |
| EC-5 | An attempt runs past midnight | The time is split per calendar day for History. The attempt stays one attempt. | [RECOMMENDED] |
| EC-6 | The system clock changes or a DST shift happens | Durations come from a monotonic clock, and wall-clock time is used only for dates. | [RECOMMENDED] |
| EC-7 | Accepting the last problem in today's list | There's no auto-advance. The status shows "Accepted · ‹time› · last problem today". | [ACCEPTED] |
| EC-8 | Undo after the card has advanced | It returns to the accepted problem, now paused (or Ready if it was never started). | [APPROVED] |
| EC-9 | A problem has no difficulty (261 rows) | With "Adjust by difficulty" on, use the default length. | [RECOMMENDED] |
| EC-10 | A problem has no topic | It appears under "Untagged". In Blind mode there's nothing to hide. | [ACCEPTED] |
| EC-11 | A problem has no name (226 rows) | Show its code as the name. | [ACCEPTED] |
| EC-12 | A problem has no video solution | The video icon is not shown (or is disabled). The menu shows no video item. | [ACCEPTED] |
| EC-13 | A Topics-mode level with no problems in that topic | The level choice is disabled, with a tooltip "No ‹topic› problems in ‹level›". | [APPROVED] |
| EC-14 | A challenge scope that's empty or already complete | Start is disabled and the preview explains why. | [ACCEPTED] |
| EC-15 | A challenge past its deadline | It stays. With problems left it shows **"Overdue by N days"** (rose, with the list dot), "Was due …" and no daily target ("—"), and offers **Extend by** 1 week, 2 weeks, 1 month or 3 months, counted from today (start and scope kept). | [APPROVED] H-16 |
| EC-16 | Deleting the last challenge | The pane switches to New challenge. | [ACCEPTED] |
| EC-17 | Mode switched after acceptance | Not possible; the toggle is disabled with a tooltip. | [APPROVED] |
| EC-18 | ↺ on an accepted problem | Not shown. Use "Mark as not accepted" first. | [APPROVED] |
| EC-19 | Two instances launched | A single instance; the second launch focuses the existing flyout. | [RECOMMENDED] |
| EC-20 | Phase keys 1–4 pressed with no attempt running | Ignored. They're also ignored while a text field or Select has focus. | [ACCEPTED] |
| EC-21 | A very long problem name | The title truncates with an ellipsis, and the full name is in the tooltip. | [ACCEPTED] |
| EC-22 | Habit time arrives while an attempt is already running | [OPEN] OQ-25. | [OPEN] |

---

## 9. Non-functional requirements

| ID | Requirement | Tag |
|---|---|---|
| NFR-1 | **Platforms**: Windows 10 (1809+) and 11, and Linux, from one shared codebase, and extensible to macOS. | [APPROVED] (user brief) |
| NFR-2 | **Distribution**: Microsoft Store via **MSIX**, plus Linux packages. | [APPROVED] (user brief) / formats [RECOMMENDED] |
| NFR-3 | **Local-first and offline**: every feature except judge sync and opening links works with no network. | [CONCEPT] |
| NFR-4 | **Lightweight**: idle memory ideally under 150 MB, idle CPU about 0%, and the flyout opens in under 150 ms after warm start. Numbers are targets, not measured. | [RECOMMENDED] |
| NFR-5 | **Reliable timing**: drift under 1 s per hour; persisted at least every second while running. | [RECOMMENDED] |
| NFR-6 | **Calm**: no modal dialogs during an attempt, no sounds by default, no flashing; motion respects `prefers-reduced-motion`. | [CONCEPT][MF] |
| NFR-7 | **Accessibility**: keyboard-reachable controls; a visible focus ring (2 px plus 1 px inner); targets at least 24 px; colour never the only signal (icons and text accompany states); accessible names on icon buttons (see prototype `aria-label`s); WCAG AA text contrast in both themes. | [MF][ACCEPTED] |
| NFR-8 | **Design fidelity**: matches the prototype screenshots in both themes (see `CLAUDE.md` § Design fidelity). | [APPROVED] |
| NFR-9 | **Privacy**: no telemetry by default, and no data leaves the machine except calls to judge APIs the user enables. | [RECOMMENDED] (consistent with concept §7.8) |
| NFR-10 | **Data durability**: schema migrations are versioned; there's a backup before each migration; the store is never corrupted by a crash (atomic transactions). | [RECOMMENDED] |
| NFR-11 | **Fonts and assets bundled**: no CDN at runtime. | [M] |
| NFR-12 | **Internationalisation-ready**: strings externalised; logical CSS properties; digits isolated LTR. Arabic and RTL aren't required yet (OQ-32). | [RECOMMENDED] |

---

## 10. Acceptance criteria

Given/When/Then, grouped by area. An item passes when the behaviour matches and the visuals match the reference screenshot listed.

### Actions Card
- **AC-1** Given a Ready problem, when the user clicks ▶, then the status shows "Tracking started · opening ‹judge›…" within 100 ms, the URL opens in the default browser, time starts accumulating, and after the confirmation window the status shows "Solving". (shots 05, 06)
- **AC-2** Given a running attempt, when the user clicks the ring, then it pauses and the status shows "Paused · ‹time› so far". Clicking again resumes. (11)
- **AC-3** Given any non-accepted problem, when the user clicks ✓, then the badge fills green, the status shows "‹name› accepted · ‹time› · Undo", and after about 650 ms (0 ms with reduced motion) the card shows the next problem in Ready with its timer stopped. (14, 15)
- **AC-4** Given the accepted flash, when the user clicks Undo, then the card returns to that problem, paused (or Ready), and the acceptance is removed from every progress view.
- **AC-5** Given an attempt with time, when the user clicks ›, then the problem is stored as deferred with its time, the next problem shows, and the status offers Undo. (16)
- **AC-6** Given a Ready problem never started, when the user clicks ›, then nothing is recorded for it.
- **AC-7** Given an attempt with time, when the user clicks ↺, then the problem returns to Ready, the attempt and session time drop by the removed amount, and Undo restores both. (17, 18)
- **AC-8** Given a countdown of 30 min, when the elapsed time exceeds 30 min, then the clock turns rose and shows the overage without a "+" sign, the status shows "‹N› past target · keep going, or › to defer", and the attempt keeps running. (09)
- **AC-9** Given a verdict event "Wrong answer on test 4", then the status shows it in rose with "· still solving", and the attempt keeps running. (10)
- **AC-10** Given a problem with a video, when the user clicks the video icon, then the video opens, a "helped" tag appears beside the title, and the status offers Undo. (12)
- **AC-11** Clicking the title never changes the attempt state or time.
- **AC-12** Given an attempt that is starting, solving **or paused**, the phase circles are visible and centred (while paused, phase time is frozen); pressing 1–4 or clicking selects a phase, and hovering shows "‹Phase› · mm:ss". In Ready and Accepted they're hidden. (07, 08, 11) [PROVISIONAL ruling G-1]
- **AC-13** Countdown/stopwatch toggle: the display changes and the recorded time doesn't; the toggle is disabled after acceptance. (19)
- **AC-14** The theme toggle switches every token in the tray immediately, and the choice persists. (all `dark/` shots)
- **AC-15** With "Adjust by difficulty" off, the Ready status reads "Ready · target 30 min". With it on and a known difficulty, it reads "… (sheet pace)" with the FAQ value. (04)

### Lessons
- **AC-20** Given unwatched lesson videos before a Ready problem, the status line shows the next short title. Hovering the camera circle shows ✓, and clicking it marks the video watched and shows the next. After the last one, the normal status returns. (02, 03, 04)

### Problems block
- **AC-30** In Levels mode, hovering tab B shows "Level B ‹done› of ‹total›" plus with-help and deferred counts and B's ring. Leaving the tab restores the selected level. (30, 31)
- **AC-31** Selecting a topic filters the grid to that topic in the level, and the sidebar row is highlighted. Hovering a box shows "name · topic · judge · status · time". (32)
- **AC-32** ⓘ lists four statuses with counts that add up to the shown total. Clicking one dims every other status and shows a chip, and clicking the chip clears it. (33, 34)
- **AC-33** In Practicing · By topic the sidebar lists every topic with sheet-wide totals, and the level choice disables levels with 0 problems. (36–38)
- **AC-34** The challenge button label follows FR-56 and FR-57. On hover it fills with the identity colour and has no border. (35)
- **AC-36** The icon switches: Learning/Practicing always visible at the far right; By topic/By level visible only under Practicing; each icon has a tooltip and an accessible name; keyboard operable. (30, 36, 45)
- **AC-37** Learning shows every topic with subtopics, with started/total; selecting Graph shows its subtopics in sheet order with first-level labels, rings by state, done/total once started, and "Next up" on the first not-started main subtopic. Counts match the catalog (Graph: 84 subtopics with the FR-66 rules). (45, 47)
- **AC-38** "+N smaller subtopics" expands and collapses in place; the path list uses the full remaining width and scrolls with a fade. (46)
- **AC-39** Bracketed notes and "NA" never appear as subtopics; no subtopic label differs from the sheet's tag except by the FR-66 display tidy-up.
- **AC-35** Every count in the Problems block matches the underlying data: no invented topics or totals. Level totals are 205 / 177 / 162 / 167 / 147 / 144 / 156.

### History
- **AC-40** History shows only the year view (half-year pages) with Saturday-first rows, month labels and no weekday labels; there is no Week/Month control; the pager can't go past the current period. (40, 43)
- **AC-41** Hovering a day shows its stats in the right column; leaving shows the selected day or today. (41)
- **AC-42** The Solved/Time toggle recolours by the documented thresholds. (42)
- **AC-43** Accepting a problem updates today's cell and the summary immediately.

### Settings
- **AC-50** ⚙ opens Settings in place of the card, ← returns, and the state of the card is unchanged. (50)
- **AC-51** TimeSelect shows hour, minute (5-min steps) and AM/PM; picking 30 sets "8:30 PM". Esc and outside clicks close it. (51)
- **AC-52** Changing the default length to N updates the Ready countdown to N:00 immediately for problems not yet started. (52)
- **AC-53** The challenge list shows %, and a rose dot when behind; selecting a challenge shows its detail; deleting selects the next challenge or New challenge. (54, 55)
- **AC-54** The New challenge Selects show "N left" and disable empty topics; the preview computes the pace; Start creates the challenge and selects it. (56, 57)
- **AC-55** The Problems challenge button pre-fills the form for its scope, or opens the existing challenge. (59)
- **AC-56** Changing the Problems colour recolours the Problems block, the challenge UI and their scrollbars, while History stays Sky. (58)

### Platform
- **AC-60** The app lives in the tray only: no taskbar window and no main window. The tray icon click toggles the flyout, which is positioned at the tray edge on Windows and Linux.
- **AC-61** Closing the flyout (click outside, Esc, or the tray icon) keeps timers running. Quit is only in the tray context menu.
- **AC-62** After a forced kill during an attempt, relaunch restores the attempt paused with at most 1 s lost.
- **AC-63** The Windows MSIX installs, launches, survives an update and uninstalls cleanly, and the data folder follows the documented location.

---

## 11. Future scope (not designed)

These are candidates only, and each needs a product decision: custom filtered practice, session summary, notifications for countdown/AC/daily target, multi-topic membership, sheet version updates, macOS, Arabic UI.

**Decided after the MVP (2026-12-15):** Codeforces auto-sync (H-17), progress backup, restore and CSV export (H-18), and the Revision tab (H-19). See the decision log, section H.

## 12. Success metrics [CONCEPT §28, refined]

| Metric | Target (proposal) [RECOMMENDED] |
|---|---|
| Clicks from tray open to tracking started | 1 (▶) |
| Clicks to record AC | 1 (✓) |
| Time from tray click to flyout visible | < 150 ms (warm) |
| Timing loss on crash | ≤ 1 s |
| Data-integrity defects (miscounted done or deferred) | 0 |
| Modal interruptions during an attempt | 0 |
| Weekly active practice days (user-reported) | Tracked in History; no target |
