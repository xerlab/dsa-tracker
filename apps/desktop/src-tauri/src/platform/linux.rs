//! Linux platform services (Ubuntu GNOME + AppIndicator, KDE Plasma; G-4, G-5).

use super::{PlatformInfo, PlatformServices};
use std::sync::OnceLock;

pub struct LinuxPlatform;

impl PlatformServices for LinuxPlatform {
    fn info(&self) -> PlatformInfo {
        let wayland = std::env::var_os("WAYLAND_DISPLAY").is_some();
        PlatformInfo {
            os: "linux",
            // AppIndicator/StatusNotifierItem delivers no click events (risk R1). G-4 asks to try
            // direct activation first; until that's verified on hardware, assume menu-only.
            tray_click_supported: false,
            window_positioning_supported: !wayland,
        }
    }

    fn mono_ms(&self) -> i64 {
        // CLOCK_MONOTONIC does not advance during suspend on Linux (unlike CLOCK_BOOTTIME).
        let mut ts = libc::timespec {
            tv_sec: 0,
            tv_nsec: 0,
        };
        // SAFETY: valid out-pointer and a supported clock id.
        unsafe { libc::clock_gettime(libc::CLOCK_MONOTONIC, &mut ts) };
        ts.tv_sec as i64 * 1000 + ts.tv_nsec as i64 / 1_000_000
    }

    fn boot_id(&self) -> String {
        static BOOT: OnceLock<String> = OnceLock::new();
        BOOT.get_or_init(|| {
            std::fs::read_to_string("/proc/sys/kernel/random/boot_id")
                .map(|s| format!("linux-{}", s.trim()))
                .unwrap_or_else(|_| "linux-unknown".to_string())
        })
        .clone()
    }
}
