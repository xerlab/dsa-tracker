//! DSA Tracker backend: owns the clock, storage and the tray shell (architecture.md §2).

pub mod clock;
pub mod heartbeat;
pub mod platform;
mod shell;
pub mod skeleton;
pub mod store;
pub mod timing;

use clock::SystemClock;
use serde::Deserialize;
use skeleton::{Skeleton, SkeletonState};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, Manager, WindowEvent};
use tauri_plugin_opener::OpenerExt;

type Core = Arc<Mutex<Skeleton>>;

fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}

#[tauri::command]
fn skeleton_state(core: tauri::State<'_, Core>) -> Result<SkeletonState, String> {
    core.lock().map_err(err)?.state().map_err(err)
}

#[tauri::command]
fn skeleton_toggle(app: AppHandle, core: tauri::State<'_, Core>) -> Result<SkeletonState, String> {
    let (state, _) = core.lock().map_err(err)?.toggle().map_err(err)?;
    update_tray(&app, &state);
    Ok(state)
}

#[tauri::command]
fn platform_info() -> platform::PlatformInfo {
    platform::current().info()
}

#[tauri::command]
fn platform_open_url(app: AppHandle, url: String) -> Result<(), String> {
    open_url(&app, &url)
}

/// Opens a web link in the default browser (FR-11, FR-18; never embeds the judge).
fn open_url(app: &AppHandle, url: &str) -> Result<(), String> {
    if !(url.starts_with("https://") || url.starts_with("http://")) {
        return Err("only web links can be opened".into());
    }
    // Test seam, debug builds only (testing-strategy.md §1 "stub the opener"): record instead of
    // launching a browser during E2E runs.
    #[cfg(debug_assertions)]
    if let Some(log) = std::env::var_os("DSA_STUB_OPENER") {
        use std::io::Write;
        let mut f = std::fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(log)
            .map_err(err)?;
        return writeln!(f, "{url}").map_err(err);
    }
    app.opener().open_url(url, None::<&str>).map_err(err)
}

/// App data directory (platform-integration.md §6). Debug builds accept `DSA_DATA_DIR` so tests
/// never touch the real profile.
fn data_dir(app: &tauri::App) -> tauri::Result<std::path::PathBuf> {
    #[cfg(debug_assertions)]
    if let Some(dir) = std::env::var_os("DSA_DATA_DIR") {
        return Ok(dir.into());
    }
    app.path().app_data_dir()
}

#[tauri::command]
fn platform_copy_text(_text: String) -> Result<(), String> {
    Err("clipboard arrives in phase 4".into())
}

#[derive(Deserialize)]
struct TrayStatusArg {
    tooltip: String,
}

#[tauri::command]
fn platform_tray_status(app: AppHandle, status: TrayStatusArg) -> Result<(), String> {
    if let Some(tray) = app.tray_by_id(shell::TRAY) {
        tray.set_tooltip(Some(status.tooltip)).map_err(err)?;
    }
    Ok(())
}

#[tauri::command]
fn platform_flyout_hide(app: AppHandle) -> Result<(), String> {
    shell::flyout(&app)
        .map(|w| w.hide())
        .transpose()
        .map_err(err)?;
    Ok(())
}

#[tauri::command]
fn platform_flyout_height(app: AppHandle, px: f64) -> Result<(), String> {
    // Phase 5 keeps the tray-side edge fixed while resizing; Phase 0 resizes only.
    if let Some(w) = shell::flyout(&app) {
        w.set_size(tauri::LogicalSize::new(640.0, px))
            .map_err(err)?;
    }
    Ok(())
}

fn update_tray(app: &AppHandle, state: &SkeletonState) {
    if let Some(tray) = app.tray_by_id(shell::TRAY) {
        let _ = tray.set_tooltip(Some(skeleton::tooltip(state)));
    }
}

/// Tray menu "Start / Pause": same as the ring; opening the problem on the first start (FR-11).
fn tray_toggle(app: &AppHandle) {
    let core = app.state::<Core>();
    let result = core.lock().map(|mut c| c.toggle());
    if let Ok(Ok((state, first_start))) = result {
        if first_start {
            let _ = open_url(app, state.problem_url);
        }
        update_tray(app, &state);
        let _ = app.emit("state-changed", ());
    }
}

pub(crate) fn quit(app: &AppHandle) {
    if let Ok(mut core) = app.state::<Core>().lock() {
        let _ = core.pause_if_running("quit");
    }
    app.exit(0);
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            // EC-19: a second launch focuses the existing flyout.
            shell::show_flyout(app, None);
        }))
        .plugin(tauri_plugin_opener::init())
        .manage(shell::ShellState::default())
        .setup(|app| {
            let dir = data_dir(app)?;
            std::fs::create_dir_all(&dir)?;
            let store = store::Store::open(&dir.join("dsa-tracker.sqlite3"))?;
            let clock = Arc::new(SystemClock::new(platform::current()));
            let core: Core = Arc::new(Mutex::new(Skeleton::new(store, clock)?));
            app.manage(core.clone());

            shell::build_tray(app.handle(), tray_toggle)?;

            let handle = app.handle().clone();
            heartbeat::spawn(core, move |state| update_tray(&handle, state));

            if let Some(win) = shell::flyout(app.handle()) {
                let handle = app.handle().clone();
                win.on_window_event(move |event| match event {
                    WindowEvent::Focused(false) => shell::on_blur(&handle),
                    WindowEvent::CloseRequested { api, .. } => {
                        // The flyout is created once and only hidden (architecture.md §2 rule 4).
                        api.prevent_close();
                        shell::on_blur(&handle);
                    }
                    _ => {}
                });
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            skeleton_state,
            skeleton_toggle,
            platform_info,
            platform_open_url,
            platform_copy_text,
            platform_tray_status,
            platform_flyout_hide,
            platform_flyout_height,
        ])
        .run(tauri::generate_context!())
        .expect("error while running DSA Tracker");
}
