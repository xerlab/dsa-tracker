# Development environment: Windows and Ubuntu

The setup below is **[RECOMMENDED]**, based on the recommended stack (Tauri 2 + React/TS + SQLite). Check versions against the current Tauri and Microsoft docs when you install. Record the exact versions you used in `docs/progress/STATUS.md`.

## 1. Common tools (both OSs)
| Tool | Version | Notes |
|---|---|---|
| Node.js | current LTS (20 or 22) | npm workspaces |
| Rust | stable via `rustup` | pin it with `rust-toolchain.toml` |
| Tauri CLI | 2.x | `npm i -D @tauri-apps/cli@^2` |
| Python | 3.10+ | `pip install openpyxl playwright` (catalog importer, screenshot tools) |
| Playwright | latest | `npx playwright install --with-deps chromium webkit` (visual regression in both engines) |
| Git | any recent | Conventional Commits |

## 2. Windows 10/11 (primary development machine)
1. **Microsoft C++ Build Tools**: Visual Studio Build Tools with the "Desktop development with C++" workload.
2. **WebView2 runtime**: preinstalled on Windows 11; on Windows 10, install the Evergreen runtime.
3. **Rust** with the MSVC toolchain (`rustup default stable-msvc`).
4. **MSIX packaging**: `winget install microsoft.winappcli` (Microsoft's winapp CLI, which has a documented Tauri path). Use `winapp run` to test features that need package identity, such as toasts, during development.
5. **Windows App Certification Kit (WACK)**: part of the Windows SDK. Use it for Phase 10.
6. **E2E**: `cargo install tauri-driver`, plus a `msedgedriver` that matches the installed WebView2 version.
7. **Testing Ubuntu from a Windows machine**:
   - **WSL2 + WSLg** can build and run the Linux app, and is good enough for builds, unit, visual and e2e tests.
   - Tray and window placement under WSLg are **not representative**, so mark those checks [H].
   - Use a real Ubuntu machine or a VM (VirtualBox, VMware or Hyper-V with Ubuntu Desktop LTS) for the tray, placement, notifications, autostart and packaging checks.

## 3. Ubuntu LTS (22.04 / 24.04)
```bash
sudo apt update
sudo apt install -y build-essential curl wget file pkg-config libssl-dev \
  libwebkit2gtk-4.1-dev libxdo-dev libayatana-appindicator3-dev librsvg2-dev \
  webkit2gtk-driver xvfb
curl https://sh.rustup.rs -sSf | sh    # Rust
# Node LTS via nvm or NodeSource; then:
cargo install tauri-driver
```
- **GNOME:** tray icons need the "AppIndicator and KStatusNotifierItem Support" extension (it's included in Ubuntu's own GNOME session). Test **both** the Wayland and X11 sessions (G-5).
- **KDE Plasma:** a second primary target (G-5). Use a VM.
- **Fedora:** an .rpm smoke test before release (G-5).

## 4. CI (GitHub Actions) [RECOMMENDED]
- **Runners:** `windows-latest` and `ubuntu-22.04` (the oldest glibc you support).
- **Jobs:** lint, typecheck, unit, component, visual (Chromium plus a WebKit project), e2e (`tauri-driver`, using Xvfb on Linux), and build. Release builds come from the `release` workflow: an MSIX via winapp CLI on Windows; AppImage, deb and rpm on Linux.
- **Creating the repository and pushing is an escalation item.** Ask the product owner once (`STARTER_PROMPT.md` §5). Until then, run the same jobs locally and record the results.

## 5. What a human (or real hardware) must do
| Check | Why it can't be fully automated |
|---|---|
| Tray click and flyout placement on Windows 11 hardware and on Ubuntu GNOME (Wayland and X11) and KDE | Real desktop shells differ from CI and WSLg |
| Toast notifications and the MSIX StartupTask | They need package identity on a real Windows session |
| Installing, upgrading and uninstalling the MSIX; WACK | Needs a real Windows install |
| AppImage, deb and rpm on fresh VMs | Real package managers and desktop integration |
| Code signing, Partner Center, release identity, icons | Accounts, certificates and design work (escalation items) |

Claude lists these under "Not verified" in each phase report, with exact steps for the human to run.
