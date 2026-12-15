//! Tray + flyout shell (platform-integration.md §1–2). Uses Tauri's cross-platform tray/window APIs;
//! OS differences are expressed through `PlatformInfo` capability flags, never `cfg` here.

use serde::Deserialize;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, Rect, WebviewWindow};

pub const FLYOUT: &str = "flyout";
pub const TRAY: &str = "main";
/// Gap between the card and the work-area edge (the taskbar side included), as Windows' own tray
/// flyouts leave; physical px. The desktop shadow (`--flyout-shadow`, app.css) fades out within it.
const MARGIN: i32 = 12;
/// Room around the card for its desktop shadow (`--flyout-shadow` in app.css: 0 2px 12px), logical
/// px, in the order top, right, bottom, left: the 12 px blur, shifted 2 px down, has faded out by
/// then. The window is transparent outside the rounded card (platform-integration.md §1); the room
/// is trimmed at the work-area edges, so it never covers the taskbar.
/// The same on every side (H-12), so the card's place in the window changes only with the scale or
/// the taskbar edge, and a show almost never has to wait for the page.
const SHADOW_ROOM: [f64; 4] = [12.0; 4];
/// How long the hidden WebView keeps rendering before it is put to sleep (H-12): long enough for the
/// changes a hide often interrupts (Opening → Solving 1.6 s, the 6 s accept flash), so the page
/// reports the new height and the hidden window is resized before the next show.
const SLEEP_AFTER_HIDE: Duration = Duration::from_secs(8);
/// How long a show waits for the page to apply new insets before showing anyway.
const INSETS_WAIT: Duration = Duration::from_millis(150);
/// The card's width (`--flyout-width`), logical px.
const CARD_W: f64 = 640.0;

/// Shell state shared between tray and window events.
#[derive(Default)]
pub struct ShellState {
    /// The last tray icon rect (physical px), used to place the flyout when opened from the menu.
    pub anchor: Mutex<Option<(PhysicalPosition<i32>, tauri::PhysicalSize<u32>)>>,
    /// When the flyout was last hidden because it lost focus. A tray click arriving right after
    /// is the click that caused the blur, so it must not re-open the flyout.
    pub hidden_on_blur: Mutex<Option<Instant>>,
    /// While an attempt runs, the clock base the card sent, so the heartbeat can keep the tooltip
    /// current while the WebView is hidden (and its timers are throttled).
    pub live: Mutex<Option<TrayLive>>,
    /// The tooltip last set, to avoid redundant OS calls.
    pub tooltip: Mutex<String>,
    /// The tray state the card reported (idle | running | paused | overtime), kept for the per-state
    /// icon once it is designed.
    pub state: Mutex<String>,
    /// The card's height the page last reported, logical px (0 until the first report).
    pub card_h: Mutex<f64>,
    /// The insets last sent to the page (physical px).
    pub insets: Mutex<Option<[i32; 4]>>,
    /// A show waiting for the page to apply insets `seq` (the card moved inside the window).
    pub show_pending: Mutex<Option<u64>>,
    /// Sequence numbers for `flyout-insets`.
    pub seq: std::sync::atomic::AtomicU64,
    /// H-11: until then, losing focus (to the browser that is opening the problem) does not hide
    /// the flyout; it takes the focus back so the running timer stays in view.
    pub keep_until: Mutex<Option<Instant>>,
    /// Counts hides and shows; a pending sleep of the hidden WebView runs only if it is unchanged.
    pub visibility_gen: std::sync::atomic::AtomicU64,
    /// The tray icon shown: (taskbar light, size in px).
    pub tray_icon: Mutex<Option<(bool, u32)>>,
}

/// How long after opening a problem the flyout stays up through the browser taking focus.
const KEEP_AFTER_OPEN: Duration = Duration::from_secs(4);
/// The pause before taking the focus back, so the browser has finished activating.
const REFOCUS_AFTER: Duration = Duration::from_millis(350);

/// A problem is being opened in the browser (H-11): keep the flyout up, showing it if hidden, and
/// take the focus back once the browser has come up. No hide and re-show, so nothing flashes.
pub fn keep_open_after_link(app: &AppHandle) {
    let Some(win) = flyout(app) else { return };
    *app.state::<ShellState>().keep_until.lock().unwrap() = Some(Instant::now() + KEEP_AFTER_OPEN);
    if !win.is_visible().unwrap_or(false) {
        show_flyout(app, None);
    }
}

fn keeping(app: &AppHandle) -> bool {
    app.state::<ShellState>()
        .keep_until
        .lock()
        .unwrap()
        .is_some_and(|t| Instant::now() < t)
}

/// Where the card sits inside the transparent window, logical px. Sent to the page as
/// `flyout-insets`, which pads the page by these amounts.
#[derive(Clone, Copy, Debug, PartialEq, serde::Serialize)]
pub struct Insets {
    pub top: f64,
    pub right: f64,
    pub bottom: f64,
    pub left: f64,
    /// The page echoes it back (`platform_flyout_insets_applied`) once the padding is set.
    pub seq: u64,
}

/// The status the card sends (`TrayStatus` in packages/core/src/platform.ts).
#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrayStatus {
    /// idle | running | paused | overtime. The icon per state is an OPEN design item.
    pub state: String,
    pub tooltip: String,
    pub live: Option<TrayLive>,
}

/// A running attempt's clock: `elapsed_ms` was the attempt's time at monotonic `at_mono_ms`.
#[derive(Clone, Debug, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct TrayLive {
    pub elapsed_ms: i64,
    pub at_mono_ms: i64,
    /// Countdown target in seconds; `None` in stopwatch mode.
    pub target_sec: Option<i64>,
    pub name: String,
}

/// `formatDuration` in packages/core/src/time/format.ts.
fn format_duration(total_sec: i64) -> String {
    let t = total_sec.max(0);
    let (h, m, s) = (t / 3600, (t % 3600) / 60, t % 60);
    if h > 0 {
        format!("{h}:{m:02}:{s:02}")
    } else {
        format!("{m}:{s:02}")
    }
}

/// The running tooltip at monotonic time `now_mono`, exactly as `trayTooltip` in
/// packages/ui/src/card/view.ts words it: "29:58 · name", "1:05 over · name", "12:03 · name".
pub fn live_tooltip(live: &TrayLive, now_mono: i64) -> String {
    let elapsed = live.elapsed_ms + (now_mono - live.at_mono_ms).max(0);
    let sec = elapsed.div_euclid(1000);
    let clock = match live.target_sec {
        Some(t) if sec > t => format!("{} over", format_duration(sec - t)),
        Some(t) => format_duration(t - sec),
        None => format_duration(sec),
    };
    format!("{clock} · {}", live.name)
}

/// Applies a status from the card (FR-82).
pub fn set_status(app: &AppHandle, status: TrayStatus) -> tauri::Result<()> {
    let shell = app.state::<ShellState>();
    *shell.live.lock().unwrap() = status.live;
    // OPEN: icons — one placeholder icon for every state until the tray icon set is designed.
    *shell.state.lock().unwrap() = status.state;
    set_tooltip(app, status.tooltip)
}

/// Called by the heartbeat: keeps a running tooltip ticking while the WebView sleeps.
pub fn refresh_tooltip(app: &AppHandle, now_mono: i64) {
    let live = app.state::<ShellState>().live.lock().unwrap().clone();
    if let Some(live) = live {
        let _ = set_tooltip(app, live_tooltip(&live, now_mono));
    }
}

/// Rust paused the attempt on its own (sleep): drop the running clock until the card re-sends.
pub fn clear_live(app: &AppHandle) {
    *app.state::<ShellState>().live.lock().unwrap() = None;
}

fn set_tooltip(app: &AppHandle, text: String) -> tauri::Result<()> {
    let shell = app.state::<ShellState>();
    let mut last = shell.tooltip.lock().unwrap();
    if *last == text {
        return Ok(());
    }
    if let Some(tray) = app.tray_by_id(TRAY) {
        tray.set_tooltip(Some(&text))?;
    }
    // Test seam, debug builds only: the notification area does not expose tooltips to UI
    // Automation, so E2E runs read them from this log.
    #[cfg(debug_assertions)]
    if let Some(log) = std::env::var_os("DSA_TRAY_LOG") {
        use std::io::Write;
        if let Ok(mut f) = std::fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(log)
        {
            let _ = writeln!(f, "{text}");
        }
    }
    *last = text;
    Ok(())
}

/// Tray menu (platform-integration.md §1): Open · Start/Pause · Settings · Quit. "Open" comes first,
/// which is also the Linux fallback where the tray delivers no clicks (G-4).
pub fn build_tray(
    app: &AppHandle,
    on_toggle: fn(&AppHandle),
    on_settings: fn(&AppHandle),
) -> tauri::Result<TrayIcon> {
    let open = MenuItem::with_id(app, "open", "Open DSA Tracker", true, None::<&str>)?;
    let toggle = MenuItem::with_id(app, "toggle", "Start / Pause", true, None::<&str>)?;
    let settings = MenuItem::with_id(app, "settings", "Settings", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let sep = PredefinedMenuItem::separator(app)?;
    let menu = Menu::with_items(app, &[&open, &toggle, &settings, &sep, &quit])?;

    // H-15: the tree glyph, white or black to suit the taskbar; per-state icons stay OPEN.
    let (key, icon) = tray_icon_now(app);
    *app.state::<ShellState>().tray_icon.lock().unwrap() = Some(key);

    TrayIconBuilder::with_id(TRAY)
        .icon(icon)
        .tooltip("DSA Tracker")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(move |app, event| match event.id.as_ref() {
            "open" => show_flyout(app, None),
            "toggle" => on_toggle(app),
            "settings" => on_settings(app),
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

/// Tray icon PNGs by pixel size: (size, for a dark taskbar (white), for a light one (black)).
/// Generated from icons/tray/*.svg.
const TRAY_ICONS: [(u32, &[u8], &[u8]); 6] = [
    (
        16,
        include_bytes!("../icons/tray/dark/16x16.png"),
        include_bytes!("../icons/tray/light/16x16.png"),
    ),
    (
        20,
        include_bytes!("../icons/tray/dark/20x20.png"),
        include_bytes!("../icons/tray/light/20x20.png"),
    ),
    (
        24,
        include_bytes!("../icons/tray/dark/24x24.png"),
        include_bytes!("../icons/tray/light/24x24.png"),
    ),
    (
        32,
        include_bytes!("../icons/tray/dark/32x32.png"),
        include_bytes!("../icons/tray/light/32x32.png"),
    ),
    (
        40,
        include_bytes!("../icons/tray/dark/40x40.png"),
        include_bytes!("../icons/tray/light/40x40.png"),
    ),
    (
        48,
        include_bytes!("../icons/tray/dark/48x48.png"),
        include_bytes!("../icons/tray/light/48x48.png"),
    ),
];

/// The tray icon size for a display scale: 16 px at 100 %, the smallest drawn size that is not
/// smaller than that (so the system only ever scales down). Pure, tested.
pub fn tray_icon_size(scale: f64) -> u32 {
    let want = (16.0 * scale).round() as u32;
    TRAY_ICONS
        .iter()
        .map(|(n, _, _)| *n)
        .find(|n| *n >= want)
        .unwrap_or(48)
}

/// The tray icon to show now: (taskbar light, size) and the image.
fn tray_icon_now(app: &AppHandle) -> ((bool, u32), tauri::image::Image<'static>) {
    let light = crate::platform::current().taskbar_light().unwrap_or(false);
    let scale = flyout(app)
        .and_then(|w| w.scale_factor().ok())
        .unwrap_or(1.0);
    let size = tray_icon_size(scale);
    let (_, dark_png, light_png) = TRAY_ICONS
        .iter()
        .find(|(n, _, _)| *n == size)
        .expect("size from TRAY_ICONS");
    let png = if light { light_png } else { dark_png };
    let image = tauri::image::Image::from_bytes(png).expect("bundled tray icon is a valid PNG");
    ((light, size), image)
}

/// Called by the heartbeat: follows the taskbar's light/dark setting and the display scale, as
/// Windows' own tray icons do (H-15). Changes the icon only when one of them changed.
pub fn refresh_tray_icon(app: &AppHandle) {
    let (key, image) = tray_icon_now(app);
    let shell = app.state::<ShellState>();
    let mut last = shell.tray_icon.lock().unwrap();
    if *last == Some(key) {
        return;
    }
    if let Some(tray) = app.tray_by_id(TRAY) {
        if tray.set_icon(Some(image)).is_ok() {
            *last = Some(key);
        }
    }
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
    let info = crate::platform::current().info();
    let mut anchor = *shell.anchor.lock().unwrap();
    if rect.is_none() && !info.tray_click_supported {
        // H-23: no tray rect (Linux AppIndicator): open at the right end of the panel, where the
        // tray and the system menus are, on the monitor holding the cursor. Kept for resizes.
        if let Some(a) = panel_anchor(app, &win) {
            anchor = Some(a);
            *shell.anchor.lock().unwrap() = Some(a);
        }
    }
    let card_h = *shell.card_h.lock().unwrap();
    shell
        .visibility_gen
        .fetch_add(1, std::sync::atomic::Ordering::SeqCst);
    crate::platform::webview_memory_low(&win, false);
    let sent = apply_layout(
        app,
        &win,
        anchor,
        card_h,
        info.window_positioning_supported,
        false,
    )
    .ok()
    .flatten();
    if let Some(seq) = sent {
        // The card's place in the window changed (first show, or a new scale or taskbar edge):
        // show once the page has applied it.
        *shell.show_pending.lock().unwrap() = Some(seq);
        let app = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(INSETS_WAIT);
            insets_applied(&app, seq);
        });
        return;
    }
    // Shown at once, so Windows lets it take the focus.
    reveal(&win);
}

fn next_seq(shell: &ShellState) -> u64 {
    shell.seq.fetch_add(1, std::sync::atomic::Ordering::SeqCst) + 1
}

/// Takes the pending show if it is waiting for `seq`.
fn take_pending(app: &AppHandle, seq: u64) -> bool {
    let shell = app.state::<ShellState>();
    let mut p = shell.show_pending.lock().unwrap();
    if *p == Some(seq) {
        *p = None;
        true
    } else {
        false
    }
}

/// The page applied insets `seq`: finish a show that was waiting for them.
pub fn insets_applied(app: &AppHandle, seq: u64) {
    if take_pending(app, seq) {
        if let Some(win) = flyout(app) {
            reveal(&win);
        }
    }
}

/// Test seam, debug builds only: logs flyout events with the time (tools/e2e/perf.ps1 times
/// "show"; the others help tell why the flyout went away).
fn perf_log(_what: &str) {
    #[cfg(debug_assertions)]
    if let Some(log) = std::env::var_os("DSA_PERF_LOG") {
        use std::io::Write;
        if let Ok(mut f) = std::fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(log)
        {
            let now = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_millis())
                .unwrap_or(0);
            let _ = writeln!(f, "{_what} {now}");
        }
    }
}

fn reveal(win: &WebviewWindow) {
    perf_log("show");
    let _ = win.show();
    let _ = win.unminimize();
    let _ = win.set_focus();
}

/// Hides the flyout (timers keep running, FR-35) and lets the WebView use less memory meanwhile.
pub fn hide_flyout(app: &AppHandle) {
    perf_log("hide");
    *app.state::<ShellState>().keep_until.lock().unwrap() = None;
    if let Some(win) = flyout(app) {
        let _ = win.hide();
        sleep_later(app);
    }
}

/// Lets the hidden WebView use less memory and stop rendering (NFR-4), after `SLEEP_AFTER_HIDE`
/// unless the flyout was shown meanwhile. Until then it still renders, so a height change that
/// finishes after the hide is reported and the next show is in place (H-12).
fn sleep_later(app: &AppHandle) {
    use std::sync::atomic::Ordering::SeqCst;
    let gen = app
        .state::<ShellState>()
        .visibility_gen
        .fetch_add(1, SeqCst)
        + 1;
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(SLEEP_AFTER_HIDE);
        if app.state::<ShellState>().visibility_gen.load(SeqCst) != gen {
            return;
        }
        if let Some(win) = flyout(&app) {
            if !win.is_visible().unwrap_or(true) {
                crate::platform::webview_memory_low(&win, true);
            }
        }
    });
}

/// The work area of the monitor holding the anchor (or the primary monitor).
fn work_area(
    win: &WebviewWindow,
    anchor: Option<(PhysicalPosition<i32>, tauri::PhysicalSize<u32>)>,
) -> Option<Area> {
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
    Some(Area {
        left: wa.position.x,
        top: wa.position.y,
        right: wa.position.x + wa.size.width as i32,
        bottom: wa.position.y + wa.size.height as i32,
    })
}

/// Sizes and (where the platform allows) places the transparent window for a card `card_h`
/// logical px tall, anchored at the tray. When the card's place inside the window changed, the new
/// insets go to the page and their sequence number is returned. `visible_resize` matters only where
/// the move and the resize are two calls: growing moves first and shrinking resizes first.
fn apply_layout(
    app: &AppHandle,
    win: &WebviewWindow,
    anchor: Option<(PhysicalPosition<i32>, tauri::PhysicalSize<u32>)>,
    card_h: f64,
    positioned: bool,
    visible_resize: bool,
) -> tauri::Result<Option<u64>> {
    let card_h = if card_h > 0.0 { card_h } else { 200.0 };
    let scale = win.scale_factor()?;
    let card = tauri::LogicalSize::new(CARD_W, card_h).to_physical::<u32>(scale);
    let room = SHADOW_ROOM.map(|v| (v * scale).round() as i32);
    let (w, h) = (card.width as i32, card.height as i32);
    let placed = match (positioned, work_area(win, anchor)) {
        (true, Some(work)) => {
            let anchor = anchor.map(|(p, s)| Area {
                left: p.x,
                top: p.y,
                right: p.x + s.width as i32,
                bottom: p.y + s.height as i32,
            });
            let (x, y) = flyout_position(work, anchor, (w, h));
            let card = Area {
                left: x,
                top: y,
                right: x + w,
                bottom: y + h,
            };
            Some(with_shadow(card, work, room))
        }
        _ => None,
    };
    // Not placeable (e.g. Wayland): the full room on every side, wherever the system puts it.
    let (area, insets) = placed.unwrap_or((
        Area {
            left: 0,
            top: 0,
            right: w + room[1] + room[3],
            bottom: h + room[0] + room[2],
        },
        room,
    ));
    let size = tauri::PhysicalSize::new(
        (area.right - area.left) as u32,
        (area.bottom - area.top) as u32,
    );
    let pos = PhysicalPosition::new(area.left, area.top);

    // Tell the page first, and only when the card's place in the window changed.
    let sent = {
        let shell = app.state::<ShellState>();
        let mut last = shell.insets.lock().unwrap();
        if *last == Some(insets) {
            None
        } else {
            *last = Some(insets);
            Some(next_seq(&shell))
        }
    };
    if let Some(seq) = sent {
        let [t, r, b, l] = insets;
        let _ = app.emit(
            "flyout-insets",
            Insets {
                top: t as f64 / scale,
                right: r as f64 / scale,
                bottom: b as f64 / scale,
                left: l as f64 / scale,
                seq,
            },
        );
    }

    if placed.is_some() {
        // One move-and-resize where the OS allows it, so no frame shows the card shifted.
        crate::platform::set_window_bounds(win, pos, size, visible_resize)?;
    } else {
        win.set_size(size)?;
    }
    Ok(sent)
}

/// The window rect for a card at `card`: widened by `room` (top, right, bottom, left) for the
/// shadow, but kept inside the work area, so the transparent margin never covers the taskbar or
/// another screen. Returns the window rect and the card's insets in it (top, right, bottom, left).
/// Pure, tested.
pub fn with_shadow(card: Area, work: Area, room: [i32; 4]) -> (Area, [i32; 4]) {
    let [t, r, b, l] = room;
    let win = Area {
        left: (card.left - l).max(work.left.min(card.left)),
        top: (card.top - t).max(work.top.min(card.top)),
        right: (card.right + r).min(work.right.max(card.right)),
        bottom: (card.bottom + b).min(work.bottom.max(card.bottom)),
    };
    let insets = [
        card.top - win.top,
        win.right - card.right,
        win.bottom - card.bottom,
        card.left - win.left,
    ];
    (win, insets)
}

/// The panel corner of the monitor under the cursor (or the primary one), as a tray-icon anchor.
fn panel_anchor(
    app: &AppHandle,
    win: &WebviewWindow,
) -> Option<(PhysicalPosition<i32>, tauri::PhysicalSize<u32>)> {
    let monitor = app
        .cursor_position()
        .ok()
        .and_then(|c| win.monitor_from_point(c.x, c.y).ok().flatten())
        .or_else(|| win.primary_monitor().ok().flatten())?;
    let (p, s, wa) = (monitor.position(), monitor.size(), monitor.work_area());
    let screen = Area {
        left: p.x,
        top: p.y,
        right: p.x + s.width as i32,
        bottom: p.y + s.height as i32,
    };
    let work = Area {
        left: wa.position.x,
        top: wa.position.y,
        right: wa.position.x + wa.size.width as i32,
        bottom: wa.position.y + wa.size.height as i32,
    };
    let a = panel_corner(screen, work);
    Some((
        PhysicalPosition::new(a.left, a.top),
        tauri::PhysicalSize::new((a.right - a.left) as u32, (a.bottom - a.top) as u32),
    ))
}

/// H-23: where a tray icon without a known rect is taken to be: at the right end of the panel the
/// work area leaves out, at the bottom when only the bottom is reserved (KDE's default), otherwise
/// at the top (GNOME's top bar, also when no panel is reserved). `flyout_position` then opens the
/// flyout in that corner, growing away from the panel. Pure, tested.
pub fn panel_corner(screen: Area, work: Area) -> Area {
    let x = work.right - 1;
    if work.bottom < screen.bottom && work.top <= screen.top {
        Area {
            left: x,
            top: work.bottom,
            right: x + 1,
            bottom: screen.bottom,
        }
    } else {
        // Its middle is above the work area even with no panel reserved.
        Area {
            left: x,
            top: screen.top.min(work.top - 2),
            right: x + 1,
            bottom: work.top,
        }
    }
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

/// The card's height changed (platform-integration.md §2): resize to fit `px` logical pixels of
/// card plus the shadow room, keeping the tray-side edge where it is, so the flyout grows away from
/// the taskbar.
pub fn resize(app: &AppHandle, px: f64) -> tauri::Result<()> {
    let Some(win) = flyout(app) else {
        return Ok(());
    };
    let shell = app.state::<ShellState>();
    {
        let mut h = shell.card_h.lock().unwrap();
        if (*h - px).abs() < 0.5 {
            return Ok(());
        }
        *h = px;
    }
    // Placed even while hidden, from the last anchor, so the card's place inside the window stays
    // the same and the next show does not move it.
    let anchor = *shell.anchor.lock().unwrap();
    let positioned = crate::platform::current()
        .info()
        .window_positioning_supported;
    let visible = win.is_visible()?;
    apply_layout(app, &win, anchor, px, positioned, visible).map(|_| ())
}

pub fn on_blur(app: &AppHandle) {
    perf_log("blur");
    if keeping(app) {
        let app = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(REFOCUS_AFTER);
            if let Some(win) = flyout(&app) {
                if win.is_visible().unwrap_or(false) {
                    let _ = win.set_focus();
                }
            }
        });
        return;
    }
    if let Some(win) = flyout(app) {
        *app.state::<ShellState>().hidden_on_blur.lock().unwrap() = Some(Instant::now());
        let _ = win.hide();
        sleep_later(app);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // 1920x1080 screen; a 40 px taskbar on one edge.
    const W: i32 = 640;
    const H: i32 = 300;

    #[test]
    fn tray_icon_size_follows_the_scale_and_only_scales_down() {
        assert_eq!(tray_icon_size(1.0), 16);
        assert_eq!(tray_icon_size(1.25), 20);
        assert_eq!(tray_icon_size(1.5), 24);
        assert_eq!(tray_icon_size(1.75), 32);
        assert_eq!(tray_icon_size(2.0), 32);
        assert_eq!(tray_icon_size(3.5), 48);
    }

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
            (1920 - W - MARGIN, 1040 - H - MARGIN)
        );
        let middle = Area {
            left: 900,
            top: 1044,
            right: 924,
            bottom: 1076,
        };
        assert_eq!(
            flyout_position(work, Some(middle), (W, H)),
            (912 - W / 2, 1040 - H - MARGIN)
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
            (1920 - W - MARGIN, 40 + MARGIN)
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
            (1860 - W - MARGIN, 1080 - H - MARGIN)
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
        assert_eq!(
            flyout_position(left, Some(icon), (W, H)),
            (60 + MARGIN, 512 - H / 2)
        );
    }

    #[test]
    fn without_a_tray_rect_the_flyout_opens_in_the_panel_corner() {
        let screen = Area {
            left: 0,
            top: 0,
            right: 1920,
            bottom: 1080,
        };
        // GNOME: a 32 px top bar → top-right, under the bar.
        let gnome = Area { top: 32, ..screen };
        let at = flyout_position(gnome, Some(panel_corner(screen, gnome)), (W, H));
        assert_eq!(at, (1920 - W - MARGIN, 32 + MARGIN));
        // KDE: a 44 px bottom panel → bottom-right, above it.
        let kde = Area {
            bottom: 1036,
            ..screen
        };
        let at = flyout_position(kde, Some(panel_corner(screen, kde)), (W, H));
        assert_eq!(at, (1920 - W - MARGIN, 1036 - H - MARGIN));
        // No panel reserved → top-right; also on a second monitor to the right.
        let at = flyout_position(screen, Some(panel_corner(screen, screen)), (W, H));
        assert_eq!(at, (1920 - W - MARGIN, MARGIN));
        let right = Area {
            left: 1920,
            right: 3840,
            ..screen
        };
        let work = Area { top: 32, ..right };
        let at = flyout_position(work, Some(panel_corner(right, work)), (W, H));
        assert_eq!(at, (3840 - W - MARGIN, 32 + MARGIN));
    }

    #[test]
    fn a_taller_flyout_keeps_the_tray_edge() {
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
        let (_, y1) = flyout_position(work, Some(icon), (W, 200));
        let (_, y2) = flyout_position(work, Some(icon), (W, 700));
        assert_eq!(y1 + 200, y2 + 700, "bottom edge stays fixed");
        let top = Area {
            top: 40,
            bottom: 1080,
            ..work
        };
        let up = Area {
            top: 4,
            bottom: 36,
            ..icon
        };
        assert_eq!(
            flyout_position(top, Some(up), (W, 200)).1,
            flyout_position(top, Some(up), (W, 700)).1,
            "top edge stays fixed"
        );
    }

    #[test]
    fn live_tooltip_counts_down_then_over_like_the_card() {
        let live = TrayLive {
            elapsed_ms: 1_500,
            at_mono_ms: 10_000,
            target_sec: Some(1800),
            name: "Summation of Four".into(),
        };
        assert_eq!(live_tooltip(&live, 10_000), "29:59 · Summation of Four");
        assert_eq!(live_tooltip(&live, 10_600), "29:58 · Summation of Four");
        assert_eq!(
            live_tooltip(&live, 10_000 + 1_798_500),
            "0:00 · Summation of Four"
        );
        assert_eq!(
            live_tooltip(&live, 10_000 + 1_864_000),
            "1:05 over · Summation of Four"
        );
        let watch = TrayLive {
            target_sec: None,
            ..live
        };
        assert_eq!(
            live_tooltip(&watch, 10_000 + 3_600_000),
            "1:00:01 · Summation of Four"
        );
        // A stale base never runs backwards.
        assert_eq!(live_tooltip(&watch, 0), "0:01 · Summation of Four");
    }

    #[test]
    fn no_icon_rect_uses_the_bottom_right_corner() {
        let work = Area {
            left: -1920,
            top: 0,
            right: 0,
            bottom: 1040,
        };
        assert_eq!(
            flyout_position(work, None, (W, H)),
            (-W - MARGIN, 1040 - H - MARGIN)
        );
    }

    #[test]
    fn shadow_room_is_trimmed_at_the_work_area_so_it_never_covers_the_taskbar() {
        let work = Area {
            left: 0,
            top: 0,
            right: 1920,
            bottom: 1040,
        };
        // Bottom-right placement: MARGIN px from the right and bottom work-area edges.
        let card = Area {
            left: 1920 - MARGIN - 640,
            top: 1040 - MARGIN - 300,
            right: 1920 - MARGIN,
            bottom: 1040 - MARGIN,
        };
        let room = [32, 48, 64, 48];
        let (win, insets) = with_shadow(card, work, room);
        assert_eq!(insets, [32, MARGIN, MARGIN, 48]);
        assert_eq!(win.right, 1920);
        assert_eq!(win.bottom, 1040);
        // Room in the open: the full pad on every side.
        let mid = Area {
            left: 600,
            top: 300,
            right: 1240,
            bottom: 600,
        };
        assert_eq!(with_shadow(mid, work, room).1, room);
        // A card that somehow overhangs the work area keeps its own edge (inset 0, never negative).
        let over = Area {
            left: -10,
            top: 300,
            right: 630,
            bottom: 600,
        };
        assert_eq!(with_shadow(over, work, room).1[3], 0);
    }
}
