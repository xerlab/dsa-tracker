# Cross-platform requirements and packaging

## 1. Requirements (from the handoff brief) [APPROVED]
1. Windows and Linux from **one shared codebase**.
2. Remain **extensible to macOS**.
3. **Microsoft Store** distribution through appropriate Windows packaging, **preferably MSIX**.
4. **Platform-specific functionality isolated** from shared application logic.
5. Platform-appropriate **installation, notifications, storage and system integrations**.

## 2. How the recommended architecture meets them [RECOMMENDED]

| Req. | How |
|---|---|
| 1 | Tauri 2 shell plus one React/TS UI plus a pure TS `core`. Platform differences live only in the Rust `platform/{windows,linux,macos}` modules behind one `PlatformServices` trait and TS interface (`architecture.md` §3). |
| 2 | Tauri supports macOS. The flyout becomes a menu-bar popover; add a `macos` module (NSStatusItem, UNUserNotification, SMAppService) without touching `core` or the UI. Keep logical CSS and no Windows-only assumptions in the UI (for example tray-at-bottom must be a parameter). |
| 3 | MSIX built from the Tauri release binary with **Microsoft's winapp CLI** (the documented path for Tauri) or the MSIX Packaging Tool. See §4. |
| 4 | Lint rule: `packages/core` and `packages/ui` can't import `@tauri-apps/*` or OS modules, only the `PlatformServices` interface. CI enforces it (for example with dependency-cruiser). |
| 5 | See the platform matrix below and `platform-integration.md`. |

## 3. Platform matrix

| Capability | Windows 10 1809+ / 11 | Linux (X11 + Wayland) | macOS (later) |
|---|---|---|---|
| WebView | WebView2 (Chromium). Windows 11 ships it; for Windows 10, bundle the offline installer in the Store build | WebKitGTK 4.1 | WKWebView |
| Tray | ✓ full events | AppIndicator / SNI, **no click events**; GNOME needs an extension | Menu bar |
| Flyout placement | at the tray rect | cursor or work-area heuristic; **Wayland: no positioning** | under the menu bar |
| Notifications | Toast (needs MSIX identity) | libnotify | UNUserNotification |
| Autostart | MSIX StartupTask | XDG autostart | Login item |
| Data dir | MSIX-virtualised app data | XDG data dir | Application Support |
| Packages | **MSIX (Store)**; optional MSI/NSIS for direct download | AppImage, .deb, .rpm (Tauri bundler); Flatpak optional | .dmg / .app (notarised) |
| Architectures | x64 (required), Arm64 (recommended; the Store needs one MSIX per architecture) | x86_64 (required), aarch64 (optional) | universal |

**Supported Linux targets: [OPEN] OQ-29.** Recommended test matrix: Ubuntu LTS (GNOME, Wayland and X11), Fedora (GNOME, Wayland), KDE Plasma (Wayland), and one wlroots or other desktop (best effort).

## 4. Windows: MSIX and Microsoft Store [RECOMMENDED]

Tauri's own bundler produces **EXE (NSIS) and MSI only**. The Tauri docs' Microsoft Store page describes submitting those as an unpackaged app. Because the brief prefers **MSIX**, use this pipeline:

1. `npm run tauri build` (release) → `src-tauri/target/release/<app>.exe`.
2. **Stage** the executable (plus any resources the Tauri config bundles) into a packaging folder.
3. Use **winapp CLI** (`winget install microsoft.winappcli`):
   - `winapp init` once. It creates `Package.appxmanifest` (identity: Name, Publisher, Version) and the `Assets/` icons. Commit both.
   - `winapp pack <staging dir>` builds the `.msix`. Use `--cert` for sideload or test builds.
   - For development with package identity (needed to test toasts): `winapp run <staging dir>`, or the `tauri:dev:withidentity` script pattern from Microsoft's Tauri guide.
4. Build **one MSIX per architecture** (x64, Arm64).
5. **Store submission:** reserve the app name in Partner Center and put the Store identity (Name, Publisher, PublisherDisplayName) into the manifest. **Upload unsigned. The Store signs it.** Sideloaded or direct MSIX builds must be signed with a CA code-signing certificate.
6. **Manifest essentials:**
   - `runFullTrust` capability (desktop app).
   - The `windows.startupTask` extension (autostart, disabled by default unless OQ-30 says otherwise).
   - Visual elements, tiles and logo assets (app icon [OPEN], see `icons-fonts-assets.md`).
   - `Version` follows `major.minor.build.0`.
7. **WebView2 runtime:** the Tauri Store configuration uses `webviewInstallMode: offlineInstaller` for the unpackaged Store route. For MSIX on Windows 10, make sure the WebView2 runtime is present (it's an evergreen dependency). Verify during certification.
8. Run the **Windows App Certification Kit** before every submission.
9. **Updates:** the Store updates MSIX automatically. Don't ship Tauri's own updater in the Store build. Direct-download builds may use it.
10. **Uninstall removes MSIX app data.** Provide export/backup (P7).

> Verify each step against current Microsoft and Tauri documentation at implementation time. Tooling in this area changes often.

## 5. Linux packaging [RECOMMENDED]
- The Tauri bundler produces **AppImage**, **.deb** and **.rpm**. Declare runtime dependencies: `libwebkit2gtk-4.1`, `libayatana-appindicator3` (or libappindicator3), `librsvg2`.
- Ship a `.desktop` file, icons (hicolor, 16–512), and AppStream metadata (for software centres).
- **Flatpak (optional):** the tray works through the StatusNotifierItem portal; notifications through the portal; autostart through the Background portal.

## 6. macOS (extension point, not in the first release)
- `LSUIElement=true`, a menu-bar icon, the popover under the menu bar (the flyout grows **downward**: "grow away from the tray edge" must be a parameter).
- Notarisation and hardened runtime.
- No `core` or UI changes should be needed. If any are, that's an isolation bug.

## 7. CI/CD [RECOMMENDED]
| Job | Runner | Output |
|---|---|---|
| lint, typecheck, unit tests (core and UI) | Linux | — |
| visual regression (web build vs `/screenshots`) | Linux (Chromium) + a WebKit project | diff report |
| E2E (`tauri-driver` + WebdriverIO) | Windows + Linux (Xvfb) | — |
| build Windows | windows-latest | `.exe` → MSIX (x64, Arm64) via winapp CLI |
| build Linux | ubuntu (oldest supported glibc) | AppImage, deb, rpm |
| release | manual | Partner Center upload (MSIX), GitHub release (Linux) |
