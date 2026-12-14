//! Test helper (not shipped): starts an attempt against the database given as the first argument,
//! runs the real heartbeat, prints "running <attempt id>" and then waits to be killed.
//! tests/kill_recover.rs kills it and checks recovery (AC-62, EC-3).
//! Mode (second argument): "skeleton" (default) uses the walking-skeleton toggle; "domain" appends
//! a `start` through the domain store, as the TS tracker does over `domain_append`.

use dsa_tracker_lib::{
    clock::SystemClock,
    domain::{AppendRequest, NewAttempt},
    heartbeat, platform,
    skeleton::Skeleton,
    store::Store,
};
use std::io::Write;
use std::sync::{Arc, Mutex};

fn main() {
    let mut args = std::env::args().skip(1);
    let path = args
        .next()
        .expect("usage: heartbeat-probe <db-path> [skeleton|domain]");
    let mode = args.next().unwrap_or_else(|| "skeleton".into());
    let store = Store::open(std::path::Path::new(&path)).expect("open store");
    let mut core =
        Skeleton::new(store, Arc::new(SystemClock::new(platform::current()))).expect("core");
    let id = if mode == "domain" {
        let req = AppendRequest {
            attempt_id: None,
            new_attempt: Some(NewAttempt {
                problem_id: "CF677-D2-A".into(),
                target_sec: Some(1800),
                target_source: Some("default".into()),
                clock_mode: "countdown".into(),
                catalog_version: "jts-7.0".into(),
            }),
            kind: "start".into(),
            payload: None,
            undoes_seq: None,
            session_id: None,
            running_after: true,
        };
        core.store()
            .append_domain(&req, &core.now())
            .expect("start")
            .attempt
            .id
    } else {
        let (state, _) = core.toggle().expect("start");
        assert_eq!(format!("{:?}", state.status), "Running");
        state.problem_id.to_string()
    };
    let core = Arc::new(Mutex::new(core));
    heartbeat::spawn(core, |_| {});
    println!("running {id}");
    std::io::stdout().flush().unwrap();
    loop {
        std::thread::park();
    }
}
