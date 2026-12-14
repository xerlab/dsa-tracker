//! XDG autostart (platform-integration.md §5): `~/.config/autostart/<app id>.desktop`.
//! Plain file work, compiled on every OS so it is unit-tested everywhere; only Linux calls it.

use std::path::{Path, PathBuf};

/// `$XDG_CONFIG_HOME/autostart/<app id>.desktop`, defaulting to `~/.config`.
pub fn entry_path(config_home: &Path, app_id: &str) -> PathBuf {
    config_home
        .join("autostart")
        .join(format!("{app_id}.desktop"))
}

/// The desktop entry that starts the app at login, tray only (the flyout starts hidden).
pub fn desktop_entry(name: &str, exec: &Path) -> String {
    // Desktop Entry Specification: quote the path when it holds spaces or reserved characters.
    let exec = exec.to_string_lossy();
    let quoted = if exec.contains([' ', '"', '\\', '\'', '$', '`']) {
        let escaped = exec
            .replace('\\', "\\\\")
            .replace('"', "\\\"")
            .replace('$', "\\$")
            .replace('`', "\\`");
        format!("\"{escaped}\"")
    } else {
        exec.into_owned()
    };
    format!(
        "[Desktop Entry]\nType=Application\nName={name}\nExec={quoted}\nTerminal=false\nX-GNOME-Autostart-enabled=true\n"
    )
}

pub fn is_enabled(path: &Path) -> bool {
    std::fs::read_to_string(path)
        .map(|s| !s.lines().any(|l| l.trim() == "Hidden=true"))
        .unwrap_or(false)
}

pub fn set_enabled(path: &Path, entry: &str, enabled: bool) -> std::io::Result<()> {
    if enabled {
        if let Some(dir) = path.parent() {
            std::fs::create_dir_all(dir)?;
        }
        std::fs::write(path, entry)
    } else {
        match std::fs::remove_file(path) {
            Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e),
            _ => Ok(()),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn writes_and_removes_the_entry() {
        let home = tempfile::tempdir().unwrap();
        let path = entry_path(home.path(), "dev.example.dsatracker");
        assert!(path.ends_with("autostart/dev.example.dsatracker.desktop"));
        assert!(!is_enabled(&path), "off by default (G-6)");
        let entry = desktop_entry("DSA Tracker", Path::new("/opt/DSA Tracker/dsa-tracker"));
        assert!(entry.contains("Exec=\"/opt/DSA Tracker/dsa-tracker\"\n"));
        set_enabled(&path, &entry, true).unwrap();
        assert!(is_enabled(&path));
        set_enabled(&path, &entry, false).unwrap();
        assert!(!is_enabled(&path));
        set_enabled(&path, &entry, false).unwrap(); // idempotent
    }

    #[test]
    fn a_hidden_entry_counts_as_off() {
        let home = tempfile::tempdir().unwrap();
        let path = entry_path(home.path(), "x");
        set_enabled(&path, "[Desktop Entry]\nHidden=true\n", true).unwrap();
        assert!(!is_enabled(&path));
    }

    #[test]
    fn plain_paths_are_not_quoted() {
        let e = desktop_entry("DSA Tracker", Path::new("/usr/bin/dsa-tracker"));
        assert!(e.contains("Exec=/usr/bin/dsa-tracker\n"));
    }
}
