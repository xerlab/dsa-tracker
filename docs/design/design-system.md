# Design system: foundations

**Source of truth, in order:**
1. `prototype/src/design-system/tokens/tokens.css` (the token values).
2. `prototype/src/design-system/tokens/base.css` (global rules: focus and scrollbars).
3. The component CSS modules.
4. This document.

`tokens.json` in this folder is generated from the CSS for tooling. Regenerate it if the CSS changes.

The system is **Mawaqeet's final "Sky" design system** (inside `/design-reference/Mawaqeet_Islamic_Desktop_Companion_Redesign_2.zip`: `design_handoff_islamic_companion/prototype/Prototype.dc.html` + `design_handoff_islamic_companion/DESIGN_SPEC.md`), extended only where DSA Tracker needed states Mawaqeet never had. Every token carries a provenance tag:

| Tag | Meaning |
|---|---|
| [M] | Copied verbatim from Mawaqeet final tokens |
| [MF] | From Mawaqeet's Fluent Foundation stage (focus, target sizes, a11y, motion) |
| [D] | Derived from Mawaqeet tokens for a new state. Review before treating it as final. |
| [N] | DSA semantic alias pointing at an existing token |
| [N-new] | A new value introduced for DSA Tracker. Review before treating it as final. |

> `prototype/DESIGN_SYSTEM.stage1.md` is the **stage-1** write-up. Some of it is superseded (overtime "+m:ss", the lesson card item, the ActionsCard layout). This document and `decision-log.md` describe the current state.

---

## 1. Colour

Themes are switched with `data-theme="light" | "dark"` on the root element. Every component reads CSS variables; no colour is hard-coded in components except the Problems palettes (§1.5) and the scrollbar mix.

### 1.1 Surfaces and text [M]

| Token | Light | Dark | Use |
|---|---|---|---|
| `--canvas` | #d9dee6 | #0a0d12 | Desktop or page behind the flyout (prototype page only) |
| `--card` | #ffffff | #171c25 | Flyout, popovers, menus |
| `--line` | #e1e1ec | #29303c | Borders, card dividers |
| `--line2` | #eef0f5 | #232a36 | Weak dividers (settings rows, column separators) |
| `--fg1` | #1a1b28 | #eceff4 | Primary text |
| `--fg2` | #54566c | #a3abb8 | Secondary text; clock ink ("softer ink") |
| `--fg3` | #6c6e85 | #858e9c | Tertiary or meta text, resting icons |
| `--faint` | #9aa0b4 | #5b6474 | Disabled and faint text |
| `--hover` | #f3f3fa | #1f2530 | Hover and selected background |
| `--sub` | #f6f7fa | #1c222d | Inset panels |
| `--seg` | #ffffff | #2a3241 | Selected segment |
| `--track` | #e6e9ef | #262e3b | Ring tracks |
| `--btn-border` | #c9ccda | #3a4352 | Outlined button and field borders (drawn as an inset shadow) |
| `--shadow` | 0 16px 48px rgba(20,30,50,.16) | 0 16px 48px rgba(0,0,0,.45) | Flyout, popovers, menus |
| `--seg-shadow` | 0 1px 2px rgba(0,0,0,.08) | 0 1px 2px rgba(0,0,0,.3) | Selected segment |

### 1.2 Accent and status [M]

| Token | Light | Dark | Meaning |
|---|---|---|---|
| `--acc` | #1F5FA8 | #8CC4FF | **Sky**. It means "now / active": the running ring, the current-problem ring, links, selection. Inside the Problems block it's overridden by the Problems colour. |
| `--acc-bg` / `--on-acc` | #e5f0fc / #fff | #16304d / #0c1a2b | Tinted background / text on the accent |
| `--ok-fg` / `--ok-bg` / `--ok-on` | #107c41 / #e3f3ea / #fff | #6ccb8f / #163626 / #0b1f14 | Accepted, done, "On track" |
| `--rose` / `--rose-bg` | #b4466e / #fbeaf1 | #f2a7c3 / #3a1f2c | Attention: overtime, unaccepted verdict, "Behind". **There is no alarm red** (calm technology). |
| `--live` | #d0505e | #f2919b | The "tracking is on" dot (Mawaqeet's radio on-air dot) |

### 1.3 Intensity ramp [M] (History grid; empty → most)

| Step | Light | Dark |
|---|---|---|
| `--ramp-0` (none) | #e6e9ef | #262e3b |
| `--ramp-1` | #c9def5 | #24476e |
| `--ramp-2` | #8db9e8 | #3c6fa3 |
| `--ramp-3` | #4d8bcf | #5e9bd8 |
| `--ramp-4` | #1f5fa8 | #8cc4ff |

### 1.4 Solving-phase colours [N-new] (review)

| Phase | Light | Dark | Note |
|---|---|---|---|
| Read `--phase-read` | #1f5fa8 | #8cc4ff | = acc |
| Think `--phase-think` | #b7791f | #f0c060 | **Amber: the first hue outside Mawaqeet** |
| Code `--phase-code` | #107c41 | #6ccb8f | = ok |
| Debug `--phase-debug` | #b4466e | #f2a7c3 | = rose |

### 1.5 Problems block palettes [N-new] (user setting; default **Teal**)

Inside the Problems block (and Settings, so challenges match), `--ramp-1..4` and `--acc` are overridden. `--ramp-0` (empty) stays neutral.

| Palette | Light ramp-1 → ramp-4 (= acc) | Dark ramp-1 → ramp-4 (= acc) |
|---|---|---|
| **Teal (default)** | #c6e8e4 · #85cbc3 · #3f9e94 · **#12706a** | #17423f · #276e68 · #46a39a · **#7fd3c9** |
| Green | #cdebd9 · #8fd1a9 · #4aa974 · #107c41 | #1d4430 · #2f7350 · #4ea56f · #6ccb8f |
| Indigo | #dcdbf6 · #aba8e7 · #716ccc · #4a43a9 | #2c2a55 · #48448c · #7671c9 · #aaa6f3 |
| Amber | #f6e3bd · #e9c07a · #cf9a3e · #a8690f | #43331a · #7a5a24 · #b58937 · #f0c060 |
| Sky | = base ramp (§1.3) | = base ramp |

The **status mapping** in the Problems grid is Not started = ramp-0, Deferred = ramp-1, With help = ramp-2, Accepted = ramp-4.

### 1.6 Semantic aliases [N]

`--state-active` = acc · `--state-recording` = live · `--state-accepted-fg/bg` = ok · `--state-attention(-bg)` = rose · `--state-idle` = fg3 · `--pressed` = line2 [D] · `--focus` = fg1 [MF] · `--focus-inner` = card [MF] · `--disabled-fg` = faint [D].

---

## 2. Typography

| Role | Font | Size / line-height | Weight | Notes |
|---|---|---|---|---|
| UI text | IBM Plex Sans Arabic → IBM Plex Sans → system-ui | 14 / 22 (body) | 400 | `--font-ui` [M] |
| Body small | same | 13 / 20 | 400 | Settings rows, topic rows (13 px) |
| Small / meta | same | 12 / 16 | 400 | Status line, legends, **info lines**, summaries |
| Caption | same | 11 / 16 | 400 | Tooltip sub-lines, month labels (10 px in grids) |
| Problem title | same | **16 / 22** | **500** | [APPROVED] |
| View title | same | 16 / 22 | 500–600 | "Settings" |
| **Big clock** | **Manrope Variable** | **56 px** | **200**, ink `--fg2` | [APPROVED]. Tabular numbers; hundredths smaller and dimmer on the same baseline. |
| Large digits (other) | IBM Plex Sans 300 | — | 300 | `--font-digits` [M] |

Weights in use are 400, 500 and 600 (UI) and 200 (clock). Numbers use `font-variant-numeric: tabular-nums` wherever they change.

**Rule:** the info and summary lines (the Problems hover line, the History summary) use the **same type as the legend**: 12 / 16, `--fg3`, weight 400, with no bold numbers [APPROVED].

## 3. Spacing, sizes and layout

| Token | Value |
|---|---|
| Spacing steps [M] | 2 · 4 · 6 · 8 · 10 · 12 · 14 · 16 · 20 · 28 · 32 px |
| `--flyout-width` [M] | **640 px**. Padding 6 / 28 / 14 (top / sides / bottom), so the content width is **584 px**. |
| Grid cell | **14 px** square, **2 px** gap, radius 3 (one style across the app) [APPROVED] |
| Top row | 36 px tall, 8 px below it [APPROVED] |
| Settings row | 40 px min [M] |
| List row | 36 px [M]; topic rows 26 px; challenge list rows 32 px |
| Controls | 28 px (segmented items 24 px inside a 2 px padded track; outlined buttons 26–28 px) |
| Targets | at least 24 px [MF]; default 32 px |
| Right/side columns | History day stats **124 px**; Problems topics sidebar **232 px**; Settings challenge list **196 px** |

## 4. Borders, radii and elevation

| Token | Value | Use |
|---|---|---|
| `--radius-card` / `--radius-popover` | 12 | Flyout, popovers |
| `--radius-inner-card` | 10 | Menus, dropdowns, challenge cards |
| `--radius-row` | 8 | Rows, segmented track |
| `--radius-icon-btn` | 6 | Icon buttons, fields, chips (squared) |
| `--radius-cell` | 3 | Grid boxes |
| `--radius-pill` | 16 | Pill chips |
| Borders | 1 px `--line`; outlined controls use `box-shadow: inset 0 0 0 1px var(--btn-border)` (no layout shift) | |
| Elevation | The flyout, menus and popovers use `--shadow`. Nothing else casts a shadow. | |

## 5. Motion [M]/[MF]

| Token | Value | Use |
|---|---|---|
| `--dur-fast` | 100 ms | hover and press colour |
| `--dur-base` | 150 ms | opacity, stroke |
| `--dur-fill` | 300 ms | ring fill |
| `--dur-expand` | 200 ms | band expand (upper area uses 260 ms `cubic-bezier(.2,.8,.2,1)`) |
| `--dur-flash` | 900 ms | check flash |
| `--ease-out` | cubic-bezier(.1,.9,.2,1) | default |
| Problem change | Sequential slide out, then in. **No crossfade.** | [APPROVED] |
| Accept → next | ~650 ms beat, then slide | [APPROVED] |
| Reduced motion | Every duration is reduced to about 100 ms; the accept beat is 0 ms; menu entrance animations are off. | [MF] |

No decorative animation, no flashing (concept §14).

## 6. Focus, accessibility and states [MF]

- **Focus**: keyboard only (`:focus-visible`), `box-shadow: 0 0 0 1px var(--focus-inner), 0 0 0 3px var(--focus)`.
- **Never colour alone**: each state pairs colour with an icon, text or shape (status dots plus words; ✓ badge; rose plus the "past target" text).
- **States** for interactive elements: rest → hover (`--hover` bg and/or `--fg1` text) → pressed (`--pressed`, or scale .94 for phase circles) → selected (`aria-pressed`/`aria-checked`; `--hover` bg plus weight 500, or a coloured inset ring) → disabled (`--faint` text, no hover; avoid where possible).
- Every icon-only button has an `aria-label`. The prototype's labels are the reference wording.

## 7. Scrollbars [APPROVED]

The scrollbar is **3 px** with no track and a radius of 1.5. The thumb uses the block's identity colour: `color-mix(--acc 35%)` at rest, 60% while the scrolling list is hovered, and 100% while the thumb itself is hovered. Implemented with `::-webkit-scrollbar` (Chromium/WebKit); Firefox falls back to `scrollbar-width: thin` plus `scrollbar-color`. Topic lists also fade out over their last 18 px while more content is below. **Exceptions: the TimeSelect columns and the Problems topics sidebar show no scrollbar at all** (they still scroll by wheel, touch and keyboard) [APPROVED].

## 8. Themes

Both themes are first-class and every screen exists in both (see `/screenshots/light` and `/screenshots/dark`). The theme is chosen in the top row (☾/☀) or Settings → Appearance and persists. **[OPEN]**: whether to follow the OS theme by default.

## 9. Iconography, fonts and assets

See `icons-fonts-assets.md`.
