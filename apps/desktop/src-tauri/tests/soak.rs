//! Timing soak (NFR-5, P9.2): the real clock, heartbeat and store run an attempt for hours in a probe
//! process; then the process is killed, recovery runs, and the recorded time is compared with the
//! time that really passed (`Instant`). The budget is 1 s of drift per hour, plus the ≤ 500 ms the
//! kill itself loses (one heartbeat period).
//!
//! Not part of CI (it takes hours): `DSA_SOAK_SECS=28800 cargo test --test soak -- --ignored --nocapture`.
//! The machine must stay awake (sleep pauses an attempt by design, G-12), so on Windows the test asks
//! the system not to sleep while it runs; the display may still turn off.

use dsa_tracker_lib::{
    clock::SystemClock, platform, platform::PlatformServices, skeleton::Skeleton, store::Store,
    timing::Status,
};
use std::io::{BufRead, BufReader, Write};
use std::process::{Command, Stdio};
use std::sync::Arc;
use std::time::{Duration, Instant};

#[cfg(windows)]
fn keep_awake() {
    #[link(name = "kernel32")]
    extern "system" {
        fn SetThreadExecutionState(flags: u32) -> u32;
    }
    const ES_CONTINUOUS: u32 = 0x8000_0000;
    const ES_SYSTEM_REQUIRED: u32 = 0x0000_0001;
    // SAFETY: plain flags; the request ends when this thread or process exits.
    unsafe { SetThreadExecutionState(ES_CONTINUOUS | ES_SYSTEM_REQUIRED) };
}
#[cfg(not(windows))]
fn keep_awake() {}

#[test]
#[ignore = "takes hours; run by hand (see the module docs)"]
fn drift_stays_under_one_second_per_hour() {
    let secs: u64 = std::env::var("DSA_SOAK_SECS")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(8 * 3600);
    keep_awake();
    let dir = tempfile::tempdir().unwrap();
    let db = dir.path().join("soak.sqlite3");
    // Run a copy of the probe, so rebuilding the workspace meanwhile can replace the original.
    let probe = dir.path().join("heartbeat-probe.exe");
    std::fs::copy(env!("CARGO_BIN_EXE_heartbeat-probe"), &probe).unwrap();
    let p = platform::current();
    let awake_gap = |p: &dyn PlatformServices| p.since_boot_ms() - p.mono_ms();
    let gap_before = awake_gap(p);

    let mut child = Command::new(&probe)
        .arg(&db)
        .stdout(Stdio::piped())
        .spawn()
        .expect("spawn probe");
    let mut line = String::new();
    BufReader::new(child.stdout.take().unwrap())
        .read_line(&mut line)
        .unwrap();
    assert!(line.starts_with("running "), "probe: {line}");
    let started = Instant::now();
    let mut log = std::io::stderr();
    let step = Duration::from_secs(600.min(secs.max(1)));
    while started.elapsed() < Duration::from_secs(secs) {
        std::thread::sleep(step.min(Duration::from_secs(secs).saturating_sub(started.elapsed())));
        let _ = writeln!(
            log,
            "soak: {:.0} s elapsed",
            started.elapsed().as_secs_f64()
        );
    }
    child.kill().expect("kill probe");
    let ran_ms = started.elapsed().as_millis() as i64;
    child.wait().unwrap();
    let slept_ms = awake_gap(p) - gap_before;

    let store = Store::open(&db).unwrap();
    let core = Skeleton::new(store, Arc::new(SystemClock::new(p))).unwrap();
    let state = core.state().unwrap();
    assert_eq!(state.status, Status::Paused);
    let lost = ran_ms - state.elapsed_ms;
    let hours = ran_ms as f64 / 3_600_000.0;
    eprintln!(
        "soak result: ran {ran_ms} ms ({hours:.2} h), recorded {} ms, difference {lost} ms, \
         {:.0} ms per hour beyond the kill's heartbeat period; machine slept {slept_ms} ms",
        state.elapsed_ms,
        ((lost - 500).max(0) as f64) / hours.max(1e-9),
    );
    assert!(
        slept_ms < 2_000,
        "the machine slept during the soak ({slept_ms} ms): inconclusive"
    );
    assert!(state.elapsed_ms <= ran_ms + 100, "never inflates time");
    assert!(
        (lost as f64) <= 500.0 + 1_000.0 * hours,
        "drift {lost} ms over {hours:.2} h exceeds 1 s/h (+ 500 ms kill loss)"
    );
}
