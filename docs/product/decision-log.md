# Decision log

These are the product and design decisions made during the design review sessions (Dec 2026) that produced the prototype in `/prototype`. They are listed by area, not strictly by date. Where a decision changes something in the original concept paper (`source/concept-paper.md`), this log takes precedence. Each entry says which.

## Status tags used across the package

| Tag | Meaning | Can the implementation change it? |
|---|---|---|
| **[APPROVED]** | The product owner explicitly asked for this or picked it from options. | No. Change it only with the product owner's agreement. |
| **[ACCEPTED]** | Proposed by design, built into the latest prototype, and the product owner kept working on top of it without objecting. Treat it as the baseline. | Only with confirmation. Raise it as a question first. |
| **[CONCEPT]** | Stated in the original concept paper and not changed since. | Treat it as a requirement unless an open question says otherwise. |
| **[RECOMMENDED]** | A technical or implementation recommendation from this handoff. It is not a product decision. | Yes, with a recorded reason. |
| **[OPEN]** | Not decided. See `open-questions.md`. | It needs a product decision before it's built as final. |
| **[PROVISIONAL]** | Decided by the product owner to unblock implementation (§G). Treat as a requirement; it may be revisited, so keep it behind a clean seam where practical. | Only with the product owner's agreement. |
| **[PROTOTYPE-ONLY]** | It exists only to make the prototype demonstrable: simulated, mock or test-harness behaviour. | It must be replaced (see `../technical/prototype-gaps.md`). |

---

## A. Foundations

| ID | Decision | Tag | Notes |
|---|---|---|---|
| A-1 | The design language comes from the **Mawaqeet** final ("Sky") design system: tokens, type, radii, spacing, flyout card, controls and Fluent System Icons. No new visual identity. | [APPROVED] | Concept §25. Provenance is tagged in `tokens.css`. |
| A-2 | The prototype is built as **working, interactive prototypes, not static previews**. | [APPROVED] | The product owner reviewed every change in a running prototype. |
| A-3 | Problem data is the real Junior Training Sheet V7.0. Topics and counts must never be invented. | [APPROVED] | Concept §9. |
| A-4 | Light and dark themes are both supported, with an in-tray toggle. | [APPROVED] | |
| A-5 | Codeforces ratings shown in the prototype (515C = 1400, 437B = 1500) came from Codeforces. Problems on other judges show no rating. "Fox Dividing Cheese" was replaced by UVa 10168 because its rating couldn't be confirmed. | [APPROVED] | Production loads ratings from the Codeforces API (see the technical docs). |

## B. Actions Card (bottom layer, always visible)

| ID | Decision | Tag | Supersedes |
|---|---|---|---|
| B-1 | The circular problem ring is **40 px and shows icons only** (▶ / ❚❚). It shows no digits. | [APPROVED] | Concept §13.2 put time in the ring. |
| B-2 | Acceptance is a **✓ badge on the ring** (bottom-right, 20 px). After a click it fills green, and clicking it again undoes. | [APPROVED] | Concept §13.2 placed an Accepted button in the right-hand action group. |
| B-3 | Title subtitle order: **category · Codeforces rating · judge · sheet level**. Difficulty /10 appears only in the tooltip. | [APPROVED] | |
| B-4 | Problem title: **16 px, weight 500**. Clicking the title opens the problem only; it never starts or resets timing. | [APPROVED] | Concept §14 rule kept. |
| B-5 | The big clock sits **to the right of the title block**, in the same row. Font **Manrope 200** at 56 px with a softer ink (`--fg2`). | [APPROVED] | |
| B-6 | The clock shows a **hundredths sub-second part** (small, dim, same baseline), animated per frame while running. It exists so you can feel time passing. | [APPROVED] | |
| B-7 | There is no "target" button under the clock, and the clock block is kept short. | [APPROVED] | |
| B-8 | A **↺ reset** button sits to the left of the clock digits, on their baseline. It returns the problem to Ready, removes that time from the attempt and the session, and offers Undo. It only appears while an attempt has time. | [APPROVED] | |
| B-9 | **Countdown ⇄ stopwatch** is an icon toggle in the top row (hourglass = countdown, timer = stopwatch). It only changes the display; recorded time is unaffected. It is locked once the problem is accepted. | [APPROVED] | Concept §15.1 (both modes) is kept. |
| B-10 | The top row (36 px tall, 8 px gap below) holds, right to left: **Settings (gear), Light/Dark toggle, Countdown/Stopwatch toggle, Problem-actions menu**. A centred **⌃/⌄ chevron** expands or collapses the upper layers. | [APPROVED] | |
| B-11 | The problem-actions menu icon is a **clipboard-task** icon instead of ⋯. | [APPROVED] | |
| B-12 | A video solution is an **inline video icon beside the title**. Opening it marks the attempt as "with help", with Undo. | [APPROVED] | Concept §19. |
| B-13 | Knowledge problems (the sheet's coloured rows) show an **inline subtitle marker: graduation cap + "Knowledge"**. | [APPROVED] | |
| B-14 | **"Watch first" lesson videos** (the sheet's "Watch –" rows before a set) are **not** separate card items. The bottom status line shows the next unwatched video's short title, for example "Concretely, Symbolically, Pictorially". A circle with a camera turns into a ✓ on hover and marks the video watched. With several videos, a light segmented progress ring shows how many are watched. | [APPROVED] | Replaces the earlier "Lesson" card item. |
| B-15 | Bottom bar, as a three-zone grid. **Left:** status text in regular weight and colour, where only the dot or icon is coloured. **Centre:** solving-phase circles. **Right:** outlined ‹ › switcher (no count text, no dots), the session time, and a **session progress ring** with no text and a tooltip on hover. | [APPROVED] | Concept §13.2 bottom row (status left, session time right) is kept and extended. |
| B-16 | **Solving-phase circles** (Read, Think, Code, Debug): 28 px circles with 16 px icons, grey at rest, coloured only on hover or when selected. They are centred in the bottom bar, visible only while an attempt is under way, and keys 1–4 switch them. Using them is **optional**; nothing requires a phase. | [APPROVED] | **Conflicts with concept §13.4 and §23**, which deprioritised manual phase tracking. The product owner asked for it explicitly. Keep it optional; never make it required. See OQ-3. |
| B-17 | Phase colours are Read = Sky accent, Think = amber (new hue), Code = ok green, Debug = rose. | [ACCEPTED] | Amber is the first hue outside Mawaqeet (tagged `[N-new]`). |
| B-18 | **Accept → auto-advance**: after a short beat (~650 ms, so the ✓ fill can be seen), the card slides to the next problem in **Ready** state. **The timer does not start.** "Accepted · Undo" stays in the status line. | [APPROVED] | Resolves concept OQ-4. The concept's "don't start a new timer without explicit intent" is kept. |
| B-19 | Problem changes use a **sequential slide out/in**, so you can see what happened (no crossfade). | [APPROVED] | |
| B-20 | **Leaving an unfinished attempt** with ‹ › **defers** it: time is kept, there's no dialog, and Undo is offered. **Skipping** an untouched problem with › records nothing and offers Undo. | [ACCEPTED] | Answers concept §18's question: defer and skip don't need separate buttons. |
| B-21 | **Overtime** doesn't end the attempt. The clock turns rose and counts the time past the target with **no "+" sign**, and the status says "N min past target · keep going, or › to defer". | [ACCEPTED] | Concept §15.1 kept. |
| B-22 | **Start**: ▶ starts tracking immediately, and the status says "Tracking started · opening Codeforces…" for a short confirmation window before showing "Solving". | [ACCEPTED] | Concept §14 steps 1–5. |
| B-23 | Unaccepted verdicts (for example WA on test 4) appear in the status line in rose, and the attempt continues. | [ACCEPTED] | Concept §17. Verdicts come from sync (simulated in the prototype). |
| B-24 | **Default problem length = 30 min**, adjustable in Settings. "Adjust by difficulty" (the sheet's FAQ pacing, 20–90 min) is off by default. | [APPROVED] | |
| B-25 | The problem-actions menu holds: Defer for later; Mark as solved with help / independently; Solutions & editorial links; Copy problem link; Mark as not accepted (after accept); Reset this attempt's time; Remove from today. | [ACCEPTED] | |

## C. Upper layers: Problems (Training overview) and History

| ID | Decision | Tag |
|---|---|---|
| C-1 | The tray **expands upward** (an animated grid-rows transition). The upper area holds **Problems** on top and **History** below it, stacked and separated by a divider. | [APPROVED] |
| C-2 | Both blocks use **one box style**: 14 px cells, 2 px gap, 3 px radius. | [APPROVED] |
| C-3 | **History**: Week / Month / Year views. Weeks are columns and days are rows (Saturday first), with month labels and **no weekday labels**. Year view pages through half-years (Jan–Jun, Jul–Dec). The summary line and the Less → More legend sit below the grid. | [APPROVED] **Superseded: Week/Month removed; year view only (F-5).** |
| C-4 | History header: Week/Month/Year control, plain period label, Solved/Time colouring toggle, then outlined ‹ › at the far right. | [APPROVED] **Superseded: no Week/Month/Year control (F-5).** |
| C-5 | History's right column shows a **day stat list** (Solved, Time, Avg each, With help, Deferred) for the hovered day, otherwise the selected day, otherwise today. The header is a single line, for example "Today · 7 Dec". | [APPROVED] |
| C-6 | Radar and spider charts and the old day-detail block were **removed** from History. | [APPROVED] |
| C-7 | The **Problems** block shows the sheet as boxes in sheet order, column by column, **12 rows** tall (about 1.7× History). The **topics sidebar is on the left (232 px)** and the grid on the right. Topic text is 13 px, and each topic row ends with its **done/total and a small progress ring**. | [APPROVED] **Superseded: topic rows are 30 px (F-7); sidebar has no visible scrollbar (F-6).** |
| C-8 | A **Topics / Levels** switch sits at the top right. **Levels**: level tabs A–D3 plus a ring and count; **hovering a level tab** swaps in that level's ring and stats, for example "Level B 172 of 177 · 23 with help". **Topics**: the sidebar lists every topic in the sheet with sheet-wide totals; the level choice (All, A … D3) sits above the grid, and levels with no problems in that topic are disabled. | [APPROVED] **Superseded: Topics/Levels text toggle replaced by icon switches under Practicing (F-1).** |
| C-9 | Problems uses its own identity colour, **Teal**. Users can switch it in Settings → Appearance (Teal, Green, Indigo, Amber, Sky). History always stays Sky. | [APPROVED] |
| C-10 | Box status colours (light → dark): Not started (neutral), Deferred, With help, Accepted. The problem open in the card gets a ring. | [ACCEPTED] |
| C-11 | Under the Problems grid there's a **Start challenge · ‹scope›** button (or "Challenge · ‹scope›" when one exists, or "All done here"). On hover or press it fills with the identity colour and loses its border. | [APPROVED] |
| C-12 | The status legend became an **ⓘ button** that opens a popup with each colour, its count, and a click-to-filter. An active filter shows as a removable chip beside ⓘ. | [APPROVED] |
| C-13 | Hovering a box replaces the bottom line with: name · topic (or level in Topics mode) · judge · status · time. | [ACCEPTED] |
| C-14 | Info lines (the Problems hover line and the History summary) use the **legend typography**: 12 px, muted. | [APPROVED] |
| C-15 | Grid right columns have fixed widths so the Problems and History blocks line up. | [ACCEPTED] |

## D. Settings

| ID | Decision | Tag |
|---|---|---|
| D-1 | Settings opens **in place of the card** inside the tray (gear button, far right of the top row), with a ← back button and tabs: Daily habit · Session · Challenges · Appearance. | [APPROVED] |
| D-2 | **Daily habit**: on/off, start time, length, days (week starts Saturday), reminder (Off / 5 / 10 / 15 min before), and "start the session timer by itself". There is a one-line summary, and **no "How it's going" block**. | [APPROVED] (the specific options are [ACCEPTED]) |
| D-3 | **Session**: a session ends after a time, after N problems, or is open-ended; you set the length or count and what happens when it ends (summary or keep going). **Problem timer**: default length (30 min), adjust by difficulty, and whether the clock starts on time left or time spent. | [APPROVED] (options [ACCEPTED]) |
| D-4 | **Challenges**: a goal for a **level**, a **topic**, or a **topic in a level**, with a deadline. Each challenge tracks daily progress and sessions. Layout: a **collapsed list on the left** (ring, name, %, a rose dot when behind) and the **opened challenge beside it**. "New challenge" is the last list item and opens its form in the same pane. | [APPROVED] |
| D-5 | Challenge detail shows a ring with %, an on-track/behind badge, done/left, due date and days left, today's progress, the daily or weekly target, sessions, time, and the last 14 days as boxes. | [ACCEPTED] |
| D-6 | The Problems block's challenge button opens Settings → Challenges with the **New challenge form pre-filled** for the current scope, or opens the existing challenge. | [APPROVED] |
| D-7 | **Appearance**: theme, and Problems colour swatches. | [APPROVED] |
| D-8 | Dropdowns use the design-system **Select** component (popover style, ✓ on the chosen item, a muted count on the right); the time uses **TimeSelect** (hour / minute / AM-PM columns). There are no native `<select>` or `<input type="time">` controls. | [APPROVED] |
| D-9 | Scrollbars are **3 px, with no track**, in the identity colour of the block they're in. The TimeSelect columns show **no scrollbar**. | [APPROVED] **Superseded: 3 px; no scrollbar in TimeSelect and topics sidebar (F-6).** |

## E. Items that were explored and then rejected

Don't reintroduce these.

- Radar or spider charts for skills, topics or phases, in History or anywhere else.
- Static design previews instead of working prototypes.
- The "Lesson / not timed / ✓ when watched" card item for videos (replaced by B-14).
- Count text such as "2 of 3" and dots in the problem switcher.
- A "target" button under the clock.
- A crossfade transition between problems.
- A "How it's going" habit-history block in Settings.
- Background plus "+" sign styling for overtime.
- An "All topics" choice in Topics mode, since showing all 1,158 boxes at once is too wide.

## F. Design changes after handoff v1 (8–14 Dec 2026)

| ID | Decision | Tag | Supersedes |
|---|---|---|---|
| F-1 | The Problems block has two **areas**: **Learning** and **Practicing**, chosen by an **icon switch at the far right** (book-with-bulb / dumbbell). Under Practicing, a second icon switch to its left chooses **By topic** (tag) / **By level** (ascending bars). Icons have tooltips. | [APPROVED] | C-8 |
| F-2 | **Learning** shows every topic with subtopics on the left (started/total subtopics + ring) and, on the right, the selected topic's **subtopics in the order the sheet teaches them** (level of first appearance, state ring, name, done/total, "Next up"), filling all the remaining width. | [APPROVED] | — |
| F-3 | Subtopics = the tags after a problem's first tag, as written. Bracketed author notes and "NA" are excluded. Display tidy-up only (acronyms, underscores, capitalisation). | [APPROVED] | — |
| F-4 | Subtopic states Not yet / Learning / Covered (0 / ≥1 / all solved); small subtopics (<3 problems, keeping at least the 8 biggest) fold under "+N smaller subtopics"; no level filter in Learning. | [ACCEPTED] | — |
| F-5 | **History keeps only the year view** (half-year pages). The Week/Month/Year control is removed; the header starts with the period label (13 px/500). | [APPROVED] | C-3, C-4 |
| F-6 | Scrollbars are **3 px** (thumb radius 1.5). **No visible scrollbar** in the TimeSelect columns and the **topics sidebar** (they still scroll; the sidebar shows a bottom fade). | [APPROVED] | D-9 |
| F-7 | Topic rows in the sidebar are **30 px** tall (was 26); in By-level mode the list shows half of the next row under the fade. | [APPROVED] | C-7 (row height) |
| F-8 | The Ready status says "(sheet pace)" only when "Adjust by difficulty" is on. | [APPROVED] | — |
| F-9 | Alternatives reviewed and **rejected** on 14 Dec: two scope pickers, a topic×level matrix selector, a level strip with topic chips. **Keep the current sidebar + grid layout.** | [APPROVED] | — |

## G. Provisional implementation rulings (from the implementation review, Dec 2026)

These answer the open questions that block early phases. They are **[PROVISIONAL]**: build them, keep them behind seams, record any later change here.

| ID | Ruling | Answers |
|---|---|---|
| G-1 | Phase circles stay **visible while paused**, with phase time frozen; time is attributed only while running with a selected phase; phases stay optional and tooltip-only. | OQ-3, AC-12 |
| G-2 | The filled ✓ badge and the flash Undo are **one undo operation**, which also cancels a pending auto-advance. Test before/after the 650 ms advance and acceptance from Ready. | FR-14 |
| G-3 | Lessons are imported as **ordered lesson groups**, classified by row position **and** link label together (never by a YouTube URL alone — e.g. D2 row 93 `UVA 10448` is a problem). The expected-facts file records the importer's count (≈63 "Watch" links) with source rows as evidence. Watched state persists per video; opening a lesson and marking it watched are separate actions. | FR-5, OQ-19 |
| G-4 | Linux tray: try direct activation (e.g. `linux-ksni`); test activation and placement separately; fallback = "Open DSA Tracker" as the first menu item + accept compositor placement on Wayland. Native state icon + tooltip where supported. | OQ-28 |
| G-5 | Linux targets: **Ubuntu LTS (GNOME + AppIndicator)** and **KDE Plasma** primary; verify Wayland and an X11 session; ship AppImage + deb, rpm with a Fedora smoke test before release. | OQ-29 |
| G-6 | Launch at login: **off by default**, explicit opt-in through the platform adapter. | OQ-30 |
| G-7 | Keep all raw tags; use the normalised first tag as the topic family for counts; show the 261 unmatched rows under **Untagged** (last), difficulty null. | OQ-16, OQ-17 |
| G-8 | Keep all 1,158 ordered placements; **one personal history per canonical code**; a solve updates every placement; global done counts each code once. | OQ-18 |
| G-9 | Today's plan = the **next unsolved problems in sheet order**; daily target **3 unique solves** drives the session ring. Session end condition and challenge pace stay independent. | OQ-1, OQ-2 |
| G-10 | Skipped and deferred items stay reachable in today's plan; unfinished items are reconsidered the next day in sheet order. "Remove from today" removes only today's placement, keeps all effort, offers Undo. | OQ-4, OQ-8 |
| G-11 | One **6-second** Undo flash for every undoable event. | OQ-5 |
| G-12 | A session starts at the first action that records time or acceptance; it may cross midnight (History splits time at local midnight); the configured end condition applies. On sleep, crash or reboot, close the interval at the last durable timestamp and restore **Paused**. No idle detection. | OQ-9, OQ-10, OQ-11 |
| G-13 | Countdown on first launch. **Manual acceptance on every judge** for the MVP; verdict rendering tested with an injected event. Codeforces rating metadata stays independent of submission sync. | OQ-12, OQ-13 (MVP part), OQ-14 |
| G-14 | Assisted solves count fully (help flag kept; revision behaviour deferred). Deferred minutes count toward practice time and active days; the solved count rises only on acceptance. | OQ-15, OQ-21 |
| G-15 | Ship structured practice first; Blind mode stays behind a seam until its entry point is approved; keep the "Easier" text tag; collapsed tray = card only (shot 02). | OQ-7, OQ-20, OQ-22 |
| G-16 | Box clicks select only; challenges track progress without rewriting today's queue; a session-ended event is exposed and the summary screen is deferred until designed. | OQ-6, OQ-24, OQ-27 |
| G-17 | Theme: **light on first launch**, then persist the user's choice. Bundle ID: a **development-only** ID until the product owner supplies the release identity. | — |

## H. Product-owner answers (15 Dec 2026)

Answers to the implementation questions in `docs/progress/QUESTIONS.md`. They change the rulings above where they say so.

| ID | Ruling | Answers |
|---|---|---|
| H-1 | A session **with its own end** ("After a time", "After N problems") keeps counting across midnight (G-12 unchanged). An **open-ended** session (the stopwatch case) **stops at the local day change**: it ends, a running problem timer pauses, and the next day's session starts from 0. | Q-4 |
| H-2 | "Open DSA Tracker when I sign in" is a row in **Settings › Daily habit**, below the habit rows, not dimmed with the habit; off by default (G-6). Placement left to the implementer. | Q-5 |
| H-3 | The habit start time is set by the user in Settings; the **default is 7:00 AM** (was 8:00 PM). At the start time on habit days the **flyout opens**, and nothing else: no timer starts by itself, so the "Start the session timer by itself" row is removed from Settings (it would record time while the user may be away). | Q-6, OQ-25 |
| H-4 | The habit reminder is a **native Windows notification** (a freedesktop notification on Linux), silent; clicking it opens the flyout. Copy: the app name and "Practice starts at <time>." | Q-7, OQ-26 |
| H-5 | The approved `--faint` text contrast, the rose pace chip and the 14 px grid cells are **accepted as designed**, although they fall short of WCAG 2.2 AA. | Q-8 |
| H-6 | After a database recovery, **Settings** says so: Appearance › "Your data" shows when it happened, which backup was restored (or that the app started empty), and where the damaged file was kept. | Q-9 |
| H-7 | Catalog facts follow the sheet: **"easier" is the legend's bright green `FF00FF00`** (67 rows; `FFD9EAD3` has no meaning); **all 249 solution videos** show (213 formulas + 36 plain cell hyperlinks); the **adhoc** family has **158** rows (157 was a typo). | Q-3 |
| H-8 | The **bundle identifier is `com.dsatracker.app`** (was the development `local.dsatracker.dev`). It names the data folder (`%APPDATA%\com.dsatracker.app`, `~/.local/share/com.dsatracker.app`) and the Linux AppStream id. The Microsoft Store identity is separate and comes from Partner Center. | Q-10 (part), G-17 |
| H-9 | Grid boxes (Problems and History) show **hover and keyboard focus by tinting the box** (an overlay of `--fg1` at 16 % on hover, 28 % on focus) instead of a ring around it. The today and selected rings stay. Replaces the box hover ring of components.md and the focus ring for boxes (NFR-7). | PO request 2026-12-15 |
| H-10 | The Problems block's bottom row keeps the challenge button's **28 px** when the hover summary replaces the button, so the block (and the tray window) keeps one height on hover. | PO request 2026-12-15 |
| H-11 | After opening **the problem** (▶ start or its title), the flyout **stays in view and takes the focus back** once the browser has opened (within 4 s), with no hide and re-show; it is shown if it was hidden. Clicking into the browser then hides it as before. Videos and other links are unchanged. | PO request 2026-12-15 |
| H-12 | The flyout **opens where it last was**, its edge against the taskbar, also after starting a problem or switching away and back. The hidden view keeps rendering for 8 s after a hide (then sleeps to save memory), so a height change still in progress is applied to the hidden window before the next show; the window moves and resizes in one step. | PO request 2026-12-15 |
| H-13 | The **selected** grid box is shown by a stronger tint (40 %) instead of a ring; hover 16 %, keyboard focus 28 %. Today's ring stays. | PO request 2026-12-15 |
| H-14 | The upper area (Problems, History) has **12 px** above it inside the card (6 px in the prototype). | PO request 2026-12-15 |
| H-15 | **App icon:** Fluent "organization" (filled), a tree of three connected nodes, in the Sky accent with **no background tile**. **Tray icon:** the same glyph in one colour, **white on a dark taskbar and black on a light one**, following the Windows taskbar setting live like the system tray icons. Per-state tray icons stay open. | PO choice 2026-12-15 |
| H-16 | **EC-15, a challenge past its deadline** (OQ-23, the "after the deadline" part): it stays. With problems left it shows "Overdue by N days" in rose (and the list dot), "Was due …", a daily target of "—", and **Extend by** 1 week / 2 weeks / 1 month / 3 months, a new due date counted from today; start and scope are kept, so the pace line restarts from the new date. Pace before the deadline is unchanged (G rules). | PO choice 2026-12-15 |
| H-17 | **Codeforces auto-sync** (OQ-13): Settings gets a "Codeforces" group with the handle and an on/off switch, **off by default**. While the app runs it checks the public API (`user.status`, no key) every 10 min and when the flyout opens. A Codeforces AC on a sheet problem marks it accepted on the submission's date, with a small "CF" mark; manual records are never removed. An AC for the problem being timed **accepts it automatically** (timer stops, the accept beat with "Accepted on Codeforces", Undo for 6 s). The only network use besides opening links. | PO choice 2026-12-15 |
| H-18 | **Progress backup, restore and CSV** (OQ-31): Settings → Appearance → "Your data": **Export backup** (JSON of every personal table; restores exactly), **Restore from a backup** (asks in place; replaces all progress after copying the database into `backups/`), **Export CSV** (one row per sheet row: level, #, code, name, judge, topic, status, accepted on, attempts, minutes, URL). Files go to Downloads, which is then shown. | PO choice 2026-12-15 |
| H-19 | **Revision tab** (OQ-7, concept §10.5): a third tab in the Problems block beside Learning and Practicing, listing problems deferred, solved with help, or solved slowly (over twice the target). Choosing one puts it on the card; a revision attempt is recorded as revision and does not change the first-accepted date. | PO choice 2026-12-15 |
| H-20 | **Codeforces verdicts on the card** (extends H-17; option C of four previewed): while a problem is timed, its rejected Codeforces submissions since the attempt began show in the status line as the latest verdict ("Time limit exceeded on test 12", rose dot) followed by a **try trail**, one small rose pip per rejected try: the latest solid, older faded, a compilation error hollow; hover lists each try with its time. The pips replace "· still solving"; the timer keeps running; an Accepted ends the attempt as before. Verdicts still in the queue (TESTING) and other problems' submissions are ignored. | PO choice 2026-12-15 |
| H-21 | **History reaches previous years** (answers OQ-35): the half-year pager goes back to the half-year of the first day with any activity (at least one half-year, as before). A **year list** in the History header (shown when there is more than one year) jumps to a year: the current half-year for this year, July–December for an earlier one. A **Today** button, shown when away from the current half-year, returns to it and selects today. | PO request 2026-12-15 |
| H-22 | **Open a problem from the Problems grid** (Practicing, by level or by topic): clicking a box still only selects it (G-16); the selected problem's line (name · level or topic · judge · status) gets an **Open problem** link (open icon, Problems colour) that opens its page on the judge. Hovering another box shows that box's line without the link. Opening never touches timing; a failure shows the card's "Couldn't open … · Copy link" note. | PO request 2026-12-15 |
| H-23 | **Linux flyout placement** (replaces G-4's "accept compositor placement on Wayland"): with no tray rect, the flyout opens at the right end of the panel, like the system menus: top-right under GNOME's top bar, bottom-right above a bottom-only panel. On Wayland the app runs through XWayland (`GDK_BACKEND=x11`, unless the user set it, and only when XWayland is there) so it can place its window. | PO request 2026-12-15 (first Ubuntu run opened it mid-screen) |
| H-24 | **New app and tray glyph** (replaces the Fluent "organization" glyph of H-15): an original binary tree of five equal filled nodes (root, two children, two leaves on the left) with thin edges, in **one colour**. The app icon is **bright blue `#3B8FE4`** instead of the Sky accent, to show on dark taskbars. The rest of H-15 stays: no background tile, and a white or black tray version that follows the taskbar. | PO choice 2026-12-18 (option D1 of six, with thinner edges and smaller nodes) |
| H-25 | **Solve any problem, apart from the daily plan** (extends G-16, H-22). The selected problem's line in Practicing gets **Solve now** ("Solve again" when solved; "On the card" when it is there). It puts the problem on the card **in Ready**, with the same timer, phases, pause, accept and Undo; ▶ starts it. The card labels it **Extra** and shows **‹ Today** in place of ‹ ›, which returns to the planned problem it left. Extras are **kept apart from the daily session**: no session is started, ended or lengthened by them and they don't fill the daily target; the card's clock shows the day's extra practice instead, and the ring's tooltip adds "+N extra". They count in History, level and topic progress, and challenges. Going to or from an extra **pauses** a running timer (it isn't deferred); one timer runs at a time. After an accept the card returns to the plan. An unfinished extra keeps its time and continues when chosen again. A solved problem is revised (H-19). A problem already in today's plan is shown in its place there, as a planned one. | PO request and choices 2026-12-18 |

