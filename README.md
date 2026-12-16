# DSA Tracker: design-to-development handoff package (v2)

<p align="center">
  <img src="screenshots/dark/01-tray-expanded-default.png" alt="DSA Tracker flyout in the dark theme: Problems by level and topic, the History year view, and the Actions Card with the timer" width="480">
</p>

This package holds everything needed to build the **production** DSA Tracker desktop app (a Windows and Linux system-tray app, Ubuntu first, extensible to macOS, distributed through the Microsoft Store as MSIX) from the approved design and prototype. It also contains the plan, tracking and rules that let Claude Code develop it **end to end, phase by phase**.

## Start in 3 steps
1. Unzip this package into an empty folder. That folder becomes the project root.
2. Open **Claude Code** in that folder.
3. Say: **"Read STARTER_PROMPT.md and follow it."**
   In later sessions, say: **"Continue — follow STARTER_PROMPT.md (resume protocol)."** You can also use `/continue`.

Claude then works through phases 0 to 10 on its own. You only need to act when it writes a question in **`docs/progress/QUESTIONS.md`**: answer under "Answer" and tell it to continue. Check progress any time with **`/status`** or by opening **`docs/progress/STATUS.md`**.

## What you'll be asked for (expected escalations)
- **Phase 0:** permission to create a GitHub repository and push, for CI on Windows and Ubuntu.
- **Phases 5 and 10:** checks on real hardware (Windows 11, Ubuntu GNOME Wayland and X11, KDE) that Claude can't do itself. It gives you exact steps.
- **Phase 8:** what the daily habit does at its start time, and which notifications ship (OQ-25, OQ-26).
- **Phase 10:** the release identity (app name, bundle ID, publisher), the code-signing certificate, the Microsoft Partner Center account, and the app, tray and Store icons, which haven't been designed yet.
- **Any time:** data conflicts in the sheet, scope changes, and the open questions listed in `STARTER_PROMPT.md` §5.

## Package structure
```
dsa-tracker-handoff/
├── STARTER_PROMPT.md              ← the prompt Claude Code follows (autonomy rules, loop, definition of done)
├── CLAUDE.md                      ← project instructions: sources of truth, constraints, fidelity, testing, phases
├── README.md                      ← this file
├── .claude/commands/              ← slash commands: /status /continue /phase-check /visual-check
├── docs/
│   ├── product/
│   │   ├── PRD.md                 ← requirements (FR/BR/EC/NFR), flows, acceptance criteria (v2)
│   │   ├── decision-log.md        ← all decisions + tags; §F v2 design changes; §G provisional rulings
│   │   ├── open-questions.md      ← unresolved items (answered ones point to §G)
│   │   └── source/concept-paper.md
│   ├── design/                    ← design-system.md, tokens.json, components.md, icons-fonts-assets.md,
│   │                                screens-and-interactions.md, screenshots.md
│   ├── technical/                 ← architecture, data model, state management, platform integration,
│   │                                cross-platform & packaging, prototype gaps, testing strategy
│   ├── plan/
│   │   ├── ROADMAP.md             ← phases 0–10: tasks, exit criteria, coverage
│   │   └── FEATURE_TRACKER.md     ← every one of the 188 requirement/decision IDs → phase, status, tests, evidence
│   ├── progress/                  ← STATUS, QUESTIONS, CHANGELOG, TECH_DECISIONS, PHASE report template
│   └── setup/ENVIRONMENT.md       ← toolchains for Windows and Ubuntu, CI, what needs a human
├── prototype/                     ← the approved React prototype (source + prebuilt/), the visual/behaviour reference
├── screenshots/light|dark/        ← 49 reference states per theme
├── source-data/                   ← Junior_Training_Sheet_V7.0.xlsx, extraction scripts, extracted JSON
├── design-reference/              ← the Mawaqeet design-system source (reference only)
└── tools/
    ├── capture-screenshots.py     ← regenerates /screenshots from the running prototype (the click paths)
    ├── check-tracker.py           ← fails if any requirement is missing from the tracker or lacks evidence
    └── verify-package.py          ← checks every link and referenced file in this package
```

## The three kinds of statements
- **Requirements:** [APPROVED], [ACCEPTED], [CONCEPT] and [PROVISIONAL] (rulings made to unblock implementation; decision log §G).
- **Technical recommendations:** [RECOMMENDED]. They can change, with a recorded reason.
- **Unresolved:** [OPEN] (OQ-n). Claude builds a neutral placeholder or asks; it never invents an answer.

## What changed in v2 (14 Dec 2026)
- The Problems block has **Learning / Practicing** icon switches (and **By topic / By level** under Practicing).
- The new **Learning** view shows subtopics in the order the sheet teaches them, with "Next up".
- History is **year view only**.
- Scrollbars are 3 px; the topics sidebar and the time picker show none.
- Topic rows are 30 px.
- The Ready label says "(sheet pace)" only when "Adjust by difficulty" is on.
- New: the autonomous development kit (starter prompt, roadmap, tracker, progress files, environment, commands).

Full list: `docs/product/decision-log.md` §F–§G.

## Checking the package
```bash
python3 tools/verify-package.py    # all links and referenced files exist
python3 tools/check-tracker.py     # all 188 IDs are tracked
```
