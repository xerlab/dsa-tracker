//! SQLite persistence (data-model.md §3, §5). WAL, write-through, append-only events.
//! v1 was the Phase 0 attempt/event/heartbeat subset; v2 is the full personal-data schema.
//! The domain commands the app uses live in `domain.rs`; this file owns the connection,
//! migrations, backups, the heartbeat and crash recovery.

use crate::clock::Stamp;
use crate::timing::{Event, EventKind};
use rusqlite::{params, Connection, OptionalExtension};
use std::path::{Path, PathBuf};

pub type Result<T> = rusqlite::Result<T>;

pub struct Store {
    pub(crate) conn: Connection,
}

/// Backups kept in `<data dir>/backups` (data-model.md P4).
pub const BACKUPS_KEPT: usize = 7;

/// What [`Store::open_or_recover`] had to do to give the app a usable database (NFR-10).
/// The damaged file is always kept beside the database, never deleted.
#[derive(Debug, PartialEq, Eq)]
pub enum Recovery {
    /// The database was healthy (or new).
    None,
    /// The database was damaged; the newest backup that passes its check was restored.
    Restored { from: PathBuf, kept: PathBuf },
    /// The database was damaged and no usable backup exists: a new, empty one was started.
    Fresh { kept: PathBuf },
}

pub(crate) const MIGRATIONS: &[(i64, &str)] = &[
    (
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
    ),
    (
        2,
        // Full personal-data schema (data-model.md §3). `running_after` mirrors the TS reducer:
        // whether an interval is open after the event, so recovery and the heartbeat need no
        // copy of the state machine. v1 only had start/pause/resume, so the backfill is exact.
        "ALTER TABLE attempt ADD COLUMN session_id TEXT;
         ALTER TABLE attempt ADD COLUMN target_sec INTEGER;
         ALTER TABLE attempt ADD COLUMN target_source TEXT CHECK (target_source IN ('default','sheet'));
         ALTER TABLE attempt ADD COLUMN clock_mode TEXT NOT NULL DEFAULT 'countdown'
            CHECK (clock_mode IN ('countdown','stopwatch'));
         ALTER TABLE attempt ADD COLUMN catalog_version TEXT NOT NULL DEFAULT '';
         ALTER TABLE attempt_event ADD COLUMN session_id TEXT;
         ALTER TABLE attempt_event ADD COLUMN running_after INTEGER NOT NULL DEFAULT 0;
         UPDATE attempt_event SET running_after = (type IN ('start', 'resume'));
         CREATE INDEX attempt_by_problem ON attempt(problem_id, created_at);
         CREATE TABLE session (
            id TEXT PRIMARY KEY,
            started_at TEXT NOT NULL,
            ended_at TEXT
         );
         CREATE TABLE plan_item (
            date TEXT NOT NULL,
            seq INTEGER NOT NULL,
            problem_id TEXT NOT NULL,
            global_seq INTEGER NOT NULL,
            origin TEXT NOT NULL,
            PRIMARY KEY (date, seq)
         );
         CREATE TABLE lesson_watched (video_id TEXT PRIMARY KEY, watched_at TEXT NOT NULL);
         CREATE TABLE challenge (
            id TEXT PRIMARY KEY,
            kind TEXT NOT NULL CHECK (kind IN ('level','topic','topicLevel')),
            level_id TEXT,
            topic_id TEXT,
            start_date TEXT NOT NULL,
            due_date TEXT NOT NULL,
            created_at TEXT NOT NULL,
            deleted_at TEXT
         );
         CREATE TABLE settings (key TEXT PRIMARY KEY, value_json TEXT NOT NULL);",
    ),
];

pub const LATEST_VERSION: i64 = 2;

impl Store {
    /// Opens (creating if needed) the database at `path`. An existing database is backed up into
    /// `<dir>/backups` before any migration and once per day (data-model.md P4).
    pub fn open(path: &Path) -> Result<Self> {
        let conn = Connection::open(path)?;
        // Check first: a damaged file must not be backed up (that would rotate good backups out).
        check(&conn)?;
        conn.pragma_update(None, "journal_mode", "WAL")?;
        // NORMAL in WAL mode survives a process kill (the WAL is on disk); only an OS crash or
        // power loss can drop the last transaction, which the heartbeat bounds to ≤1 s anyway.
        conn.pragma_update(None, "synchronous", "NORMAL")?;
        let store = Self::prepare(conn)?;
        let version = store.current_version()?;
        if version > 0 {
            let dir = backup_dir(path);
            let today = chrono::Local::now().format("%Y-%m-%d").to_string();
            if version < LATEST_VERSION {
                store.backup_to(
                    &dir.join(format!("dsa-tracker-{today}-pre-v{LATEST_VERSION}.sqlite3")),
                )?;
            }
            let daily = dir.join(format!("dsa-tracker-{today}.sqlite3"));
            // The daily copy is a convenience: a full disk must not stop the app from opening.
            if let Err(e) = store.backup_to(&daily) {
                eprintln!("daily backup failed: {e}");
            }
            prune_backups(&dir, BACKUPS_KEPT);
        }
        store.migrate()?;
        Ok(store)
    }

    /// Opens the database; if it is damaged (not a database, or failing `quick_check`), moves it
    /// aside as `<name>.corrupt-<time>.sqlite3` and restores the newest backup that passes the
    /// same check, or starts a new database when none does. Other errors are returned as they are.
    pub fn open_or_recover(path: &Path) -> Result<(Self, Recovery)> {
        match Self::open(path) {
            Ok(s) => return Ok((s, Recovery::None)),
            Err(e) if is_damage(&e) => eprintln!("database damaged ({e}); recovering"),
            Err(e) => return Err(e),
        }
        let kept = set_aside(path).map_err(io_err)?;
        let from = newest_good_backup(&backup_dir(path));
        if let Some(b) = &from {
            std::fs::copy(b, path).map_err(io_err)?;
        }
        let store = Self::open(path)?;
        let recovery = match from {
            Some(from) => Recovery::Restored { from, kept },
            None => Recovery::Fresh { kept },
        };
        Ok((store, recovery))
    }

    pub fn open_in_memory() -> Result<Self> {
        let store = Self::prepare(Connection::open_in_memory()?)?;
        store.migrate()?;
        Ok(store)
    }

    fn prepare(conn: Connection) -> Result<Self> {
        conn.pragma_update(None, "foreign_keys", "ON")?;
        conn.busy_timeout(std::time::Duration::from_secs(2))?;
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)",
        )?;
        Ok(Self { conn })
    }

    fn current_version(&self) -> Result<i64> {
        self.conn.query_row(
            "SELECT COALESCE(MAX(version), 0) FROM schema_migrations",
            [],
            |r| r.get(0),
        )
    }

    /// Applies pending migrations, each in its own transaction.
    pub(crate) fn migrate_to(&self, target: i64) -> Result<()> {
        let current = self.current_version()?;
        for (version, sql) in MIGRATIONS
            .iter()
            .filter(|(v, _)| *v > current && *v <= target)
        {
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

    fn migrate(&self) -> Result<()> {
        self.migrate_to(LATEST_VERSION)
    }

    pub fn schema_version(&self) -> Result<i64> {
        self.current_version()
    }

    /// A consistent copy of the live database (WAL included) via `VACUUM INTO`.
    pub fn backup_to(&self, file: &Path) -> Result<()> {
        if let Some(dir) = file.parent() {
            std::fs::create_dir_all(dir)
                .map_err(|e| rusqlite::Error::ToSqlConversionFailure(Box::new(e)))?;
        }
        if file.exists() {
            return Ok(());
        }
        // Write beside it and rename, so a backup cut short (disk full, crash) never counts as one.
        let part = file.with_extension("sqlite3.part");
        let _ = std::fs::remove_file(&part);
        let target = part.to_string_lossy().replace('\'', "''");
        if let Err(e) = self.conn.execute_batch(&format!("VACUUM INTO '{target}'")) {
            let _ = std::fs::remove_file(&part);
            return Err(e);
        }
        std::fs::rename(&part, file).map_err(io_err)
    }

    /// The latest attempt for a problem, if any.
    pub fn find_attempt(&self, problem_id: &str) -> Result<Option<String>> {
        self.conn
            .query_row(
                "SELECT id FROM attempt WHERE problem_id = ?1 ORDER BY created_at DESC, rowid DESC LIMIT 1",
                [problem_id],
                |r| r.get::<_, String>(0),
            )
            .optional()
    }

    /// The latest attempt for a problem, created on first use (walking skeleton).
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

    /// Appends a timing event (walking skeleton and recovery).
    pub fn append(
        &self,
        attempt_id: &str,
        kind: EventKind,
        at: &Stamp,
        payload: Option<&str>,
    ) -> Result<i64> {
        self.conn.execute(
            "INSERT INTO attempt_event(attempt_id, type, at_wall, at_mono_ms, boot_id, payload_json, running_after)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![attempt_id, kind.as_str(), at.wall, at.mono_ms, at.boot_id, payload, kind.opens_interval()],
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

    /// Heartbeat for every running attempt (state-management.md §4, data-model.md P3).
    pub fn heartbeat_running(&self, at: &Stamp) -> Result<usize> {
        let ids = self.open_attempts()?;
        let tx = self.conn.unchecked_transaction()?;
        for id in &ids {
            tx.execute(
                "INSERT INTO heartbeat(attempt_id, at_wall, at_mono_ms, boot_id) VALUES (?1, ?2, ?3, ?4)
                 ON CONFLICT(attempt_id) DO UPDATE SET at_wall = excluded.at_wall,
                   at_mono_ms = excluded.at_mono_ms, boot_id = excluded.boot_id",
                params![id, at.wall, at.mono_ms, at.boot_id],
            )?;
        }
        tx.commit()?;
        Ok(ids.len())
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

    /// The timing events (start / pause / resume) of an attempt, for the walking skeleton.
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

    /// Attempts whose latest event left an interval open (they are, or were, running).
    pub fn open_attempts(&self) -> Result<Vec<String>> {
        let mut stmt = self.conn.prepare(
            "SELECT e.attempt_id FROM attempt_event e
             JOIN (SELECT attempt_id, MAX(seq) AS seq FROM attempt_event GROUP BY attempt_id) last
               ON last.attempt_id = e.attempt_id AND last.seq = e.seq
             WHERE e.running_after = 1
             ORDER BY e.seq",
        )?;
        let ids = stmt.query_map([], |r| r.get::<_, String>(0))?;
        ids.collect()
    }

    /// The latest event of an attempt: its stamp and session.
    fn last_event(&self, attempt_id: &str) -> Result<Option<(Stamp, Option<String>)>> {
        self.conn
            .query_row(
                "SELECT at_wall, at_mono_ms, boot_id, session_id FROM attempt_event
                 WHERE attempt_id = ?1 ORDER BY seq DESC LIMIT 1",
                [attempt_id],
                |r| {
                    Ok((
                        Stamp {
                            wall: r.get(0)?,
                            mono_ms: r.get(1)?,
                            boot_id: r.get(2)?,
                        },
                        r.get(3)?,
                    ))
                },
            )
            .optional()
    }

    fn append_pause(
        &self,
        attempt_id: &str,
        at: &Stamp,
        reason: &str,
        session: Option<String>,
    ) -> Result<i64> {
        let payload = serde_json::json!({ "reason": reason }).to_string();
        self.conn.execute(
            "INSERT INTO attempt_event(attempt_id, type, at_wall, at_mono_ms, boot_id, payload_json, session_id, running_after)
             VALUES (?1, 'pause', ?2, ?3, ?4, ?5, ?6, 0)",
            params![attempt_id, at.wall, at.mono_ms, at.boot_id, payload, session],
        )?;
        Ok(self.conn.last_insert_rowid())
    }

    /// Crash recovery (FR-92, EC-3, G-12): close every open interval at its last durable timestamp
    /// (the heartbeat, or the latest event if that is later) and leave the attempt Paused.
    /// Returns the recovered attempt ids.
    pub fn recover(&self) -> Result<Vec<String>> {
        self.close_open_at_last_durable("recovered")
    }

    /// Closes every open interval at its last durable timestamp (the heartbeat, or the latest event
    /// if that is later) with a pause carrying `reason`: "recovered" after a crash, "suspend" when
    /// the heartbeat notices the machine slept (G-12). Returns the paused attempt ids.
    pub fn close_open_at_last_durable(&self, reason: &str) -> Result<Vec<String>> {
        let open = self.open_attempts()?;
        let tx = self.conn.unchecked_transaction()?;
        for id in &open {
            let Some((last, session)) = self.last_event(id)? else {
                continue;
            };
            let close_at = match self.last_heartbeat(id)? {
                Some(hb) if hb.boot_id == last.boot_id && hb.mono_ms >= last.mono_ms => hb,
                // No heartbeat after the latest event: the process died within one period.
                _ => last,
            };
            self.append_pause(id, &close_at, reason, session)?;
        }
        tx.commit()?;
        Ok(open)
    }

    /// Pauses every running attempt now, with a reason: "suspend" from the power hook (G-12),
    /// "quit" on exit. Returns the paused attempt ids.
    pub fn pause_running(&self, at: &Stamp, reason: &str) -> Result<Vec<String>> {
        let open = self.open_attempts()?;
        let tx = self.conn.unchecked_transaction()?;
        for id in &open {
            let session = self.last_event(id)?.and_then(|(_, s)| s);
            self.append_pause(id, at, reason, session)?;
        }
        tx.commit()?;
        Ok(open)
    }
}

fn io_err(e: std::io::Error) -> rusqlite::Error {
    rusqlite::Error::ToSqlConversionFailure(Box::new(e))
}

/// `PRAGMA quick_check` must say "ok"; anything else is reported as corruption.
fn check(conn: &Connection) -> Result<()> {
    let verdict: String = conn.query_row("PRAGMA quick_check", [], |r| r.get(0))?;
    if verdict == "ok" {
        Ok(())
    } else {
        Err(rusqlite::Error::SqliteFailure(
            rusqlite::ffi::Error::new(rusqlite::ffi::SQLITE_CORRUPT),
            Some(verdict),
        ))
    }
}

fn is_damage(e: &rusqlite::Error) -> bool {
    matches!(
        e.sqlite_error_code(),
        Some(rusqlite::ErrorCode::DatabaseCorrupt | rusqlite::ErrorCode::NotADatabase)
    )
}

/// Renames the damaged database (and its WAL and shared-memory files) aside; returns the new name.
fn set_aside(db: &Path) -> std::io::Result<PathBuf> {
    let stamp = chrono::Local::now().format("%Y%m%d-%H%M%S");
    let stem = db
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("dsa-tracker");
    let kept = db.with_file_name(format!("{stem}.corrupt-{stamp}.sqlite3"));
    std::fs::rename(db, &kept)?;
    for ext in ["-wal", "-shm"] {
        let side = PathBuf::from(format!("{}{ext}", db.display()));
        if side.exists() {
            std::fs::rename(&side, PathBuf::from(format!("{}{ext}", kept.display())))?;
        }
    }
    Ok(kept)
}

/// The newest backup that opens and passes `quick_check` (names sort by date).
fn newest_good_backup(dir: &Path) -> Option<PathBuf> {
    let mut files: Vec<PathBuf> = std::fs::read_dir(dir)
        .ok()?
        .filter_map(|e| e.ok().map(|e| e.path()))
        .filter(|p| p.extension().is_some_and(|x| x == "sqlite3"))
        .collect();
    files.sort();
    files.into_iter().rev().find(|f| {
        Connection::open_with_flags(f, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY)
            .is_ok_and(|c| check(&c).is_ok())
    })
}

fn backup_dir(db: &Path) -> PathBuf {
    db.parent().unwrap_or(Path::new(".")).join("backups")
}

/// Keeps the `keep` newest backups (by name: dates sort, and "-pre-vN" sorts after the plain day).
fn prune_backups(dir: &Path, keep: usize) {
    let Ok(rd) = std::fs::read_dir(dir) else {
        return;
    };
    let mut files: Vec<PathBuf> = rd
        .filter_map(|e| e.ok().map(|e| e.path()))
        .filter(|p| {
            p.file_name()
                .and_then(|n| n.to_str())
                .is_some_and(|n| n.starts_with("dsa-tracker-") && n.ends_with(".sqlite3"))
        })
        .collect();
    files.sort();
    if files.len() > keep {
        for f in &files[..files.len() - keep] {
            let _ = std::fs::remove_file(f);
        }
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

    fn with_rows(path: &Path, n: i64) {
        let s = Store::open(path).unwrap();
        let a = s.ensure_attempt("UVA 10168", &st(0, "b1")).unwrap();
        for i in 0..n {
            s.append(&a, EventKind::Start, &st(i, "b1"), Some("{\"pad\":\"................................................................\"}"))
                .unwrap();
        }
    }

    fn event_count(s: &Store) -> i64 {
        s.conn
            .query_row("SELECT count(*) FROM attempt_event", [], |r| r.get(0))
            .unwrap()
    }

    #[test]
    fn a_file_that_is_not_a_database_is_kept_aside_and_a_new_one_started() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("dsa-tracker.sqlite3");
        std::fs::write(
            &path,
            b"this is not a database, it is a text file of about sixty bytes",
        )
        .unwrap();
        let (s, r) = Store::open_or_recover(&path).unwrap();
        let Recovery::Fresh { kept } = r else {
            panic!("{r:?}")
        };
        assert_eq!(std::fs::read(&kept).unwrap()[..12], *b"this is not ");
        assert_eq!(s.schema_version().unwrap(), LATEST_VERSION);
        assert_eq!(event_count(&s), 0);
    }

    #[test]
    fn a_damaged_database_is_restored_from_the_newest_good_backup() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("dsa-tracker.sqlite3");
        with_rows(&path, 400);
        let b = dir.path().join("backups");
        {
            let s = Store::open(&path).unwrap(); // takes today's daily backup (400 events)
            s.conn
                .execute_batch("PRAGMA wal_checkpoint(TRUNCATE)")
                .unwrap();
        }
        // An older backup with fewer rows, and a newer one that is itself damaged.
        std::fs::write(b.join("dsa-tracker-2001-01-01.sqlite3"), b"old").unwrap();
        std::fs::write(b.join("dsa-tracker-9999-12-31.sqlite3"), b"damaged newest").unwrap();
        // Damage the database's pages (keep the header so it still looks like SQLite).
        let mut bytes = std::fs::read(&path).unwrap();
        assert!(bytes.len() > 16_384, "several pages: {}", bytes.len());
        for x in &mut bytes[4096..16_384] {
            *x = 0x5A;
        }
        std::fs::write(&path, &bytes).unwrap();

        let (s, r) = Store::open_or_recover(&path).unwrap();
        let Recovery::Restored { from, kept } = r else {
            panic!("{r:?}")
        };
        assert!(from
            .file_name()
            .unwrap()
            .to_str()
            .unwrap()
            .starts_with("dsa-tracker-20"));
        assert_ne!(from.file_name().unwrap(), "dsa-tracker-2001-01-01.sqlite3");
        assert_eq!(
            std::fs::read(&kept).unwrap(),
            bytes,
            "the damaged file is kept as it was"
        );
        assert_eq!(event_count(&s), 400);
    }

    #[test]
    fn a_healthy_database_needs_no_recovery() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("dsa-tracker.sqlite3");
        with_rows(&path, 3);
        let (s, r) = Store::open_or_recover(&path).unwrap();
        assert_eq!(r, Recovery::None);
        assert_eq!(event_count(&s), 3);
    }

    #[test]
    fn a_full_disk_fails_the_write_cleanly_and_writing_resumes_when_space_returns() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("dsa-tracker.sqlite3");
        let s = Store::open(&path).unwrap();
        let a = s.ensure_attempt("p", &st(0, "b1")).unwrap();
        let pages: i64 = s
            .conn
            .query_row("PRAGMA page_count", [], |r| r.get(0))
            .unwrap();
        s.conn
            .pragma_update(None, "max_page_count", pages + 2)
            .unwrap(); // a nearly full disk
        let mut written = 0;
        let err = loop {
            match s.append(
                &a,
                EventKind::Start,
                &st(written, "b1"),
                Some(&"x".repeat(500)),
            ) {
                Ok(_) => written += 1,
                Err(e) => break e,
            }
            assert!(written < 10_000, "never filled");
        };
        assert_eq!(err.sqlite_error_code(), Some(rusqlite::ErrorCode::DiskFull));
        assert_eq!(
            event_count(&s),
            written,
            "every acknowledged write is still there, nothing half-written"
        );
        s.conn
            .pragma_update(None, "max_page_count", 1_073_741_823)
            .unwrap(); // space is back
        s.append(&a, EventKind::Pause, &st(written, "b1"), None)
            .unwrap();
        assert_eq!(event_count(&s), written + 1);
        drop(s);
        assert_eq!(Store::open_or_recover(&path).unwrap().1, Recovery::None);
    }

    #[test]
    fn a_backup_cut_short_is_never_taken_for_a_backup() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("dsa-tracker.sqlite3");
        let s = Store::open(&path).unwrap();
        let file = dir
            .path()
            .join("backups")
            .join("dsa-tracker-2026-12-14.sqlite3");
        std::fs::create_dir_all(file.parent().unwrap()).unwrap();
        std::fs::create_dir(file.with_extension("sqlite3.part")).unwrap(); // VACUUM INTO cannot write it
        assert!(s.backup_to(&file).is_err());
        assert!(!file.exists());
    }

    #[test]
    fn migrates_an_empty_database_once() {
        let s = Store::open_in_memory().unwrap();
        assert_eq!(s.schema_version().unwrap(), LATEST_VERSION);
        s.migrate().unwrap();
        assert_eq!(s.schema_version().unwrap(), LATEST_VERSION);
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

    #[test]
    fn migrates_a_v1_database_and_backfills_running_after() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("v1.sqlite3");
        let a = {
            let s = Store::prepare(Connection::open(&path).unwrap()).unwrap();
            s.migrate_to(1).unwrap();
            assert_eq!(s.schema_version().unwrap(), 1);
            let a = uuid::Uuid::new_v4().to_string();
            s.conn
                .execute(
                    "INSERT INTO attempt(id, problem_id, created_at) VALUES (?1, 'p', 'w')",
                    [&a],
                )
                .unwrap();
            for (t, m) in [("start", 1_000), ("pause", 2_000), ("resume", 3_000)] {
                s.conn
                    .execute(
                        "INSERT INTO attempt_event(attempt_id, type, at_wall, at_mono_ms, boot_id) VALUES (?1, ?2, 'w', ?3, 'b1')",
                        params![a, t, m],
                    )
                    .unwrap();
            }
            a
        };
        let s = Store::open(&path).unwrap();
        assert_eq!(s.schema_version().unwrap(), LATEST_VERSION);
        let flags: Vec<bool> = s
            .conn
            .prepare("SELECT running_after FROM attempt_event ORDER BY seq")
            .unwrap()
            .query_map([], |r| r.get(0))
            .unwrap()
            .collect::<Result<_>>()
            .unwrap();
        assert_eq!(flags, vec![true, false, true]);
        assert_eq!(s.open_attempts().unwrap(), vec![a]);
        let clock_mode: String = s
            .conn
            .query_row("SELECT clock_mode FROM attempt", [], |r| r.get(0))
            .unwrap();
        assert_eq!(clock_mode, "countdown");
        // A backup was taken before the migration, and it still holds the v1 schema.
        let backups: Vec<_> = std::fs::read_dir(dir.path().join("backups"))
            .unwrap()
            .map(|e| e.unwrap().file_name().into_string().unwrap())
            .collect();
        let pre = backups
            .iter()
            .find(|n| n.contains("-pre-v2"))
            .expect("pre-migration backup");
        let old = Connection::open(dir.path().join("backups").join(pre)).unwrap();
        let v: i64 = old
            .query_row("SELECT MAX(version) FROM schema_migrations", [], |r| {
                r.get(0)
            })
            .unwrap();
        assert_eq!(v, 1);
    }

    #[test]
    fn a_new_database_is_not_backed_up_and_backups_are_pruned_to_seven() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("n.sqlite3");
        Store::open(&path).unwrap();
        assert!(!dir.path().join("backups").exists());
        let b = dir.path().join("backups");
        std::fs::create_dir_all(&b).unwrap();
        for d in 1..=9 {
            std::fs::write(b.join(format!("dsa-tracker-2026-01-0{d}.sqlite3")), b"x").unwrap();
        }
        std::fs::write(b.join("notes.txt"), b"keep me").unwrap();
        Store::open(&path).unwrap(); // adds today's daily backup, then prunes
        let mut names: Vec<String> = std::fs::read_dir(&b)
            .unwrap()
            .map(|e| e.unwrap().file_name().into_string().unwrap())
            .collect();
        names.sort();
        assert_eq!(names.len(), BACKUPS_KEPT + 1);
        assert!(names.contains(&"notes.txt".to_string()));
        assert!(!names.contains(&"dsa-tracker-2026-01-03.sqlite3".to_string()));
    }

    #[test]
    fn suspend_pauses_every_running_attempt_with_its_reason() {
        let s = Store::open_in_memory().unwrap();
        let a = s.ensure_attempt("a", &st(0, "b1")).unwrap();
        let b = s.ensure_attempt("b", &st(0, "b1")).unwrap();
        s.append(&a, EventKind::Start, &st(1_000, "b1"), None)
            .unwrap();
        s.append(&b, EventKind::Start, &st(1_000, "b1"), None)
            .unwrap();
        s.append(&b, EventKind::Pause, &st(2_000, "b1"), None)
            .unwrap();
        assert_eq!(s.heartbeat_running(&st(3_000, "b1")).unwrap(), 1);
        assert_eq!(
            s.pause_running(&st(4_000, "b1"), "suspend").unwrap(),
            vec![a.clone()]
        );
        assert!(s.open_attempts().unwrap().is_empty());
        let payload: String = s
            .conn
            .query_row(
                "SELECT payload_json FROM attempt_event WHERE attempt_id = ?1 ORDER BY seq DESC LIMIT 1",
                [&a],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(payload, r#"{"reason":"suspend"}"#);
        assert_eq!(summarize(&s.events(&a).unwrap(), None).elapsed_ms, 3_000);
    }
}
