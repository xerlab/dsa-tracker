# DSA Tracker — Design System (Stage 1)

Built on **Mawaqeet's** final design (Islamic Desktop Companion handoff). Mawaqeet's own stack recommendation is used too: **React 18 + TypeScript + Vite**, CSS Modules over CSS-variable tokens, ready to sit inside a Tauri 2 tray shell. Tauri runs on both Windows and Linux.

```
npm install
npm run dev      # component gallery at http://localhost:5173
npm run build    # typecheck + static gallery in dist/
```

## Where the system comes from

The Mawaqeet zip contains three design generations. Only the last one is used.

| File | Status | Used for |
|---|---|---|
| `Design System.dc.html` (indigo "Night ink") | Stage 1, superseded | — |
| `Fluent Foundation.dc.html` (neutral Fluent 2) | Stage 2, superseded visually | Interaction rules the final spec relies on: focus ring, target sizes, motion curves, a11y ("never colour alone"), RTL rules |
| `prototype/Prototype.dc.html` + `DESIGN_SPEC.md` ("Sky") | **Final, high-fidelity** | All colours, type, radii, spacing, component anatomy |

In `tokens.css`, every token is tagged with its source:
- **[M]**: copied verbatim from Mawaqeet's final tokens.
- **[MF]**: taken from Mawaqeet's Fluent Foundation stage.
- **[D]**: derived, for a state Mawaqeet never needed. Needs review.
- **[N]**: a DSA-specific alias. Every alias points at an existing Mawaqeet token, so **no new colours were introduced**.

## Carried over from Mawaqeet
- Both themes, including Mawaqeet's later `rose` / `roseBg` tokens (in the prototype, not in DESIGN_SPEC).
- The recording ramp, reversed for use as an activity-intensity scale.
- Ring colours, success colours, and the `live` dot.
- Type: IBM Plex Sans Arabic for UI, IBM Plex Sans 300 for large digits. Both fonts are bundled locally (no CDN at runtime).
- Type scale 11 / 12 / 13 / 14 / 16 / 56. Radii 12 / 10 / 8 / 6 / 3. Spacing steps 2 → 32.
- The 640 px flyout card, the 36 px list row, the 40 px settings row, the segmented control, the 36×20 switch, the stepper, the chips, the 14 px tick, and the 8 px dot.
- The 32 px conic ring button, the 13 px progress cells and their legend, and the taskbar pill.
- Fluent System Icons, drawn as a CSS mask so they take `currentColor`. Regular weight at rest; Filled only for completed or active states.

## Deliberately left out
- The day ring's prayer geometry.
- Scheherazade New: it is used only for Arabic display titles, and this app has none.
- The radio player, the Manhaj ring logic, the after-prayer prompt flow, and Hijri dates.

## New components (built only from Mawaqeet parts)

| Component | Built from | Notes |
|---|---|---|
| `TimerRing` | Day-ring track + stroke | The Start / Pause / Resume control lives inside the circle. Hovering swaps the time for the action glyph. States: ready, starting, running (stopwatch or countdown), paused, overtime, accepted, lesson. |
| `TimeDisplay` | Mawaqeet countdown typography | For expanded views. |
| `ProblemTitle` | Row typography | Title opens the problem link without starting the timer. Subtitle: level · difficulty · topic · judge. Handles blind mode and rows with no topic data. |
| `ProblemActions` | IconButton | Previous · Accepted (ok tone) · Video (disabled when the sheet has none) · Next. |
| `AttemptStatus` + `SessionTimer` | Mawaqeet footer row | 10 status kinds. Each pairs an icon or shape with its colour. |
| `ActionsCard` | All of the above | The §13.2 two-row structure. |
| `Tag` / `RoleTag` | Chip + pill radius | Turns the sheet's row colours into labelled attributes. |
| `ActivityGrid` | Mawaqeet progress band | Calendar time, intensity ramp. |
| `CurriculumGrid` | Same 13 px cell | Problem space. Each state has its own **shape**: solid, outlined, dashed, half-filled, ringed. |
| `LevelRing` | RingButton geometry | Accepted arc in acc, accepted-with-help arc in ramp-2, ok colour when the level is complete, live dot on the current level. |

## Decisions for your review
1. **`--pressed` = `line2`.** Mawaqeet only defines hover. `line2` reads as one step past hover in both themes.
2. **Attention = Mawaqeet `rose`.** Used for overtime and unaccepted verdicts. There is no alarm red; this keeps "calm technology" intact.
3. **Tracking dot = Mawaqeet `live`.** This is the radio's "on air" dot, repurposed to mean "time is being recorded".
4. **The sheet's pastel row colours are not copied.** Their meaning is shown as outline tags instead (Knowledge / Knowledge+ / Easier). The labels come from the author's legend in the Info tab.
5. **Overtime keeps the attempt going.** The ring turns rose and shows `+m:ss`. Ending the attempt is always an explicit choice. The countdown setting hint suggests 2 h as the default, the sheet's own limit.
6. **Small timers (< 64 px) show `1h05` past the hour** instead of an ambiguous `1:05`. The exact time stays in the accessible label.
7. **Lesson items** (the ~78 "Watch –" videos between problem sets) get their own timer and status state.

## Not covered yet (next stages)
App structure, the tray layers, state machines, the persistence model, and the Tauri shell. RTL is supported structurally (logical properties, digits isolated as LTR) but has not been tested, because DSA Tracker has no Arabic UI requirement yet.
