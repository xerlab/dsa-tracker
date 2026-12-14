//! Tray + flyout shell (platform-integration.md §1–2). Uses Tauri's cross-platform tray/window APIs;
//! OS differences are expressed through `PlatformInfo` capability flags, never `cfg` here.

use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, PhysicalPosition, Rect, WebviewWindow};

pub const FLYOUT: &str = "flyout";
pub const TRAY: &str = "main";
const MARGIN: i32 = 8;

/// Shell state shared between tray and window events.
#[derive(Default)]
pub struct ShellState {
    /// The last tray icon rect (physical px), used to place the flyout when opened from the menu.
    pub anchor: Mutex<Option<(PhysicalPosition<i32>, tauri::PhysicalSize<u32>)>>,
    /// When the flyout was last hidden because it lost focus. A tray click arriving right after
    /// is the click that caused the blur, so it must not re-open the flyout.
    pub hidden_on_blur: Mutex<Option<Instant>>,
}

pub fn build_tray(app: &AppHandle, on_toggle: fn(&AppHandle)) -> tauri::Result<TrayIcon> {
    let open = MenuItem::with_id(app, "open", "Open DSA Tracker", true, None::<&str>)?;
    let toggle = MenuItem::with_id(app, "toggle", "Start / Pause", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let sep = PredefinedMenuItem::separator(app)?;
    let menu = Menu::with_items(app, &[&open, &toggle, &sep, &quit])?;

    // OPEN: icons — placeholder until the tray icon set is designed (icons-fonts-assets.md).
    let icon = app
        .default_window_icon()
        .cloned()
        .expect("bundle icon is configured");

    TrayIconBuilder::with_id(TRAY)
        .icon(icon)
        .tooltip("DSA Tracker")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(move |app, event| match event.id.as_ref() {
            "open" => show_flyout(app, None),
            "toggle" => on_toggle(app),
            "quit" => crate::quit(app),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                rect,
                ..
            } = event
            {
                toggle_flyout(tray.app_handle(), Some(rect));
            }
        })
        .build(app)
}

pub fn flyout(app: &AppHandle) -> Option<WebviewWindow> {
    app.get_webview_window(FLYOUT)
}

pub fn toggle_flyout(app: &AppHandle, rect: Option<Rect>) {
    let Some(win) = flyout(app) else { return };
    if win.is_visible().unwrap_or(false) {
        let _ = win.hide();
        return;
    }
    let shell = app.state::<ShellState>();
    let just_hidden = shell
        .hidden_on_blur
        .lock()
        .unwrap()
        .is_some_and(|t| t.elapsed() < Duration::from_millis(300));
    if just_hidden {
        return; // this click is what blurred (and hid) the flyout
    }
    show_flyout(app, rect);
}

pub fn show_flyout(app: &AppHandle, rect: Option<Rect>) {
    let Some(win) = flyout(app) else { return };
    let shell = app.state::<ShellState>();
    if let Some(rect) = rect {
        let scale = win.scale_factor().unwrap_or(1.0);
        let pos = rect.position.to_physical::<i32>(scale);
        let size = rect.size.to_physical::<u32>(scale);
        *shell.anchor.lock().unwrap() = Some((pos, size));
    }
    let anchor = *shell.anchor.lock().unwrap();
    if crate::platform::current()
        .info()
        .window_positioning_supported
    {
        if let Some(pos) = place(&win, anchor) {
            let _ = win.set_position(pos);
        }
    }
    let _ = win.show();
    let _ = win.unminimize();
    let _ = win.set_focus();
}

/// Anchor the flyout at the tray: grow away from the taskbar edge, clamp to the work area.
fn place(
    win: &WebviewWindow,
    anchor: Option<(PhysicalPosition<i32>, tauri::PhysicalSize<u32>)>,
) -> Option<PhysicalPosition<i32>> {
    let size = win.outer_size().ok()?;
    let monitor = match anchor {
        Some((p, s)) => win
            .monitor_from_point(
                p.x as f64 + s.width as f64 / 2.0,
                p.y as f64 + s.height as f64 / 2.0,
            )
            .ok()
            .flatten(),
        None => None,
    }
    .or_else(|| win.primary_monitor().ok().flatten())?;
    let wa = monitor.work_area();
    let work = Area {
        left: wa.position.x,
        top: wa.position.y,
        right: wa.position.x + wa.size.width as i32,
        bottom: wa.position.y + wa.size.height as i32,
    };
    let anchor = anchor.map(|(p, s)| Area {
        left: p.x,
        top: p.y,
        right: p.x + s.width as i32,
        bottom: p.y + s.height as i32,
    });
    let (x, y) = flyout_position(work, anchor, (size.width as i32, size.height as i32));
    Some(PhysicalPosition::new(x, y))
}

/// A rectangle in physical pixels.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Area {
    pub left: i32,
    pub top: i32,
    pub right: i32,
    pub bottom: i32,
}

/// Where the flyout goes (platform-integration.md §2): next to the tray icon, on the work-area side
/// facing away from the taskbar edge, clamped inside the work area. With no known icon rect it
/// takes the bottom-right corner. Pure, so it's unit-tested for every taskbar edge.
pub fn flyout_position(work: Area, icon: Option<Area>, (w, h): (i32, i32)) -> (i32, i32) {
    let clamp_x = |x: i32| {
        x.clamp(
            work.left + MARGIN,
            (work.right - w - MARGIN).max(work.left + MARGIN),
        )
    };
    let clamp_y = |y: i32| {
        y.clamp(
            work.top + MARGIN,
            (work.bottom - h - MARGIN).max(work.top + MARGIN),
        )
    };
    let Some(icon) = icon else {
        return (work.right - w - MARGIN, work.bottom - h - MARGIN);
    };
    let (cx, cy) = ((icon.left + icon.right) / 2, (icon.top + icon.bottom) / 2);
    if cy >= work.bottom {
        (clamp_x(cx - w / 2), work.bottom - h - MARGIN) // taskbar at the bottom: grow upward
    } else if cy < work.top {
        (clamp_x(cx - w / 2), work.top + MARGIN) // taskbar at the top: grow downward
    } else if cx >= work.right {
        (work.right - w - MARGIN, clamp_y(cy - h / 2)) // taskbar on the right
    } else if cx < work.left {
        (work.left + MARGIN, clamp_y(cy - h / 2)) // taskbar on the left
    } else {
        (clamp_x(cx - w / 2), clamp_y(icon.top - h - MARGIN)) // icon inside the work area
    }
}

pub fn on_blur(app: &AppHandle) {
    if let Some(win) = flyout(app) {
        *app.state::<ShellState>().hidden_on_blur.lock().unwrap() = Some(Instant::now());
        let _ = win.hide();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // 1920x1080 screen; a 40 px taskbar on one edge.
    const W: i32 = 640;
    const H: i32 = 300;

    #[test]
    fn bottom_taskbar_sits_above_the_tray_and_clamps_right() {
        let work = Area {
            left: 0,
            top: 0,
            right: 1920,
            bottom: 1040,
        };
        let icon = Area {
            left: 1800,
            top: 1044,
            right: 1824,
            bottom: 1076,
        };
        assert_eq!(
            flyout_position(work, Some(icon), (W, H)),
            (1920 - W - 8, 1040 - H - 8)
        );
        let middle = Area {
            left: 900,
            top: 1044,
            right: 924,
            bottom: 1076,
        };
        assert_eq!(
            flyout_position(work, Some(middle), (W, H)),
            (912 - W / 2, 1040 - H - 8)
        );
    }

    #[test]
    fn top_taskbar_grows_downward() {
        let work = Area {
            left: 0,
            top: 40,
            right: 1920,
            bottom: 1080,
        };
        let icon = Area {
            left: 1800,
            top: 4,
            right: 1824,
            bottom: 36,
        };
        assert_eq!(
            flyout_position(work, Some(icon), (W, H)),
            (1920 - W - 8, 48)
        );
    }

    #[test]
    fn side_taskbars_sit_beside_the_icon() {
        let right = Area {
            left: 0,
            top: 0,
            right: 1860,
            bottom: 1080,
        };
        let icon = Area {
            left: 1876,
            top: 1000,
            right: 1900,
            bottom: 1024,
        };
        assert_eq!(
            flyout_position(right, Some(icon), (W, H)),
            (1860 - W - 8, 1080 - H - 8)
        );
        let left = Area {
            left: 60,
            top: 0,
            right: 1920,
            bottom: 1080,
        };
        let icon = Area {
            left: 20,
            top: 500,
            right: 44,
            bottom: 524,
        };
        assert_eq!(flyout_position(left, Some(icon), (W, H)), (68, 512 - H / 2));
    }

    #[test]
    fn no_icon_rect_uses_the_bottom_right_corner() {
        let work = Area {
            left: -1920,
            top: 0,
            right: 0,
            bottom: 1040,
        };
        assert_eq!(flyout_position(work, None, (W, H)), (-W - 8, 1040 - H - 8));
    }
}
