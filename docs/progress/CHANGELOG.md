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
2026-12-14 · P0.9 · PHASE-0.md · (this commit)
