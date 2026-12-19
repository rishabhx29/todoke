//! Desktop preferences persisted as `prefs.json` in the app-data dir.
//!
//! Identity (`device.json` / `device.key`) stays in todoke-core. This file is
//! the GUI's own settings: receive target, tray/autostart, notifications.
//! Missing or corrupt files yield defaults — never block launch.

use std::{
    fs,
    path::{Path, PathBuf},
    sync::Mutex,
};

use serde::{Deserialize, Serialize};

const PREFS_FILE: &str = "prefs.json";

/// User-facing desktop settings. Field names are camelCase on disk and over IPC.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Prefs {
    /// Override for the receive landing folder. `None` = Documents/Todoke.
    pub receive_target: Option<String>,
    /// Start advertising + accepting as soon as the app launches.
    /// Default on so a fresh install is reachable without a settings hunt.
    pub listen_on_launch: bool,
    /// Close button hides the window; Quit in the tray exits.
    pub close_to_tray: bool,
    /// OS notification when a transfer arrives (or fails).
    pub notify_on_arrival: bool,
    /// Register the app with the OS login items list.
    pub start_at_login: bool,
    /// One-shot: we already told the user that close hid to the tray.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub tray_hint_shown: bool,
}

impl Default for Prefs {
    fn default() -> Self {
        Self {
            receive_target: None,
            listen_on_launch: true,
            close_to_tray: true,
            notify_on_arrival: true,
            start_at_login: false,
            tray_hint_shown: false,
        }
    }
}

/// Partial update from the Settings UI. Omitted fields stay as they are.
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PrefsPatch {
    pub receive_target: Option<String>,
    pub listen_on_launch: Option<bool>,
    pub close_to_tray: Option<bool>,
    pub notify_on_arrival: Option<bool>,
    pub start_at_login: Option<bool>,
}

impl Prefs {
    pub fn path(dir: &Path) -> PathBuf {
        dir.join(PREFS_FILE)
    }

    /// Load prefs from `dir/prefs.json`. Missing or unreadable/corrupt → defaults.
    pub fn load(dir: &Path) -> Self {
        let Ok(text) = fs::read_to_string(Self::path(dir)) else {
            return Self::default();
        };
        serde_json::from_str(&text).unwrap_or_default()
    }

    pub fn save(&self, dir: &Path) -> Result<(), String> {
        fs::create_dir_all(dir).map_err(|e| format!("prefs dir {}: {e}", dir.display()))?;
        let text =
            serde_json::to_string_pretty(self).map_err(|e| format!("prefs serialize: {e}"))?;
        fs::write(Self::path(dir), text)
            .map_err(|e| format!("prefs write {}: {e}", Self::path(dir).display()))
    }

    pub fn apply_patch(&mut self, patch: PrefsPatch) {
        if let Some(v) = patch.receive_target {
            self.receive_target = if v.is_empty() { None } else { Some(v) };
        }
        if let Some(v) = patch.listen_on_launch {
            self.listen_on_launch = v;
        }
        if let Some(v) = patch.close_to_tray {
            self.close_to_tray = v;
        }
        if let Some(v) = patch.notify_on_arrival {
            self.notify_on_arrival = v;
        }
        if let Some(v) = patch.start_at_login {
            self.start_at_login = v;
        }
    }

    /// Landing folder: persisted override, else `fallback` (Documents/Todoke).
    pub fn target_dir(&self, fallback: PathBuf) -> PathBuf {
        self.receive_target
            .as_deref()
            .filter(|s| !s.is_empty())
            .map(PathBuf::from)
            .unwrap_or(fallback)
    }
}

/// Sync mutex so window-close (non-async) can read close-to-tray without
/// taking the tokio engine lock.
pub struct SharedPrefs {
    inner: Mutex<Prefs>,
    dir: PathBuf,
}

impl SharedPrefs {
    pub fn new(dir: PathBuf, prefs: Prefs) -> Self {
        Self {
            inner: Mutex::new(prefs),
            dir,
        }
    }

    pub fn snapshot(&self) -> Prefs {
        self.inner.lock().unwrap_or_else(|e| e.into_inner()).clone()
    }

    pub fn apply(&self, patch: PrefsPatch) -> Result<Prefs, String> {
        let mut g = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        g.apply_patch(patch);
        g.save(&self.dir)?;
        Ok(g.clone())
    }

    pub fn set_receive_target(&self, path: &Path) -> Result<Prefs, String> {
        let mut g = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        g.receive_target = Some(path.display().to_string());
        g.save(&self.dir)?;
        Ok(g.clone())
    }

    pub fn mark_tray_hint_shown(&self) -> bool {
        let mut g = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        if g.tray_hint_shown {
            return false;
        }
        g.tray_hint_shown = true;
        let _ = g.save(&self.dir);
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn tmp(tag: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "todoke-prefs-{tag}-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0)
        ));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn missing_file_yields_defaults() {
        let dir = tmp("missing");
        let p = Prefs::load(&dir);
        assert_eq!(p, Prefs::default());
        assert!(p.close_to_tray);
        assert!(p.notify_on_arrival);
        assert!(p.listen_on_launch);
        assert!(!p.start_at_login);
        assert!(p.receive_target.is_none());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn save_then_load_roundtrips() {
        let dir = tmp("roundtrip");
        let p = Prefs {
            listen_on_launch: false,
            close_to_tray: false,
            notify_on_arrival: false,
            start_at_login: true,
            receive_target: Some(r"C:\Users\ada\Inbox".into()),
            ..Prefs::default()
        };
        p.save(&dir).unwrap();

        let loaded = Prefs::load(&dir);
        assert_eq!(loaded, p);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn corrupt_file_yields_defaults_not_an_error() {
        let dir = tmp("corrupt");
        fs::write(Prefs::path(&dir), "{not json").unwrap();
        assert_eq!(Prefs::load(&dir), Prefs::default());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn unknown_fields_are_ignored_and_missing_fields_default() {
        let dir = tmp("partial");
        fs::write(
            Prefs::path(&dir),
            r#"{"listenOnLaunch": true, "futureFlag": "x"}"#,
        )
        .unwrap();
        let p = Prefs::load(&dir);
        assert!(p.listen_on_launch);
        assert!(p.close_to_tray, "omitted fields keep struct defaults");
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn patch_only_changes_named_fields() {
        let mut p = Prefs::default();
        p.apply_patch(PrefsPatch {
            start_at_login: Some(true),
            ..PrefsPatch::default()
        });
        assert!(p.start_at_login);
        assert!(p.close_to_tray);
        assert!(p.notify_on_arrival);
        assert!(p.listen_on_launch);
    }

    #[test]
    fn empty_receive_target_patch_clears_override() {
        let mut p = Prefs {
            receive_target: Some("/tmp/in".into()),
            ..Prefs::default()
        };
        p.apply_patch(PrefsPatch {
            receive_target: Some(String::new()),
            ..PrefsPatch::default()
        });
        assert!(p.receive_target.is_none());
        assert_eq!(
            p.target_dir(PathBuf::from("/fallback")),
            PathBuf::from("/fallback")
        );
    }

    #[test]
    fn shared_prefs_persists_target_and_survives_restart_shape() {
        let dir = tmp("shared");
        let shared = SharedPrefs::new(dir.clone(), Prefs::default());
        shared
            .set_receive_target(Path::new("/home/ada/Todoke"))
            .unwrap();
        drop(shared);

        let reloaded = Prefs::load(&dir);
        assert_eq!(reloaded.receive_target.as_deref(), Some("/home/ada/Todoke"));
        let _ = fs::remove_dir_all(&dir);
    }
}
