//! Todoke desktop app — Tauri 2 shell over the todoke-core engine.
//!
//! Layout: `state` (long-lived engine state), `dto` (serde payloads),
//! `commands` (the IPC bridge), `prefs` (persisted desktop settings),
//! `tray` (system tray). Identity honors `TODOKE_DATA_DIR` exactly like
//! the CLI so tests and portable use behave the same.

mod commands;
mod dto;
mod prefs;
mod state;
mod tray;

use prefs::{Prefs, SharedPrefs};
use state::{EngineMutex, EngineState, data_dir, default_target};
use tauri::window::Color;
use tauri::{Manager, Theme};
use todoke_core::identity::DeviceIdentity;

/// Frameless windows expose the window background wherever the WebView rounds
/// a hair short of the window edge (fractional-DPI rounding — the "white
/// sliver that comes and goes"). Keep it theme-synced so an unpainted pixel
/// is always app-colored, never white.
fn apply_theme_background(window: &tauri::WebviewWindow, dark: bool) {
    let (r, g, b) = if dark {
        (0x1E, 0x1E, 0x20)
    } else {
        (0xF5, 0xF5, 0xF7)
    };
    let _ = window.set_background_color(Some(Color(r, g, b, 255)));
}

pub(crate) fn sync_autostart(app: &tauri::AppHandle, enabled: bool) {
    use tauri_plugin_autostart::ManagerExt;
    let mgr = app.autolaunch();
    let _ = if enabled { mgr.enable() } else { mgr.disable() };
}

fn launched_hidden() -> bool {
    std::env::args().any(|a| a == "--hidden")
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            tray::show_main(app);
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--hidden"]),
        ))
        .setup(|app| {
            let (identity, identity_error) = match data_dir() {
                Ok(dir) => match DeviceIdentity::load_or_create(&dir) {
                    Ok(id) => (Some(id), None),
                    Err(e) => (None, Some(format!("identity: {e}"))),
                },
                Err(e) => (None, Some(e)),
            };
            let data_dir = data_dir().unwrap_or_else(|_| std::env::temp_dir().join("todoke"));
            let prefs = Prefs::load(&data_dir);
            let target_dir = prefs.target_dir(default_target(&data_dir));
            let listen_on_launch = prefs.listen_on_launch;
            let start_at_login = prefs.start_at_login;

            app.manage(SharedPrefs::new(data_dir.clone(), prefs));
            app.manage(EngineMutex::new(EngineState::new(
                identity,
                identity_error,
                data_dir,
                target_dir,
            )));

            tray::install(app)?;

            if let Some(window) = app.get_webview_window("main") {
                let dark = window.theme().map(|t| t == Theme::Dark).unwrap_or(true);
                apply_theme_background(&window, dark);
                let themed = window.clone();
                window.on_window_event(move |event| {
                    if let tauri::WindowEvent::ThemeChanged(theme) = event {
                        apply_theme_background(&themed, *theme == Theme::Dark);
                    }
                });
                if launched_hidden() {
                    let _ = window.hide();
                }
            }

            sync_autostart(app.handle(), start_at_login);

            if listen_on_launch {
                let handle = app.handle().clone();
                tauri::async_runtime::spawn(async move {
                    let mutex = handle.state::<EngineMutex>();
                    let mut st = mutex.lock().await;
                    if let Err(e) = commands::start_receive(&mut st, &handle, None).await {
                        tray::notify(&handle, "Todoke", &format!("Could not start receive: {e}"));
                    }
                    commands::broadcast_receive_status(&handle, &st);
                });
            }

            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                let close_to_tray = window
                    .try_state::<SharedPrefs>()
                    .map(|p| p.snapshot().close_to_tray)
                    .unwrap_or(true);
                if close_to_tray {
                    api.prevent_close();
                    let _ = window.hide();
                    tray::first_hide_hint(window.app_handle());
                } else {
                    window.app_handle().exit(0);
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_identity,
            commands::set_device_name,
            commands::list_devices,
            commands::send_files,
            commands::cancel_transfer,
            commands::receive_start,
            commands::receive_stop,
            commands::receive_status,
            commands::get_receive_target,
            commands::set_receive_target,
            commands::stat_paths,
            commands::get_prefs,
            commands::set_prefs,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Todoke");
}
