# Changelog

One line per completed task: `YYYY-MM-DD · P<n>.<task> · <what> · <commit sha>`.

2026-12-14 · P0.— · Imported the handoff package as the baseline; first-session STATUS, Q-1 (GitHub/CI) and Q-2 (Linux machine) · e616174, 2cd1b1f
2026-12-14 · P0.1 · npm-workspaces monorepo: apps/desktop, packages/{core,design-system,ui,catalog}; prototype kept in place (TD-1) · 9d38229
2026-12-14 · P0.2 · Pinned Node 22 (.nvmrc, engines), Rust 1.99.1 (rust-toolchain.toml), Tauri 2.13 CLI, lockfiles, strict TS 6.0 · 9d38229
2026-12-14 · P0.3 · ESLint + Prettier + cargo fmt + Clippy; import-boundary rule verified to fire · 9d38229
2026-12-14 · P0.4 · Vitest (19 tests across 6 files) and cargo test; a sample test per package · 9d38229, 69642f2
2026-12-14 · P0.5 · PlatformServices TS interface + fake; Rust trait with windows/linux modules + FakePlatform · 69642f2, 3021614
2026-12-14 · P0.6 · GitHub Actions workflow (windows-latest, ubuntu-22.04); jobs green locally on Windows; hosted run waits on Q-1 · 09f8d68
2026-12-14 · P0.7 · Walking skeleton: tray + flyout, start/pause/resume as SQLite events, 500 ms heartbeat, kill → Paused (488 ms lost) · fa1b53a, 3e7de7b
2026-12-14 · P0.8 · Windows checks (rendering, hidden-window timing, single instance, placement maths); tray click + Ubuntu Not verified · 3e7de7b, 4814a5d
2026-12-14 · P0.9 · PHASE-0.md · 6bedaca
2026-12-14 · P1.1 · Build-time importer (Python + openpyxl) → deterministic jts-7.0.json: 1,158 placements, 1,146 problems, FR-66 subtopics, 35 lesson groups, FAQ pacing · 67d2b0d
2026-12-14 · P1.2 · Hand-written expected-facts.json from data-model §1.1; sheet differences listed with rows; Q-3 raised · 67d2b0d
2026-12-14 · P1.3 · Facts tests (failures name bucket + rows), FR-66 checks, Python determinism and freshness tests; CI step · 67d2b0d
2026-12-14 · P1.4 · Codeforces ratings cache with provenance (616 of 759 rated); offline builds · 69ea45c
2026-12-14 · P1.5 · Typed catalog loader in core, sheetPaceMinutes, subtopicLabel · 6129b91
2026-12-14 · P1.6 · PHASE-1.md, tracker, STATUS · fbafb08
2026-12-14 · P2.1 · Tokens/base (from P0), Problems palettes (Teal default), Manrope Variable bundled for the clock · ae7d8fd
2026-12-14 · P2.2 · Icon (Fluent 16 px CSS mask) with the 61-icon registry incl. byTopic, byLevel, practicing, bookBulb · ae7d8fd
2026-12-14 · P2.3 · IconButton, Button, SegmentedControl, IconSwitch, Switch, Stepper, Dot, Select, TimeSelect, Flyout, Divider, SettingRow, Tooltip · ae7d8fd
2026-12-14 · P2.4 · TimerRing (icon), TimeReadout, Clock (Manrope 200/56/--fg2 + hundredths), Tag, KindTag, ProblemTitle, SessionTimer · ae7d8fd
2026-12-14 · P2.5 · Gallery + Playwright pixel parity with the prototype components (16 cases, 0 px diff) and reduced-motion check · b62310a
2026-12-14 · P2.6 · PHASE-2.md, tracker, STATUS · (this commit)
