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
    let (w, h) = (size.width as i32, size.height as i32);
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
    let (left, top) = (wa.position.x, wa.position.y);
    let (right, bottom) = (left + wa.size.width as i32, top + wa.size.height as i32);

    let Some((p, s)) = anchor else {
        // Opened from the menu or a second launch with no known tray rect: bottom-right corner.
        return Some(PhysicalPosition::new(
            right - w - MARGIN,
            bottom - h - MARGIN,
        ));
    };
    let (cx, cy) = (p.x + s.width as i32 / 2, p.y + s.height as i32 / 2);
    let clamp_x = |x: i32| x.clamp(left + MARGIN, (right - w - MARGIN).max(left + MARGIN));
    let clamp_y = |y: i32| y.clamp(top + MARGIN, (bottom - h - MARGIN).max(top + MARGIN));
    let pos = if cy >= bottom {
        PhysicalPosition::new(clamp_x(cx - w / 2), bottom - h - MARGIN) // taskbar at the bottom
    } else if cy < top {
        PhysicalPosition::new(clamp_x(cx - w / 2), top + MARGIN) // taskbar at the top
    } else if cx >= right {
        PhysicalPosition::new(right - w - MARGIN, clamp_y(cy - h / 2)) // right
    } else if cx < left {
        PhysicalPosition::new(left + MARGIN, clamp_y(cy - h / 2)) // left
    } else {
        PhysicalPosition::new(clamp_x(cx - w / 2), clamp_y(p.y - h - MARGIN)) // tray inside the work area
    };
    Some(pos)
}

pub fn on_blur(app: &AppHandle) {
    if let Some(win) = flyout(app) {
        *app.state::<ShellState>().hidden_on_blur.lock().unwrap() = Some(Instant::now());
        let _ = win.hide();
    }
}
