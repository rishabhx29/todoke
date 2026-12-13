//! System tray: show/hide, receive toggle, quit.
//!
//! Left-click on Windows/Linux restores the window; macOS click opens the
//! menu (platform convention). Close-to-tray is handled in `lib.rs`.

use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, Wry};

use crate::dto::IncomingDto;
use crate::prefs::SharedPrefs;
use crate::state::EngineMutex;

pub struct TrayControls {
    pub receive: CheckMenuItem<Wry>,
}

pub fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

pub fn set_receive_checked(app: &AppHandle, on: bool) {
    if let Some(t) = app.try_state::<TrayControls>() {
        let _ = t.receive.set_checked(on);
    }
    if let Some(tray) = app.tray_by_id("main") {
        let tip = if on {
            "Todoke — receiving"
        } else {
            "Todoke — it arrives"
        };
        let _ = tray.set_tooltip(Some(tip));
    }
}

pub fn first_hide_hint(app: &AppHandle) {
    let Some(prefs) = app.try_state::<SharedPrefs>() else {
        return;
    };
    if !prefs.mark_tray_hint_shown() {
        return;
    }
    notify(
        app,
        "Todoke is still running",
        "It's in the tray and can still receive files.",
    );
}

pub fn notify(app: &AppHandle, title: &str, body: &str) {
    use tauri_plugin_notification::NotificationExt;
    let _ = app.notification().builder().title(title).body(body).show();
}

pub fn notify_arrival(app: &AppHandle, dto: &IncomingDto) {
    let Some(prefs) = app.try_state::<SharedPrefs>() else {
        return;
    };
    if !prefs.snapshot().notify_on_arrival {
        return;
    }
    let body = if dto.ok {
        let n = dto.files.len();
        format!(
            "{} file{} arrived ({})",
            n,
            if n == 1 { "" } else { "s" },
            human_bytes(dto.total_bytes)
        )
    } else {
        format!(
            "A transfer failed: {}",
            dto.error.as_deref().unwrap_or("unknown error")
        )
    };
    notify(app, "Todoke", &body);
}

fn human_bytes(n: u64) -> String {
    const KB: f64 = 1024.0;
    let n = n as f64;
    if n < KB {
        format!("{n:.0} B")
    } else if n < KB * KB {
        format!("{:.1} KB", n / KB)
    } else if n < KB * KB * KB {
        format!("{:.1} MB", n / (KB * KB))
    } else {
        format!("{:.2} GB", n / (KB * KB * KB))
    }
}

pub fn install(app: &tauri::App) -> tauri::Result<()> {
    let show = MenuItem::with_id(app, "show", "Show Todoke", true, None::<&str>)?;
    let receive =
        CheckMenuItem::with_id(app, "receive", "Receive files", true, false, None::<&str>)?;
    let sep = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "quit", "Quit Todoke", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &receive, &sep, &quit])?;

    let icon = app.default_window_icon().expect("bundled app icon").clone();
    let menu_on_left = cfg!(target_os = "macos");

    TrayIconBuilder::with_id("main")
        .icon(icon)
        .tooltip("Todoke — it arrives")
        .menu(&menu)
        .show_menu_on_left_click(menu_on_left)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "show" => show_main(app),
            "quit" => app.exit(0),
            "receive" => toggle_receive(app),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                if !cfg!(target_os = "macos") {
                    show_main(tray.app_handle());
                }
            }
        })
        .build(app)?;

    app.manage(TrayControls { receive });
    Ok(())
}

fn toggle_receive(app: &AppHandle) {
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let mutex = app.state::<EngineMutex>();
        let mut st = mutex.lock().await;
        let result = if st.receive.is_some() {
            crate::commands::stop_receive(&mut st).await;
            Ok(())
        } else {
            crate::commands::start_receive(&mut st, &app, None).await
        };
        if let Err(e) = result {
            notify(&app, "Todoke", &format!("Could not start receive: {e}"));
        }
        crate::commands::broadcast_receive_status(&app, &st);
    });
}
