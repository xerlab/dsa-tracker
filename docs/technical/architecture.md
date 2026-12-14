# Recommended application architecture

> Everything in this file is **[RECOMMENDED]**: technical guidance, not a product decision. The concept paper (§26) says the stack "has not been finalized". If you depart from this, record why in `docs/product/decision-log.md` under a new "Technical decisions" section.

## 1. Stack recommendation

| Layer | Recommendation | Why |
|---|---|---|
| Shell | **Tauri 2** (Rust) | This is Mawaqeet's own recommended stack (React + TS + Vite inside a Tauri 2 tray shell; see `prototype/DESIGN_SYSTEM.stage1.md`). It has a small memory and disk footprint (NFR-4), a native tray, and official plugins for notifications, autostart, single instance, opening URLs, global shortcuts and window positioning. It runs on Windows, Linux and macOS from one codebase. |
| UI | **React 18 + TypeScript + Vite**, **CSS Modules over CSS-variable tokens** | Same as the prototype, so the design system's tokens and CSS can be carried over with high fidelity. |
| Domain core | **TypeScript package with no UI or platform imports** (`packages/core`) | Pure functions and state machines, unit-testable in Node, and shared by every platform. |
| Persistence | **SQLite** (Rust side, e.g. `rusqlite` or `tauri-plugin-sql`), WAL mode | Transactional and crash-safe (NFR-10), local-first, and easy to migrate and back up. |
| UI state | A small store (e.g. Zustand) holding view state plus **selectors over core-derived data** | The prototype's state is all local React state; production needs one store fed by core and persistence. |
| Tests | Vitest (core and UI units), Playwright (web build, visual regression against `/screenshots`), WebdriverIO + `tauri-driver` (E2E on Windows and Linux) | See `testing-strategy.md`. |

**Alternative considered: Electron.** It has a mature MSIX path via `electron-builder` or Microsoft's winapp CLI and identical Chromium rendering on every OS, but it uses several times the memory of a WebView shell, which conflicts with "lightweight tray utility" (concept §26). Choose it only if WebKitGTK rendering on Linux proves unacceptable (see §5).

## 2. Process and module structure

```
┌──────────────────────────── Tauri app ─────────────────────────────┐
│  WebView (one hidden-when-closed window = the flyout)              │
│   ├─ ui/            React screens + design system (from prototype) │
│   ├─ app/           store, view-models, command bindings           │
│   └─ core/  (pure TS) curriculum · attempt machine · timing math    │
│                      progress/challenge/habit calculators          │
│                         ▲ commands / events (IPC) ▼                │
│  Rust backend                                                      │
│   ├─ storage/       SQLite, migrations, backups, event log         │
│   ├─ clock/         monotonic time + heartbeat, power events       │
│   ├─ scheduler/     habit reminders, countdown-reached timers      │
│   ├─ platform/      trait PlatformServices { … }                   │
│   │    ├─ windows/  tray, toast, startup task, window placement    │
│   │    ├─ linux/    appindicator tray, libnotify, XDG autostart    │
│   │    └─ macos/    (later) menubar, UNUserNotification, login item│
│   └─ sync/          (later) Codeforces API client                  │
└────────────────────────────────────────────────────────────────────┘
```

### Rules
1. **`core` never imports UI, Tauri, or OS APIs.** Everything platform-specific goes through the `PlatformServices` interface (§3). This is how platform-specific code is kept apart from shared logic.
2. **The Rust backend owns time and storage.** The WebView may be suspended or throttled while the flyout is hidden, so it must never be the only thing counting time.
3. **Time is stored as events with timestamps**, not as running counters (see `state-management.md` §4). Displayed durations are always computed as `now − interval start` from a monotonic clock.
4. **One window.** The flyout is created once and **hidden or shown**, never destroyed, so the UI state (expanded, selected level, etc.) survives closing.
5. **Write-through persistence.** Every domain event is persisted in a transaction before the UI shows it as done. Undo is a compensating event.

## 3. Platform abstraction

`PlatformServices` is a TypeScript interface. It's implemented by Tauri commands and a Rust trait with a per-OS `cfg` module.

| Capability | Interface (sketch) | Windows | Linux | macOS (later) |
|---|---|---|---|---|
| Open URL | `openUrl(url)` → ok or error | ShellExecute (opener plugin) | `xdg-open` | `open` |
| Tray | `tray.setState({ state: 'idle'│'running'│'paused'│'overtime', tooltip })`, `onActivate` | Shell_NotifyIcon; click and double-click events | **AppIndicator / StatusNotifierItem: no click events**; a menu opens on click (see platform-integration) | NSStatusItem |
| Flyout placement | `window.showAtTray()` | Tray rect available, so anchor above it | Tray rect **not** available; use the cursor or a configured corner (see platform-integration §2) | Below the menu bar |
| Notifications | `notify({ title, body, silent: true })` | Toast; needs package identity, so **MSIX** | `org.freedesktop.Notifications` (libnotify) | UNUserNotificationCenter |
| Autostart | `autostart.set(enabled)` | MSIX `StartupTask` extension (packaged) or a Run key (unpackaged) | XDG autostart `.desktop` | Login item |
| Power events | `onSuspend`, `onResume` | `WM_POWERBROADCAST` | logind `PrepareForSleep` (D-Bus) | NSWorkspace notifications |
| Single instance | built in | named mutex | D-Bus or lock file | — |
| Data dir | `paths.data()` | Tauri `app_data_dir` (MSIX virtualises it under the package's LocalState) | `$XDG_DATA_HOME/<id>` | `~/Library/Application Support/<id>` |
| Global shortcut | `shortcut.register(accel)` | ✓ | X11 ✓ / **Wayland limited** | ✓ |

## 4. Recommended repository layout

```
/apps/desktop            Tauri app (src-tauri/, index.html, ui entry)
/packages/core           pure TS domain (no deps on React/Tauri)
/packages/design-system  tokens.css, base.css, primitives (ported from prototype/src/design-system)
/packages/ui             product components & screens (ported from prototype/src/explore, approved variants only)
/packages/catalog        sheet importer + generated catalog (JSON or SQLite seed) + tests
/tools                   screenshot capture, visual diff, packaging scripts (MSIX)
/docs                    this handoff's docs (keep them updated)
/reference/prototype     the prototype, unchanged, runnable (read-only reference)
```

## 5. Known technical risks

| # | Risk | Mitigation |
|---|---|---|
| R1 | **Linux tray click events are not delivered** (AppIndicator), so "click tray → toggle flyout" can't work as on Windows. | Make the first item of the tray menu "Open DSA Tracker" and add a global shortcut. Get product-owner sign-off (OQ-28/29). |
| R2 | **GNOME hides tray icons by default** (it needs the AppIndicator extension). | Document it at install; detect the missing tray and fall back to showing the flyout at launch. |
| R3 | **Wayland doesn't let apps position their own windows**, so the flyout may not sit at the tray. | Accept the compositor's placement; show it centred near the top or bottom. Verify on GNOME and KDE (X11 and Wayland). |
| R4 | **WebKitGTK vs WebView2 rendering**: CSS `color-mix()`, `::-webkit-scrollbar`, variable fonts and `backdrop` features need checking on the oldest supported WebKitGTK. | Visual regression on both. Pre-compute `color-mix` values into tokens if unsupported. |
| R5 | **Tauri doesn't produce MSIX itself** (it builds EXE or MSI). | Use Microsoft's **winapp CLI** (it has an official Tauri guide) or the MSIX Packaging Tool. See `cross-platform-and-packaging.md`. |
| R6 | Hidden WebView timers are throttled. | Rust owns the clock and heartbeat; the UI recomputes from timestamps when shown. |
| R7 | Sleep or hibernate inflating attempt time. | Pause on suspend (power events); never count time across a suspend gap (OQ-10). |
