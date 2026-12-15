//! Telling the user that the database was restored (Q-9, answered 2026-12-15: "in settings").
//!
//! When `Store::open_or_recover` had to recover, a small note is written beside the database
//! (`last-recovery.json`). Settings reads it and shows a line about the last recovery. The note
//! stays until the next recovery replaces it: it is a record, not an alert.

use crate::store::Recovery;
use serde::{Deserialize, Serialize};
use std::path::Path;

pub const FILE: &str = "last-recovery.json";

/// What Settings shows (`RecoveryInfo` in packages/core/src/platform.ts).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecoveryNote {
    /// Local date of the recovery, "YYYY-MM-DD".
    pub on: String,
    /// The date of the backup restored ("YYYY-MM-DD"), or `None` when no backup could be read
    /// and the app started empty.
    pub backup: Option<String>,
    /// The file name the damaged database was kept under, beside the new one.
    pub kept: String,
}

/// The note for a recovery, or `None` when the database was healthy.
pub fn note(recovery: &Recovery, today: &str) -> Option<RecoveryNote> {
    let name = |p: &Path| {
        p.file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_default()
    };
    match recovery {
        Recovery::None => None,
        Recovery::Restored { from, kept } => Some(RecoveryNote {
            on: today.to_string(),
            backup: backup_date(from),
            kept: name(kept),
        }),
        Recovery::Fresh { kept } => Some(RecoveryNote {
            on: today.to_string(),
            backup: None,
            kept: name(kept),
        }),
    }
}

/// The date in a backup's name (`dsa-tracker-2026-12-14.sqlite3`, or `…-pre-v2.sqlite3`).
fn backup_date(path: &Path) -> Option<String> {
    let stem = path.file_stem()?.to_string_lossy();
    let rest = stem.strip_prefix("dsa-tracker-")?;
    let date = rest.get(..10)?;
    chrono::NaiveDate::parse_from_str(date, "%Y-%m-%d")
        .ok()
        .map(|_| date.to_string())
}

pub fn write(dir: &Path, note: &RecoveryNote) -> std::io::Result<()> {
    let json = serde_json::to_string(note).map_err(std::io::Error::other)?;
    std::fs::write(dir.join(FILE), json)
}

pub fn read(dir: &Path) -> Option<RecoveryNote> {
    let text = std::fs::read_to_string(dir.join(FILE)).ok()?;
    serde_json::from_str(&text).ok()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    #[test]
    fn a_restore_notes_the_backup_date_and_the_kept_file() {
        let r = Recovery::Restored {
            from: PathBuf::from("/d/backups/dsa-tracker-2026-12-14.sqlite3"),
            kept: PathBuf::from("/d/dsa-tracker.corrupt-20261215-071500.sqlite3"),
        };
        assert_eq!(
            note(&r, "2026-12-15"),
            Some(RecoveryNote {
                on: "2026-12-15".into(),
                backup: Some("2026-12-14".into()),
                kept: "dsa-tracker.corrupt-20261215-071500.sqlite3".into(),
            })
        );
        let pre = Recovery::Restored {
            from: PathBuf::from("dsa-tracker-2026-12-01-pre-v2.sqlite3"),
            kept: PathBuf::from("k.sqlite3"),
        };
        assert_eq!(
            note(&pre, "x").unwrap().backup.as_deref(),
            Some("2026-12-01")
        );
    }

    #[test]
    fn a_fresh_start_has_no_backup_and_a_healthy_open_has_no_note() {
        let n = note(
            &Recovery::Fresh {
                kept: PathBuf::from("dsa-tracker.corrupt-1.sqlite3"),
            },
            "2026-12-15",
        )
        .unwrap();
        assert_eq!(n.backup, None);
        assert_eq!(note(&Recovery::None, "2026-12-15"), None);
    }

    #[test]
    fn the_note_round_trips_through_its_file() {
        let dir = std::env::temp_dir().join(format!("dsa-recovery-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        assert_eq!(read(&dir), None);
        let n = RecoveryNote {
            on: "2026-12-15".into(),
            backup: Some("2026-12-14".into()),
            kept: "k.sqlite3".into(),
        };
        write(&dir, &n).unwrap();
        assert_eq!(read(&dir), Some(n));
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
