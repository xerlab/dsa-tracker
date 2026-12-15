//! Windows 10/11 platform services.

use super::{AppIdentity, PlatformInfo, PlatformServices};
use std::sync::OnceLock;

#[link(name = "kernel32")]
extern "system" {
    /// Fails with APPMODEL_ERROR_NO_PACKAGE when the process has no package identity (not MSIX).
    fn GetCurrentPackageFullName(len: *mut u32, name: *mut u16) -> i32;
    /// The package family name, for the packaged app's AppUserModelID.
    fn GetCurrentPackageFamilyName(len: *mut u32, name: *mut u16) -> i32;
    /// 100 ns units since boot, **excluding** time spent in sleep/hibernate.
    fn QueryUnbiasedInterruptTime(unbiased_time: *mut u64) -> i32;
    /// ms since boot, including sleep: the boot id, and noticing that the machine slept.
    fn GetTickCount64() -> u64;
}

pub struct WindowsPlatform;

impl PlatformServices for WindowsPlatform {
    fn taskbar_light(&self) -> Option<bool> {
        system_uses_light_theme()
    }

    fn info(&self) -> PlatformInfo {
        PlatformInfo {
            os: "windows",
            tray_click_supported: true,
            window_positioning_supported: true,
        }
    }

    fn mono_ms(&self) -> i64 {
        let mut t: u64 = 0;
        // SAFETY: valid out-pointer; the call cannot fail on Windows 7+.
        unsafe { QueryUnbiasedInterruptTime(&mut t) };
        (t / 10_000) as i64
    }

    fn boot_id(&self) -> String {
        static BOOT: OnceLock<String> = OnceLock::new();
        BOOT.get_or_init(|| {
            // Boot time = wall now − time since boot, rounded to a minute so that two processes in
            // the same boot agree. Computed once per process. A wall-clock change between processes
            // can only make us *see* a reboot, which closes intervals at the last heartbeat (safe).
            // SAFETY: no arguments, cannot fail.
            let since_boot_ms = unsafe { GetTickCount64() } as i64;
            let now_ms = chrono::Utc::now().timestamp_millis();
            let boot_min = (now_ms - since_boot_ms + 30_000).div_euclid(60_000);
            format!("win-{boot_min}")
        })
        .clone()
    }

    fn since_boot_ms(&self) -> i64 {
        // SAFETY: no arguments, cannot fail.
        unsafe { GetTickCount64() as i64 }
    }

    fn autostart_enabled(&self, app: &AppIdentity) -> Result<bool, String> {
        if packaged() {
            return startup_task::enabled();
        }
        Ok(run_key::get(RUN_KEY, app.name)?.is_some())
    }

    fn notify(
        &self,
        app: &AppIdentity,
        title: &str,
        body: &str,
        on_click: super::OnClick,
    ) -> Result<(), String> {
        // A native Windows toast (Q-7), silent (FR-80); Focus Assist / Do not disturb is applied
        // by Windows itself. A click while the app runs calls `on_click`; a click from the Action
        // Center later launches the app, whose single instance then shows the flyout (EC-19).
        tauri_winrt_notification::Toast::new(&Self::toast_app_id(app))
            .title(title)
            .text1(body)
            .sound(None)
            .on_activated(move |_| {
                on_click();
                Ok(())
            })
            .show()
            .map_err(|e| e.to_string())
    }

    fn set_autostart(&self, app: &AppIdentity, enabled: bool) -> Result<(), String> {
        if packaged() {
            // A packaged app must not write a Run key (platform-integration.md §5): it uses the
            // manifest's windows.startupTask instead.
            return startup_task::set(enabled);
        }
        if enabled {
            run_key::set(RUN_KEY, app.name, &format!("\"{}\"", app.exe.display()))
        } else {
            run_key::delete(RUN_KEY, app.name)
        }
    }
}

impl WindowsPlatform {
    /// The AppUserModelID toasts are shown under. A toast needs one Windows knows: the MSIX
    /// package gives it (`<family>!App`); a debug build borrows PowerShell's, so toasts can be
    /// checked during development without a package (platform-integration.md §4).
    fn toast_app_id(app: &AppIdentity) -> String {
        if let Some(family) = package_family_name() {
            // OPEN (P10): "App" must match the Application Id in Package.appxmanifest.
            return format!("{family}!App");
        }
        if cfg!(debug_assertions) {
            return tauri_winrt_notification::Toast::POWERSHELL_APP_ID.to_string();
        }
        // An unpackaged release build is not a distribution target (MSIX is); without a
        // registered AUMID Windows may drop the toast.
        app.id.to_string()
    }
}

fn package_family_name() -> Option<String> {
    let mut len: u32 = 0;
    // SAFETY: a null buffer with length 0 only asks for the required length.
    unsafe { GetCurrentPackageFamilyName(&mut len, std::ptr::null_mut()) };
    if len == 0 {
        return None;
    }
    let mut buf = vec![0u16; len as usize];
    // SAFETY: the buffer holds `len` UTF-16 units, as asked.
    let rc = unsafe { GetCurrentPackageFamilyName(&mut len, buf.as_mut_ptr()) };
    if rc != 0 {
        return None;
    }
    Some(String::from_utf16_lossy(
        &buf[..(len as usize).saturating_sub(1)],
    ))
}

const RUN_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";

/// Whether this process runs with MSIX package identity.
fn packaged() -> bool {
    const APPMODEL_ERROR_NO_PACKAGE: i32 = 15700;
    let mut len: u32 = 0;
    // SAFETY: a null buffer with length 0 only asks for the required length.
    let rc = unsafe { GetCurrentPackageFullName(&mut len, std::ptr::null_mut()) };
    rc != APPMODEL_ERROR_NO_PACKAGE
}

/// The MSIX `windows.startupTask` declared in `apps/desktop/msix/AppxManifest.xml` (G-6: disabled
/// until the user turns it on). Only meaningful with package identity.
mod startup_task {
    use windows::core::HSTRING;
    use windows::ApplicationModel::{StartupTask, StartupTaskState};

    /// Must match `TaskId` in the manifest.
    const TASK_ID: &str = "DsaTrackerStartup";

    fn task() -> Result<StartupTask, String> {
        StartupTask::GetAsync(&HSTRING::from(TASK_ID))
            .and_then(|op| op.join())
            .map_err(|e| format!("startup task: {e}"))
    }

    fn is_on(s: StartupTaskState) -> bool {
        s == StartupTaskState::Enabled || s == StartupTaskState::EnabledByPolicy
    }

    pub fn enabled() -> Result<bool, String> {
        let state = task()?.State().map_err(|e| e.to_string())?;
        Ok(is_on(state))
    }

    pub fn set(on: bool) -> Result<(), String> {
        let t = task()?;
        if !on {
            return t.Disable().map_err(|e| e.to_string());
        }
        let state = t
            .RequestEnableAsync()
            .and_then(|op| op.join())
            .map_err(|e| e.to_string())?;
        if is_on(state) {
            Ok(())
        } else if state == StartupTaskState::DisabledByUser {
            // Windows lets only the user re-enable it after they turned it off in Settings › Startup.
            Err("Launch at login was turned off in Windows Settings › Apps › Startup".into())
        } else {
            Err("Launch at login is turned off by policy on this PC".into())
        }
    }
}

/// String values under HKEY_CURRENT_USER (the unpackaged autostart, `…\Run`).
mod run_key {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;

    type Hkey = isize;
    const HKEY_CURRENT_USER: Hkey = 0x8000_0001_u32 as i32 as isize;
    const REG_SZ: u32 = 1;
    const RRF_RT_REG_SZ: u32 = 0x2;
    const ERROR_FILE_NOT_FOUND: i32 = 2;
    const ERROR_MORE_DATA: i32 = 234;

    #[link(name = "advapi32")]
    extern "system" {
        fn RegGetValueW(
            hkey: Hkey,
            sub_key: *const u16,
            value: *const u16,
            flags: u32,
            kind: *mut u32,
            data: *mut u8,
            len: *mut u32,
        ) -> i32;
        fn RegSetKeyValueW(
            hkey: Hkey,
            sub_key: *const u16,
            value: *const u16,
            kind: u32,
            data: *const u8,
            len: u32,
        ) -> i32;
        fn RegDeleteKeyValueW(hkey: Hkey, sub_key: *const u16, value: *const u16) -> i32;
        #[cfg(test)]
        fn RegDeleteKeyW(hkey: Hkey, sub_key: *const u16) -> i32;
    }

    fn wide(s: &str) -> Vec<u16> {
        OsStr::new(s).encode_wide().chain(Some(0)).collect()
    }

    fn check(rc: i32, what: &str) -> Result<(), String> {
        if rc == 0 {
            Ok(())
        } else {
            Err(format!("{what} failed ({rc})"))
        }
    }

    /// A DWORD value under HKCU, or `None` if it is absent or not a DWORD.
    pub fn get_dword(key: &str, name: &str) -> Option<u32> {
        const RRF_RT_REG_DWORD: u32 = 0x10;
        let (k, n) = (wide(key), wide(name));
        let mut value: u32 = 0;
        let mut len = std::mem::size_of::<u32>() as u32;
        // SAFETY: valid NUL-terminated strings; a DWORD buffer whose size in bytes is `len`.
        let rc = unsafe {
            RegGetValueW(
                HKEY_CURRENT_USER,
                k.as_ptr(),
                n.as_ptr(),
                RRF_RT_REG_DWORD,
                std::ptr::null_mut(),
                (&mut value as *mut u32).cast(),
                &mut len,
            )
        };
        (rc == 0).then_some(value)
    }

    pub fn get(key: &str, name: &str) -> Result<Option<String>, String> {
        let (k, n) = (wide(key), wide(name));
        let mut buf = vec![0u16; 512];
        loop {
            let mut len = (buf.len() * 2) as u32;
            // SAFETY: valid NUL-terminated strings; `len` is the buffer size in bytes.
            let rc = unsafe {
                RegGetValueW(
                    HKEY_CURRENT_USER,
                    k.as_ptr(),
                    n.as_ptr(),
                    RRF_RT_REG_SZ,
                    std::ptr::null_mut(),
                    buf.as_mut_ptr().cast(),
                    &mut len,
                )
            };
            match rc {
                0 => {
                    let chars = (len as usize / 2).saturating_sub(1);
                    return Ok(Some(String::from_utf16_lossy(&buf[..chars])));
                }
                ERROR_FILE_NOT_FOUND => return Ok(None),
                ERROR_MORE_DATA => buf.resize(len as usize / 2 + 1, 0),
                rc => return check(rc, "reading the registry").map(|_| None),
            }
        }
    }

    pub fn set(key: &str, name: &str, value: &str) -> Result<(), String> {
        let (k, n, v) = (wide(key), wide(name), wide(value));
        // SAFETY: valid NUL-terminated strings; the data length includes the terminator.
        let rc = unsafe {
            RegSetKeyValueW(
                HKEY_CURRENT_USER,
                k.as_ptr(),
                n.as_ptr(),
                REG_SZ,
                v.as_ptr().cast(),
                (v.len() * 2) as u32,
            )
        };
        check(rc, "writing the registry")
    }

    pub fn delete(key: &str, name: &str) -> Result<(), String> {
        let (k, n) = (wide(key), wide(name));
        // SAFETY: valid NUL-terminated strings.
        let rc = unsafe { RegDeleteKeyValueW(HKEY_CURRENT_USER, k.as_ptr(), n.as_ptr()) };
        if rc == ERROR_FILE_NOT_FOUND {
            return Ok(());
        }
        check(rc, "deleting from the registry")
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        /// Uses a throwaway key, never the real Run key.
        #[test]
        fn set_get_delete_round_trip() {
            let key = r"Software\DSA Tracker Tests\autostart";
            let name = "DSA Tracker";
            assert_eq!(get(key, name).unwrap(), None);
            set(
                key,
                name,
                r#""C:\Program Files\DSA Tracker\dsa-tracker.exe""#,
            )
            .unwrap();
            assert_eq!(
                get(key, name).unwrap().as_deref(),
                Some(r#""C:\Program Files\DSA Tracker\dsa-tracker.exe""#)
            );
            delete(key, name).unwrap();
            delete(key, name).unwrap(); // idempotent
            assert_eq!(get(key, name).unwrap(), None);
            let (k1, k2) = (wide(key), wide(r"Software\DSA Tracker Tests"));
            // SAFETY: valid NUL-terminated strings; removes only the test keys.
            unsafe {
                RegDeleteKeyW(HKEY_CURRENT_USER, k1.as_ptr());
                RegDeleteKeyW(HKEY_CURRENT_USER, k2.as_ptr());
            }
        }
    }
}

/// The taskbar's theme, which Windows' own tray icons follow (separate from the apps' theme):
/// `SystemUsesLightTheme` under `HKCU\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize`.
/// `None` if the value is absent (older builds, whose taskbar is dark).
fn system_uses_light_theme() -> Option<bool> {
    run_key::get_dword(
        r"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize",
        "SystemUsesLightTheme",
    )
    .map(|v| v != 0)
}

/// Moves and resizes the window in one call (no activation, z-order kept). False if it failed.
pub fn set_window_bounds(
    win: &tauri::WebviewWindow,
    pos: tauri::PhysicalPosition<i32>,
    size: tauri::PhysicalSize<u32>,
) -> bool {
    #[link(name = "user32")]
    extern "system" {
        fn SetWindowPos(
            hwnd: *mut core::ffi::c_void,
            after: *mut core::ffi::c_void,
            x: i32,
            y: i32,
            cx: i32,
            cy: i32,
            flags: u32,
        ) -> i32;
    }
    const SWP_NOZORDER: u32 = 0x0004;
    const SWP_NOACTIVATE: u32 = 0x0010;
    const SWP_NOOWNERZORDER: u32 = 0x0200;
    let Ok(hwnd) = win.hwnd() else { return false };
    // SAFETY: a live top-level window handle owned by this process; plain geometry change.
    unsafe {
        SetWindowPos(
            hwnd.0,
            std::ptr::null_mut(),
            pos.x,
            pos.y,
            size.width as i32,
            size.height as i32,
            SWP_NOZORDER | SWP_NOACTIVATE | SWP_NOOWNERZORDER,
        ) != 0
    }
}

/// While the flyout is hidden, mark the WebView invisible and ask WebView2 to keep its memory low;
/// back to visible and normal when shown (NFR-4). WebView2 may trim caches and page out memory of
/// an inactive view. Timing does not depend on the WebView (Rust owns the clock and the heartbeat).
pub fn webview_memory_low(win: &tauri::WebviewWindow, low: bool) {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2_19, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW,
        COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
    };
    use windows_core::Interface;
    let level = if low {
        COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
    } else {
        COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
    };
    let _ = win.with_webview(move |w| {
        // SAFETY: COM calls on the WebView2 controller Tauri owns, on its UI thread.
        unsafe {
            // An invisible WebView stops rendering (no animation frames, `visibilitychange`
            // to hidden) and lets the low memory target take effect.
            let _ = w.controller().SetIsVisible(!low);
            if let Ok(core) = w.controller().CoreWebView2() {
                if let Ok(v19) = core.cast::<ICoreWebView2_19>() {
                    let _ = v19.SetMemoryUsageTargetLevel(level);
                }
            }
        }
    });
}

#[cfg(test)]
mod toast_tests {
    use super::*;

    /// Shows a real toast on this desktop (manual check, P8.1): `cargo test -- --ignored real_toast`.
    #[test]
    #[ignore = "shows a real notification; run by hand"]
    fn real_toast_shows_silently() {
        let exe = std::env::current_exe().unwrap();
        let app = AppIdentity {
            id: "dev.example.dsatracker",
            name: "DSA Tracker",
            exe: &exe,
        };
        assert!(!packaged());
        WindowsPlatform
            .notify(
                &app,
                "DSA Tracker",
                "Practice starts at 7:00 AM.",
                Box::new(|| eprintln!("toast clicked")),
            )
            .unwrap();
    }
}
