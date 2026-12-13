//! Long-lived engine state behind `State<'_, tokio::sync::Mutex<EngineState>>`.
//!
//! tokio Mutex (not std) because every command here is async; the identity is
//! mutable (rename) and shared with the receive loop's spawned tasks, so the
//! lock guards all of it.

use std::{
    collections::HashMap,
    path::PathBuf,
    time::{Duration, Instant},
};

use todoke_core::{
    discovery::{Advertiser, DeviceRecord},
    identity::DeviceIdentity,
};

pub type EngineMutex = tokio::sync::Mutex<EngineState>;

/// Where received files are finalized by default: Documents/Todoke when the
/// OS exposes it, otherwise <data>/incoming.
pub(crate) fn default_target(data_dir: &std::path::Path) -> PathBuf {
    dirs::document_dir()
        .map(|d| d.join("Todoke"))
        .unwrap_or_else(|| data_dir.join("incoming"))
}

pub fn data_dir() -> Result<PathBuf, String> {
    if let Some(dir) = std::env::var_os("TODOKE_DATA_DIR") {
        return Ok(PathBuf::from(dir));
    }
    dirs::data_dir()
        .map(|d| d.join("todoke"))
        .ok_or_else(|| "could not locate the app-data directory".to_string())
}

/// One active send session (cancellable via its cancel flag).
pub struct SendHandle {
    pub cancel: tokio::sync::watch::Sender<bool>,
}

/// Live receive mode: the QUIC endpoint, the mDNS advertiser, and the accept
/// loop. Dropping unregisters the advertisement; `shutdown` ends the loop.
pub struct ReceiveHandle {
    pub endpoint: quinn::Endpoint,
    pub advertiser: Advertiser,
    /// Extra loopback advertisement so unsigned Windows builds are still
    /// discoverable on the same machine (firewall drops LAN mDNS).
    pub loopback: Option<Advertiser>,
    pub shutdown: tokio::sync::watch::Sender<bool>,
    pub accept_task: tauri::async_runtime::JoinHandle<()>,
    pub port: u16,
    pub target: PathBuf,
    /// Address a peer should dial (`ip:port`).
    pub addr: String,
}

pub struct EngineState {
    pub identity: Option<DeviceIdentity>,
    pub identity_error: Option<String>,
    pub data_dir: PathBuf,
    pub staging_dir: PathBuf,
    pub target_dir: PathBuf,
    pub receive: Option<ReceiveHandle>,
    pub sends: HashMap<u64, SendHandle>,
    /// Last non-empty discovery result. Consecutive mDNS browses can miss a
    /// still-live peer (browse-in-rounds); keep it briefly so the UI does not
    /// flash empty.
    pub last_peers: Vec<DeviceRecord>,
    pub last_peers_at: Option<Instant>,
    next_session: u64,
}

impl EngineState {
    pub fn new(
        identity: Option<DeviceIdentity>,
        identity_error: Option<String>,
        data_dir: PathBuf,
        target_dir: PathBuf,
    ) -> Self {
        let staging_dir = data_dir.join("staging");
        Self {
            identity,
            identity_error,
            data_dir,
            staging_dir,
            target_dir,
            receive: None,
            sends: HashMap::new(),
            last_peers: Vec::new(),
            last_peers_at: None,
            next_session: 1,
        }
    }

    /// Prefer a fresh browse; if it came back empty, reuse peers seen in the
    /// last 8 seconds so a missed round does not blank the Devices list.
    pub fn remember_peers(&mut self, records: Vec<DeviceRecord>) -> Vec<DeviceRecord> {
        const HOLD: Duration = Duration::from_secs(8);
        if records.is_empty() {
            if let Some(at) = self.last_peers_at {
                if at.elapsed() < HOLD && !self.last_peers.is_empty() {
                    return self.last_peers.clone();
                }
            }
            return records;
        }
        self.last_peers = records.clone();
        self.last_peers_at = Some(Instant::now());
        records
    }

    /// Allocate the next send-session id.
    pub fn next_session_id(&mut self) -> u64 {
        let id = self.next_session;
        self.next_session += 1;
        id
    }

    /// Identity access that fails with a UI-presentable message.
    pub fn identity(&self) -> Result<&DeviceIdentity, String> {
        self.identity.as_ref().ok_or_else(|| {
            self.identity_error
                .clone()
                .unwrap_or_else(|| "device identity is unavailable".into())
        })
    }
}
