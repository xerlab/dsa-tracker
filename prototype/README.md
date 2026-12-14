# DSA Tracker prototype (reference only, v2)

This is the interactive React prototype used in design review. It's the **visual and behavioural reference** for the production app. **It is not production code.** See `/CLAUDE.md` §3 and `/docs/technical/prototype-gaps.md`.

## Run it
```bash
cd prototype
npm ci            # Node 18+; installs exact versions from package-lock.json
npm run dev       # http://localhost:5173/explore.html  ← the approved tray prototype
                  # http://localhost:5173/             ← stage-1 component gallery (partly superseded)
npm run build     # typecheck + static build into dist/
```
To use the prebuilt copy without installing, serve it from a local web server (ES modules don't load from `file://`):
```bash
python3 -m http.server -d prebuilt 4173          # then open http://localhost:4173/explore.html
```
URL options (test conveniences, PROTOTYPE-ONLY): `?theme=dark`, `?problems=topic`, `?problems=learn`, `?settings`.

## Map
| Path | What |
|---|---|
| `src/design-system/tokens/tokens.css`, `base.css`, `tokens.ts` | Design tokens and global rules (3 px identity scrollbars). **Port these.** |
| `src/design-system/icons/Icon.tsx` | Fluent icon registry (CSS mask), including `byTopic`, `byLevel`, `practicing` and `bookBulb` |
| `src/design-system/primitives/*` | Controls: IconButton, Button, SegmentedControl, Switch, Stepper, **Select**, **TimeSelect**, …; surfaces: Flyout, SettingRow, … |
| `src/design-system/domain/*` | TimerRing, TimeReadout, ProblemTitle, Tag, formatting (stage-1 extras marked in `components.md`) |
| `src/explore/Explore.tsx` | The prototype page, the **approved variant values**, and the test harness |
| `src/explore/v3.tsx` + `v3.module.css` | **Actions Card** (`CardV3`) |
| `src/explore/parts.tsx` + `explore.module.css` | Status line, watch-first line, problem-actions menu, clock info |
| `src/explore/Problems.tsx` + `problems.module.css` | **Problems block**: Learning (subtopic path) and Practicing (By topic / By level), IconSwitch, sidebar, grid |
| `src/explore/History.tsx` + `history.module.css` | **History block** (year view only) |
| `src/explore/Settings.tsx` + `settings.module.css` | **Settings** |
| `src/explore/useAttemptSim.ts` | Interaction rules, simulated (not the production state machine) |
| `src/explore/options.tsx`, `src/gallery/*` | Explorations and the stage-1 gallery. **Not approved.** |
| `src/data/problems.ts` | The real sheet rows, compact and generated (incl. subtopic tags) |
| `src/data/history.ts`, `src/data/sample.ts` | **Mock** history and sample previews |
| `scripts/extract_sheet.py`, `data/problems.raw.json` | Sheet extraction used by the prototype |
| `DESIGN_SYSTEM.stage1.md` | Stage-1 design-system notes (partly superseded by `/docs/design`) |
| `prebuilt/` | Static build of the current prototype |
