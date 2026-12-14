//! The clock Rust owns (architecture.md §2 rule 2, state-management.md §4).
//! Every event carries a wall-clock time (calendar days) and a monotonic time + boot id (durations).

use crate::platform::PlatformServices;
use serde::{Deserialize, Serialize};
use std::sync::Arc;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Stamp {
    /// RFC 3339 with the local offset, e.g. "2026-12-07T19:42:00+02:00".
    pub wall: String,
    pub mono_ms: i64,
    pub boot_id: String,
}

pub trait Clock: Send + Sync {
    fn now(&self) -> Stamp;
    /// Suspend-including ms since boot; compared with `Stamp::mono_ms` to notice sleep (G-12).
    fn since_boot_ms(&self) -> i64;
}

pub struct SystemClock {
    platform: &'static dyn PlatformServices,
}

impl SystemClock {
    pub fn new(platform: &'static dyn PlatformServices) -> Self {
        Self { platform }
    }
}

impl Clock for SystemClock {
    fn now(&self) -> Stamp {
        Stamp {
            wall: chrono::Local::now().to_rfc3339(),
            mono_ms: self.platform.mono_ms(),
            boot_id: self.platform.boot_id(),
        }
    }
    fn since_boot_ms(&self) -> i64 {
        self.platform.since_boot_ms()
    }
}

/// A clock over a (fake) platform; tests advance it by hand.
pub struct PlatformClock(pub Arc<crate::platform::FakePlatform>);

impl Clock for PlatformClock {
    fn now(&self) -> Stamp {
        Stamp {
            wall: chrono::Local::now().to_rfc3339(),
            mono_ms: self.0.mono_ms(),
            boot_id: self.0.boot_id(),
        }
    }
    fn since_boot_ms(&self) -> i64 {
        self.0.since_boot_ms()
    }
}
