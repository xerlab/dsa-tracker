//! Test helper (not shipped): starts the walking-skeleton attempt against the database given as the
//! first argument, runs the real heartbeat, prints "running" and then waits to be killed.
//! tests/kill_recover.rs kills it and checks recovery (AC-62, EC-3).

use dsa_tracker_lib::{clock::SystemClock, heartbeat, platform, skeleton::Skeleton, store::Store};
use std::io::Write;
use std::sync::{Arc, Mutex};

fn main() {
    let path = std::env::args()
        .nth(1)
        .expect("usage: heartbeat-probe <db-path>");
    let store = Store::open(std::path::Path::new(&path)).expect("open store");
    let mut core =
        Skeleton::new(store, Arc::new(SystemClock::new(platform::current()))).expect("core");
    let (state, _) = core.toggle().expect("start");
    assert_eq!(format!("{:?}", state.status), "Running");
    let core = Arc::new(Mutex::new(core));
    heartbeat::spawn(core, |_| {});
    println!("running");
    std::io::stdout().flush().unwrap();
    loop {
        std::thread::park();
    }
}
