//! The heartbeat (state-management.md §4, data-model.md P3): while an attempt runs, persist the
//! current time at least once a second so a crash loses at most one period.

use crate::skeleton::{Skeleton, Tick};
use std::sync::{Arc, Mutex};
use std::time::Duration;

/// 500 ms keeps the worst-case loss well under the 1 s budget (AC-62).
pub const PERIOD: Duration = Duration::from_millis(500);

pub fn spawn<F>(core: Arc<Mutex<Skeleton>>, on_tick: F) -> std::thread::JoinHandle<()>
where
    F: Fn(&Tick) + Send + 'static,
{
    std::thread::Builder::new()
        .name("heartbeat".into())
        .spawn(move || loop {
            std::thread::sleep(PERIOD);
            let tick = match core.lock() {
                Ok(mut core) => core.tick(),
                Err(_) => return, // poisoned: the app is going down
            };
            match tick {
                Ok(t) => on_tick(&t),
                Err(e) => eprintln!("heartbeat failed: {e}"),
            }
        })
        .expect("spawn heartbeat thread")
}
