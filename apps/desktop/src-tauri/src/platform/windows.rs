//! Windows 10/11 platform services.

use super::{PlatformInfo, PlatformServices};
use std::sync::OnceLock;

#[link(name = "kernel32")]
extern "system" {
    /// 100 ns units since boot, **excluding** time spent in sleep/hibernate.
    fn QueryUnbiasedInterruptTime(unbiased_time: *mut u64) -> i32;
    /// ms since boot, including sleep. Used only to estimate the boot time for the boot id.
    fn GetTickCount64() -> u64;
}

pub struct WindowsPlatform;

impl PlatformServices for WindowsPlatform {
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
}
