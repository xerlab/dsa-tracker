# Icons, fonts and visual assets

## Icons
- **Set:** Fluent System Icons (Microsoft, MIT licence), from npm `@fluentui/svg-icons`, **16 px Regular** at rest. **Filled** variants are used only for completed or active states (Mawaqeet Fluent Foundation rule), for example `checkCircleFilled` and `videoFilled`.
- **Rendering:** a `<span>` with the SVG as a CSS `mask`, so the icon takes `currentColor` (`prototype/src/design-system/icons/Icon.tsx`). Icons are decorative (`aria-hidden`); the button carries the accessible name.
- **Sizes used:** 10–12 px (badges, status line, menus), 14 px (inline buttons, list rows), 16 px (top row, phase circles, settings groups).
- **The registry below is complete.** A few entries come from explored options and may be unused in the final screens; it's fine to drop unused ones in production.

| Registry name | Fluent SVG file |
|---|---|
| `play` | `play_16_filled.svg` |
| `pause` | `pause_16_filled.svg` |
| `stop` | `stop_16_filled.svg` |
| `check12` | `checkmark_12_filled.svg` |
| `check` | `checkmark_16_filled.svg` |
| `checkCircle` | `checkmark_circle_16_regular.svg` |
| `checkCircleFilled` | `checkmark_circle_16_filled.svg` |
| `video` | `video_16_regular.svg` |
| `videoFilled` | `video_16_filled.svg` |
| `chevronLeft` | `chevron_left_16_regular.svg` |
| `chevronRight` | `chevron_right_16_regular.svg` |
| `chevronUp` | `chevron_up_16_regular.svg` |
| `chevronDown` | `chevron_down_16_regular.svg` |
| `chevronDown12` | `chevron_down_12_regular.svg` |
| `settings` | `settings_16_regular.svg` |
| `moon` | `weather_moon_16_regular.svg` |
| `sun` | `weather_sunny_16_regular.svg` |
| `undo` | `arrow_undo_16_regular.svg` |
| `reset` | `arrow_counterclockwise_16_regular.svg` |
| `dismiss` | `dismiss_12_regular.svg` |
| `open` | `open_16_regular.svg` |
| `timer` | `timer_16_regular.svg` |
| `clock` | `clock_16_regular.svg` |
| `defer` | `bookmark_16_regular.svg` |
| `info` | `info_16_regular.svg` |
| `options` | `options_16_regular.svg` |
| `filter` | `filter_16_regular.svg` |
| `history` | `history_16_regular.svg` |
| `blind` | `eye_off_16_regular.svg` |
| `lesson` | `book_open_16_regular.svg` |
| `hint` | `lightbulb_16_regular.svg` |
| `add` | `add_16_regular.svg` |
| `subtract` | `subtract_16_regular.svg` |
| `more` | `more_horizontal_16_regular.svg` |
| `alertOn` | `alert_on_16_filled.svg` |
| `alertOff` | `alert_off_16_regular.svg` |
| `forward` | `arrow_forward_16_regular.svg` |
| `flag` | `flag_16_regular.svg` |
| `flagFilled` | `flag_16_filled.svg` |
| `warning` | `warning_16_regular.svg` |
| `search` | `search_16_regular.svg` |
| `swap` | `arrow_swap_16_regular.svg` |
| `graduation` | `hat_graduation_16_regular.svg` |
| `bulbFilament` | `lightbulb_filament_16_regular.svg` |
| `bookBulb` | `book_open_lightbulb_16_regular.svg` |
| `link` | `link_16_regular.svg` |
| `puzzle` | `puzzle_piece_16_regular.svg` |
| `hourglass` | `hourglass_half_16_regular.svg` |
| `code` | `code_16_regular.svg` |
| `bug` | `bug_16_regular.svg` |
| `problemActions` | `clipboard_task_16_regular.svg` |
| `back` | `arrow_left_16_regular.svg` |
| `habit` | `calendar_clock_16_regular.svg` |
| `trophy` | `trophy_16_regular.svg` |
| `target` | `target_16_regular.svg` |
| `fire` | `fire_16_regular.svg` |
| `trash` | `delete_16_regular.svg` |
| `paint` | `paint_brush_16_regular.svg` |
| `width` | `?.svg` |
| `height` | `?.svg` |
| `background` | `?.svg` |

### Icon meanings (approved usage)
| Where | Icon |
|---|---|
| Problem ring | `play` / `pause` (filled glyphs inside the ring) |
| Accept badge | `check12` |
| Video solution (beside title) | `video` (→ accent colour when used) |
| Knowledge marker (subtitle) | `graduation` (hat) + "Knowledge" |
| Reset (beside clock) | `reset` (counter-clockwise arrow, spins on hover) |
| Countdown / stopwatch toggle | `hourglass` = countdown, `timer` = stopwatch |
| Theme toggle | `moon` (in light) / `sun` (in dark) |
| Settings | `settings` (gear), rightmost in the top row |
| Problem-actions menu | `problemActions` (clipboard-task) |
| Expand / collapse upper area | `chevronUp` / `chevronDown` |
| Problem switcher | `chevronLeft` / `chevronRight` (outlined buttons) |
| Phases (`PHASES` in `v3.tsx`) | Read = `lesson` (open book), Think = `hint` (lightbulb), Code = `code`, Debug = `bug` |
| Session time | `clock` |
| Deferred | `defer` (bookmark) |
| Challenge | `trophy`; new challenge `target`; habit `habit` (calendar-clock); appearance `paint` |
| Problems info popup | `info` |
| Back (Settings) | `back` (arrow-left) |
| Delete challenge | `trash` |
| Settings → Your data (H-18) | `database` |
| Problems block: Revision tab (H-19) | `revision` (Fluent `arrow_repeat_all`) |

## Fonts (bundled locally, no CDN at runtime)
| Font | Package | Use | Licence |
|---|---|---|---|
| IBM Plex Sans Arabic 400/500/600 | `@fontsource/ibm-plex-sans-arabic` | All UI text (`--font-ui`) | SIL OFL 1.1 |
| IBM Plex Sans 300/400 | `@fontsource/ibm-plex-sans` | Latin fallback, digits | SIL OFL 1.1 |
| **Manrope Variable** (wght 200–800) | `@fontsource-variable/manrope` | **The big clock** (weight 200) | SIL OFL 1.1 |

`prototype/package.json` also lists `inter`, `jetbrains-mono`, `outfit`, `roboto-mono`, `space-grotesk` and static `manrope`. These were used only to **compare clock fonts** during review and **are not part of the approved design**. Don't ship them.

## Visual assets
- **Images:** none. Every visual (rings, grids, progress segments, badges) is drawn with CSS and inline SVG in the components.
- **App icon: decided (H-24, replaces the H-15 glyph).** An original binary tree of five equal filled nodes with thin edges (node radius 2.6, edge 1.6 on a 24 grid), in bright blue (`#3B8FE4`, readable on light and dark) on a transparent background. Source: `apps/desktop/src-tauri/icons/app-icon.svg`; every size (PNG, ICO, ICNS, Store tiles) is generated from it with `npx tauri icon src-tauri/icons/app-icon.svg` in `apps/desktop`.
- **Tray icon: decided (H-15; glyph H-24).** The same glyph in one colour: white (`icons/tray/dark.svg`) on a dark taskbar, black (`icons/tray/light.svg`) on a light one. The shell reads the taskbar theme (`SystemUsesLightTheme` on Windows; Linux uses white) and the display scale on every heartbeat and swaps the icon when either changes. PNGs at 16–48 px are generated with the command in each SVG.
- **Tray icons per state [OPEN].** Separate icons for light and dark taskbars and for running, paused and idle states are not designed; the tray shows the app icon in every state.
- **Reference:** `/design-reference/Mawaqeet_Islamic_Desktop_Companion_Redesign_2.zip`, the original Mawaqeet design files (`prototype/Prototype.dc.html`, `DESIGN_SPEC.md`, `Fluent Foundation.dc.html`). Use them for design-system questions only; **don't transfer Mawaqeet business features** (prayers, radio, Hijri, Manhaj).
