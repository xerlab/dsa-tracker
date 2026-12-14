# Screens, navigation and interactions

Reference implementation: `prototype/src/explore/*`, run from `prototype/explore.html`. Reference images: `/screenshots/{light,dark}/NN-*.png`, indexed in `screenshots.md`.

## 1. Navigation structure

```
Tray icon ──click──▶ Flyout (toggle)          Tray icon ──right-click──▶ context menu [RECOMMENDED: Open · Pause/Resume · Settings · Quit]
                     │
                     ├─ Default view
                     │    ├─ Upper area (expanded ⇄ collapsed via ⌃/⌄ chevron)   [expanded by default in the prototype — OQ-22]
                     │    │     ├─ Problems block  Learning ⇄ Practicing (By topic ⇄ By level)
                     │    │     └─ History block   (year view, half-year pages)
                     │    └─ Actions Card (always visible)
                     │
                     └─ Settings view (replaces the whole flyout content)
                          ├─ Daily habit
                          ├─ Session
                          ├─ Challenges (list ⇄ detail ⇄ new)
                          └─ Appearance
                          ← back returns to the default view, with its state unchanged
Entry points to Settings: ⚙ (top row, far right) · "Start challenge / Challenge · scope" (Problems block → Challenges tab, pre-filled)
```

There are no other windows. Problem pages, lesson videos and video solutions open in the **system default browser**.

## 2. Screens

### S1. Flyout, default view (expanded)
Shots 01, 30–44. The width is 640 px and the height grows with content; the flyout is anchored to the tray and grows **upward**. Top to bottom: Problems block · divider · History block · separator · Actions Card. *Production note:* the window must reposition so its bottom edge stays at the tray when the height changes (see platform docs).

### S2. Flyout, collapsed (Actions Card only)
Shots 02–21. This is the minimum surface. The chevron in the top row expands it.

### S3. Actions Card states
All of these are in both themes. The shot number is in brackets.

| State | Ring | Clock | Status line (left) | Centre | Shot |
|---|---|---|---|---|---|
| Ready + watch-first video | ▶ | target, muted | 📹 circle + "Concretely, Symbolically, Pictorially" | — | 02, 03 |
| Ready | ▶ | target (countdown) or 0:00 (stopwatch), muted | ○ Ready · target 30 min | — | 04, 19 |
| Starting | ❚❚ | running | ● Tracking started · opening UVa… | phases | 05 |
| Solving | ❚❚ + arc | running, hundredths moving | ● (pulsing) Solving | phases | 06 |
| Phase selected | — | — | — | selected circle coloured | 07, 08 |
| Overtime | ❚❚ rose arc | **rose**, counting the overage | ● rose "10 min past target · keep going, or › to defer" | phases | 09 |
| Verdict | — | — | ● rose "Wrong answer on test 4 · still solving" | phases | 10 |
| Paused | ▶ | muted | ❚❚ Paused · 40 min so far | phases | 11 |
| Helped | — | — | flash "Video opened · counted as help · Undo"; "helped" tag by the title | — | 12 |
| Menu open | — | — | — | — | 13 |
| Accepted (flash) | ok ring + ✓ badge filled | **green** | ✓ "Summation of Four accepted · 40 min · Undo" | — | 14 |
| Next ready (after auto-advance) | ▶ | target | flash kept | — | 15 |
| Deferred on leave | — | — | flash "Drazil and Factorial deferred · 0 min kept · Undo" | — | 16 |
| Reset | ↺ hover / flash "Timer reset · 1 s removed · Undo" | — | — | — | 17, 18 |
| Blind | — | — | subtitle "topic hidden" | — | 20 |
| Session ring tooltip | — | — | tooltip "1 of 3 accepted · 2 to go … · 40 min practised this session" | — | 21 |

### S4. Problems block · Practicing
Shots 30–38. The icon switches sit at the far right: Learning / Practicing, and (under Practicing) By topic / By level.
- **By level** (30): the tabs and the ring and count; the sidebar for the level (All topics, then topics by size, Untagged last); the grid; the challenge button; ⓘ.
- **Level hover** (31): the head stat previews the hovered level.
- **Topic selected and box hover** (32): the grid narrows to that topic; the bottom line shows the hovered problem.
- **ⓘ popup** (33) and **filter on** (34): dimmed boxes and a removable chip.
- **Challenge hover** (35): the button fills with Teal.
- **By topic** (36–38): every topic; the level picker above the grid; hover preview in the head stat; a selected level.

### S4b. Learning (Problems block)
Shots 45–48. Learning icon selected; sidebar of topics with started/total subtopics; the learning path fills the rest of the width (sheet order, first-level labels, rings, "Next up"); "+N smaller subtopics" expands (46); another topic (47); row tooltip (48).

### S5. History block
Shots 40–43: current half-year (40), day hover stats (41), coloured by Time (42), earlier half-year (43). Year view only.

### S6. Settings
- Daily habit (50); time picker open (51).
- Session (52); adjust by difficulty on (53).
- Challenge detail for a topic-in-level (54) and for a level (55).
- New challenge (56); Select open (57).
- Appearance (58).
- New challenge pre-filled from the Problems block (59).

### S7. Prototype page (not a product screen)
Shot 90 shows the whole review page: the test harness (Blind, Speed, +10 min, Simulate WA, Reset), the "Recorded" log, the TaskbarMock and the rules table. **Everything outside the flyout is [PROTOTYPE-ONLY].**

## 3. Interaction reference

### 3.1 Pointer
| Target | Action | Result |
|---|---|---|
| Ring ▶ / ❚❚ | click | Start or resume / pause (PRD FR-11, FR-12) |
| ✓ badge | click | Accept → auto-advance; click again (filled) = undo (FR-13, FR-14) |
| Title | click | Open the problem URL only (FR-18) |
| Video icon | click | Open the video solution and mark helped (FR-19) |
| ↺ | click | Reset to Ready, with Undo (FR-17) |
| ‹ › | click | Previous or next, with defer/skip rules (FR-15) |
| Phase circle | click / hover | Select the phase / tooltip with its time (FR-22) |
| Session ring | hover / focus | Custom tooltip |
| Undo (status line) | click | Reverts the last event (6 s window, OQ-5) |
| Watch circle | hover / click | ✓ preview / mark watched |
| Video title link | click | Open the lesson video |
| Top-row icons | click | Menu / mode / theme / settings |
| ⌃ chevron | click | Expand or collapse the upper area (260 ms) |
| Learning / Practicing icons | click | Switch area |
| By topic / By level icons | click | Switch practising view (only under Practicing) |
| Level tab | hover / click | Preview stats / select a level |
| Topic row | click | Filter (click again to clear in By-level mode); in Learning: show that topic's subtopics |
| Subtopic row | hover | Tooltip (solved, first level) — click behaviour [OPEN] OQ-38 |
| "+N smaller subtopics" | click | Expand / collapse the long tail |
| Box | hover / click | Hover line / select (OQ-6) |
| ⓘ | click | Popup; row = status filter |
| Challenge button | click | Settings → Challenges (pre-filled or existing) |
| History cell | hover / click | Day stats preview / select a day |

### 3.2 Keyboard
| Key | Context | Result |
|---|---|---|
| 1 2 3 4 | Attempt running and no text control focused | Read / Think / Code / Debug |
| Tab / Shift+Tab | everywhere | All controls are reachable; focus ring visible |
| Enter / Space | buttons | Activate |
| ↑ ↓ Enter Space Esc | Select | Navigate, choose, close |
| Esc | menus, popups, time picker | Close |
| **[RECOMMENDED]** Esc | flyout | Hide the flyout (timers continue) |
| **[RECOMMENDED]** global hotkey | OS | Toggle the flyout (OQ: decide the key) |

### 3.3 Timings
| Event | Duration |
|---|---|
| Opening → Solving confirmation | 1.6 s |
| Accept beat before advance | 650 ms (0 with reduced motion) |
| Flash and Undo visibility | 6 s |
| Upper area expand | 260 ms |
| Tab and pane fade | 180 ms |
| Phase circles appear | 200 ms |
| Menus and dropdowns | 140 ms entrance |

### 3.4 Copy
Use the exact strings in the prototype (status lines, flashes, tooltips, aria-labels, menu items, settings hints). They follow these rules:
- sentence case;
- no "please" and no exclamation marks;
- durations from `spokenDuration` ("23 min", "1 h 5 min");
- "·" as the separator.
