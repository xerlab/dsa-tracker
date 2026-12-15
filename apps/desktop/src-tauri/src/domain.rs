//! The domain store behind the TS `DomainStore` port (packages/core/src/domain/store.ts).
//! TS owns the state machine (TD-16); Rust owns the clock, stamps every event and persists it in
//! one transaction, and keeps the `running_after` mirror that recovery and the heartbeat use.
//! The JSON shapes here are the TS types, field for field (camelCase).

use crate::clock::Stamp;
use crate::store::{Result, Store};
use rusqlite::{params, OptionalExtension, Row};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::collections::BTreeMap;

/// Event types the reducer knows (state-management.md §2). Anything else is refused.
pub const EVENT_TYPES: &[&str] = &[
    "start",
    "pause",
    "resume",
    "accept",
    "leave",
    "reset",
    "phase_changed",
    "help_marked",
    "help_unmarked",
    "verdict",
    "unaccept",
    "undo",
];

pub const SETTINGS_KEYS: &[&str] = &["habit", "session", "appearance", "ui", "judges"];

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Attempt {
    pub id: String,
    pub problem_id: String,
    pub created_at: String,
    pub target_sec: Option<i64>,
    pub target_source: Option<String>,
    pub clock_mode: String,
    pub catalog_version: String,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DomainEvent {
    pub seq: i64,
    pub attempt_id: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub at: Stamp,
    pub payload: Option<Value>,
    pub undoes_seq: Option<i64>,
    pub session_id: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Session {
    pub id: String,
    pub started_at: String,
    pub ended_at: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlanItem {
    pub seq: i64,
    pub problem_id: String,
    pub global_seq: i64,
    pub origin: String,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Challenge {
    pub id: String,
    pub kind: String,
    pub level: Option<String>,
    pub topic: Option<String>,
    pub start: String,
    pub due: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewAttempt {
    pub problem_id: String,
    pub target_sec: Option<i64>,
    pub target_source: Option<String>,
    pub clock_mode: String,
    pub catalog_version: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppendRequest {
    pub attempt_id: Option<String>,
    pub new_attempt: Option<NewAttempt>,
    #[serde(rename = "type")]
    pub kind: String,
    #[serde(default)]
    pub payload: Option<Value>,
    #[serde(default)]
    pub undoes_seq: Option<i64>,
    pub session_id: Option<String>,
    pub running_after: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppendResult {
    pub attempt: Attempt,
    pub event: DomainEvent,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    pub now: Stamp,
    pub attempts: Vec<Attempt>,
    pub events: Vec<DomainEvent>,
    pub sessions: Vec<Session>,
    pub settings: Map<String, Value>,
    pub plans: BTreeMap<String, Vec<PlanItem>>,
    pub watched: Vec<String>,
    pub challenges: Vec<Challenge>,
}

#[derive(Debug)]
pub enum DomainError {
    Db(rusqlite::Error),
    Invalid(String),
}

impl std::fmt::Display for DomainError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            DomainError::Db(e) => write!(f, "storage error: {e}"),
            DomainError::Invalid(m) => write!(f, "{m}"),
        }
    }
}

impl std::error::Error for DomainError {}

impl From<rusqlite::Error> for DomainError {
    fn from(e: rusqlite::Error) -> Self {
        DomainError::Db(e)
    }
}

pub type DResult<T> = std::result::Result<T, DomainError>;

fn invalid<T>(msg: impl Into<String>) -> DResult<T> {
    Err(DomainError::Invalid(msg.into()))
}

const ATTEMPT_COLS: &str =
    "id, problem_id, created_at, target_sec, target_source, clock_mode, catalog_version";
const EVENT_COLS: &str =
    "seq, attempt_id, type, at_wall, at_mono_ms, boot_id, payload_json, undoes_seq, session_id";

fn attempt_row(r: &Row) -> rusqlite::Result<Attempt> {
    Ok(Attempt {
        id: r.get(0)?,
        problem_id: r.get(1)?,
        created_at: r.get(2)?,
        target_sec: r.get(3)?,
        target_source: r.get(4)?,
        clock_mode: r.get(5)?,
        catalog_version: r.get(6)?,
    })
}

fn event_row(r: &Row) -> rusqlite::Result<DomainEvent> {
    let payload: Option<String> = r.get(6)?;
    Ok(DomainEvent {
        seq: r.get(0)?,
        attempt_id: r.get(1)?,
        kind: r.get(2)?,
        at: Stamp {
            wall: r.get(3)?,
            mono_ms: r.get(4)?,
            boot_id: r.get(5)?,
        },
        payload: payload.and_then(|p| serde_json::from_str(&p).ok()),
        undoes_seq: r.get(7)?,
        session_id: r.get(8)?,
    })
}

fn session_row(r: &Row) -> rusqlite::Result<Session> {
    Ok(Session {
        id: r.get(0)?,
        started_at: r.get(1)?,
        ended_at: r.get(2)?,
    })
}

impl Store {
    /// Everything the TS tracker needs to rebuild its state (DomainStore.load).
    pub fn snapshot(&self, now: Stamp) -> DResult<Snapshot> {
        let c = &self.conn;
        let attempts = c
            .prepare(&format!(
                "SELECT {ATTEMPT_COLS} FROM attempt ORDER BY rowid"
            ))?
            .query_map([], attempt_row)?
            .collect::<Result<Vec<_>>>()?;
        let events = c
            .prepare(&format!(
                "SELECT {EVENT_COLS} FROM attempt_event ORDER BY seq"
            ))?
            .query_map([], event_row)?
            .collect::<Result<Vec<_>>>()?;
        let sessions = c
            .prepare("SELECT id, started_at, ended_at FROM session ORDER BY started_at, rowid")?
            .query_map([], session_row)?
            .collect::<Result<Vec<_>>>()?;
        let mut settings = Map::new();
        for row in c
            .prepare("SELECT key, value_json FROM settings")?
            .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))?
        {
            let (k, v) = row?;
            if let Ok(v) = serde_json::from_str(&v) {
                settings.insert(k, v);
            }
        }
        let mut plans: BTreeMap<String, Vec<PlanItem>> = BTreeMap::new();
        for row in c
            .prepare("SELECT date, seq, problem_id, global_seq, origin FROM plan_item ORDER BY date, seq")?
            .query_map([], |r| {
                Ok((
                    r.get::<_, String>(0)?,
                    PlanItem {
                        seq: r.get(1)?,
                        problem_id: r.get(2)?,
                        global_seq: r.get(3)?,
                        origin: r.get(4)?,
                    },
                ))
            })?
        {
            let (date, item) = row?;
            plans.entry(date).or_default().push(item);
        }
        let watched = c
            .prepare("SELECT video_id FROM lesson_watched ORDER BY video_id")?
            .query_map([], |r| r.get(0))?
            .collect::<Result<Vec<String>>>()?;
        let challenges = c
            .prepare(
                "SELECT id, kind, level_id, topic_id, start_date, due_date FROM challenge
                 WHERE deleted_at IS NULL ORDER BY created_at, rowid",
            )?
            .query_map([], |r| {
                Ok(Challenge {
                    id: r.get(0)?,
                    kind: r.get(1)?,
                    level: r.get(2)?,
                    topic: r.get(3)?,
                    start: r.get(4)?,
                    due: r.get(5)?,
                })
            })?
            .collect::<Result<Vec<_>>>()?;
        Ok(Snapshot {
            now,
            attempts,
            events,
            sessions,
            settings,
            plans,
            watched,
            challenges,
        })
    }

    fn attempt(&self, id: &str) -> Result<Option<Attempt>> {
        self.conn
            .query_row(
                &format!("SELECT {ATTEMPT_COLS} FROM attempt WHERE id = ?1"),
                [id],
                attempt_row,
            )
            .optional()
    }

    /// Appends one event stamped with `at`, creating the attempt first when asked, in one
    /// transaction. A running event also writes the heartbeat at once, so the new interval is
    /// durable immediately rather than one period later.
    pub fn append_domain(&self, req: &AppendRequest, at: &Stamp) -> DResult<AppendResult> {
        if !EVENT_TYPES.contains(&req.kind.as_str()) {
            return invalid(format!("unknown event type {}", req.kind));
        }
        if (req.kind == "undo") != req.undoes_seq.is_some() {
            return invalid("undo events, and only they, name the event they undo");
        }
        let tx = self.conn.unchecked_transaction()?;
        let attempt = match (&req.attempt_id, &req.new_attempt) {
            (Some(id), _) => match self.attempt(id)? {
                Some(a) => a,
                None => return invalid(format!("unknown attempt {id}")),
            },
            (None, Some(n)) => {
                let a = Attempt {
                    id: uuid::Uuid::new_v4().to_string(),
                    problem_id: n.problem_id.clone(),
                    created_at: at.wall.clone(),
                    target_sec: n.target_sec,
                    target_source: n.target_source.clone(),
                    clock_mode: n.clock_mode.clone(),
                    catalog_version: n.catalog_version.clone(),
                };
                tx.execute(
                    "INSERT INTO attempt(id, problem_id, created_at, target_sec, target_source, clock_mode,
                       catalog_version, session_id) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                    params![
                        a.id,
                        a.problem_id,
                        a.created_at,
                        a.target_sec,
                        a.target_source,
                        a.clock_mode,
                        a.catalog_version,
                        req.session_id
                    ],
                )?;
                a
            }
            (None, None) => return invalid("an event needs an attempt"),
        };
        if let Some(target) = req.undoes_seq {
            let owner: Option<String> = tx
                .query_row(
                    "SELECT attempt_id FROM attempt_event WHERE seq = ?1",
                    [target],
                    |r| r.get(0),
                )
                .optional()?;
            if owner.as_deref() != Some(attempt.id.as_str()) {
                return invalid(format!("event {target} is not in attempt {}", attempt.id));
            }
        }
        let payload = req
            .payload
            .as_ref()
            .filter(|v| !v.is_null())
            .map(|v| v.to_string());
        tx.execute(
            "INSERT INTO attempt_event(attempt_id, type, at_wall, at_mono_ms, boot_id, payload_json,
               undoes_seq, session_id, running_after) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
            params![
                attempt.id,
                req.kind,
                at.wall,
                at.mono_ms,
                at.boot_id,
                payload,
                req.undoes_seq,
                req.session_id,
                req.running_after
            ],
        )?;
        let seq = tx.last_insert_rowid();
        if req.running_after {
            tx.execute(
                "INSERT INTO heartbeat(attempt_id, at_wall, at_mono_ms, boot_id) VALUES (?1, ?2, ?3, ?4)
                 ON CONFLICT(attempt_id) DO UPDATE SET at_wall = excluded.at_wall,
                   at_mono_ms = excluded.at_mono_ms, boot_id = excluded.boot_id",
                params![attempt.id, at.wall, at.mono_ms, at.boot_id],
            )?;
        }
        tx.commit()?;
        Ok(AppendResult {
            event: DomainEvent {
                seq,
                attempt_id: attempt.id.clone(),
                kind: req.kind.clone(),
                at: at.clone(),
                payload: req.payload.clone().filter(|v| !v.is_null()),
                undoes_seq: req.undoes_seq,
                session_id: req.session_id.clone(),
            },
            attempt,
        })
    }

    pub fn start_session(&self, at: &Stamp) -> DResult<Session> {
        let s = Session {
            id: uuid::Uuid::new_v4().to_string(),
            started_at: at.wall.clone(),
            ended_at: None,
        };
        self.conn.execute(
            "INSERT INTO session(id, started_at) VALUES (?1, ?2)",
            params![s.id, s.started_at],
        )?;
        Ok(s)
    }

    /// Ends a session; ending it again keeps the first end time.
    pub fn end_session(&self, id: &str, at: &Stamp) -> DResult<Session> {
        self.conn.execute(
            "UPDATE session SET ended_at = COALESCE(ended_at, ?2) WHERE id = ?1",
            params![id, at.wall],
        )?;
        match self
            .conn
            .query_row(
                "SELECT id, started_at, ended_at FROM session WHERE id = ?1",
                [id],
                session_row,
            )
            .optional()?
        {
            Some(s) => Ok(s),
            None => invalid(format!("unknown session {id}")),
        }
    }

    pub fn set_setting(&self, key: &str, value: &Value) -> DResult<()> {
        if !SETTINGS_KEYS.contains(&key) {
            return invalid(format!("unknown settings key {key}"));
        }
        self.conn.execute(
            "INSERT INTO settings(key, value_json) VALUES (?1, ?2)
             ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json",
            params![key, value.to_string()],
        )?;
        Ok(())
    }

    /// Replaces the plan of one day.
    pub fn set_plan(&self, date: &str, items: &[PlanItem]) -> DResult<()> {
        let tx = self.conn.unchecked_transaction()?;
        tx.execute("DELETE FROM plan_item WHERE date = ?1", [date])?;
        for it in items {
            tx.execute(
                "INSERT INTO plan_item(date, seq, problem_id, global_seq, origin) VALUES (?1, ?2, ?3, ?4, ?5)",
                params![date, it.seq, it.problem_id, it.global_seq, it.origin],
            )?;
        }
        tx.commit()?;
        Ok(())
    }

    pub fn set_watched(&self, video_id: &str, watched: bool, at: &Stamp) -> DResult<()> {
        if watched {
            self.conn.execute(
                "INSERT INTO lesson_watched(video_id, watched_at) VALUES (?1, ?2) ON CONFLICT(video_id) DO NOTHING",
                params![video_id, at.wall],
            )?;
        } else {
            self.conn
                .execute("DELETE FROM lesson_watched WHERE video_id = ?1", [video_id])?;
        }
        Ok(())
    }

    pub fn save_challenge(&self, c: &Challenge, at: &Stamp) -> DResult<()> {
        self.conn.execute(
            "INSERT INTO challenge(id, kind, level_id, topic_id, start_date, due_date, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
             ON CONFLICT(id) DO UPDATE SET kind = excluded.kind, level_id = excluded.level_id,
               topic_id = excluded.topic_id, start_date = excluded.start_date,
               due_date = excluded.due_date, deleted_at = NULL",
            params![c.id, c.kind, c.level, c.topic, c.start, c.due, at.wall],
        )?;
        Ok(())
    }

    /// Soft delete: the row stays, with `deleted_at` set (data-model.md §3).
    pub fn delete_challenge(&self, id: &str, at: &Stamp) -> DResult<()> {
        self.conn.execute(
            "UPDATE challenge SET deleted_at = ?2 WHERE id = ?1 AND deleted_at IS NULL",
            params![id, at.wall],
        )?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn st(mono: i64) -> Stamp {
        Stamp {
            wall: format!("2026-12-07T19:{:02}:00.000+02:00", (mono / 60_000) % 60),
            mono_ms: mono,
            boot_id: "b1".into(),
        }
    }

    fn req(attempt: Option<&str>, kind: &str, running_after: bool) -> AppendRequest {
        AppendRequest {
            attempt_id: attempt.map(str::to_string),
            new_attempt: attempt.is_none().then(|| NewAttempt {
                problem_id: "CF677-D2-A".into(),
                target_sec: Some(1800),
                target_source: Some("default".into()),
                clock_mode: "countdown".into(),
                catalog_version: "jts-7.0".into(),
            }),
            kind: kind.into(),
            payload: None,
            undoes_seq: None,
            session_id: Some("s1".into()),
            running_after,
        }
    }

    #[test]
    fn append_creates_the_attempt_and_round_trips_through_the_snapshot() {
        let s = Store::open_in_memory().unwrap();
        let r = s
            .append_domain(&req(None, "start", true), &st(1_000))
            .unwrap();
        assert_eq!(r.attempt.target_sec, Some(1800));
        let mut phase = req(Some(&r.attempt.id), "phase_changed", true);
        phase.payload = Some(json!({ "phase": "code" }));
        s.append_domain(&phase, &st(2_000)).unwrap();
        let acc = s
            .append_domain(&req(Some(&r.attempt.id), "accept", false), &st(3_000))
            .unwrap();
        let mut undo = req(Some(&r.attempt.id), "undo", false);
        undo.undoes_seq = Some(acc.event.seq);
        s.append_domain(&undo, &st(4_000)).unwrap();

        let snap = s.snapshot(st(5_000)).unwrap();
        assert_eq!(snap.attempts, vec![r.attempt.clone()]);
        assert_eq!(
            snap.events
                .iter()
                .map(|e| e.kind.as_str())
                .collect::<Vec<_>>(),
            ["start", "phase_changed", "accept", "undo"]
        );
        assert_eq!(snap.events[1].payload, Some(json!({ "phase": "code" })));
        assert_eq!(snap.events[3].undoes_seq, Some(acc.event.seq));
        assert_eq!(snap.events[0].session_id.as_deref(), Some("s1"));
        assert_eq!(snap.events[0], r.event);
        // JSON field names are the TS ones.
        let v = serde_json::to_value(&snap.events[0]).unwrap();
        assert_eq!(v["type"], "start");
        assert_eq!(v["at"]["monoMs"], 1_000);
        assert_eq!(v["attemptId"], json!(r.attempt.id));
    }

    #[test]
    fn parses_the_json_the_ts_adapter_sends() {
        let r: AppendRequest = serde_json::from_value(json!({
            "attemptId": null,
            "newAttempt": {
                "problemId": "CF677-D2-A", "targetSec": 1800, "targetSource": "default",
                "clockMode": "countdown", "catalogVersion": "jts-7.0"
            },
            "type": "start", "payload": null, "undoesSeq": null,
            "sessionId": "s1", "runningAfter": true
        }))
        .unwrap();
        assert_eq!((r.kind.as_str(), r.running_after), ("start", true));
        let c: Challenge = serde_json::from_value(json!({
            "id": "c", "kind": "topicLevel", "level": "C1", "topic": "graph",
            "start": "2026-12-07", "due": "2026-12-27"
        }))
        .unwrap();
        assert_eq!(c.topic.as_deref(), Some("graph"));
        let p: Vec<PlanItem> = serde_json::from_value(json!([
            { "seq": 0, "problemId": "a", "globalSeq": 4, "origin": "sheet" }
        ]))
        .unwrap();
        assert_eq!(p[0].global_seq, 4);
    }

    #[test]
    fn append_refuses_bad_requests() {
        let s = Store::open_in_memory().unwrap();
        assert!(s
            .append_domain(&req(None, "explode", false), &st(0))
            .is_err());
        assert!(s
            .append_domain(&req(Some("nope"), "pause", false), &st(0))
            .is_err());
        let mut none = req(None, "start", true);
        none.new_attempt = None;
        assert!(s.append_domain(&none, &st(0)).is_err());
        let a = s.append_domain(&req(None, "start", true), &st(0)).unwrap();
        let b = s.append_domain(&req(None, "start", true), &st(0)).unwrap();
        let mut cross = req(Some(&a.attempt.id), "undo", false);
        cross.undoes_seq = Some(b.event.seq);
        assert!(
            s.append_domain(&cross, &st(1)).is_err(),
            "undo across attempts"
        );
        let mut bare = req(Some(&a.attempt.id), "pause", false);
        bare.undoes_seq = Some(a.event.seq);
        assert!(
            s.append_domain(&bare, &st(1)).is_err(),
            "only undo names a target"
        );
        // Nothing half-written: still two attempts and two events.
        let snap = s.snapshot(st(2)).unwrap();
        assert_eq!((snap.attempts.len(), snap.events.len()), (2, 2));
    }

    #[test]
    fn running_after_drives_recovery_even_after_non_timing_events() {
        let s = Store::open_in_memory().unwrap();
        let a = s
            .append_domain(&req(None, "start", true), &st(1_000))
            .unwrap();
        let id = a.attempt.id;
        // A help mark while running keeps the interval open.
        s.append_domain(&req(Some(&id), "help_marked", true), &st(2_000))
            .unwrap();
        s.heartbeat_running(&st(2_700)).unwrap();
        assert_eq!(s.recover().unwrap(), vec![id.clone()]);
        let snap = s.snapshot(st(9_000)).unwrap();
        let last = snap.events.last().unwrap();
        assert_eq!(last.kind, "pause");
        assert_eq!(last.at.mono_ms, 2_700);
        assert_eq!(last.payload, Some(json!({ "reason": "recovered" })));
        assert_eq!(last.session_id.as_deref(), Some("s1"));
        assert!(s.recover().unwrap().is_empty());
    }

    #[test]
    fn sessions_settings_plans_watched_and_challenges_persist() {
        let s = Store::open_in_memory().unwrap();
        let sess = s.start_session(&st(0)).unwrap();
        let ended = s.end_session(&sess.id, &st(60_000)).unwrap();
        let again = s.end_session(&sess.id, &st(120_000)).unwrap();
        assert_eq!(ended.ended_at, again.ended_at);
        assert!(s.end_session("nope", &st(0)).is_err());

        s.set_setting("session", &json!({ "problemMin": 45 }))
            .unwrap();
        s.set_setting("session", &json!({ "problemMin": 40 }))
            .unwrap();
        assert!(s.set_setting("bogus", &json!(1)).is_err());

        let item = |seq, id: &str| PlanItem {
            seq,
            problem_id: id.into(),
            global_seq: seq,
            origin: "sheet".into(),
        };
        s.set_plan("2026-12-07", &[item(0, "a"), item(1, "b")])
            .unwrap();
        s.set_plan("2026-12-07", &[item(0, "b")]).unwrap();

        s.set_watched("A:r9c13", true, &st(0)).unwrap();
        s.set_watched("A:r9c13", true, &st(1)).unwrap();
        s.set_watched("B:r2c13", true, &st(0)).unwrap();
        s.set_watched("B:r2c13", false, &st(0)).unwrap();

        let c = Challenge {
            id: "c1".into(),
            kind: "level".into(),
            level: Some("A".into()),
            topic: None,
            start: "2026-12-07".into(),
            due: "2026-12-27".into(),
        };
        s.save_challenge(&c, &st(0)).unwrap();
        s.save_challenge(
            &Challenge {
                due: "2026-12-30".into(),
                ..c.clone()
            },
            &st(0),
        )
        .unwrap();
        s.save_challenge(
            &Challenge {
                id: "c2".into(),
                ..c.clone()
            },
            &st(0),
        )
        .unwrap();
        s.delete_challenge("c2", &st(0)).unwrap();

        let snap = s.snapshot(st(0)).unwrap();
        assert_eq!(snap.sessions, vec![ended]);
        assert_eq!(snap.settings["session"], json!({ "problemMin": 40 }));
        assert_eq!(snap.plans["2026-12-07"], vec![item(0, "b")]);
        assert_eq!(snap.watched, vec!["A:r9c13".to_string()]);
        assert_eq!(snap.challenges.len(), 1);
        assert_eq!(snap.challenges[0].due, "2026-12-30");
        // The deleted challenge row is kept (soft delete).
        let n: i64 = s
            .conn
            .query_row("SELECT COUNT(*) FROM challenge", [], |r| r.get(0))
            .unwrap();
        assert_eq!(n, 2);
    }
}
