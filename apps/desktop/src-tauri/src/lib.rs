//! DSA Tracker backend: owns the clock, storage and the tray shell (architecture.md §2).

pub mod backup;
pub mod clock;
pub mod domain;
pub mod heartbeat;
pub mod platform;
pub mod recovery;
pub mod scheduler;
mod shell;
pub mod skeleton;
pub mod store;
pub mod timing;

use clock::SystemClock;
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

// ---- Domain store (packages/core DomainStore over invoke; Rust stamps every event) ----

fn with_core<T>(
    core: &tauri::State<'_, Core>,
    f: impl FnOnce(&Skeleton) -> domain::DResult<T>,
) -> Result<T, String> {
    let core = core.lock().map_err(err)?;
    f(&core).map_err(err)
}

#[tauri::command]
fn domain_snapshot(core: tauri::State<'_, Core>) -> Result<domain::Snapshot, String> {
    with_core(&core, |c| c.store().snapshot(c.now()))
}

#[tauri::command]
fn domain_now(core: tauri::State<'_, Core>) -> Result<clock::Stamp, String> {
    with_core(&core, |c| Ok(c.now()))
}

#[tauri::command]
fn domain_append(
    app: AppHandle,
    core: tauri::State<'_, Core>,
    req: domain::AppendRequest,
) -> Result<domain::AppendResult, String> {
    let r = with_core(&core, |c| c.store().append_domain(&req, &c.now()))?;
    let _ = app.emit("domain-changed", r.event.seq);
    Ok(r)
}

#[tauri::command]
fn domain_session_start(core: tauri::State<'_, Core>) -> Result<domain::Session, String> {
    with_core(&core, |c| c.store().start_session(&c.now()))
}

#[tauri::command]
fn domain_session_end(core: tauri::State<'_, Core>, id: String) -> Result<domain::Session, String> {
    with_core(&core, |c| c.store().end_session(&id, &c.now()))
}

#[tauri::command]
fn domain_set_setting(
    core: tauri::State<'_, Core>,
    key: String,
    value: serde_json::Value,
) -> Result<(), String> {
    with_core(&core, |c| c.store().set_setting(&key, &value))
}

#[tauri::command]
fn domain_set_plan(
    core: tauri::State<'_, Core>,
    date: String,
    items: Vec<domain::PlanItem>,
) -> Result<(), String> {
    with_core(&core, |c| c.store().set_plan(&date, &items))
}

#[tauri::command]
fn domain_set_watched(
    core: tauri::State<'_, Core>,
    video_id: String,
    watched: bool,
) -> Result<(), String> {
    with_core(&core, |c| {
        c.store().set_watched(&video_id, watched, &c.now())
    })
}

#[tauri::command]
fn domain_save_challenge(
    core: tauri::State<'_, Core>,
    challenge: domain::Challenge,
) -> Result<(), String> {
    with_core(&core, |c| c.store().save_challenge(&challenge, &c.now()))
}

#[tauri::command]
fn domain_delete_challenge(core: tauri::State<'_, Core>, id: String) -> Result<(), String> {
    with_core(&core, |c| c.store().delete_challenge(&id, &c.now()))
}

/// Power hook (P3.3, G-12): the OS is about to sleep. Running attempts are paused with reason
/// "suspend". The suspend-excluding monotonic clock already keeps sleep out of recorded time
/// (TD-5); this marks the pause. The OS notification wiring arrives with the platform layer.
pub fn on_suspend(app: &AppHandle) {
    if let Ok(mut core) = app.state::<Core>().lock() {
        let _ = core.pause_if_running("suspend");
    }
    rust_paused(app);
}

/// Rust paused attempts on its own (sleep): the card reloads from the store and the tray stops
/// counting until the card sends a new status.
fn rust_paused(app: &AppHandle) {
    shell::clear_live(app);
    let _ = app.emit("power", "suspend");
    let _ = app.emit("power", "resume");
    let _ = app.emit("domain-reload", ());
}

#[tauri::command]
fn platform_info() -> platform::PlatformInfo {
    platform::current().info()
}

#[tauri::command]
fn platform_open_url(
    app: AppHandle,
    url: String,
    return_to_flyout: Option<bool>,
) -> Result<(), String> {
    open_url(&app, &url)?;
    // H-11: after opening a problem, the flyout comes back into view with its timer running.
    if return_to_flyout == Some(true) {
        shell::keep_open_after_link(&app);
    }
    Ok(())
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

/// Where the database lives, for the copy kept before a restore (H-18).
struct DataDir(std::path::PathBuf);

/// Where exports go (H-18): the Downloads folder (debug builds take `DSA_EXPORT_DIR`, for tests).
fn export_dir(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    #[cfg(debug_assertions)]
    if let Some(dir) = std::env::var_os("DSA_EXPORT_DIR") {
        return Ok(dir.into());
    }
    let p = app.path();
    p.download_dir()
        .or_else(|_| p.document_dir())
        .or_else(|_| p.home_dir())
        .map_err(err)
}

/// Writes `contents` as `<stem>-<today>.<ext>` (or `…-2`, `-3` if taken) in the export folder,
/// shows it in the file manager, and returns its path.
fn write_export(app: &AppHandle, stem: &str, ext: &str, contents: &[u8]) -> Result<String, String> {
    let dir = export_dir(app)?;
    std::fs::create_dir_all(&dir).map_err(err)?;
    let today = chrono::Local::now().format("%Y-%m-%d").to_string();
    let mut path = dir.join(format!("{stem}-{today}.{ext}"));
    let mut n = 2;
    while path.exists() {
        path = dir.join(format!("{stem}-{today}-{n}.{ext}"));
        n += 1;
    }
    std::fs::write(&path, contents).map_err(err)?;
    #[cfg(debug_assertions)]
    let reveal = std::env::var_os("DSA_EXPORT_DIR").is_none();
    #[cfg(not(debug_assertions))]
    let reveal = true;
    if reveal {
        let _ = app.opener().reveal_item_in_dir(&path);
    }
    Ok(path.to_string_lossy().into_owned())
}

/// H-18: a full backup of the personal data, as JSON in the Downloads folder.
#[tauri::command]
fn data_export_backup(app: AppHandle, core: tauri::State<'_, Core>) -> Result<String, String> {
    let backup = with_core(&core, |c| {
        c.store()
            .export_backup(&app.package_info().version.to_string(), &c.now().wall)
    })?;
    let json = serde_json::to_vec_pretty(&backup).map_err(err)?;
    write_export(&app, "dsa-tracker-backup", "json", &json)
}

/// H-18: progress for spreadsheets; the page builds the CSV (it has the catalog).
#[tauri::command]
fn data_save_csv(app: AppHandle, text: String) -> Result<String, String> {
    write_export(&app, "dsa-tracker-progress", "csv", text.as_bytes())
}

/// H-18: replaces all personal data with a backup's, after copying the database into backups/.
#[tauri::command]
fn data_restore_backup(
    app: AppHandle,
    core: tauri::State<'_, Core>,
    dir: tauri::State<'_, DataDir>,
    text: String,
) -> Result<backup::RestoreSummary, String> {
    let b: backup::Backup = serde_json::from_str(&text)
        .map_err(|_| "This file is not a DSA Tracker backup.".to_string())?;
    let stamp = chrono::Local::now().format("%Y-%m-%d-%H%M%S").to_string();
    let copy = dir
        .0
        .join("backups")
        .join(format!("dsa-tracker-{stamp}-pre-restore.sqlite3"));
    let summary = with_core(&core, |c| {
        c.store()
            .backup_to(&copy)
            .map_err(domain::DomainError::from)?;
        c.store().restore_backup(&b)
    })?;
    shell::clear_live(&app);
    let _ = app.emit("domain-reload", ());
    Ok(summary)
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

/// Launch at login (G-6): off by default; changed only by an explicit choice in Settings (P7).
fn with_identity<T>(
    app: &AppHandle,
    f: impl FnOnce(&platform::AppIdentity) -> Result<T, String>,
) -> Result<T, String> {
    let exe = std::env::current_exe().map_err(err)?;
    let id = &app.config().identifier;
    let name = app
        .config()
        .product_name
        .clone()
        .unwrap_or_else(|| "DSA Tracker".into());
    f(&platform::AppIdentity {
        id,
        name: &name,
        exe: &exe,
    })
}

#[tauri::command]
fn platform_autostart_get(app: AppHandle) -> Result<bool, String> {
    with_identity(&app, |a| platform::current().autostart_enabled(a))
}

#[tauri::command]
fn platform_autostart_set(app: AppHandle, enabled: bool) -> Result<(), String> {
    with_identity(&app, |a| platform::current().set_autostart(a, enabled))
}

/// The card sends the effective habit settings (defaults merged by core) at launch and on change.
#[tauri::command]
fn platform_set_habit(
    sched: tauri::State<'_, Mutex<scheduler::Scheduler>>,
    habit: scheduler::Habit,
) -> Result<(), String> {
    sched.lock().map_err(err)?.set_habit(habit);
    Ok(())
}

#[tauri::command]
fn platform_notify(app: AppHandle, title: String, body: String) -> Result<(), String> {
    notify(&app, &title, &body)
}

/// Shows a silent notification (FR-80). Debug builds accept `DSA_NOTIFY_LOG=<file>`, which records
/// it there instead, so E2E runs can read it (UI Automation does not reach the toast).
fn notify(app: &AppHandle, title: &str, body: &str) -> Result<(), String> {
    #[cfg(debug_assertions)]
    if let Some(log) = std::env::var_os("DSA_NOTIFY_LOG") {
        use std::io::Write;
        let mut f = std::fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(log)
            .map_err(err)?;
        return writeln!(f, "{title} | {body}").map_err(err);
    }
    // Q-7: clicking the notification opens the flyout.
    let handle = app.clone();
    let on_click: platform::OnClick = Box::new(move || shell::show_flyout(&handle, None));
    with_identity(app, |a| {
        platform::current().notify(a, title, body, on_click)
    })
}

/// The habit reminder (FR-81), checked on every heartbeat tick in local wall time.
fn check_reminder(app: &AppHandle) {
    let now = chrono::Local::now().naive_local();
    let (due, start) = match app.state::<Mutex<scheduler::Scheduler>>().lock() {
        Ok(mut s) => (s.take_due(now), s.take_start(now)),
        Err(_) => (None, false),
    };
    // Q-6: at the habit start the flyout opens, ready for the session.
    if start {
        shell::show_flyout(app, None);
    }
    if let Some(r) = due {
        let name = app
            .config()
            .product_name
            .clone()
            .unwrap_or_else(|| "DSA Tracker".into());
        let (title, body) = scheduler::text(&name, &r);
        // Off the heartbeat thread: showing a toast can take a moment.
        let app = app.clone();
        std::thread::spawn(move || {
            if let Err(e) = notify(&app, &title, &body) {
                eprintln!("habit reminder failed: {e}");
            }
        });
    }
}

#[tauri::command]
fn platform_tray_status(app: AppHandle, status: shell::TrayStatus) -> Result<(), String> {
    shell::set_status(&app, status).map_err(err)
}

/// The last database recovery, for Settings (Q-9).
struct RecoveryState(Option<recovery::RecoveryNote>);

#[tauri::command]
fn platform_recovery_get(state: tauri::State<RecoveryState>) -> Option<recovery::RecoveryNote> {
    state.0.clone()
}

/// The page applied the flyout insets `seq` (shell.rs `apply_layout`).
#[tauri::command]
fn platform_flyout_insets_applied(app: AppHandle, seq: u64) {
    shell::insets_applied(&app, seq);
}

#[tauri::command]
fn platform_flyout_hide(app: AppHandle) {
    shell::hide_flyout(&app);
}

#[tauri::command]
fn platform_flyout_height(app: AppHandle, px: f64) -> Result<(), String> {
    shell::resize(&app, px).map_err(err)
}

fn update_tray(app: &AppHandle, state: &SkeletonState) {
    if let Some(tray) = app.tray_by_id(shell::TRAY) {
        let _ = tray.set_tooltip(Some(skeleton::tooltip(state)));
    }
}

/// Tray menu "Start / Pause": the same as the ring (FR-11). The card owns the state machine (TD-16),
/// so the tray asks it to act; the card also opens the problem on a start.
fn tray_toggle(app: &AppHandle) {
    let _ = app.emit("tray-toggle", ());
}

/// Tray menu "Settings": shows the flyout and asks it to open Settings (Phase 7 builds the page).
fn tray_settings(app: &AppHandle) {
    shell::show_flyout(app, None);
    let _ = app.emit("open-settings", ());
}

pub(crate) fn quit(app: &AppHandle) {
    if let Ok(mut core) = app.state::<Core>().lock() {
        let _ = core.pause_if_running("quit");
    }
    app.exit(0);
}

pub fn run() {
    platform::before_gui();
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            // EC-19: a second launch focuses the existing flyout.
            shell::show_flyout(app, None);
        }))
        .plugin(tauri_plugin_opener::init())
        .manage(shell::ShellState::default())
        .manage(Mutex::new(scheduler::Scheduler::default()))
        .setup(|app| {
            let dir = data_dir(app)?;
            std::fs::create_dir_all(&dir)?;
            app.manage(DataDir(dir.clone()));
            // NFR-10: a damaged database is kept aside and the newest good backup restored.
            // Q-9: Settings tells the user, from a note kept beside the database.
            let (store, recovery) =
                store::Store::open_or_recover(&dir.join("dsa-tracker.sqlite3"))?;
            let today = chrono::Local::now().format("%Y-%m-%d").to_string();
            if let Some(note) = recovery::note(&recovery, &today) {
                eprintln!("database recovery: {recovery:?}");
                if let Err(e) = recovery::write(&dir, &note) {
                    eprintln!("recovery note not written: {e}");
                }
            }
            app.manage(RecoveryState(recovery::read(&dir)));
            let clock = Arc::new(SystemClock::new(platform::current()));
            let core: Core = Arc::new(Mutex::new(Skeleton::new(store, clock)?));
            app.manage(core.clone());

            shell::build_tray(app.handle(), tray_toggle, tray_settings)?;

            // The heartbeat persists running time, notices sleep (G-12) and keeps a running tray
            // tooltip current while the WebView is hidden (FR-82, EC-2).
            let handle = app.handle().clone();
            heartbeat::spawn(core, move |tick| {
                if !tick.suspended.is_empty() {
                    rust_paused(&handle);
                }
                shell::refresh_tooltip(&handle, tick.now.mono_ms);
                shell::refresh_tray_icon(&handle);
                check_reminder(&handle);
            });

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
            platform_tray_status,
            platform_set_habit,
            platform_notify,
            platform_autostart_get,
            platform_autostart_set,
            platform_flyout_hide,
            platform_flyout_insets_applied,
            platform_recovery_get,
            platform_flyout_height,
            domain_snapshot,
            domain_now,
            domain_append,
            domain_session_start,
            domain_session_end,
            domain_set_setting,
            domain_set_plan,
            domain_set_watched,
            domain_save_challenge,
            domain_delete_challenge,
            data_export_backup,
            data_save_csv,
            data_restore_backup,
        ])
        .run(tauri::generate_context!())
        .expect("error while running DSA Tracker");
}
