//! Phase 0 walking-skeleton domain: one hard-coded problem with start / pause / resume,
//! persisted as events with a heartbeat. Replaced by the full attempt machine in Phase 3.

use crate::clock::Clock;
use crate::store::{Result, Store};
use crate::timing::{summarize, EventKind, Status};
use serde::Serialize;
use std::sync::Arc;

pub const PROBLEM_ID: &str = "UVA 10168";
pub const PROBLEM_NAME: &str = "Summation of Four";
pub const PROBLEM_URL: &str =
    "https://uva.onlinejudge.org/index.php?option=onlinejudge&page=show_problem&problem=1109";

#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SkeletonState {
    pub problem_id: &'static str,
    pub problem_name: &'static str,
    pub problem_url: &'static str,
    pub status: Status,
    pub elapsed_ms: i64,
    pub recovered: bool,
}

pub struct Skeleton {
    store: Store,
    clock: Arc<dyn Clock>,
    attempt_id: String,
    recovered: bool,
}

impl Skeleton {
    /// Opens the attempt and runs crash recovery first (an interrupted attempt comes back Paused).
    pub fn new(store: Store, clock: Arc<dyn Clock>) -> Result<Self> {
        let recovered_ids = store.recover()?;
        let attempt_id = store.ensure_attempt(PROBLEM_ID, &clock.now())?;
        let recovered = recovered_ids.contains(&attempt_id);
        Ok(Self {
            store,
            clock,
            attempt_id,
            recovered,
        })
    }

    pub fn state(&self) -> Result<SkeletonState> {
        let now = self.clock.now();
        let s = summarize(&self.store.events(&self.attempt_id)?, Some(&now));
        Ok(SkeletonState {
            problem_id: PROBLEM_ID,
            problem_name: PROBLEM_NAME,
            problem_url: PROBLEM_URL,
            status: s.status,
            elapsed_ms: s.elapsed_ms,
            recovered: self.recovered && s.status == Status::Paused,
        })
    }

    /// ▶ / ❚❚: Ready → running (start), running → paused, paused → running (resume).
    /// Returns the new state and whether this was the first start (the caller opens the URL).
    pub fn toggle(&mut self) -> Result<(SkeletonState, bool)> {
        let now = self.clock.now();
        let status = summarize(&self.store.events(&self.attempt_id)?, Some(&now)).status;
        let kind = match status {
            Status::Ready => EventKind::Start,
            Status::Running => EventKind::Pause,
            Status::Paused => EventKind::Resume,
        };
        self.store.append(&self.attempt_id, kind, &now, None)?;
        if kind.opens_interval() {
            // Make the new interval durable immediately, not one heartbeat later.
            self.store.heartbeat(&self.attempt_id, &now)?;
        }
        self.recovered = false;
        Ok((self.state()?, status == Status::Ready))
    }

    /// Pause a running attempt (quit, suspend). No-op otherwise.
    pub fn pause_if_running(&mut self, reason: &str) -> Result<()> {
        let now = self.clock.now();
        if summarize(&self.store.events(&self.attempt_id)?, Some(&now)).status == Status::Running {
            let payload = serde_json::json!({ "reason": reason }).to_string();
            self.store
                .append(&self.attempt_id, EventKind::Pause, &now, Some(&payload))?;
        }
        Ok(())
    }

    /// Called by the heartbeat thread (≥1 Hz). Persists the heartbeat while running and returns the
    /// state so the tray tooltip can mirror it (FR-82) while the WebView is hidden.
    pub fn tick(&self) -> Result<SkeletonState> {
        let state = self.state()?;
        if state.status == Status::Running {
            self.store.heartbeat(&self.attempt_id, &self.clock.now())?;
        }
        Ok(state)
    }
}

/// Tray tooltip text, mirroring the prototype's taskbar pill (FR-82).
pub fn tooltip(state: &SkeletonState) -> String {
    let secs = state.elapsed_ms / 1000;
    let clock = if secs >= 3600 {
        format!("{}:{:02}:{:02}", secs / 3600, (secs % 3600) / 60, secs % 60)
    } else {
        format!("{}:{:02}", secs / 60, secs % 60)
    };
    match state.status {
        Status::Running => format!("{clock} · {}", state.problem_name),
        Status::Paused => format!("Paused · {}", state.problem_name),
        Status::Ready => "DSA Tracker".to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::clock::PlatformClock;
    use crate::platform::FakePlatform;

    fn setup() -> (Arc<FakePlatform>, Skeleton) {
        let p = Arc::new(FakePlatform::new(10_000, "b1"));
        let sk = Skeleton::new(
            Store::open_in_memory().unwrap(),
            Arc::new(PlatformClock(p.clone())),
        )
        .unwrap();
        (p, sk)
    }

    #[test]
    fn start_pause_resume_counts_running_time_only() {
        let (p, mut sk) = setup();
        assert_eq!(sk.state().unwrap().status, Status::Ready);
        let (s, first) = sk.toggle().unwrap();
        assert!(first);
        assert_eq!(s.status, Status::Running);
        p.advance(2_000);
        let (s, first) = sk.toggle().unwrap();
        assert!(!first);
        assert_eq!((s.status, s.elapsed_ms), (Status::Paused, 2_000));
        p.advance(60_000);
        sk.toggle().unwrap();
        p.advance(500);
        assert_eq!(sk.state().unwrap().elapsed_ms, 2_500);
    }

    #[test]
    fn tooltip_mirrors_the_taskbar_pill() {
        let (p, mut sk) = setup();
        assert_eq!(tooltip(&sk.state().unwrap()), "DSA Tracker");
        sk.toggle().unwrap();
        p.advance(62_000);
        assert_eq!(tooltip(&sk.tick().unwrap()), "1:02 · Summation of Four");
        sk.toggle().unwrap();
        assert_eq!(tooltip(&sk.state().unwrap()), "Paused · Summation of Four");
    }

    #[test]
    fn quit_while_running_pauses_cleanly() {
        let (p, mut sk) = setup();
        sk.toggle().unwrap();
        p.advance(1_234);
        sk.pause_if_running("quit").unwrap();
        let s = sk.state().unwrap();
        assert_eq!(
            (s.status, s.elapsed_ms, s.recovered),
            (Status::Paused, 1_234, false)
        );
    }
}
