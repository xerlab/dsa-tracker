//! Linux platform services (Ubuntu GNOME + AppIndicator, KDE Plasma; G-4, G-5).

use super::{xdg, AppIdentity, PlatformInfo, PlatformServices};
use std::path::PathBuf;
use std::sync::OnceLock;

pub struct LinuxPlatform;

/// WebKitGTK has no memory target to set; the hidden view simply idles.
pub fn webview_memory_low(_win: &tauri::WebviewWindow, _low: bool) {}

/// `$XDG_CONFIG_HOME`, defaulting to `~/.config`.
fn config_home() -> Result<PathBuf, String> {
    match std::env::var_os("XDG_CONFIG_HOME").filter(|v| !v.is_empty()) {
        Some(dir) => Ok(PathBuf::from(dir)),
        None => std::env::var_os("HOME")
            .map(|h| PathBuf::from(h).join(".config"))
            .ok_or_else(|| "HOME is not set".to_string()),
    }
}

// time_t and c_long are i64 on 64-bit Linux but i32 on 32-bit targets: the casts are needed there.
#[allow(clippy::unnecessary_cast)]
fn clock_ms(id: libc::clockid_t) -> i64 {
    let mut ts = libc::timespec {
        tv_sec: 0,
        tv_nsec: 0,
    };
    // SAFETY: valid out-pointer and a supported clock id.
    unsafe { libc::clock_gettime(id, &mut ts) };
    ts.tv_sec as i64 * 1000 + ts.tv_nsec as i64 / 1_000_000
}

fn env(key: &str) -> Option<std::ffi::OsString> {
    std::env::var_os(key).filter(|v| !v.is_empty())
}

/// H-23: Wayland lets no app place its own window, so the flyout would open wherever the compositor
/// puts it (mid-screen on GNOME). Where XWayland is running (`DISPLAY` is set), GTK is asked to use
/// it, so the flyout can open in the panel corner. A `GDK_BACKEND` the user set is kept. Called
/// first thing in `run`, before GTK starts and while the process has one thread.
pub fn prefer_xwayland() {
    if env("WAYLAND_DISPLAY").is_some() && env("DISPLAY").is_some() && env("GDK_BACKEND").is_none()
    {
        std::env::set_var("GDK_BACKEND", "x11");
    }
}

impl PlatformServices for LinuxPlatform {
    fn info(&self) -> PlatformInfo {
        // Native Wayland only when GTK is not on XWayland (see `prefer_xwayland`).
        let wayland = env("WAYLAND_DISPLAY").is_some()
            && env("GDK_BACKEND").is_none_or(|b| !b.to_string_lossy().starts_with("x11"));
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
        clock_ms(libc::CLOCK_MONOTONIC)
    }

    fn since_boot_ms(&self) -> i64 {
        clock_ms(libc::CLOCK_BOOTTIME)
    }

    fn autostart_enabled(&self, app: &AppIdentity) -> Result<bool, String> {
        Ok(xdg::is_enabled(&xdg::entry_path(&config_home()?, app.id)))
    }

    fn set_autostart(&self, app: &AppIdentity, enabled: bool) -> Result<(), String> {
        // An AppImage runs from a temporary mount: start the AppImage file itself.
        let exe = std::env::var_os("APPIMAGE")
            .map(PathBuf::from)
            .unwrap_or_else(|| app.exe.to_path_buf());
        let path = xdg::entry_path(&config_home()?, app.id);
        xdg::set_enabled(&path, &xdg::desktop_entry(app.name, &exe), enabled)
            .map_err(|e| e.to_string())
    }

    fn notify(
        &self,
        app: &AppIdentity,
        title: &str,
        body: &str,
        on_click: super::OnClick,
    ) -> Result<(), String> {
        let handle = notify_rust::Notification::new()
            .appname(app.name)
            .summary(title)
            .body(body)
            .action("default", app.name)
            .hint(notify_rust::Hint::SuppressSound(true))
            .show()
            .map_err(|e| e.to_string())?;
        // A click on the notification body is the "default" action (Q-7: open the flyout).
        // Waiting blocks until it closes, so it gets its own thread.
        std::thread::spawn(move || {
            handle.wait_for_action(|action| {
                if action == "default" {
                    on_click();
                }
            })
        });
        Ok(())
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
