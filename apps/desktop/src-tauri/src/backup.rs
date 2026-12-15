//! Progress backup and restore (H-18): every table of the personal database as JSON rows, so a
//! restore on another PC is exact (running intervals, heartbeats and deleted challenges included).
//! A restore replaces everything in one transaction; the caller copies the database aside first.

use crate::domain::{DResult, DomainError, EVENT_TYPES, SETTINGS_KEYS};
use crate::store::{Store, LATEST_VERSION};
use rusqlite::types::{Value as SqlValue, ValueRef};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Number, Value};
use std::collections::BTreeMap;

pub const FORMAT: &str = "dsa-tracker-backup";
pub const FORMAT_VERSION: u32 = 1;

/// The personal tables, parents before children (restore deletes in reverse and inserts in order).
pub const TABLES: &[&str] = &[
    "attempt",
    "attempt_event",
    "heartbeat",
    "session",
    "plan_item",
    "lesson_watched",
    "challenge",
    "settings",
];

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Backup {
    pub format: String,
    pub version: u32,
    pub schema_version: i64,
    pub app_version: String,
    /// Wall time of the export, RFC 3339 with offset.
    pub exported_at: String,
    pub tables: BTreeMap<String, Vec<Map<String, Value>>>,
}

/// What a restore brought in.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RestoreSummary {
    pub attempts: usize,
    pub events: usize,
    pub exported_at: String,
}

fn invalid<T>(msg: impl Into<String>) -> DResult<T> {
    Err(DomainError::Invalid(msg.into()))
}

fn to_json(v: ValueRef) -> DResult<Value> {
    Ok(match v {
        ValueRef::Null => Value::Null,
        ValueRef::Integer(i) => Value::from(i),
        ValueRef::Real(f) => Number::from_f64(f).map_or(Value::Null, Value::Number),
        ValueRef::Text(t) => Value::String(String::from_utf8_lossy(t).into_owned()),
        ValueRef::Blob(_) => return invalid("unexpected binary data in the database"),
    })
}

fn to_sql(v: &Value) -> DResult<SqlValue> {
    Ok(match v {
        Value::Null => SqlValue::Null,
        Value::Bool(b) => SqlValue::Integer(i64::from(*b)),
        Value::Number(n) => match n.as_i64() {
            Some(i) => SqlValue::Integer(i),
            None => SqlValue::Real(n.as_f64().unwrap_or(0.0)),
        },
        Value::String(s) => SqlValue::Text(s.clone()),
        _ => return invalid("a backup value is not a plain value"),
    })
}

impl Store {
    fn columns(&self, table: &str) -> DResult<Vec<String>> {
        Ok(self
            .conn
            .prepare(&format!("PRAGMA table_info({table})"))?
            .query_map([], |r| r.get::<_, String>(1))?
            .collect::<rusqlite::Result<Vec<_>>>()?)
    }

    /// Every personal table as rows of column → value.
    pub fn export_backup(&self, app_version: &str, exported_at: &str) -> DResult<Backup> {
        let mut tables = BTreeMap::new();
        for &t in TABLES {
            let mut stmt = self
                .conn
                .prepare(&format!("SELECT * FROM {t} ORDER BY rowid"))?;
            let names: Vec<String> = stmt.column_names().map(|s| s.to_string()).collect();
            let mut rows = stmt.query([])?;
            let mut out = Vec::new();
            while let Some(r) = rows.next()? {
                let mut m = Map::new();
                for (i, n) in names.iter().enumerate() {
                    m.insert(n.clone(), to_json(r.get_ref(i)?)?);
                }
                out.push(m);
            }
            tables.insert(t.to_string(), out);
        }
        Ok(Backup {
            format: FORMAT.into(),
            version: FORMAT_VERSION,
            schema_version: LATEST_VERSION,
            app_version: app_version.into(),
            exported_at: exported_at.into(),
            tables,
        })
    }

    /// Replaces all personal data with the backup's, in one transaction, after checking it; then
    /// closes any interval the backup left open, as after a restart. Nothing changes on error.
    pub fn restore_backup(&self, b: &Backup) -> DResult<RestoreSummary> {
        if b.format != FORMAT {
            return invalid("This file is not a DSA Tracker backup.");
        }
        if b.version > FORMAT_VERSION || b.schema_version > LATEST_VERSION {
            return invalid("This backup was made by a newer version of DSA Tracker.");
        }
        if b.version != FORMAT_VERSION || b.schema_version != LATEST_VERSION {
            return invalid("This backup's format is not supported.");
        }
        if let Some(t) = b.tables.keys().find(|t| !TABLES.contains(&t.as_str())) {
            return invalid(format!("The backup has an unknown part ({t})."));
        }
        let tx = self.conn.unchecked_transaction()?;
        for &t in TABLES.iter().rev() {
            tx.execute(&format!("DELETE FROM {t}"), [])?;
        }
        for &t in TABLES {
            let cols = self.columns(t)?;
            for row in b.tables.get(t).map(Vec::as_slice).unwrap_or_default() {
                // Column names are checked against the schema, so only values are data.
                if let Some(k) = row.keys().find(|k| !cols.contains(k)) {
                    return invalid(format!("The backup has an unknown field ({t}.{k})."));
                }
                let names: Vec<&String> = row.keys().collect();
                let marks = vec!["?"; names.len()].join(", ");
                let list = names
                    .iter()
                    .map(|n| n.as_str())
                    .collect::<Vec<_>>()
                    .join(", ");
                let values = row.values().map(to_sql).collect::<DResult<Vec<_>>>()?;
                tx.execute(
                    &format!("INSERT INTO {t} ({list}) VALUES ({marks})"),
                    rusqlite::params_from_iter(values),
                )?;
            }
        }
        // What the app reads must make sense to it.
        let types = EVENT_TYPES
            .iter()
            .map(|t| format!("'{t}'"))
            .collect::<Vec<_>>()
            .join(",");
        let keys = SETTINGS_KEYS
            .iter()
            .map(|t| format!("'{t}'"))
            .collect::<Vec<_>>()
            .join(",");
        let bad: i64 = tx.query_row(
            &format!(
                "SELECT (SELECT count(*) FROM attempt_event WHERE type NOT IN ({types})
                           OR attempt_id NOT IN (SELECT id FROM attempt))
                      + (SELECT count(*) FROM settings WHERE key NOT IN ({keys}))"
            ),
            [],
            |r| r.get(0),
        )?;
        if bad > 0 {
            return invalid("The backup's data is not consistent.");
        }
        let attempts = tx.query_row("SELECT count(*) FROM attempt", [], |r| r.get::<_, i64>(0))?;
        let events = tx.query_row("SELECT count(*) FROM attempt_event", [], |r| {
            r.get::<_, i64>(0)
        })?;
        tx.commit()?;
        self.recover()?;
        Ok(RestoreSummary {
            attempts: attempts as usize,
            events: events as usize,
            exported_at: b.exported_at.clone(),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::clock::Stamp;
    use crate::domain::{AppendRequest, Challenge, NewAttempt};

    fn at(ms: i64) -> Stamp {
        Stamp {
            wall: format!("2026-12-07T10:00:{:02}.000+02:00", ms / 1000),
            mono_ms: ms,
            boot_id: "b".into(),
        }
    }

    fn filled() -> Store {
        let s = Store::open_in_memory().unwrap();
        let start = AppendRequest {
            attempt_id: None,
            new_attempt: Some(NewAttempt {
                problem_id: "CF-1A".into(),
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
        let r = s.append_domain(&start, &at(1000)).unwrap();
        let accept = AppendRequest {
            attempt_id: Some(r.attempt.id.clone()),
            new_attempt: None,
            kind: "accept".into(),
            payload: None,
            undoes_seq: None,
            session_id: None,
            running_after: false,
        };
        s.append_domain(&accept, &at(5000)).unwrap();
        s.set_setting("habit", &serde_json::json!({ "time": "07:00" }))
            .unwrap();
        s.save_challenge(
            &Challenge {
                id: "c".into(),
                kind: "level".into(),
                level: Some("A".into()),
                topic: None,
                start: "2026-12-01".into(),
                due: "2026-12-31".into(),
            },
            &at(6000),
        )
        .unwrap();
        s
    }

    #[test]
    fn a_backup_restores_exactly_into_another_database() {
        let a = filled();
        let b = a
            .export_backup("0.1.6", "2026-12-15T10:00:00+02:00")
            .unwrap();
        let json = serde_json::to_string(&b).unwrap();
        let other = Store::open_in_memory().unwrap();
        let sum = other
            .restore_backup(&serde_json::from_str(&json).unwrap())
            .unwrap();
        assert_eq!(sum.attempts, 1);
        assert_eq!(sum.events, 2);
        assert_eq!(
            other.snapshot(at(9000)).unwrap(),
            a.snapshot(at(9000)).unwrap()
        );
        // Restoring again over data replaces it rather than adding to it.
        other.restore_backup(&b).unwrap();
        assert_eq!(
            other.snapshot(at(9000)).unwrap(),
            a.snapshot(at(9000)).unwrap()
        );
    }

    #[test]
    fn a_running_attempt_comes_back_paused() {
        let s = Store::open_in_memory().unwrap();
        let start = AppendRequest {
            attempt_id: None,
            new_attempt: Some(NewAttempt {
                problem_id: "CF-1A".into(),
                target_sec: None,
                target_source: None,
                clock_mode: "stopwatch".into(),
                catalog_version: "jts-7.0".into(),
            }),
            kind: "start".into(),
            payload: None,
            undoes_seq: None,
            session_id: None,
            running_after: true,
        };
        s.append_domain(&start, &at(1000)).unwrap();
        let b = s.export_backup("x", "t").unwrap();
        let other = Store::open_in_memory().unwrap();
        other.restore_backup(&b).unwrap();
        assert!(other.open_attempts().unwrap().is_empty());
        let snap = other.snapshot(at(2000)).unwrap();
        assert_eq!(snap.events.last().unwrap().kind, "pause");
    }

    #[test]
    fn bad_backups_are_refused_and_change_nothing() {
        let a = filled();
        let good = a.export_backup("x", "t").unwrap();
        let before = a.snapshot(at(1)).unwrap();
        let mut newer = good.clone();
        newer.schema_version = LATEST_VERSION + 1;
        let mut other = good.clone();
        other.format = "something".into();
        let mut field = good.clone();
        field.tables.get_mut("attempt").unwrap()[0].insert("id; DROP".into(), Value::Null);
        let mut table = good.clone();
        table.tables.insert("sqlite_master".into(), vec![]);
        let mut event = good.clone();
        event.tables.get_mut("attempt_event").unwrap()[0]
            .insert("type".into(), Value::String("explode".into()));
        for (b, msg) in [
            (newer, "newer version"),
            (other, "not a DSA Tracker backup"),
            (field, "unknown field"),
            (table, "unknown part"),
            (event, "not consistent"),
        ] {
            let e = a.restore_backup(&b).unwrap_err().to_string();
            assert!(e.contains(msg), "{e}");
            assert_eq!(a.snapshot(at(1)).unwrap(), before);
        }
    }
}
