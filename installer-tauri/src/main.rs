#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod install;

use install::{
    get_installer_info, launch_installed_exe, pick_folder_dialog, run_auto_update, run_install,
    run_silent_install, run_uninstall, InstallOptions, InstallerInfo,
};
use std::env;
use tauri::{AppHandle, Emitter, LogicalSize, Manager, State};

struct LaunchMode {
    is_uninstall: bool,
    is_update: bool,
    should_relaunch: bool,
}

#[tauri::command]
fn installer_get_info(mode: State<'_, LaunchMode>) -> InstallerInfo {
    get_installer_info(mode.is_uninstall, mode.is_update, mode.should_relaunch)
}

#[tauri::command]
fn installer_browse_folder(current: String) -> Option<String> {
    pick_folder_dialog(Some(&current))
}

#[tauri::command]
async fn installer_start(app: AppHandle, options: InstallOptions) -> Result<String, String> {
    let handle = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        run_install(&options, |ev| {
            let _ = handle.emit("installer://progress", &ev);
        })
    })
    .await
    .map_err(|e| format!("Ошибка потока установки: {}", e))?
}

#[tauri::command]
async fn installer_run_auto_update(app: AppHandle) -> Result<String, String> {
    let handle = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        run_auto_update(|ev| {
            let _ = handle.emit("installer://progress", &ev);
        })
    })
    .await
    .map_err(|e| format!("Ошибка потока обновления: {}", e))?
}

#[tauri::command]
async fn installer_uninstall(app: AppHandle) -> Result<(), String> {
    let handle = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        run_uninstall(|ev| {
            let _ = handle.emit("installer://progress", &ev);
        })
    })
    .await
    .map_err(|e| format!("Ошибка потока удаления: {}", e))?
}

#[tauri::command]
fn installer_launch_and_exit(app: AppHandle, exe_path: String) -> Result<(), String> {
    launch_installed_exe(&exe_path)?;
    app.exit(0);
    Ok(())
}

#[tauri::command]
fn installer_exit(app: AppHandle) {
    app.exit(0);
}

fn main() {
    let args: Vec<String> = env::args().skip(1).map(|a| a.to_lowercase()).collect();

    let should_relaunch = args.iter().any(|a| a == "/r" || a == "--relaunch");

    // Quiet/headless silent mode (/S, /silent, --silent, /verysilent)
    let is_quiet = args
        .iter()
        .any(|a| a == "/s" || a == "/silent" || a == "--silent" || a == "/verysilent");

    if is_quiet {
        if let Err(err) = run_silent_install(should_relaunch || args.iter().any(|a| a == "/update")) {
            eprintln!("Silent update failed: {}", err);
            std::process::exit(1);
        }
        return;
    }

    // Passive / Updater GUI mode passed by tauri-plugin-updater (/P /UPDATE /R)
    let is_update = args
        .iter()
        .any(|a| a == "/p" || a == "/update" || a == "--update" || a == "/passive" || a == "--passive");

    let is_uninstall = !is_update
        && args
            .iter()
            .any(|a| a == "--uninstall" || a == "/uninstall");

    let launch_mode = LaunchMode {
        is_uninstall,
        is_update,
        should_relaunch: should_relaunch || is_update,
    };

    tauri::Builder::default()
        .manage(launch_mode)
        .setup(move |app| {
            if is_update {
                if let Some(win) = app.get_webview_window("installer") {
                    let _ = win.set_title("Обновление ClickerFox");
                    let _ = win.set_size(LogicalSize::new(380.0, 224.0));
                    let _ = win.center();
                }
            } else if is_uninstall {
                if let Some(win) = app.get_webview_window("installer") {
                    let _ = win.set_title("Удаление ClickerFox");
                    let _ = win.set_size(LogicalSize::new(420.0, 320.0));
                    let _ = win.center();
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            installer_get_info,
            installer_browse_folder,
            installer_start,
            installer_run_auto_update,
            installer_uninstall,
            installer_launch_and_exit,
            installer_exit,
        ])
        .run(tauri::generate_context!())
        .expect("error while running ClickerFox Setup");
}
