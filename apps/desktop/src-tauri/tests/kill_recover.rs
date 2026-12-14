//! Kill-and-recover with a real process kill (Phase 0 exit criterion, AC-62, EC-3, FR-92).
//! A probe process starts an attempt and heartbeats; we kill it hard after ~2.5 s, relaunch the
//! domain on the same database, and require: status Paused, and recorded time within 1 s of the
//! time the process actually ran.

use dsa_tracker_lib::{
    clock::SystemClock, platform, skeleton::Skeleton, store::Store, timing::Status,
};
use std::io::{BufRead, BufReader};
use std::process::{Command, Stdio};
use std::sync::Arc;
use std::time::{Duration, Instant};

#[test]
fn killed_attempt_is_restored_paused_with_at_most_one_second_lost() {
    let dir = tempfile::tempdir().unwrap();
    let db = dir.path().join("kill.sqlite3");

    let mut child = Command::new(env!("CARGO_BIN_EXE_heartbeat-probe"))
        .arg(&db)
        .stdout(Stdio::piped())
        .spawn()
        .expect("spawn probe");
    let mut line = String::new();
    BufReader::new(child.stdout.take().unwrap())
        .read_line(&mut line)
        .unwrap();
    assert_eq!(line.trim(), "running");
    let started = Instant::now();

    std::thread::sleep(Duration::from_millis(2_500));
    child.kill().expect("kill probe"); // TerminateProcess / SIGKILL: no cleanup runs
    let ran_for = started.elapsed();
    child.wait().unwrap();

    // Relaunch: recovery runs inside Skeleton::new.
    let store = Store::open(&db).unwrap();
    let core = Skeleton::new(store, Arc::new(SystemClock::new(platform::current()))).unwrap();
    let state = core.state().unwrap();

    assert_eq!(state.status, Status::Paused, "restored as Paused");
    assert!(state.recovered, "flagged as recovered");
    let ran_ms = ran_for.as_millis() as i64;
    let lost = ran_ms - state.elapsed_ms;
    eprintln!(
        "ran ≈{ran_ms} ms, recorded {} ms, lost {lost} ms",
        state.elapsed_ms
    );
    assert!(lost <= 1_000, "lost {lost} ms (> 1 s)");
    assert!(state.elapsed_ms <= ran_ms + 100, "never inflates time");

    // Time keeps not counting while it's paused.
    std::thread::sleep(Duration::from_millis(300));
    assert_eq!(core.state().unwrap().elapsed_ms, state.elapsed_ms);
}
