#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod install;

use install::{
    get_installer_info, launch_installed_exe, pick_folder_dialog, run_install, run_silent_install,
    run_uninstall, InstallOptions, InstallerInfo,
};
use std::env;
use tauri::{AppHandle, Emitter, State};

struct LaunchMode {
    is_uninstall: bool,
}

#[tauri::command]
fn installer_get_info(mode: State<'_, LaunchMode>) -> InstallerInfo {
    get_installer_info(mode.is_uninstall)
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
    let args: Vec<String> = env::args().collect();

    // Support silent/passive update mode invoked by tauri-plugin-updater (/S, /passive, --silent)
    let is_silent = args.iter().skip(1).any(|a| {
        let lower = a.to_lowercase();
        lower == "/s"
            || lower == "/silent"
            || lower == "/passive"
            || lower == "--silent"
            || lower == "--passive"
            || lower == "/verysilent"
    });

    if is_silent {
        if let Err(err) = run_silent_install() {
            eprintln!("Silent install failed: {}", err);
            std::process::exit(1);
        }
        return;
    }

    let is_uninstall = args.iter().skip(1).any(|a| {
        let lower = a.to_lowercase();
        lower == "--uninstall" || lower == "/uninstall"
    });

    tauri::Builder::default()
        .manage(LaunchMode { is_uninstall })
        .invoke_handler(tauri::generate_handler![
            installer_get_info,
            installer_browse_folder,
            installer_start,
            installer_uninstall,
            installer_launch_and_exit,
            installer_exit,
        ])
        .run(tauri::generate_context!())
        .expect("error while running ClickerFox Setup");
}
