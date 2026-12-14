//! Phase 0 walking-skeleton domain: one hard-coded problem with start / pause / resume,
//! persisted as events with a heartbeat. Since Phase 4 the app runs the real domain (TS tracker
//! over `domain.rs`); the skeleton stays as the backend core (store + clock, recovery at launch,
//! the heartbeat) and as the kill/recover probe. Its own attempt is created only when toggled,
//! never at launch, so app users never get it.

use crate::clock::{Clock, Stamp};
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
    attempt_id: Option<String>,
    recovered: bool,
}

impl Skeleton {
    /// Opens the attempt and runs crash recovery first (an interrupted attempt comes back Paused).
    pub fn new(store: Store, clock: Arc<dyn Clock>) -> Result<Self> {
        let recovered_ids = store.recover()?;
        let attempt_id = store.find_attempt(PROBLEM_ID)?;
        let recovered = attempt_id
            .as_ref()
            .is_some_and(|a| recovered_ids.contains(a));
        Ok(Self {
            store,
            clock,
            attempt_id,
            recovered,
        })
    }

    pub fn state(&self) -> Result<SkeletonState> {
        let now = self.clock.now();
        let events = match &self.attempt_id {
            Some(a) => self.store.events(a)?,
            None => Vec::new(),
        };
        let s = summarize(&events, Some(&now));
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
        let attempt_id = match &self.attempt_id {
            Some(a) => a.clone(),
            None => {
                let a = self.store.ensure_attempt(PROBLEM_ID, &now)?;
                self.attempt_id = Some(a.clone());
                a
            }
        };
        let status = summarize(&self.store.events(&attempt_id)?, Some(&now)).status;
        let kind = match status {
            Status::Ready => EventKind::Start,
            Status::Running => EventKind::Pause,
            Status::Paused => EventKind::Resume,
        };
        self.store.append(&attempt_id, kind, &now, None)?;
        if kind.opens_interval() {
            // Make the new interval durable immediately, not one heartbeat later.
            self.store.heartbeat(&attempt_id, &now)?;
        }
        self.recovered = false;
        Ok((self.state()?, status == Status::Ready))
    }

    /// Pause every running attempt (quit, suspend), the skeleton's and the domain's. No-op otherwise.
    pub fn pause_if_running(&mut self, reason: &str) -> Result<()> {
        self.store.pause_running(&self.clock.now(), reason)?;
        Ok(())
    }

    /// The store, for the domain commands (Phase 4 replaces the skeleton with the card).
    pub fn store(&self) -> &Store {
        &self.store
    }

    pub fn now(&self) -> Stamp {
        self.clock.now()
    }

    /// Called by the heartbeat thread (≥1 Hz). Persists the heartbeat while running and returns the
    /// state so the tray tooltip can mirror it (FR-82) while the WebView is hidden.
    pub fn tick(&self) -> Result<SkeletonState> {
        self.store.heartbeat_running(&self.clock.now())?;
        self.state()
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
    fn launch_creates_no_attempt() {
        let (_, sk) = setup();
        assert!(sk.store().snapshot(sk.now()).unwrap().attempts.is_empty());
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
