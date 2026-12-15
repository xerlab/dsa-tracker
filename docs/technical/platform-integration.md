# Platform-specific integration requirements

Product intent is tagged [CONCEPT], [APPROVED] or [OPEN]. Implementation guidance is [RECOMMENDED]. Everything platform-specific sits behind `PlatformServices` (`architecture.md` §3). Shared code must not contain `if (os === …)` branches outside that layer.

## 1. Tray presence [CONCEPT §12]
| Requirement | Windows 10/11 | Linux | macOS (later) |
|---|---|---|---|
| Tray-only app: no taskbar button and no main window | `skipTaskbar`, no decorations, a tool window | same | `LSUIElement`, no Dock icon |
| Left-click the tray icon to toggle the flyout | ✓ click event with the icon rect | **✗ no click events (AppIndicator)**: the click opens the tray menu. Fallback: the first menu item is "Open DSA Tracker", plus a global shortcut. **[OPEN] OQ-28/29: needs product sign-off.** | click → toggle (popover under the menu bar) |
| Right-click menu [RECOMMENDED] | Open · Start/Pause current · Settings · Quit | same (the only menu) | same |
| Tray icon states [ACCEPTED intent] | idle / running / paused / overtime variants, for light and dark taskbars | same (some panels ignore icon updates; verify) | template image |
| Tooltip | "29:58 · Summation of Four" / "Paused · …" / "1/3 today" (mirrors the prototype's taskbar pill) | AppIndicator supports a title or label on some desktops; verify | — |
| GNOME | — | The tray needs the "AppIndicator and KStatusNotifierItem Support" extension. If no tray is available, show the flyout on launch and explain. | — |

## 2. Flyout window
- 640 px wide, height fits the content, no decorations, transparent outside the rounded card (12 px radius and shadow), always on top while visible. [M]/[RECOMMENDED]
- **Placement:** anchored to the tray. It grows **upward** from a bottom anchor when the taskbar is at the bottom, and flips downward when the taskbar is at the top. When the content height changes (expanding the upper area, switching tabs), the window must resize **keeping the tray-side edge fixed**. [APPROVED intent]
  - Windows: use the tray icon rect from the click event plus the taskbar edge (`SHAppBarMessage`). Handle multiple monitors and DPI scaling.
  - Linux: AppIndicator gives no tray rect. **[DECIDED H-23]** The flyout opens at the right end of the panel on the monitor under the cursor: under GNOME's top bar (top-right, like Quick Settings), or above a bottom-only panel (KDE's default), from the monitor's work area (`shell::panel_corner`).
  - **Linux Wayland: apps can't set window positions** (risk R3). **[DECIDED H-23]** When XWayland is running (`DISPLAY` set) and the user hasn't set `GDK_BACKEND`, the app starts GTK with `GDK_BACKEND=x11`, so it can be placed as above. Without XWayland it falls back to the compositor's placement.
- **Hide on blur** (click outside) and on Esc; **timers keep running** (FR-35). Pressing the tray icon again toggles it. [RECOMMENDED]
- The window is created at startup and reused (hide or show), so React state survives.
- Respect the OS **reduced motion** and **high-contrast** settings (the token fallback can follow later).

## 3. Opening links [CONCEPT §14]
Open the default browser through the opener plugin (Windows `ShellExecute`, Linux `xdg-open`, macOS `open`). On failure, tracking stays started and the status shows a quiet error with "Copy link" (EC-1). Never embed the judge in the app.

## 4. Notifications [CONCEPT §24] (OQ-26 for scope)
| Platform | Mechanism | Notes |
|---|---|---|
| Windows | Toast (WinRT). **Needs package identity**, so the MSIX build gives it. An unpackaged dev build needs `winapp run` (sparse identity) to test. | Silent by default; respect Focus Assist. |
| Linux | `org.freedesktop.Notifications` (libnotify) | Capabilities vary by desktop. |
| macOS | UNUserNotificationCenter | Needs permission. |
Scheduling (habit reminder, countdown reached) runs in **Rust**, not the WebView.

## 5. Autostart (OQ-30: default on or off)
| Platform | Mechanism |
|---|---|
| Windows **MSIX** | `windows.startupTask` extension in `Package.appxmanifest`. The user can toggle it in Settings → Apps → Startup. The app reads and requests it through the WinRT `StartupTask` API. Don't write a Run key from a packaged app. |
| Windows unpackaged (MSI or EXE) | HKCU `…\Run` (Tauri autostart plugin) |
| Linux | `~/.config/autostart/<id>.desktop` (XDG) |
| macOS | Login item (SMAppService) |

## 6. Storage locations [RECOMMENDED]
| Platform | Data (SQLite, backups) | Logs |
|---|---|---|
| Windows MSIX | Tauri `app_data_dir()`. Under MSIX, writes to `%APPDATA%` and `%LOCALAPPDATA%` are redirected to the package's private store (`%LOCALAPPDATA%\Packages\<PFN>\LocalCache\…`) and **removed on uninstall**. Tell users about export/backup (OQ-31). | `app_log_dir()` |
| Windows unpackaged | `%APPDATA%\<bundle id>` | `%LOCALAPPDATA%\<bundle id>\logs` |
| Linux | `$XDG_DATA_HOME/<bundle id>` (default `~/.local/share`) | `$XDG_STATE_HOME` or the data dir |
| macOS | `~/Library/Application Support/<bundle id>` | `~/Library/Logs/<bundle id>` |
The bundle identifier (for example `dev.<owner>.dsatracker`) is **[OPEN]**: choose it before the first release. It's permanent for MSIX identity and data paths.

## 7. Power and session events [RECOMMENDED]
- Windows: `WM_POWERBROADCAST` (suspend and resume), `WTS_SESSION_LOCK` (optional).
- Linux: logind `PrepareForSleep` over D-Bus.
- On suspend, pause the running attempt at the last heartbeat. On resume, keep it paused and show the state (OQ-10).

## 8. Single instance and deep links
- Single instance: the second launch focuses the flyout (EC-19).
- Deep links or a URL protocol: not required.

## 9. Global shortcut (optional) [RECOMMENDED]
Toggle the flyout, for example with Ctrl+Alt+D (the key is [OPEN]). On Wayland, global shortcuts need the XDG Desktop Portal `GlobalShortcuts` interface (support varies), so the tray menu is the fallback.

## 10. Online judge sync [DECIDED H-17]
Codeforces only; other judges stay manual. Opt-in in Settings → Codeforces (handle plus switch, off by default).
- **Client:** `packages/ui/src/sync/useCodeforcesSync.ts` reads `https://codeforces.com/api/user.status?handle=…` through the WebView's `fetch` (the CSP `connect-src` allows only that origin). The first sync after turning it on reads the whole history (`count=100000`), later ones the latest 200.
- **When:** on switching on or changing the handle, every 10 min while the app runs, and when the flyout is shown or focused if the last sync is at least a minute old. "Sync now" runs one at once.
- **Matching:** `packages/core/src/domain/codeforces.ts` maps a submission to a sheet problem by `contestId/INDEX`, taken from the placement URLs or the CF code. Only `OK` verdicts on problems not yet done count.
- **Recording:** each one is an `accept` event with `{via:'codeforces', submissionId, submittedAt}`; the acceptance is dated to the submission. If it is the problem being timed, the card plays the accept beat ("Accepted on Codeforces") with Undo; otherwise no session is created. A submission once applied is never applied again, so Undo sticks. Manual records are never removed.
- The Problems grid tooltip and hover line add "CF" to a problem accepted this way.
- **Verdicts (H-20):** for the attempt being timed (running or paused), each rejected submission on its problem made since the attempt began (`newRejections`) is a `verdict` event with `{via, submissionId, submittedAt, verdict, test}` (`test` = `passedTestCount + 1` for verdicts that name a test). The attempt keeps them as `judgeTries`; the card words the latest with `M.cfVerdict` and draws the try trail. Verdicts are recorded before acceptances in a sync, and a submission is recorded once.
- Errors show in the group's status line ("Couldn't reach Codeforces"); nothing else is interrupted.
