//! Platform layer (architecture.md §3). Everything OS-specific lives under this module, behind the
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

/// A controllable platform for tests.
#[derive(Debug)]
pub struct FakePlatform {
    pub mono: std::sync::atomic::AtomicI64,
    pub boot: std::sync::Mutex<String>,
}

impl FakePlatform {
    pub fn new(mono_ms: i64, boot_id: &str) -> Self {
        Self {
            mono: std::sync::atomic::AtomicI64::new(mono_ms),
            boot: std::sync::Mutex::new(boot_id.to_string()),
        }
    }
    pub fn advance(&self, ms: i64) {
        self.mono.fetch_add(ms, std::sync::atomic::Ordering::SeqCst);
    }
    pub fn reboot(&self, boot_id: &str, mono_ms: i64) {
        *self.boot.lock().unwrap() = boot_id.to_string();
        self.mono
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
        assert!(b >= a + 15, "expected ≥15 ms to pass, got {}", b - a);
        assert!(!p.boot_id().is_empty());
        assert_eq!(
            p.boot_id(),
            p.boot_id(),
            "boot id is stable within a process"
        );
    }
}
