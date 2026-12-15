//! The habit reminder (FR-81, P8.2). Scheduling runs in Rust, not in the WebView
//! (platform-integration.md §4), so it works while the flyout is hidden and its timers are throttled.
//!
//! The card sends the effective habit settings (`platform_set_habit`, defaults already merged by
//! core) and the heartbeat asks `Scheduler::due` on every tick. A reminder fires once per habit day,
//! from N minutes before the start time until the start time; a reminder missed entirely (the app
//! was not running, or the machine slept through it) is skipped, never shown late.
//!
//! At the start time itself the flyout opens (Q-6: "The tray opens and the session is ready at this
//! time"), once per habit day, within a minute of the start; a start missed while the app was not
//! running is skipped. What "Start the session timer by itself" does is still open (Q-6 follow-up);
//! the session-ended summary is OQ-27.

use chrono::{Datelike, Duration, NaiveDate, NaiveDateTime, NaiveTime};
use serde::Deserialize;

/// The habit settings as core stores them (`HabitSettings`); unknown fields are ignored.
#[derive(Clone, Debug, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Habit {
    pub on: bool,
    /// "HH:MM", 24 h, local time.
    pub time: String,
    /// Saturday first (BR-14): Sa Su Mo Tu We Th Fr.
    pub days: [bool; 7],
    /// "off" or minutes before the start: "5", "10", "15".
    pub remind: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Reminder {
    /// The habit day the reminder belongs to (the start may be after midnight).
    pub day: NaiveDate,
    pub start: NaiveDateTime,
    pub minutes_before: i64,
}

/// Saturday-first index of a date (BR-14).
fn habit_index(d: NaiveDate) -> usize {
    ((d.weekday().num_days_from_sunday() + 1) % 7) as usize
}

impl Habit {
    fn minutes_before(&self) -> Option<i64> {
        self.remind.parse::<i64>().ok().filter(|m| *m > 0)
    }
    fn start_time(&self) -> Option<NaiveTime> {
        NaiveTime::parse_from_str(&self.time, "%H:%M").ok()
    }

    /// The reminder due at `now` (local wall time), unless the one for that habit day already fired.
    pub fn due(&self, now: NaiveDateTime, fired: Option<NaiveDate>) -> Option<Reminder> {
        if !self.on {
            return None;
        }
        let before = self.minutes_before()?;
        let time = self.start_time()?;
        // Today's start, or tomorrow's when the reminder window crosses midnight (a 00:05 start).
        [now.date(), now.date() + Duration::days(1)]
            .into_iter()
            .filter(|d| self.days[habit_index(*d)] && fired != Some(*d))
            .map(|day| Reminder {
                day,
                start: day.and_time(time),
                minutes_before: before,
            })
            .find(|r| r.start - Duration::minutes(before) <= now && now < r.start)
    }
}

impl Habit {
    /// The habit day whose start time is now (within its first minute), unless already opened.
    pub fn start_due(&self, now: NaiveDateTime, opened: Option<NaiveDate>) -> Option<NaiveDate> {
        if !self.on {
            return None;
        }
        let time = self.start_time()?;
        let day = now.date();
        let start = day.and_time(time);
        (self.days[habit_index(day)]
            && opened != Some(day)
            && start <= now
            && now < start + Duration::minutes(1))
        .then_some(day)
    }
}

/// "8:00 PM", as the Settings view writes times (`formatTime12`).
pub fn time12(t: NaiveDateTime) -> String {
    t.format("%-I:%M %p").to_string()
}

/// The reminder's text.
// Q-7 (answered 2026-12-15): a native notification, the app name as the title and the start time
// as the body; silent (FR-80); a click opens the flyout.
pub fn text(app_name: &str, r: &Reminder) -> (String, String) {
    (
        app_name.to_string(),
        format!("Practice starts at {}.", time12(r.start)),
    )
}

/// The scheduler's state: the latest habit from the card and the last habit day reminded.
#[derive(Debug, Default)]
pub struct Scheduler {
    habit: Option<Habit>,
    fired: Option<NaiveDate>,
    opened: Option<NaiveDate>,
}

impl Scheduler {
    pub fn set_habit(&mut self, habit: Habit) {
        self.habit = Some(habit);
    }

    /// The reminder to show now, if any; it is marked as shown.
    pub fn take_due(&mut self, now: NaiveDateTime) -> Option<Reminder> {
        let r = self.habit.as_ref()?.due(now, self.fired)?;
        self.fired = Some(r.day);
        Some(r)
    }

    /// Whether the flyout should open now for the habit start; it is marked as done for the day.
    pub fn take_start(&mut self, now: NaiveDateTime) -> bool {
        let Some(day) = self
            .habit
            .as_ref()
            .and_then(|h| h.start_due(now, self.opened))
        else {
            return false;
        };
        self.opened = Some(day);
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn habit(time: &str, remind: &str) -> Habit {
        Habit {
            on: true,
            time: time.into(),
            days: [true, true, true, true, true, true, false],
            remind: remind.into(),
        }
    }
    fn at(s: &str) -> NaiveDateTime {
        NaiveDateTime::parse_from_str(s, "%Y-%m-%d %H:%M:%S").unwrap()
    }

    #[test]
    fn fires_n_minutes_before_on_a_habit_day_and_only_once() {
        // Monday 14 Dec 2026, habit at 20:00, remind 10 min before (the defaults).
        let mut s = Scheduler::default();
        s.set_habit(habit("20:00", "10"));
        assert_eq!(s.take_due(at("2026-12-14 19:49:59")), None);
        let r = s.take_due(at("2026-12-14 19:50:00")).expect("due at 19:50");
        assert_eq!(r.start, at("2026-12-14 20:00:00"));
        assert_eq!(r.minutes_before, 10);
        assert_eq!(
            s.take_due(at("2026-12-14 19:50:01")),
            None,
            "once per habit day"
        );
        assert_eq!(s.take_due(at("2026-12-14 19:55:00")), None);
        // The next habit day fires again.
        assert!(s.take_due(at("2026-12-15 19:50:00")).is_some());
    }

    #[test]
    fn a_late_start_still_reminds_before_the_start_but_never_after_it() {
        let h = habit("20:00", "10");
        assert!(h.due(at("2026-12-14 19:58:00"), None).is_some());
        assert_eq!(h.due(at("2026-12-14 20:00:00"), None), None);
        assert_eq!(h.due(at("2026-12-14 23:00:00"), None), None);
    }

    #[test]
    fn respects_days_off_reminder_off_and_habit_off() {
        // Friday 18 Dec 2026 is off by default (Sat–Thu).
        assert_eq!(
            habit("20:00", "10").due(at("2026-12-18 19:55:00"), None),
            None
        );
        assert_eq!(
            habit("20:00", "off").due(at("2026-12-14 19:55:00"), None),
            None
        );
        let off = Habit {
            on: false,
            ..habit("20:00", "10")
        };
        assert_eq!(off.due(at("2026-12-14 19:55:00"), None), None);
    }

    #[test]
    fn a_start_just_after_midnight_reminds_the_evening_before() {
        // Start 00:05 on Thursday 17 Dec (a habit day), remind 15: from 23:50 on Wednesday.
        let r = habit("00:05", "15")
            .due(at("2026-12-16 23:51:00"), None)
            .expect("due before midnight");
        assert_eq!(r.day, NaiveDate::from_ymd_opt(2026, 12, 17).unwrap());
        // Saturday 19 Dec's start belongs to Saturday: Friday evening still reminds.
        assert!(habit("00:05", "15")
            .due(at("2026-12-18 23:55:00"), None)
            .is_some());
        // Friday 18 Dec's start is a day off: no reminder Thursday evening.
        assert_eq!(
            habit("00:05", "15").due(at("2026-12-17 23:55:00"), None),
            None
        );
    }

    #[test]
    fn writes_the_time_like_the_settings_view() {
        assert_eq!(time12(at("2026-12-14 20:00:00")), "8:00 PM");
        assert_eq!(time12(at("2026-12-14 07:05:00")), "7:05 AM");
        assert_eq!(time12(at("2026-12-14 00:30:00")), "12:30 AM");
        let r = habit("20:30", "5")
            .due(at("2026-12-14 20:26:00"), None)
            .unwrap();
        assert_eq!(
            text("DSA Tracker", &r),
            (
                "DSA Tracker".to_string(),
                "Practice starts at 8:30 PM.".to_string()
            )
        );
    }

    #[test]
    fn reads_the_settings_json_core_stores() {
        let h: Habit = serde_json::from_value(serde_json::json!({
            "on": true, "time": "20:00", "minutes": 60,
            "days": [true, true, true, true, true, true, false],
            "remind": "10", "autoStart": true
        }))
        .unwrap();
        assert_eq!(h, habit("20:00", "10"));
    }

    #[test]
    fn the_flyout_opens_at_the_start_time_once_per_habit_day_and_never_late() {
        // Tuesday 15 Dec 2026, habit at 07:00 (the default since Q-6).
        let mut s = Scheduler::default();
        s.set_habit(habit("07:00", "10"));
        assert!(!s.take_start(at("2026-12-15 06:59:59")));
        assert!(s.take_start(at("2026-12-15 07:00:00")));
        assert!(!s.take_start(at("2026-12-15 07:00:30")), "once per day");
        // Missed entirely (the app started at 07:05): skipped, never late.
        let mut late = Scheduler::default();
        late.set_habit(habit("07:00", "10"));
        assert!(!late.take_start(at("2026-12-15 07:05:00")));
        // Friday is off in the default days (Sa–Th).
        assert!(!s.take_start(at("2026-12-18 07:00:00")));
        // Habit off: nothing.
        let mut off = Scheduler::default();
        off.set_habit(Habit {
            on: false,
            ..habit("07:00", "10")
        });
        assert!(!off.take_start(at("2026-12-15 07:00:00")));
    }
}
