//! SQLite persistence (data-model.md §3, §5). WAL, write-through, append-only events.
//! Phase 0 holds the attempt/event/heartbeat subset; Phase 3 adds the full schema and migrations.

use crate::clock::Stamp;
use crate::timing::{Event, EventKind};
use rusqlite::{params, Connection, OptionalExtension};
use std::path::Path;

pub type Result<T> = rusqlite::Result<T>;

pub struct Store {
    conn: Connection,
}

const MIGRATIONS: &[(i64, &str)] = &[(
    1,
    "CREATE TABLE attempt (
        id TEXT PRIMARY KEY,
        problem_id TEXT NOT NULL,
        created_at TEXT NOT NULL
     );
     CREATE TABLE attempt_event (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        attempt_id TEXT NOT NULL REFERENCES attempt(id),
        type TEXT NOT NULL,
        at_wall TEXT NOT NULL,
        at_mono_ms INTEGER NOT NULL,
        boot_id TEXT NOT NULL,
        payload_json TEXT,
        undoes_seq INTEGER
     );
     CREATE INDEX attempt_event_by_attempt ON attempt_event(attempt_id, seq);
     CREATE TABLE heartbeat (
        attempt_id TEXT PRIMARY KEY REFERENCES attempt(id),
        at_wall TEXT NOT NULL,
        at_mono_ms INTEGER NOT NULL,
        boot_id TEXT NOT NULL
     );",
)];

impl Store {
    pub fn open(path: &Path) -> Result<Self> {
        let conn = Connection::open(path)?;
        conn.pragma_update(None, "journal_mode", "WAL")?;
        // NORMAL in WAL mode survives a process kill (the WAL is on disk); only an OS crash or
        // power loss can drop the last transaction, which the heartbeat bounds to ≤1 s anyway.
        conn.pragma_update(None, "synchronous", "NORMAL")?;
        Self::init(conn)
    }

    pub fn open_in_memory() -> Result<Self> {
        Self::init(Connection::open_in_memory()?)
    }

    fn init(conn: Connection) -> Result<Self> {
        conn.pragma_update(None, "foreign_keys", "ON")?;
        conn.busy_timeout(std::time::Duration::from_secs(2))?;
        let store = Self { conn };
        store.migrate()?;
        Ok(store)
    }

    fn migrate(&self) -> Result<()> {
        self.conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)",
        )?;
        let current: i64 = self.conn.query_row(
            "SELECT COALESCE(MAX(version), 0) FROM schema_migrations",
            [],
            |r| r.get(0),
        )?;
        for (version, sql) in MIGRATIONS.iter().filter(|(v, _)| *v > current) {
            let tx = self.conn.unchecked_transaction()?;
            tx.execute_batch(sql)?;
            tx.execute(
                "INSERT INTO schema_migrations(version, applied_at) VALUES (?1, ?2)",
                params![version, chrono::Local::now().to_rfc3339()],
            )?;
            tx.commit()?;
        }
        Ok(())
    }

    pub fn schema_version(&self) -> Result<i64> {
        self.conn
            .query_row("SELECT MAX(version) FROM schema_migrations", [], |r| {
                r.get(0)
            })
    }

    /// The latest attempt for a problem, created on first use.
    pub fn ensure_attempt(&self, problem_id: &str, at: &Stamp) -> Result<String> {
        if let Some(id) = self
            .conn
            .query_row(
                "SELECT id FROM attempt WHERE problem_id = ?1 ORDER BY created_at DESC, rowid DESC LIMIT 1",
                [problem_id],
                |r| r.get::<_, String>(0),
            )
            .optional()?
        {
            return Ok(id);
        }
        let id = uuid::Uuid::new_v4().to_string();
        self.conn.execute(
            "INSERT INTO attempt(id, problem_id, created_at) VALUES (?1, ?2, ?3)",
            params![id, problem_id, at.wall],
        )?;
        Ok(id)
    }

    pub fn append(
        &self,
        attempt_id: &str,
        kind: EventKind,
        at: &Stamp,
        payload: Option<&str>,
    ) -> Result<i64> {
        self.conn.execute(
            "INSERT INTO attempt_event(attempt_id, type, at_wall, at_mono_ms, boot_id, payload_json)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![attempt_id, kind.as_str(), at.wall, at.mono_ms, at.boot_id, payload],
        )?;
        Ok(self.conn.last_insert_rowid())
    }

    pub fn heartbeat(&self, attempt_id: &str, at: &Stamp) -> Result<()> {
        self.conn.execute(
            "INSERT INTO heartbeat(attempt_id, at_wall, at_mono_ms, boot_id) VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT(attempt_id) DO UPDATE SET at_wall = excluded.at_wall,
               at_mono_ms = excluded.at_mono_ms, boot_id = excluded.boot_id",
            params![attempt_id, at.wall, at.mono_ms, at.boot_id],
        )?;
        Ok(())
    }

    pub fn last_heartbeat(&self, attempt_id: &str) -> Result<Option<Stamp>> {
        self.conn
            .query_row(
                "SELECT at_wall, at_mono_ms, boot_id FROM heartbeat WHERE attempt_id = ?1",
                [attempt_id],
                |r| {
                    Ok(Stamp {
                        wall: r.get(0)?,
                        mono_ms: r.get(1)?,
                        boot_id: r.get(2)?,
                    })
                },
            )
            .optional()
    }

    pub fn events(&self, attempt_id: &str) -> Result<Vec<Event>> {
        let mut stmt = self.conn.prepare(
            "SELECT seq, type, at_wall, at_mono_ms, boot_id FROM attempt_event
             WHERE attempt_id = ?1 ORDER BY seq",
        )?;
        let rows = stmt.query_map([attempt_id], |r| {
            let kind: String = r.get(1)?;
            Ok((
                r.get::<_, i64>(0)?,
                kind,
                Stamp {
                    wall: r.get(2)?,
                    mono_ms: r.get(3)?,
                    boot_id: r.get(4)?,
                },
            ))
        })?;
        let mut out = Vec::new();
        for row in rows {
            let (seq, kind, at) = row?;
            if let Some(kind) = EventKind::parse(&kind) {
                out.push(Event { seq, kind, at });
            }
        }
        Ok(out)
    }

    /// Attempts whose last timing event opened an interval (they were running when the app stopped).
    pub fn open_attempts(&self) -> Result<Vec<String>> {
        let mut stmt = self.conn.prepare(
            "SELECT e.attempt_id FROM attempt_event e
             JOIN (SELECT attempt_id, MAX(seq) AS seq FROM attempt_event GROUP BY attempt_id) last
               ON last.attempt_id = e.attempt_id AND last.seq = e.seq
             WHERE e.type IN ('start', 'resume')",
        )?;
        let ids = stmt.query_map([], |r| r.get::<_, String>(0))?;
        ids.collect()
    }

    /// Crash recovery (FR-92, EC-3, G-12): close every open interval at its last durable timestamp
    /// (the heartbeat) and leave the attempt Paused. Returns the recovered attempt ids.
    pub fn recover(&self) -> Result<Vec<String>> {
        let open = self.open_attempts()?;
        for id in &open {
            let events = self.events(id)?;
            let Some(opener) = events.last().map(|e| e.at.clone()) else {
                continue;
            };
            let close_at = match self.last_heartbeat(id)? {
                Some(hb) if hb.boot_id == opener.boot_id && hb.mono_ms >= opener.mono_ms => hb,
                // No heartbeat after the opener: the process died within one heartbeat period.
                _ => opener,
            };
            self.append(
                id,
                EventKind::Pause,
                &close_at,
                Some(r#"{"reason":"recovered"}"#),
            )?;
        }
        Ok(open)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::timing::{summarize, Status};

    fn st(mono: i64, boot: &str) -> Stamp {
        Stamp {
            wall: "2026-12-07T19:42:00+02:00".into(),
            mono_ms: mono,
            boot_id: boot.into(),
        }
    }

    #[test]
    fn migrates_an_empty_database_once() {
        let s = Store::open_in_memory().unwrap();
        assert_eq!(s.schema_version().unwrap(), 1);
        s.migrate().unwrap();
        assert_eq!(s.schema_version().unwrap(), 1);
    }

    #[test]
    fn recovery_closes_the_interval_at_the_last_heartbeat() {
        let s = Store::open_in_memory().unwrap();
        let a = s.ensure_attempt("UVA 10168", &st(0, "b1")).unwrap();
        s.append(&a, EventKind::Start, &st(1_000, "b1"), None)
            .unwrap();
        s.heartbeat(&a, &st(5_500, "b1")).unwrap();
        // ...the process is killed here; time passes; it relaunches (same boot)...
        assert_eq!(s.recover().unwrap(), vec![a.clone()]);
        let sum = summarize(&s.events(&a).unwrap(), Some(&st(99_000, "b1")));
        assert_eq!(sum.status, Status::Paused);
        assert_eq!(sum.elapsed_ms, 4_500);
        assert!(s.recover().unwrap().is_empty(), "recovery is idempotent");
    }

    #[test]
    fn recovery_after_a_reboot_uses_the_heartbeat_from_the_old_boot() {
        let s = Store::open_in_memory().unwrap();
        let a = s.ensure_attempt("CF515-D2-C", &st(0, "b1")).unwrap();
        s.append(&a, EventKind::Start, &st(1_000, "b1"), None)
            .unwrap();
        s.heartbeat(&a, &st(3_000, "b1")).unwrap();
        s.recover().unwrap();
        let sum = summarize(&s.events(&a).unwrap(), Some(&st(10, "b2")));
        assert_eq!((sum.status, sum.elapsed_ms), (Status::Paused, 2_000));
    }

    #[test]
    fn recovery_without_a_heartbeat_loses_at_most_one_period() {
        let s = Store::open_in_memory().unwrap();
        let a = s.ensure_attempt("p", &st(0, "b1")).unwrap();
        s.append(&a, EventKind::Start, &st(1_000, "b1"), None)
            .unwrap();
        s.recover().unwrap();
        let sum = summarize(&s.events(&a).unwrap(), None);
        assert_eq!((sum.status, sum.elapsed_ms), (Status::Paused, 0));
    }

    #[test]
    fn persists_across_reopen() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("t.sqlite3");
        let a = {
            let s = Store::open(&path).unwrap();
            let a = s.ensure_attempt("p", &st(0, "b1")).unwrap();
            s.append(&a, EventKind::Start, &st(1, "b1"), None).unwrap();
            a
        };
        let s = Store::open(&path).unwrap();
        assert_eq!(s.ensure_attempt("p", &st(0, "b1")).unwrap(), a);
        assert_eq!(s.events(&a).unwrap().len(), 1);
    }
}
