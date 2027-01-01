use crate::engine::ClickerEngine;
use std::str::FromStr;
use tauri::{AppHandle, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

pub fn register_global_hotkey(app: &AppHandle, shortcut_str: &str) -> Result<(), String> {
    let gs = app.global_shortcut();
    let _ = gs.unregister_all();

    let shortcut = Shortcut::from_str(shortcut_str).map_err(|_| {
        format!(
            "Не удалось распознать комбинацию «{}»",
            shortcut_str
        )
    })?;

    let app_handle = app.clone();
    gs.on_shortcut(shortcut, move |_app, _shortcut, event| {
        if event.state == ShortcutState::Pressed {
            let engine = app_handle.state::<ClickerEngine>();
            engine.on_hotkey_pressed(&app_handle);
        }
    })
    .map_err(|err| {
        let msg = err.to_string();
        if msg.to_lowercase().contains("already") || msg.to_lowercase().contains("register") {
            format!(
                "Клавиша {} уже занята другой программой",
                shortcut_str
            )
        } else {
            format!("Не удалось назначить {}: {}", shortcut_str, msg)
        }
    })
}

pub fn unregister_all_hotkeys(app: &AppHandle) {
    let _ = app.global_shortcut().unregister_all();
}
