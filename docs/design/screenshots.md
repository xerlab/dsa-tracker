# Screenshot index

Every screen and important state of the prototype (**v2, 14 Dec 2026**), in **light** and **dark**. The images are captured at 1.5× from the running prototype (`prototype/explore.html`) by `/tools/capture-screenshots.py`. Use them as the **visual acceptance reference** (`CLAUDE.md` § Design fidelity). Compare the **flyout area only**: the taskbar mock and the page around it are prototype-only.

The data is sample data: real sheet problems with a generated practice history (see `../technical/prototype-gaps.md`). The prototype's "today" is fixed at **Mon 7 Dec 2026**. Several shots carry a transient status from the click path before them; the click paths are in the capture script.

| # | Light | Dark | What it shows |
|---|---|---|---|
| 01 | [light](../../screenshots/light/01-tray-expanded-default.png) | [dark](../../screenshots/dark/01-tray-expanded-default.png) | Default flyout: Problems (Practicing · by level, C1) + History (year) + Actions Card, Ready with watch-first line |
| 02 | [light](../../screenshots/light/02-tray-collapsed-ready-watch-first.png) | [dark](../../screenshots/dark/02-tray-collapsed-ready-watch-first.png) | Collapsed tray; status line shows the next "watch first" lesson video |
| 03 | [light](../../screenshots/light/03-watch-first-circle-hover.png) | [dark](../../screenshots/dark/03-watch-first-circle-hover.png) | Hovering the camera circle shows ✓ (mark watched) |
| 04 | [light](../../screenshots/light/04-ready-countdown-target.png) | [dark](../../screenshots/dark/04-ready-countdown-target.png) | All videos watched; "Ready · target 30 min" |
| 05 | [light](../../screenshots/light/05-starting-opening-judge.png) | [dark](../../screenshots/dark/05-starting-opening-judge.png) | After ▶: "Tracking started · opening UVa…", phases appear |
| 06 | [light](../../screenshots/light/06-solving.png) | [dark](../../screenshots/dark/06-solving.png) | Solving; hundredths moving; pulsing live dot; taskbar pill shows the clock |
| 07 | [light](../../screenshots/light/07-solving-phase-thinking.png) | [dark](../../screenshots/dark/07-solving-phase-thinking.png) | Thinking phase selected (amber) |
| 08 | [light](../../screenshots/light/08-phase-circle-hover-tooltip.png) | [dark](../../screenshots/dark/08-phase-circle-hover-tooltip.png) | Hover on the Coding circle (tooltip shows time in phase) |
| 09 | [light](../../screenshots/light/09-overtime-past-target.png) | [dark](../../screenshots/dark/09-overtime-past-target.png) | Past the 30 min target: rose clock (no "+"), rose status |
| 10 | [light](../../screenshots/light/10-unaccepted-verdict-still-solving.png) | [dark](../../screenshots/dark/10-unaccepted-verdict-still-solving.png) | Verdict from sync (simulated): "Wrong answer on test 4 · still solving" |
| 11 | [light](../../screenshots/light/11-paused.png) | [dark](../../screenshots/dark/11-paused.png) | Paused attempt (phase circles stay visible, frozen) |
| 12 | [light](../../screenshots/light/12-video-opened-counted-as-help.png) | [dark](../../screenshots/dark/12-video-opened-counted-as-help.png) | Video solution opened: "helped" tag + Undo flash |
| 13 | [light](../../screenshots/light/13-problem-actions-menu.png) | [dark](../../screenshots/dark/13-problem-actions-menu.png) | Problem-actions (clipboard) menu open |
| 14 | [light](../../screenshots/light/14-accepted-flash-undo.png) | [dark](../../screenshots/dark/14-accepted-flash-undo.png) | ✓ accepted: green clock, filled badge, "accepted · 40 min · Undo" |
| 15 | [light](../../screenshots/light/15-next-problem-ready-after-accept.png) | [dark](../../screenshots/dark/15-next-problem-ready-after-accept.png) | Auto-advanced to the next problem in Ready (timer not started) |
| 16 | [light](../../screenshots/light/16-deferred-on-leave-undo.png) | [dark](../../screenshots/dark/16-deferred-on-leave-undo.png) | › during an attempt defers it: "deferred · time kept · Undo" |
| 17 | [light](../../screenshots/light/17-reset-timer-hover.png) | [dark](../../screenshots/dark/17-reset-timer-hover.png) | ↺ reset button hover (left of the clock, on the baseline) |
| 18 | [light](../../screenshots/light/18-timer-reset-flash-undo.png) | [dark](../../screenshots/dark/18-timer-reset-flash-undo.png) | After reset: "Timer reset · 1 s removed · Undo" |
| 19 | [light](../../screenshots/light/19-stopwatch-mode-ready.png) | [dark](../../screenshots/dark/19-stopwatch-mode-ready.png) | Stopwatch display (top-row toggle) |
| 20 | [light](../../screenshots/light/20-blind-mode-topics-hidden.png) | [dark](../../screenshots/dark/20-blind-mode-topics-hidden.png) | Blind mode: subtitle shows "topic hidden" |
| 21 | [light](../../screenshots/light/21-session-ring-tooltip.png) | [dark](../../screenshots/dark/21-session-ring-tooltip.png) | Session ring tooltip |
| 30 | [light](../../screenshots/light/30-problems-levels-default.png) | [dark](../../screenshots/dark/30-problems-levels-default.png) | Problems · Practicing · by level (C1, all topics); icon switches top right |
| 31 | [light](../../screenshots/light/31-problems-level-tab-hover-stats.png) | [dark](../../screenshots/dark/31-problems-level-tab-hover-stats.png) | Hover on level tab B: ring + "Level B 172 of 177 · 23 with help" |
| 32 | [light](../../screenshots/light/32-problems-topic-in-level-box-hover.png) | [dark](../../screenshots/dark/32-problems-topic-in-level-box-hover.png) | Graph in C1 selected; box hover line |
| 33 | [light](../../screenshots/light/33-problems-colour-info-popup.png) | [dark](../../screenshots/dark/33-problems-colour-info-popup.png) | ⓘ popup: colours, counts, filter |
| 34 | [light](../../screenshots/light/34-problems-status-filter-active.png) | [dark](../../screenshots/dark/34-problems-status-filter-active.png) | Deferred filter active: other boxes dimmed, chip beside ⓘ |
| 35 | [light](../../screenshots/light/35-problems-challenge-button-hover.png) | [dark](../../screenshots/dark/35-problems-challenge-button-hover.png) | Challenge button hover: Teal fill, no border |
| 36 | [light](../../screenshots/light/36-problems-practicing-by-topic.png) | [dark](../../screenshots/dark/36-problems-practicing-by-topic.png) | Practicing · by topic: every topic, sheet-wide totals, level picker above the grid |
| 37 | [light](../../screenshots/light/37-problems-by-topic-level-hover.png) | [dark](../../screenshots/dark/37-problems-by-topic-level-hover.png) | By topic, hovering C1 previews "Graph · C1 3 of 14" |
| 38 | [light](../../screenshots/light/38-problems-by-topic-level-selected.png) | [dark](../../screenshots/dark/38-problems-by-topic-level-selected.png) | By topic, C1 selected |
| 40 | [light](../../screenshots/light/40-history-year-current.png) | [dark](../../screenshots/dark/40-history-year-current.png) | History (year view only): current half-year Jul – Dec |
| 41 | [light](../../screenshots/light/41-history-day-hover.png) | [dark](../../screenshots/dark/41-history-day-hover.png) | History day hover: stats in the right column |
| 42 | [light](../../screenshots/light/42-history-colour-by-time.png) | [dark](../../screenshots/dark/42-history-colour-by-time.png) | History coloured by Time |
| 43 | [light](../../screenshots/light/43-history-earlier-half.png) | [dark](../../screenshots/dark/43-history-earlier-half.png) | History earlier half-year (Jan – Jun) |
| 45 | [light](../../screenshots/light/45-learning-topic-subtopic-path.png) | [dark](../../screenshots/dark/45-learning-topic-subtopic-path.png) | Learning: topics (subtopics started/total) + Graph's subtopics in sheet order, "Next up" |
| 46 | [light](../../screenshots/light/46-learning-all-subtopics-expanded.png) | [dark](../../screenshots/dark/46-learning-all-subtopics-expanded.png) | Learning: "+N smaller subtopics" expanded |
| 47 | [light](../../screenshots/light/47-learning-other-topic.png) | [dark](../../screenshots/dark/47-learning-other-topic.png) | Learning: DP selected |
| 48 | [light](../../screenshots/light/48-learning-subtopic-hover.png) | [dark](../../screenshots/dark/48-learning-subtopic-hover.png) | Learning: subtopic row hover (tooltip: solved, first level) |
| 50 | [light](../../screenshots/light/50-settings-daily-habit.png) | [dark](../../screenshots/dark/50-settings-daily-habit.png) | Settings → Daily habit |
| 51 | [light](../../screenshots/light/51-settings-time-picker-open.png) | [dark](../../screenshots/dark/51-settings-time-picker-open.png) | TimeSelect open (hour · minute · AM/PM; no scrollbar) |
| 52 | [light](../../screenshots/light/52-settings-session.png) | [dark](../../screenshots/dark/52-settings-session.png) | Settings → Session (default length 30 min) |
| 53 | [light](../../screenshots/light/53-settings-session-adjust-by-difficulty.png) | [dark](../../screenshots/dark/53-settings-session-adjust-by-difficulty.png) | Adjust by difficulty switched on |
| 54 | [light](../../screenshots/light/54-settings-challenge-detail.png) | [dark](../../screenshots/dark/54-settings-challenge-detail.png) | Challenges: list + detail (Graph in C1, behind by 3) |
| 55 | [light](../../screenshots/light/55-settings-challenge-detail-level.png) | [dark](../../screenshots/dark/55-settings-challenge-detail-level.png) | Challenge detail (Finish level C1) |
| 56 | [light](../../screenshots/light/56-settings-new-challenge.png) | [dark](../../screenshots/dark/56-settings-new-challenge.png) | New challenge form |
| 57 | [light](../../screenshots/light/57-settings-select-dropdown-open.png) | [dark](../../screenshots/dark/57-settings-select-dropdown-open.png) | Select dropdown open (topics with "N left") |
| 58 | [light](../../screenshots/light/58-settings-appearance.png) | [dark](../../screenshots/dark/58-settings-appearance.png) | Settings → Appearance (theme, Problems colour) |
| 59 | [light](../../screenshots/light/59-settings-new-challenge-prefilled-from-problems.png) | [dark](../../screenshots/dark/59-settings-new-challenge-prefilled-from-problems.png) | New challenge opened from the Problems block, pre-filled (DP in C1) |
| 90 | [light](../../screenshots/light/90-prototype-page-full.png) | [dark](../../screenshots/dark/90-prototype-page-full.png) | The whole prototype review page incl. test harness (PROTOTYPE-ONLY around the flyout) |

To regenerate them: `cd prototype && npm ci && npm run build && npx vite preview --port 4173`, then `python3 tools/capture-screenshots.py screenshots`. This needs Python with Playwright and Chromium.
