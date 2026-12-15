# Windows: installer and Microsoft Store

Two ways to ship DSA Tracker on Windows. Both are built from the same release binary.

| | Installer (`.exe`) | Microsoft Store (`.msix`) |
|---|---|---|
| Build | `npm run build:installer` | `npm run pack:msix` (with the Store identity, below) |
| Output | `apps/desktop/src-tauri/target/release/bundle/nsis/DSA Tracker_<version>_x64-setup.exe` | `test-results/msix/DSATracker_<version>.0_x64.msix` |
| Installs | Per user, no admin rights, into `%LOCALAPPDATA%\DSA Tracker` | Through the Store |
| Data | `%APPDATA%\com.dsatracker.app` | The package's private folder (`%LOCALAPPDATA%\Packages\<family>\LocalCache\…`), **removed on uninstall** |
| Launch at sign-in | Registry Run key | The package's StartupTask |
| Signing | Unsigned: SmartScreen warns on first run ("More info › Run anyway") until it is signed with a code-signing certificate | The Store signs it on upload |
| Updates | Install the newer setup over the old one | Automatic, through the Store |

The two installs keep **separate data**. Moving from the installer to the Store version starts a new history unless the data is copied (import/export is a "Later" item).

Both need the WebView2 runtime. Windows 11 has it. On Windows 10 the installer downloads it if it's missing, and the Store installs it as a dependency.

## Installing from the `.exe`

1. Run `DSA Tracker_0.1.0_x64-setup.exe`. If SmartScreen appears, choose **More info › Run anyway**.
2. The app starts in the notification area (tray). Click its icon to open it. If you can't see it, open the **^** overflow, and drag the icon onto the taskbar to keep it visible.
3. To start it at sign-in: **Settings › Daily habit › Open DSA Tracker when I sign in**.
4. To uninstall: **Settings › Apps › DSA Tracker › Uninstall**. Your data stays in `%APPDATA%\com.dsatracker.app` until you delete that folder.

## Publishing to the Microsoft Store

### 1. In Partner Center (you)

1. Sign in at <https://partner.microsoft.com/dashboard> with a developer account, then go to **Apps and games › New product › MSIX or PWA app**.
2. Reserve the product name, for example "DSA Tracker".
3. Open **Product management › Product identity** and copy three values:
   - `Package/Identity/Name`, for example `12345YourName.DSATracker`;
   - `Package/Identity/Publisher`, for example `CN=01234567-89AB-CDEF-0123-456789ABCDEF`;
   - `Package/Properties/PublisherDisplayName`.

### 2. Build the package (send these three values, or run this yourself)

```powershell
powershell -ExecutionPolicy Bypass -File tools/release/pack-msix.ps1 `
  -IdentityName "<Package/Identity/Name>" `
  -Publisher "<Package/Identity/Publisher>" `
  -PublisherDisplayName "<PublisherDisplayName>"
```

The package must use exactly these values: the Store rejects an upload whose identity differs from the reservation.

### 3. The submission (you, in Partner Center)

- **Packages:** upload the `.msix`. The Store signs it.
- **Restricted capability `runFullTrust`:** the Store asks why it's needed. Suggested answer: "DSA Tracker is a desktop (Win32) tray application built with Tauri. It needs full trust to run as a desktop app: a notification-area icon, its own window, a local SQLite database and launch at sign-in."
- **Privacy policy URL:** usually required. The app collects nothing: all data stays on the device, and there is no account, no telemetry and no network use except opening problem links in the browser.
- **Age rating:** complete the questionnaire. There's no user-generated content and no purchases.
- **Store listing:** a description, at least one screenshot (1366×768 or larger), and the Store logos.
- **Category:** Education.

### Before submitting: still open (Q-10)

- **Icons.** The app icon is decided (H-15) and used for the Start menu and the Store tiles; the tray has a white or black version that follows the taskbar theme. A wide 310×150 tile and per-state tray icons are not made; the Store listing also needs screenshots of your own.
- **Install test.** The package hasn't been installed, updated or uninstalled on a test machine, and the Windows App Certification Kit (WACK) hasn't run. Both need admin rights or Developer Mode. The Store runs its own certification after upload.
- **Arm64.** Only x64 is built. An Arm64 build needs the Arm64 MSVC tools.
