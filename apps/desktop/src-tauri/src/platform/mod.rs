//! Platform layer (architecture.md Â§3). Everything OS-specific lives under this module, behind the
//! `PlatformServices` trait; shared code never branches on the OS.
//!
//! Cross-platform shell features (tray, window, opener) come from Tauri itself; this trait covers
//! what Tauri doesn't abstract (the suspend-aware monotonic clock, the boot id) and the capability
//! flags the shell uses to pick fallbacks (G-4: no tray clicks on AppIndicator, R3: no positioning
//! on Wayland).

use serde::Serialize;

#[cfg(target_os = "linux")]
mod linux;
#[cfg(windows)]
mod windows;
pub mod xdg;

/// What autostart needs to know about the app (platform-integration.md Â§5).
pub struct AppIdentity<'a> {
    /// The bundle identifier (tauri.conf.json), e.g. for the XDG file name.
    pub id: &'a str,
    /// The display name, e.g. the Windows Run value name.
    pub name: &'a str,
    /// The executable to start at login.
    pub exe: &'a std::path::Path,
}

#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct PlatformInfo {
    pub os: &'static str,
    pub tray_click_supported: bool,
    pub window_positioning_supported: bool,
}

pub trait PlatformServices: Send + Sync {
    fn info(&self) -> PlatformInfo;
    /// Milliseconds on a monotonic clock that **does not advance while the system is suspended**
    /// and restarts at boot. Durations are only ever computed between stamps of the same boot id.
    fn mono_ms(&self) -> i64;
    /// Identifies the current boot, so durations are never computed across a reboot.
    fn boot_id(&self) -> String;
    /// Milliseconds since boot **including** time spent suspended. Only compared with `mono_ms` to
    /// notice that the machine slept (G-12): never used for recorded time.
    fn since_boot_ms(&self) -> i64;
    /// Launch at login (G-6): off unless the user turned it on.
    fn autostart_enabled(&self, app: &AppIdentity) -> Result<bool, String>;
    /// Turns launch at login on or off; only ever called for an explicit user choice (G-6).
    fn set_autostart(&self, app: &AppIdentity, enabled: bool) -> Result<(), String>;
    /// Shows a desktop notification, always without a sound (FR-80): a toast on Windows,
    /// `org.freedesktop.Notifications` on Linux (platform-integration.md Â§4).
    /// `on_click` runs when the user clicks it (Q-7: the reminder opens the flyout).
    fn notify(
        &self,
        app: &AppIdentity,
        title: &str,
        body: &str,
        on_click: OnClick,
    ) -> Result<(), String>;
    /// Whether the taskbar (notification area) uses the light theme, so the tray icon can be black
    /// on it and white on a dark one (H-15). `None` where the platform does not say.
    fn taskbar_light(&self) -> Option<bool> {
        None
    }
}

/// Hint the WebView to keep its memory low while the flyout is hidden (NFR-4).
pub fn webview_memory_low(win: &tauri::WebviewWindow, low: bool) {
    #[cfg(windows)]
    windows::webview_memory_low(win, low);
    #[cfg(target_os = "linux")]
    linux::webview_memory_low(win, low);
}

/// Moves and resizes the flyout window (physical px). On Windows it is one `SetWindowPos`, so no
/// frame shows the window moved but not yet resized; elsewhere two calls, ordered so the edge
/// facing the taskbar stays put (`visible`: growing moves first, shrinking resizes first).
pub fn set_window_bounds(
    win: &tauri::WebviewWindow,
    pos: tauri::PhysicalPosition<i32>,
    size: tauri::PhysicalSize<u32>,
    visible: bool,
) -> tauri::Result<()> {
    #[cfg(windows)]
    if windows::set_window_bounds(win, pos, size) {
        return Ok(());
    }
    let old = win.outer_size()?;
    if visible && size.height < old.height {
        win.set_size(size)?;
        win.set_position(pos)
    } else {
        win.set_position(pos)?;
        win.set_size(size)
    }
}

/// Process setup that must happen before the GUI toolkit starts (H-23: XWayland on Linux).
pub fn before_gui() {
    #[cfg(target_os = "linux")]
    linux::prefer_xwayland();
}

/// The platform this binary was built for.
pub fn current() -> &'static dyn PlatformServices {
    #[cfg(windows)]
    {
        &windows::WindowsPlatform
    }
    #[cfg(target_os = "linux")]
    {
        &linux::LinuxPlatform
    }
    #[cfg(not(any(windows, target_os = "linux")))]
    {
        compile_error!(
            "DSA Tracker supports Windows and Linux for now (macOS is a later extension point)"
        );
    }
}

/// What a notification click does.
pub type OnClick = Box<dyn Fn() + Send + Sync + 'static>;

/// A controllable platform for tests.
#[derive(Debug)]
pub struct FakePlatform {
    pub mono: std::sync::atomic::AtomicI64,
    pub since_boot: std::sync::atomic::AtomicI64,
    pub boot: std::sync::Mutex<String>,
    pub autostart: std::sync::atomic::AtomicBool,
    /// Every notification shown: (title, body).
    pub notified: std::sync::Mutex<Vec<(String, String)>>,
}

impl FakePlatform {
    pub fn new(mono_ms: i64, boot_id: &str) -> Self {
        Self {
            mono: std::sync::atomic::AtomicI64::new(mono_ms),
            since_boot: std::sync::atomic::AtomicI64::new(mono_ms),
            autostart: std::sync::atomic::AtomicBool::new(false),
            notified: std::sync::Mutex::new(Vec::new()),
            boot: std::sync::Mutex::new(boot_id.to_string()),
        }
    }
    /// Awake time passes: both clocks advance.
    pub fn advance(&self, ms: i64) {
        self.mono.fetch_add(ms, std::sync::atomic::Ordering::SeqCst);
        self.since_boot
            .fetch_add(ms, std::sync::atomic::Ordering::SeqCst);
    }
    /// The machine sleeps: only the suspend-including clock advances.
    pub fn sleep(&self, ms: i64) {
        self.since_boot
            .fetch_add(ms, std::sync::atomic::Ordering::SeqCst);
    }
    pub fn reboot(&self, boot_id: &str, mono_ms: i64) {
        *self.boot.lock().unwrap() = boot_id.to_string();
        self.mono
            .store(mono_ms, std::sync::atomic::Ordering::SeqCst);
        self.since_boot
            .store(mono_ms, std::sync::atomic::Ordering::SeqCst);
    }
}

impl PlatformServices for FakePlatform {
    fn info(&self) -> PlatformInfo {
        PlatformInfo {
            os: "test",
            tray_click_supported: true,
            window_positioning_supported: true,
        }
    }
    fn mono_ms(&self) -> i64 {
        self.mono.load(std::sync::atomic::Ordering::SeqCst)
    }
    fn boot_id(&self) -> String {
        self.boot.lock().unwrap().clone()
    }
    fn since_boot_ms(&self) -> i64 {
        self.since_boot.load(std::sync::atomic::Ordering::SeqCst)
    }
    fn autostart_enabled(&self, _: &AppIdentity) -> Result<bool, String> {
        Ok(self.autostart.load(std::sync::atomic::Ordering::SeqCst))
    }
    fn set_autostart(&self, _: &AppIdentity, enabled: bool) -> Result<(), String> {
        self.autostart
            .store(enabled, std::sync::atomic::Ordering::SeqCst);
        Ok(())
    }
    fn notify(&self, _: &AppIdentity, title: &str, body: &str, _: OnClick) -> Result<(), String> {
        self.notified
            .lock()
            .unwrap()
            .push((title.to_string(), body.to_string()));
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn real_monotonic_clock_never_goes_backwards() {
        let p = current();
        let a = p.mono_ms();
        std::thread::sleep(std::time::Duration::from_millis(20));
        let b = p.mono_ms();
        assert!(b >= a + 15, "expected â‰¥15 ms to pass, got {}", b - a);
        assert!(!p.boot_id().is_empty());
        assert_eq!(
            p.boot_id(),
            p.boot_id(),
            "boot id is stable within a process"
        );
    }
}
