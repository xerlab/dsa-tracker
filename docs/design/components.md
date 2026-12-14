# Component library

There are two layers:
- **A. Design-system components**: `prototype/src/design-system/`, reusable and token-driven.
- **B. Product components**: `prototype/src/explore/`, the approved screens built from A.

A third group, **C**, covers components that exist in the prototype but aren't part of the approved screens. Don't port them unless they're needed.

The prototype code is the **visual and behavioural reference**, not production code (see `CLAUDE.md`). Rebuild these components in the production app with the same anatomy, tokens, sizes and states, and check each one against the screenshots.

Legend: ✅ used in the approved screens · 🧪 stage-1 gallery or exploration only.

---

## A. Design-system components

### A.1 Primitives (`primitives/controls.tsx`)

| Component | Used | Anatomy and variants | States |
|---|---|---|---|
| **IconButton** | ✅ | Square or round, size 22–32 (default 28), 16 px icon; `tone` acc or ok; `outline`; `on` (toggled) | rest (fg3), hover (`--hover` bg, fg1), pressed, `on`/aria-pressed (accent), disabled (faint), focus-visible ring |
| **Button** | ✅ | `variant` subtle / primary…, optional leading icon | rest, hover, pressed, disabled, focus |
| **SegmentedControl** | ✅ | Track `--hover`, radius 8, 2 px padding; items 24 px tall, 12 px text; the selected item has `--seg` bg + `--seg-shadow`, weight 500; `role=radiogroup` | rest, hover (fg1), selected, focus |
| **Switch** | ✅ | 36 × 20 track, knob [M]; `role=switch` | off, on (accent track), hover, disabled, focus |
| **Stepper** | ✅ | – value + ; 26 px bordered buttons, formatted value (for example "1 h 30 min") | rest, hover, min/max reached (button disabled) |
| **Chip** | 🧪 | Pill 32 / 24 px; tone acc, ok or attention | rest, hover, selected |
| **Tick** | 🧪 | 14 px completion circle: todo, done, next, optional | — |
| **Dot** | ✅ | 8 px; `solid` / `pending` / `outline`; `pulse` (tracking) | static, pulsing (reduced-motion: static) |
| **ExpandToggle** | 🧪 | Text + chevron | collapsed, expanded |
| **Select** [N-new] | ✅ | Trigger 28 px with an inset 1 px `--btn-border`, value text 13 px, chevron-down 12 (rotates when open). Menu: `--card`, 1 px `--line`, radius 10, `--shadow`, 4 px padding, items 30 px with a ✓ slot (14 px), label, and muted meta on the right ("11 left"); max-height 232 + thin scroll; `role=listbox` | trigger rest, hover, open (1.5 px accent ring); item active (hover or keyboard, `--hover`), selected (✓ in accent, weight 500), disabled (faint). Keys ↑ ↓ Enter Space Esc; outside click closes |
| **TimeSelect** [N-new] | ✅ | Trigger like Select with a leading clock icon and "8:00 PM". Popover with 3 columns, hour 1–12 · minute (step 5) · AM/PM, 52 px wide, separated by `--line2`; items 28 px; **columns scroll with no visible scrollbar** | item hover; selected = **filled accent with `--card` text**; it scrolls the selection into view on open; Esc or outside click closes |

### A.2 Surfaces (`primitives/surfaces.tsx`)

| Component | Used | Notes |
|---|---|---|
| **Flyout** | ✅ | 640 px, `--card`, 1 px `--line`, radius 12, `--shadow`, padding 6/28/14. This is the tray window's content surface. |
| Popover | 🧪 | radius 12, padding 16/18 |
| Inset | 🧪 | `--sub` panel, radius 10 |
| Divider | ✅ | 1 px `--line`; `weak` = `--line2`; `bleed` extends to the flyout edges |
| SectionCaption | 🧪 | |
| ListRow | 🧪 | 36 px row [M] |
| **SettingRow** | ✅ | Min 40 px, label + optional hint (11/16 fg3) left, control right, bottom border `--line2` (none on the last row) |
| Tooltip | 🧪 | The approved screens use native `title` tooltips **except** the session ring tooltip (custom, see B.1) |
| RingButton | 🧪 | 32 px conic ring [M] |
| **TaskbarMock** | ✅ (prototype only) | Mocks the OS taskbar pill. In production it's replaced by real tray tooltip or icon behaviour. |

### A.3 Domain (`domain/`)

| Component | Used | Notes |
|---|---|---|
| **TimerRing** | ✅ | `display="icon"` in the approved card: 40 px ring showing **icons only**. States: `ready` (▶, track only), `starting`, `running` (❚❚, progress arc in accent), `paused` (▶), `overtime` (rose arc), `accepted`, `lesson`. In countdown mode the arc shows the share of the target used. Accessible label per state, for example "Start problem — opens it in your browser and starts the timer". |
| **TimeReadout** | ✅ | Big-clock digits; colour from `--clock-ink`; tones default, muted, attention (rose) and ok (green). |
| `formatDuration` / `spokenDuration` | ✅ | "29:58", "1:05:03" / "23 min", "1 h 5 min". Reuse the exact formats. |
| **ProblemTitle** | ✅ | Title (16/500) + subtitle "category · CF rating · judge · level", difficulty in the tooltip; `badges` (for example the "helped" tag); blind mode hides the category ("topic hidden"); knowledge marker inline. |
| **Tag** | ✅ | Small label tags: neutral, acc ("helped"), ok, attention, outline ("Easier") |
| SessionTimer | ✅ | ⏱ icon + H:MM:SS in fg3, tabular numbers |
| ActionsCard, ProblemActions, AttemptStatus, StatusRow, RoleTag | 🧪 | **Stage-1 card, superseded** by `CardV3` (B.1) |
| ActivityGrid / ActivityLegend / CurriculumGrid / CurriculumLegend / LevelRing / ProgressBar / Legend | 🧪 | Stage-1 grid and level components, superseded by the Problems and History panels (B.3, B.4). The **14 px cell spec in B.3/B.4 wins** over the stage-1 13 px cell. |

---

## B. Product components (approved screens)

### B.1 Actions Card: `explore/v3.tsx` (`CardV3`), `explore/parts.tsx`

| Part | Spec | States and variants |
|---|---|---|
| **Top row** | 36 px tall, 8 px gap below, right-aligned: [problem-actions menu][countdown/stopwatch][theme][settings]; a centred expand chevron (40 × 22). The buttons are 28 px icon buttons in fg3. | chevron up (collapsed) / down (expanded); mode toggle disabled after accept (opacity .4, tooltip "Timer mode (locked after acceptance)"); theme glyph swaps with a small animation |
| **RingWithBadge** | 40 px TimerRing; **✓ badge** 20 px at bottom-right (-5 px offset), `--card` bg with a 2 px card halo | badge rest (fg3 check), hover (ok-bg, ok ring), accepted (solid ok, `--ok-on` check). Accepted ring = 3 px ok ring with an ok-bg fill. |
| **Title block** | `ProblemTitle` + inline **video icon** button (24 px) after the title; inline **knowledge marker** (graduation cap + "Knowledge") in the subtitle; "helped" tag when assisted | video rest, hover, used (accent colour); no video → not rendered |
| **Clock** | Right side of the title row; **Manrope 200, 56 px**, ink `--fg2`; **hundredths** part small and dim on the same baseline, per-frame while running | muted (ready, paused, deferred), default (running), attention (overtime or paused in overtime), ok (accepted). Countdown shows time left (or the overage, with no sign); stopwatch shows elapsed. |
| **Reset ↺** | 28 px round button left of the digits, aligned to their **baseline**; the icon spins on hover | hidden (space kept so the clock never shifts) when untouched or accepted |
| **Problem swap** | Content slides out, then the new content slides in, on index change | reduced-motion: instant |
| **Bottom bar** | Top border `--line`, 10 px padding-top, min 39 px; **grid of 3 zones** `1fr auto 1fr`; 12/16 fg3 text | — |
| **Status line** (left) | Leading dot or icon (coloured) + text in **regular weight and colour**; a flash (event + **Undo** link) takes priority for 6 s | Ready ("Ready · target 30 min" / "(sheet pace)" / "stopwatch"), Tracking started · opening ‹judge›… (live dot), Solving (pulsing live dot) / attempt N, past target (rose pulsing dot), verdict (rose dot, "‹verdict› · still solving"), Paused (pause icon), Deferred (bookmark), Accepted (✓ ok, "· with help"). Flash tones: neutral, acc, ok, attention. |
| **Watch-first line** (left, replaces the status) | `WatchedCircle` (camera in a 20 px circle, light tone; hover → ✓; with several videos a segmented progress ring) + the short video title as a link | circle rest, hover (✓ with animation), done |
| **Phase circles** (centre) | 4 circles, **28 px with 16 px icons**, 6 px gap; grey at rest; `role=radiogroup` | hover → phase colour + 1.5 px ring at 60%; selected → phase colour, 14% tint bg, 1.5 px ring; active → scale .94. Shown only during an attempt (fade/slide in 200 ms). |
| **Switcher** (right) | Two **outlined** 26 px buttons ‹ ›, 6 px gap, no text, no dots | disabled (faint, `--line` ring); **next highlighted** (1.5 px accent ring) after accept when a next problem exists; next's label explains "defers this one, time is kept" during an attempt |
| **Session time** | `SessionTimer` after a 3 px dot separator | — |
| **Session ring** | Small ring with no text; a custom tooltip on hover or focus: "**N of M accepted** / K to go for today's target / T practised this session" | progress arc in accent; complete → ok |
| **Problem-actions menu** | 264 px menu, radius 12, items 13/18 with an optional 11 px hint line; a danger item in rose | items shown per state (see PRD FR-20); Esc or outside click closes |

### B.2 Upper area container: `v3.tsx` (`upper` prop)
The grid-rows 0fr → 1fr transition takes 260 ms. Below it a full-bleed 1 px `--line` separator sits above the card. Inside: Problems, a 1 px `--line2` divider, then History.

### B.3 Problems block: `explore/Problems.tsx`, `problems.module.css`

| Part | Spec | States |
|---|---|---|
| **Header** | Left: Practicing · By level: `SegmentedControl` A…D3 + **head stat** (16 px ring + "28 of 162"); By topic: head stat "Graph · C1 3 of 14 · 1 deferred"; Learning: ring + "Graph 11 of 84 subtopics started · 4 covered". Right: **IconSwitch** pairs (see below). | the head stat grows on level hover ("Level B 172 of 177 · 23 with help · …") |
| **IconSwitch** [N-new] | Track `--hover`, radius 8, 2 px padding; buttons **28 × 24**, 16 px Fluent icon, `role=radio`, `aria-label` + tooltip. Selected: `--seg` bg + `--seg-shadow`, fg1. Pairs: **Learning (`bookBulb`) / Practicing (`practicing` dumbbell)** at the far right; **By topic (`byTopic` tag) / By level (`byLevel` ascending bars)** to its left, **only under Practicing**; 6 px between pairs | rest fg3, hover fg1, selected, focus ring |
| **Topics sidebar** | **232 px**, right border `--line2`, 14 px padding-end; rows **30 px, 13 px text**: name (ellipsis) · `done/total` (fg3, tabular) · **14 px ring** (2 px stroke; track ramp-1, fill acc; full → ok). **No visible scrollbar**; a bottom fade (18 px) until the end; By-level list height 178 px (shows half of the next row), By-topic and Learning 222 px. In Learning the count is started/total **subtopics**. | row hover (`--hover`), selected (`--hover` + 500), Untagged muted (fg3) |
| **Level picker** (Practicing · By topic) | Above the grid: All, A … D3 text buttons, 24 px | hover, selected, disabled (no problems in that topic; tooltip) |
| **Grid** | 14 px cells, 2 px gap, **12 rows**, filled column by column (`grid-auto-flow: column`); more rows when there would be over 20 columns; 3/4 px padding for hover rings | cell colours by status (ramp-0/1/2/4); current problem = inset 1.5 px accent ring; hover ring; selected ring; dimmed (opacity .22) when filtered out |
| **Bottom row** | Left: **challenge button**; right: optional **filter chip** + **ⓘ** (28 px round) | — |
| **Challenge button** | 28 px, inset 1 px `--btn-border`, 12 px text, trophy icon in acc, "Start challenge · **scope**" | **hover or press: fills with `--acc`, no border, `--card` text and icon**; press darkens (brightness .92); disabled "All done here" (ok text, no border) |
| **ⓘ popup** | 236 px, opens **upward** from ⓘ, radius 10, `--shadow`; head "Box colours / Click one to show only it"; 4 rows (key, name, count); foot "Ring: the problem open in the card" | row hover, selected (filter on); Esc or outside click closes |
| **Filter chip** | 24 px pill, `--hover` bg, key + name + ✕ | click clears the filter |
| **Hover line** | Replaces the bottom row while hovering a box: name · topic/level · judge · status · time, 12/16 fg3 | — |

### B.3b Learning path: `explore/Problems.tsx` (`area === 'learn'`)

| Part | Spec | States |
|---|---|---|
| **Column** | Takes **all remaining width** right of the sidebar (`flex: 1`). Caption "In the order the sheet teaches them" (12/16 fg3, 24 px). | — |
| **Path list** | `<ol>`, max-height 206 px, scrolls (3 px identity scrollbar) with an 18 px bottom fade until the end; 180 ms fade-in on topic change | — |
| **Row** | 24 px, radius 6, 13 px: **level of first appearance** (22 px column, 11 px fg3) · **SubRing** 14 px · name (ellipsis) · `done/total` (12 px fg3, once started) **or** the **Next up** badge (11/16, 500, `--acc` bg, `--card` text, radius 8) | hover `--hover`; not-yet rows fg2; next-up row 500 weight; tooltip "‹name› · d of n solved · first in L" |
| **SubRing** | 14 px; not yet = track only; learning = arc d/n in acc; covered = filled acc + white ✓ | — |
| **"+N smaller subtopics"** | Text button 24 px, 12 px fg3; toggles to "Show main subtopics only" | hover |
| **Key** | Bottom right: three SubRings with "Not yet · Learning · Covered" (legend type) | — |

### B.4 History block: `explore/History.tsx`, `history.module.css`

| Part | Spec | States |
|---|---|---|
| **Header** | **Period label** "Jul – Dec 2026" (13 px, fg1, 500) · grow · **Solved / Time** text toggle · **outlined ‹ ›** (26 px). **No Week/Month/Year control** (year view only). | pager disabled at the current half-year and (prototype) before Jan–Jun of this year |
| **Grid** | 14 px cells, 2 px gap; weeks = columns, 7 rows Sat→Fri; month labels 10 px above; **no weekday labels** | intensity `data-l` 0–4; future = outlined `--line2`; today = 1.5 px accent inset; hover ring; selected = 2.5 px fg1 ring |
| **Day stats column** | Fixed **124 px**, left border `--line2`, 14 px padding; head "Today · 7 Dec" / "Wed 2 Dec" (13/18, 600); stat list rows: Solved, Time, Avg each, With help, Deferred | rest day: "Rest day" / "Nothing yet today" / "Not yet" (future) |
| **Below row** | Summary "N accepted · T practised · D active days" (**12/16 fg3, legend type**), grow, legend "Less ▢▢▢▢▢ More" (12 px keys) | — |

Intensity thresholds: **Solved**: 0 = none (1 if any minutes), 1 → l2, 2 → l3, ≥3 → l4. **Time**: 0 → l0, ≤30 min → l1, ≤60 → l2, ≤120 → l3, more → l4.

### B.5 Settings: `explore/Settings.tsx`, `settings.module.css`

| Part | Spec | States |
|---|---|---|
| **Header** | ← back (32 px), "Settings" 16/22 500 | — |
| **Tabs** | `SegmentedControl`: Daily habit · Session · Challenges · Appearance | tab content fades in (180 ms) |
| **Group** | Head row 28 px: 16 px icon in fg3 + 13 px 500 title + an optional right aside (for example a Switch) | group dimmed (.4, no pointer) when the habit is off |
| **Day toggles** | 30 × 28 buttons "Sa Su Mo Tu We Th Fr", inset 1 px | on: ramp-1 bg + accent ring + 500 |
| **Challenge list** | 196 px column, right border `--line2`; rows 32 px: 14 px ring · name (ellipsis) · % (fg3) · 6 px **rose dot when behind**; last row "+ New challenge" (fg3) | hover, current (`--hover` + 500) |
| **Challenge detail** | 44 px ring with % · title 14/500 · **pace badge** (On track / Ahead by N in ok, Behind by N in rose, Done) · 2 sub-lines · 🗑 · a 2×2 stats grid (Today, Daily target, Sessions, Time) · "Last 14 days" boxes (14 px, ramp by solved count; before the start = outlined; today = accent ring) | trash hover = rose |
| **New challenge form** | Stacked fields (label 12 px fg3 above the control): Goal (Segmented), Level (Select, "N left"), Topic (Select, "N left", disabled when "none"), Finish within (Segmented + "Due ‹date›"), **preview** panel (`--hover` bg, radius 8, 13/19), actions: Cancel (ghost) + **Start challenge** (filled `--acc`, `--card` text, 500) | Start disabled when the scope is empty or complete |
| **Appearance swatches** | 28 px round buttons with an 18 px colour dot | selected = 1.5 px fg1 ring; hover = 1 px ring |

---

## C. Present in the prototype but not approved (don't port)
- `explore/options.tsx`: alternative card layouts from early exploration.
- `History.tsx` `Radar`, `SkillsRadar`, `DayDetail`, and the info styles `tiles`/`list`/`timeline`: explored and rejected or unused (only `stack` is approved).
- `v3.tsx` alternatives selected by props (`ClockPlace 'column'`, `NavStyle` ≠ `outlined`, `SubSecond` ≠ `hundredths`, `ClockWeight` ≠ `200soft`, `TitleSize` ≠ `16m`, `KnowTag` ≠ `inline`, `PhaseUI` ≠ `bar`, `PhaseSize` ≠ `28`, `PhaseCycle`, `PhaseMenu`, radar). **The approved values are fixed in `Explore.tsx`** (`place='right'`, `nav='outlined'`, `sub='hundredths'`, `weight='200soft'`, `knowTag='inline'`, `titleSize='16m'`, `phaseUI='bar'`, `phaseSize='28'`, `info='stack'`, `watch='short'`). Build **only** the approved variant.
- The `src/gallery` stage-1 component gallery (`index.html`).
