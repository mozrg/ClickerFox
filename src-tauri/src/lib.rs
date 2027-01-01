mod config;
mod engine;
mod hotkey;
mod input;

use config::{load_config, ClickerConfig};
use engine::{ClickerEngine, EngineStatePayload, TRAY_ID};
use serde::Serialize;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::image::Image;
use tauri::tray::{MouseButton as TrayMouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, Rect, State, WindowEvent};

static TRAY_IDLE_PNG: &[u8] = include_bytes!("../icons/tray-idle.png");

struct TrayFocusGuard {
    last_blur_ms: AtomicU64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AppSnapshot {
    config: ClickerConfig,
    state: EngineStatePayload,
    app_version: String,
}

fn epoch_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

#[tauri::command]
fn get_snapshot(app: AppHandle, engine: State<'_, ClickerEngine>) -> AppSnapshot {
    AppSnapshot {
        config: engine.config(),
        state: engine.state_payload(),
        app_version: app.package_info().version.to_string(),
    }
}

#[tauri::command]
fn update_config(
    app: AppHandle,
    engine: State<'_, ClickerEngine>,
    config: ClickerConfig,
) -> Result<ClickerConfig, String> {
    let prev_autostart = engine.config().launch_on_startup;
    if prev_autostart != config.launch_on_startup {
        input::set_autostart_enabled(config.launch_on_startup)?;
    }
    let saved = engine.update_config(&app, config)?;
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.set_always_on_top(saved.always_on_top);
    }
    Ok(saved)
}

#[tauri::command]
fn start_clicker(app: AppHandle, engine: State<'_, ClickerEngine>, from_ui: bool) {
    engine.start(&app, from_ui, false);
}

#[tauri::command]
fn stop_clicker(app: AppHandle, engine: State<'_, ClickerEngine>) {
    engine.stop(&app);
}

#[tauri::command]
fn toggle_clicker(app: AppHandle, engine: State<'_, ClickerEngine>, from_ui: bool) {
    engine.toggle(&app, from_ui);
}

#[tauri::command]
fn reset_counter(app: AppHandle, engine: State<'_, ClickerEngine>) {
    engine.reset_counter(&app);
}

#[tauri::command]
fn set_hotkey_recording(app: AppHandle, engine: State<'_, ClickerEngine>, recording: bool) {
    engine.set_hotkey_recording(&app, recording);
}

#[tauri::command]
fn show_main_window(app: AppHandle) {
    if let Some(tray_win) = app.get_webview_window("tray") {
        let _ = tray_win.hide();
    }
    if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.unminimize();
        let _ = main_win.show();
        let _ = main_win.set_focus();
    }
}

#[tauri::command]
fn hide_to_tray(app: AppHandle) {
    if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.hide();
    }
}

#[tauri::command]
fn open_tray_window(app: AppHandle) {
    show_tray_window_near(&app, None, false);
}

#[tauri::command]
fn hide_tray_window(app: AppHandle) {
    if let Some(tray_win) = app.get_webview_window("tray") {
        let _ = tray_win.hide();
    }
}

#[tauri::command]
fn quit_app(app: AppHandle, engine: State<'_, ClickerEngine>) {
    engine.stop(&app);
    app.exit(0);
}

fn show_tray_window_near(app: &AppHandle, tray_rect: Option<Rect>, toggle_if_visible: bool) {
    let Some(tray_win) = app.get_webview_window("tray") else {
        return;
    };

    let guard = app.state::<TrayFocusGuard>();
    if toggle_if_visible {
        if tray_win.is_visible().unwrap_or(false) {
            let _ = tray_win.hide();
            return;
        }
        // Prevent immediate reopen when clicking the tray icon blurred the open popover
        if epoch_ms().saturating_sub(guard.last_blur_ms.load(Ordering::Relaxed)) < 240 {
            return;
        }
    }

    let scale = tray_win.scale_factor().unwrap_or(1.0);
    let fallback_w = (348.0 * scale).round() as u32;
    let fallback_h = (380.0 * scale).round() as u32;
    let raw_size = tray_win.outer_size().unwrap_or(PhysicalSize {
        width: fallback_w,
        height: fallback_h,
    });
    let win_w = if raw_size.width > 100 { raw_size.width } else { fallback_w } as i32;
    let win_h = if raw_size.height > 100 { raw_size.height } else { fallback_h } as i32;

    let (work_left, work_top, work_right, work_bottom) = input::get_work_area().unwrap_or_else(|| {
        if let Ok(Some(mon)) = tray_win.current_monitor() {
            let p = mon.position();
            let s = mon.size();
            (p.x, p.y, p.x + s.width as i32, p.y + s.height as i32 - (48.0 * scale) as i32)
        } else {
            (0, 0, 1920, 1032)
        }
    });

    let margin = (4.0 * scale).round() as i32;

    // Resolve anchor coordinates from tray icon rect, cursor position, or bottom-right corner
    let (anchor_x, anchor_y) = if let Some(rect) = tray_rect {
        let pos = rect.position.to_physical::<i32>(scale);
        let size = rect.size.to_physical::<i32>(scale);
        if size.width > 0 || size.height > 0 {
            (pos.x + size.width / 2, pos.y)
        } else if let Some(pt) = input::get_cursor_pos() {
            pt
        } else {
            (work_right - win_w / 2 - margin, work_bottom)
        }
    } else {
        (work_right - win_w / 2 - margin, work_bottom)
    };

    let mut x = anchor_x - win_w / 2;
    x = x.clamp(
        work_left + margin,
        (work_right - win_w - margin).max(work_left + margin),
    );

    // Anchor cleanly right above bottom taskbar (or below top taskbar)
    let y = if anchor_y >= (work_top + work_bottom) / 2 {
        (work_bottom - win_h - margin).max(work_top + margin)
    } else {
        (work_top + margin).min((work_bottom - win_h - margin).max(work_top + margin))
    };

    let _ = tray_win.set_position(PhysicalPosition::new(x, y));
    let _ = tray_win.show();
    let _ = tray_win.set_focus();
    let _ = tray_win.emit("clicker://tray-opened", epoch_ms());
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .manage(TrayFocusGuard {
            last_blur_ms: AtomicU64::new(0),
        })
        .setup(|app| {
            let handle = app.handle();
            let mut initial_cfg = load_config(handle);
            // Always reflect actual Windows Registry autostart state
            initial_cfg.launch_on_startup = input::get_autostart_enabled();
            let always_on_top = initial_cfg.always_on_top;

            let engine = ClickerEngine::new(initial_cfg);
            engine.init_hotkey(handle);
            app.manage(engine);

            if let Some(main_win) = app.get_webview_window("main") {
                let _ = main_win.set_always_on_top(always_on_top);
            }

            let icon = Image::from_bytes(TRAY_IDLE_PNG)?;

            // Both left-click and right-click open our custom-designed Tray Flyout Window
            // (no plain native OS menu overriding the custom tray design)
            TrayIconBuilder::with_id(TRAY_ID)
                .icon(icon)
                .tooltip("ClickerFox — Остановлен")
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: TrayMouseButton::Left | TrayMouseButton::Right,
                        button_state: MouseButtonState::Up,
                        rect,
                        ..
                    } = event
                    {
                        show_tray_window_near(tray.app_handle(), Some(rect), true);
                    }
                })
                .build(app)?;

            Ok(())
        })
        .on_window_event(|window, event| match window.label() {
            "tray" => {
                if let WindowEvent::Focused(false) = event {
                    let guard = window.state::<TrayFocusGuard>();
                    guard.last_blur_ms.store(epoch_ms(), Ordering::Relaxed);
                    let _ = window.hide();
                }
            }
            "main" => {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    let engine = window.state::<ClickerEngine>();
                    if engine.config().minimize_to_tray {
                        api.prevent_close();
                        let _ = window.hide();
                    } else {
                        engine.stop(window.app_handle());
                    }
                }
            }
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            get_snapshot,
            update_config,
            start_clicker,
            stop_clicker,
            toggle_clicker,
            reset_counter,
            set_hotkey_recording,
            show_main_window,
            hide_to_tray,
            open_tray_window,
            hide_tray_window,
            quit_app,
        ])
        .run(tauri::generate_context!())
        .expect("error while running ClickerFox");
}
