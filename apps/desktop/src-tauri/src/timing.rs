//! Interval maths over the event log (state-management.md §4). Pure functions, no I/O.
//! Phase 3 extends this (defer, accept, reset, undo, phases, midnight split) and mirrors the
//! canonical TS implementation in `packages/core`.

use crate::clock::Stamp;
use serde::Serialize;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum EventKind {
    Start,
    Pause,
    Resume,
}

impl EventKind {
    pub fn as_str(self) -> &'static str {
        match self {
            EventKind::Start => "start",
            EventKind::Pause => "pause",
            EventKind::Resume => "resume",
        }
    }
    pub fn parse(s: &str) -> Option<Self> {
        match s {
            "start" => Some(EventKind::Start),
            "pause" => Some(EventKind::Pause),
            "resume" => Some(EventKind::Resume),
            _ => None,
        }
    }
    pub fn opens_interval(self) -> bool {
        matches!(self, EventKind::Start | EventKind::Resume)
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Event {
    pub seq: i64,
    pub kind: EventKind,
    pub at: Stamp,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Status {
    Ready,
    Running,
    Paused,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Summary {
    pub status: Status,
    /// Closed intervals plus the open one up to `now` (if given and in the same boot).
    pub elapsed_ms: i64,
    /// The event that opened the current running interval.
    pub open_since: Option<Stamp>,
}

/// Length of an interval, or 0 when its ends come from different boots (never trust monotonic
/// time across a reboot) or the clock went backwards.
pub fn interval_ms(from: &Stamp, to: &Stamp) -> i64 {
    if from.boot_id != to.boot_id {
        return 0;
    }
    (to.mono_ms - from.mono_ms).max(0)
}

pub fn summarize(events: &[Event], now: Option<&Stamp>) -> Summary {
    let mut elapsed = 0;
    let mut open: Option<&Stamp> = None;
    for e in events {
        match (e.kind.opens_interval(), open) {
            (true, None) => open = Some(&e.at),
            (true, Some(_)) => {} // already running: ignore a duplicate opener
            (false, Some(since)) => {
                elapsed += interval_ms(since, &e.at);
                open = None;
            }
            (false, None) => {} // already paused
        }
    }
    let status = match (events.is_empty(), open) {
        (true, _) => Status::Ready,
        (false, Some(_)) => Status::Running,
        (false, None) => Status::Paused,
    };
    if let (Some(since), Some(now)) = (open, now) {
        elapsed += interval_ms(since, now);
    }
    Summary {
        status,
        elapsed_ms: elapsed,
        open_since: open.cloned(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn st(mono: i64, boot: &str) -> Stamp {
        Stamp {
            wall: "2026-12-07T19:42:00+02:00".into(),
            mono_ms: mono,
            boot_id: boot.into(),
        }
    }
    fn ev(seq: i64, kind: EventKind, mono: i64) -> Event {
        Event {
            seq,
            kind,
            at: st(mono, "b1"),
        }
    }

    #[test]
    fn empty_is_ready() {
        let s = summarize(&[], Some(&st(5, "b1")));
        assert_eq!(s.status, Status::Ready);
        assert_eq!(s.elapsed_ms, 0);
    }

    #[test]
    fn paused_time_is_excluded() {
        let evs = [
            ev(1, EventKind::Start, 1_000),
            ev(2, EventKind::Pause, 4_000),
            ev(3, EventKind::Resume, 60_000),
        ];
        let s = summarize(&evs, Some(&st(61_500, "b1")));
        assert_eq!(s.status, Status::Running);
        assert_eq!(s.elapsed_ms, 3_000 + 1_500);
    }

    #[test]
    fn never_counts_across_a_reboot() {
        let evs = [ev(1, EventKind::Start, 1_000)];
        let s = summarize(&evs, Some(&st(500, "b2")));
        assert_eq!(s.elapsed_ms, 0);
    }

    #[test]
    fn clock_going_backwards_counts_zero() {
        assert_eq!(interval_ms(&st(10, "b"), &st(5, "b")), 0);
    }
}
