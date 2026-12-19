# DSA Tracker

**A calm tray app for daily practice of competitive programming.** It turns Mostafa Saad's _Junior Training Sheet V7.0_ (1,158 problems, levels A to D3) into a daily routine. It shows the problem to solve now, and one click starts the timer and opens the problem. Another click records the result. It also keeps unfinished work and shows your progress by level, topic and day.

> Track comprehensively. Display selectively. Interrupt rarely.

No dialogs while you solve, no sounds, no streak badges. The app lives in the tray and opens as a small panel next to it.

<p align="center">
  <img src="screenshots/dark/01-tray-expanded-default.png" alt="DSA Tracker in the dark theme: Problems by level and topic, the History year view, and the Actions Card with the timer" width="480">
</p>

**Windows 10/11 and Linux** (Ubuntu GNOME, KDE Plasma) · Light and dark themes · Local-first: your progress stays on your machine

## Features

### The Actions Card: one problem at a time

- **Start with one click.** ▶ starts the timer and opens the problem on its judge (Codeforces, UVa, SPOJ and others). A countdown shows the target time for the problem's level; switch to stopwatch mode if you prefer.
- **Reading, thinking, coding, debugging.** Phase circles record where the time went.
- **Record the result in one click**: accepted, still solving, or "leave for later". Every action has a 6-second **Undo**.
- **Your effort is kept.** Pause, close the panel, put the PC to sleep or restart it: time is stored as timestamped events, so an attempt resumes where it stopped and a crash loses at most a second.
- **Help is noted, not punished.** Opening a solution video or the editorial counts as help on that attempt.

### Problems: Learning, Practicing and Revision

- **Practicing** shows every problem as a box, **by level** or **by topic**, coloured by status. Click a box to see its name, topic, judge and status, and open it directly.
- **Solve now** puts any problem on the card, outside today's plan. It's timed and recorded like the others, but kept apart from the daily target.
- **Learning** follows the order the sheet teaches each topic's subtopics, with "Next up".
- **Revision** lists problems you deferred, solved with help, or solved slowly (more than twice the target). Choose one to put it on the card again.
- **Challenges**, e.g. "Finish level C1 in 4 weeks", show a daily pace and how much is left.

### History

- A **year view** of every day you practised, coloured by problems solved or by time spent.
- Go back through **previous years** with the year list; **Today** brings you back.
- Totals: accepted problems, time practised and active days.

### Codeforces sync (optional)

Add your Codeforces handle in **Settings → Session**. The app checks your public submissions every 10 minutes (no account key needed):

- an **Accepted** on a sheet problem marks it solved, even if you solved it before installing the app;
- while you time a problem, each **rejected try** shows on the card ("Wrong answer on test 4") as a trail of small dots.

It's off by default and talks only to `codeforces.com`.

### Daily habit and settings

- **Daily habit:** pick your practice days and start time. The panel opens at that time and a quiet notification reminds you.
- **Session:** end after a time or a number of problems; optionally adjust targets by difficulty.
- **Appearance:** theme, the Problems colour, and **Your data**, with backup, restore and CSV export.
- Optionally open DSA Tracker when you sign in.

## Screenshots

| Solving | Accepted, with Undo |
| --- | --- |
| ![The card while solving: the timer counts down, phase circles show the current phase](screenshots/light/06-solving.png) | ![After an accept: a flash with Undo, then the next problem](screenshots/light/14-accepted-flash-undo.png) |
| **Practicing by topic** | **Learning path** |
| ![Problems by topic: a box per problem, coloured by status](screenshots/light/36-problems-practicing-by-topic.png) | ![A topic's subtopics in the order the sheet teaches them](screenshots/light/45-learning-topic-subtopic-path.png) |
| **History coloured by time** | **Settings: daily habit** |
| ![History year view coloured by time spent](screenshots/dark/42-history-colour-by-time.png) | ![Settings: practice days, start time and the sign-in option](screenshots/dark/50-settings-daily-habit.png) |

All 49 screens, in both themes, are in [`screenshots/`](screenshots/).

## Install

Download the file for your system from the [**latest release**](https://github.com/xerlab/dsa-tracker/releases/latest).

**Windows:** run `DSA-Tracker_<version>_x64-setup.exe`. It installs for your user only, so no admin rights are needed. It isn't code-signed yet, so Windows may warn about an unknown publisher: choose **More info → Run anyway**. DSA Tracker then appears in the tray; click the icon to open it.

**Ubuntu / Debian:**

```bash
sudo apt install ./DSA-Tracker_<version>_amd64.deb
```

Start **DSA Tracker** from the app grid, then choose **Open DSA Tracker** from its tray icon in the top bar. The panel opens at the top-right. Other distributions can use the `.AppImage` (run `chmod +x` on it first) or the `.rpm`.

Upgrading over an older version keeps your progress. It is stored in `%APPDATA%\com.dsatracker.app` on Windows and in `~/.local/share/com.dsatracker.app` on Linux.

## Build from source

You need Node.js 22, Rust (the version is pinned in `rust-toolchain.toml`) and Python 3.12. On Linux you also need the Tauri system packages; [`docs/setup/ENVIRONMENT.md`](docs/setup/ENVIRONMENT.md) lists them.

```bash
npm ci
npm run dev               # run the app with hot reload
npm run ci                # everything CI checks: lint, types, unit, visual, Rust, docs
npm run build:installer   # Windows installer (NSIS)
npm run build             # release build and the platform's packages
```

## How it's built

| Part | What it is |
| --- | --- |
| `apps/desktop` | The Tauri 2 shell (Rust): tray, panel window, SQLite store, platform services |
| `packages/core` | Domain logic: attempts, timing, plan, status, history, challenges, Codeforces |
| `packages/ui` | React 19 screens: Actions Card, Problems, History, Settings |
| `packages/design-system` | Tokens, fonts and primitives ported from the approved design |
| `packages/catalog` | The importer that turns the sheet into the problem catalog |
| `tools/visual` | Playwright checks: visual parity, accessibility and motion, in Chromium, WebKit and WebView2 |

There is no network access apart from opening problem links and the optional Codeforces sync, and no telemetry. Time is recorded as events on a monotonic clock that pauses during sleep, never with browser timers.

## Documentation

- [Product requirements](docs/product/PRD.md) and the [decision log](docs/product/decision-log.md)
- [Design system](docs/design/design-system.md) and [screens](docs/design/screens-and-interactions.md)
- [Architecture](docs/technical/architecture.md) and the [data model](docs/technical/data-model.md)
- [Status](docs/progress/STATUS.md) and the [changelog](docs/progress/CHANGELOG.md)
- [The original design handoff](docs/HANDOFF.md)

## Credits

The curriculum is Mostafa Saad's **Junior Training Sheet V7.0**. Problem data comes only from the sheet and from the Codeforces API. The spreadsheet itself isn't in this repository; the app ships the catalog extracted from it (`packages/catalog/data/jts-7.0.json`).
