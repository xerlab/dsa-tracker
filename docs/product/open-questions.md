# Open questions and unresolved decisions

Items marked **→ Provisionally answered** have a [PROVISIONAL] ruling in `decision-log.md` §G — build that ruling. Everything else in this file is **not decided**. Don't build any of these as final behaviour without a product decision. Where the prototype shows a provisional answer, it's noted as **Prototype does**. Treat that as a placeholder, not a requirement.

Owner: product owner. When one is answered, record it in `decision-log.md` and update the PRD.

## Practice planning and the daily sequence

| ID | Question | Context / prototype does |
|---|---|---|
| OQ-1 | **→ Provisionally answered: G-9 (decision-log §G).** **How is today's problem sequence built?** It could be the next unsolved problems in sheet order, mixed with deferred problems, by topic for an active challenge, or something else. | Concept §11 calls for a "daily sequence". **Prototype does:** a hard-coded list of 3 C1 problems. |
| OQ-2 | **→ Provisionally answered: G-9 (decision-log §G).** **What is the daily target, and how does it relate to the session and to challenges?** The concept talks about a daily target ("solve 3 a day"). Settings has "session ends after time / N problems / open", and challenges compute their own daily pace. Are these one number or three? | **Prototype does:** the session ring counts accepted problems out of the 3 in the list, and challenge pace is computed separately. |
| OQ-3 | **→ Provisionally answered: G-1 (decision-log §G).** **Solving-phase circles**: should they stay optional (current), be off by default with a setting, or be removed? Should phase times appear anywhere, for example in History? | They were approved in design review (B-16), though they conflict with concept §13.4 and §23. **Prototype does:** records seconds per phase in memory and shows them only in tooltips. |
| OQ-4 | **→ Provisionally answered: G-10 (decision-log §G).** **Do skipped problems come back?** If so, when? And do deferred problems return to today's list automatically? | Concept §18 and OQ-3. **Prototype does:** a skip records nothing, and a deferred problem stays in place in today's list. |
| OQ-5 | **→ Provisionally answered: G-11 (decision-log §G).** **How long does Undo stay available?** | **Prototype does:** 6 s for every undoable event. |
| OQ-6 | **→ Provisionally answered: G-16 (decision-log §G).** **What does clicking a problem box (Problems block) do?** It could make that problem current, add it to today's queue, or only select it. | **Prototype does:** select only. |
| OQ-7 | **→ Provisionally answered: G-15 (decision-log §G).** **Practice modes** from concept §10 (structured, topic-focused, custom filters, blind, revision/upsolving): which are MVP, and how are they chosen? Do challenges replace "topic-focused practice"? | **Prototype does:** blind mode is a test toggle outside the tray. Challenges exist. There is no revision mode. |
| OQ-8 | **→ Provisionally answered: G-10 (decision-log §G).** **"Remove from today"**: what exactly is removed, and can it be undone? | It's a menu item in the prototype that only logs. |

## Timing, sessions and recovery

| ID | Question | Context |
|---|---|---|
| OQ-9 | **→ Provisionally answered: G-12 (decision-log §G).** **Session boundaries**: when does a session start and end? Does it span midnight? Does a session run across a habit window? | Concept §15.2 and §15.3. |
| OQ-10 | **→ Provisionally answered: G-12 (decision-log §G).** **Interrupted sessions** after a crash, reboot or sleep: does the attempt resume paused or running? Is sleep time excluded? | Concept §15.3 says "should be clarified". Recommendation in `../technical/state-management.md`. |
| OQ-11 | **→ Provisionally answered: G-12 (decision-log §G).** **Idle detection**: should the app notice inactivity during a running attempt? | Not discussed. |
| OQ-12 | **→ Provisionally answered: G-13 (decision-log §G).** **Default clock**: countdown vs stopwatch for new users. | **Prototype does:** countdown, with the default in Settings → Session. |

## Acceptance, verdicts and assistance

| ID | Question | Context |
|---|---|---|
| OQ-13 | **→ Answered: H-17 (Codeforces auto-sync).** **Automatic submission sync** (Codeforces API first): is it in the MVP? How do manual and verified acceptance coexist? Does a verified AC override a manual "not accepted"? | Concept §17. The prototype simulates a WA verdict only. |
| OQ-14 | **→ Provisionally answered: G-13 (decision-log §G).** **Judges other than Codeforces** (UVa 220 rows, SPOJ 66, TopCoder 54, and others): is manual-only acceptable? | See `../technical/data-model.md` for counts. |
| OQ-15 | **→ Provisionally answered: G-14 (decision-log §G).** **How should assisted attempts be shown long-term?** Are they revision candidates, and do they count fully toward challenge progress? | **Prototype does:** "with help" counts as done in every progress number. |

## Problems block and curriculum data

| ID | Question | Context |
|---|---|---|
| OQ-16 | **→ Provisionally answered: G-7 (decision-log §G).** **Problems in several topics.** Concept §9 and §22 say a problem may belong to several topics. The sheet's tag field can list several tags; the prototype uses only the **first tag** as the topic family. Should all tags count? | `source-data/problems.extracted.json` keeps the full tag string. |
| OQ-17 | **→ Provisionally answered: G-7 (decision-log §G).** **Untagged problems** (261 rows with no Topics-tab data, and no difficulty either): keep the "Untagged" group, or hide them from topic views? | **Prototype does:** shows "Untagged" last. |
| OQ-18 | **→ Provisionally answered: G-8 (decision-log §G).** **Duplicate problem codes**: 1,158 rows but 1,146 unique codes. Is one solve shared across levels? | Concept §9: one problem has one identity and one personal history. |
| OQ-19 | **→ Provisionally answered: G-3 (decision-log §G).** **Lesson videos**: are watched states tracked per video and shown anywhere other than the "watch first" line? | **Prototype does:** watched state is in memory only, for the 3 C1 videos. |
| OQ-20 | **→ Provisionally answered: G-15 (decision-log §G).** The **"Easier" tag** on green rows: keep it as a text tag, turn it into an icon, or remove it? | Raised during review and not decided. |
| OQ-21 | **→ Provisionally answered: G-14 (decision-log §G).** **Does deferred effort count as activity** in History intensity? | **Prototype does:** the day stat list lists deferrals separately, and box intensity counts only accepted problems (Solved) or minutes (Time). |
| OQ-22 | **→ Provisionally answered: G-15 (decision-log §G).** **Collapsed tray**: should a compact strip of recent activity stay visible when the upper area is collapsed? | Concept §12 says yes ("compact representation remains visible"). **Prototype does:** collapsed means the card only. |

## Challenges, habit and notifications

| ID | Question | Context |
|---|---|---|
| OQ-23 | **How is challenge pace calculated?** It could be linear from the start date (prototype), based on practice days, or something else. What happens at or after the deadline? **→ After the deadline: answered by H-16 (EC-15).** | **Prototype does:** expected = done at start + remaining × elapsed / total days. "Behind by N" is the difference. |
| OQ-24 | **→ Provisionally answered: G-16 (decision-log §G).** **Several active challenges**: which one drives today's problems, if any? Should the active challenge appear in the tray's normal view? | Suggested in review and not decided. |
| OQ-25 | **What does the habit actually do at start time?** Open the tray, show a notification, start the session timer (setting exists)? What happens on a missed day? | Settings exist; there's no behaviour yet. |
| OQ-26 | **Which notifications are in the MVP?** Countdown reached, AC detected, daily target met, habit reminder. | Concept §24: optional and restrained. |
| OQ-27 | **→ Provisionally answered: G-16 (summary screen still undesigned) (decision-log §G).** **The "When the session ends → Show a summary" summary screen** has not been designed. | Setting exists; no screen. |

## Platform and distribution

| ID | Question | Context |
|---|---|---|
| OQ-28 | **→ Provisionally answered: G-4 (decision-log §G).** **Taskbar and tray peripheral status**: the prototype mocks a taskbar pill showing "29:58 · Summation of Four". What is feasible on Windows 10/11 and the Linux desktops you support (tray tooltip, tray icon badge or progress, overlay icon)? | Concept §24. See `../technical/platform-integration.md`. |
| OQ-29 | **→ Provisionally answered: G-5 (decision-log §G).** **Which Linux desktops and package formats are supported?** | Recommendation in `../technical/cross-platform-and-packaging.md`. |
| OQ-30 | **→ Provisionally answered: G-6 (decision-log §G).** **Launch at login**: on by default? Microsoft Store policies apply. | |
| OQ-31 | **→ Answered: H-18 (backup, restore, CSV export).** **Import or export of personal progress** to or from the sheet's own columns (Status, Submit Count, Reading/Thinking/Coding/Debug time, By yourself?, Comments). | The sheet has these per-problem columns. |
| OQ-32 | **Localisation and RTL** (the Mawaqeet heritage supports Arabic). Is there an Arabic UI requirement? | Not required so far. Structural RTL support is kept. |
| OQ-33 | **Sheet updates**: what happens when a new sheet version (V7.1+) changes problems or levels? | Concept §9: the source sheet stays unchanged. |

## Added in v2 (14 Dec 2026)

| ID | Question | Context / prototype does |
|---|---|---|
| OQ-34 | **Subtopic tag clean-up**: merge near-duplicates ("cycle"/"cycles"), split "X or Y" tags, hide tags that name another topic ("greedy", "impl" under Graph)? | **Prototype does:** shows tags as written (FR-66). |
| OQ-35 | **→ Answered: H-21 (back to the first active day, year list, Today).** **History paging range**: how far back can ‹ go with real data (all years with activity)? | **Prototype does:** stops at Jan–Jun of the current year (sample data starts in January). |
| OQ-36 | **Covered rule** for a subtopic: all problems solved (current), or a threshold such as 50%? | **Prototype does:** all solved. |
| OQ-37 | **Level filter in Learning** (e.g. "subtopics up to C1")? | **Prototype does:** none — whole sheet. |
| OQ-38 | **Clicking a subtopic** in the learning path: should it jump to Practicing filtered to that subtopic? | **Prototype does:** nothing (tooltip only). |
| OQ-39 | **Revision tab details (H-19)**, implemented provisionally: (1) a problem leaves the list once a revision is accepted without help within 2× its target; (2) an unfinished (deferred) problem chosen there continues its own attempt and is not a revision; a problem still running or paused is in progress and not listed until it is deferred; (3) the list is in sheet order with reason filters (All · Deferred · Solved with help · Solved slowly); (4) a chosen problem not in today's plan is added at its end. Change any of these? | **App does:** as listed. |
