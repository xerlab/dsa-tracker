//! Kill-and-recover with a real process kill (AC-62, EC-3, FR-92; Phase 0 and Phase 3 exit).
//! A probe process starts an attempt and heartbeats; we kill it hard after ~2.5 s, relaunch on the
//! same database, and require: status Paused, and recorded time within 1 s of the time the
//! process actually ran.

use dsa_tracker_lib::{
    clock::SystemClock,
    platform,
    skeleton::Skeleton,
    store::Store,
    timing::{summarize, Status},
};
use std::io::{BufRead, BufReader};
use std::path::Path;
use std::process::{Command, Stdio};
use std::sync::Arc;
use std::time::{Duration, Instant};

/// Runs the probe in `mode`, kills it after ~2.5 s; returns the attempt id and how long it ran.
fn run_and_kill(db: &Path, mode: &str) -> (String, i64) {
    let mut child = Command::new(env!("CARGO_BIN_EXE_heartbeat-probe"))
        .arg(db)
        .arg(mode)
        .stdout(Stdio::piped())
        .spawn()
        .expect("spawn probe");
    let mut line = String::new();
    BufReader::new(child.stdout.take().unwrap())
        .read_line(&mut line)
        .unwrap();
    let id = line
        .trim()
        .strip_prefix("running ")
        .expect("probe running")
        .to_string();
    let started = Instant::now();
    std::thread::sleep(Duration::from_millis(2_500));
    child.kill().expect("kill probe"); // TerminateProcess / SIGKILL: no cleanup runs
    let ran = started.elapsed().as_millis() as i64;
    child.wait().unwrap();
    (id, ran)
}

fn check_loss(ran_ms: i64, recorded_ms: i64) {
    let lost = ran_ms - recorded_ms;
    eprintln!("ran ≈{ran_ms} ms, recorded {recorded_ms} ms, lost {lost} ms");
    assert!(lost <= 1_000, "lost {lost} ms (> 1 s)");
    assert!(recorded_ms <= ran_ms + 100, "never inflates time");
}

#[test]
fn killed_attempt_is_restored_paused_with_at_most_one_second_lost() {
    let dir = tempfile::tempdir().unwrap();
    let db = dir.path().join("kill.sqlite3");
    let (_, ran_ms) = run_and_kill(&db, "skeleton");

    // Relaunch: recovery runs inside Skeleton::new.
    let store = Store::open(&db).unwrap();
    let core = Skeleton::new(store, Arc::new(SystemClock::new(platform::current()))).unwrap();
    let state = core.state().unwrap();
    assert_eq!(state.status, Status::Paused, "restored as Paused");
    assert!(state.recovered, "flagged as recovered");
    check_loss(ran_ms, state.elapsed_ms);

    // Time keeps not counting while it's paused.
    std::thread::sleep(Duration::from_millis(300));
    assert_eq!(core.state().unwrap().elapsed_ms, state.elapsed_ms);
}

#[test]
fn killed_domain_attempt_is_closed_by_a_recovered_pause() {
    let dir = tempfile::tempdir().unwrap();
    let db = dir.path().join("kill-domain.sqlite3");
    let (id, ran_ms) = run_and_kill(&db, "domain");

    let store = Store::open(&db).unwrap();
    let core = Skeleton::new(store, Arc::new(SystemClock::new(platform::current()))).unwrap();
    let snap = core.store().snapshot(core.now()).unwrap();
    let events: Vec<_> = snap.events.iter().filter(|e| e.attempt_id == id).collect();
    assert_eq!(
        events.iter().map(|e| e.kind.as_str()).collect::<Vec<_>>(),
        ["start", "pause"]
    );
    assert_eq!(events[1].payload.as_ref().unwrap()["reason"], "recovered");
    assert!(core.store().open_attempts().unwrap().is_empty());
    let recorded = summarize(&core.store().events(&id).unwrap(), None).elapsed_ms;
    check_loss(ran_ms, recorded);
}
