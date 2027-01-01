use flate2::read::GzDecoder;
use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::thread;
use std::time::Duration;

include!(concat!(env!("OUT_DIR"), "/payload_meta.rs"));

pub const APP_NAME: &str = "ClickerFox";
pub const APP_VERSION: &str = env!("CARGO_PKG_VERSION");
pub const EXE_NAME: &str = "ClickerFox.exe";
pub const UNINSTALLER_NAME: &str = "Uninstall.exe";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstallerInfo {
    pub version: String,
    pub default_dir: String,
    pub existing_dir: Option<String>,
    pub existing_version: Option<String>,
    pub payload_size_bytes: u64,
    pub is_uninstall_mode: bool,
    pub is_update_mode: bool,
    pub should_relaunch: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstallOptions {
    pub install_dir: String,
    pub create_desktop_shortcut: bool,
    pub create_start_menu_shortcut: bool,
    pub launch_on_startup: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProgressEvent {
    pub step_index: u8,
    pub percent: u8,
    pub label: String,
}

pub fn default_install_dir() -> PathBuf {
    dirs::data_local_dir()
        .unwrap_or_else(|| PathBuf::from(r"C:\Program Files"))
        .join(APP_NAME)
}

#[cfg(windows)]
mod win_platform {
    use super::*;
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use std::os::windows::process::CommandExt;
    use windows::core::{Interface, PCWSTR};
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, IPersistFile, CLSCTX_ALL,
        CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED,
    };
    use windows::Win32::UI::Shell::{
        FileOpenDialog, IFileOpenDialog, IShellLinkW, ShellLink, FOS_FORCEFILESYSTEM,
        FOS_PATHMUSTEXIST, FOS_PICKFOLDERS, SIGDN_FILESYSPATH,
    };
    use winreg::enums::{HKEY_CURRENT_USER, KEY_READ, KEY_WRITE};
    use winreg::RegKey;

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    const UNINSTALL_REG_PATH: &str =
        r"Software\Microsoft\Windows\CurrentVersion\Uninstall\ClickerFox";
    const RUN_REG_PATH: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";

    fn to_wide(s: &OsStr) -> Vec<u16> {
        s.encode_wide().chain(std::iter::once(0)).collect()
    }

    pub fn read_existing_install() -> (Option<PathBuf>, Option<String>) {
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        if let Ok(key) = hkcu.open_subkey_with_flags(UNINSTALL_REG_PATH, KEY_READ) {
            let loc: Option<String> = key.get_value("InstallLocation").ok();
            let ver: Option<String> = key.get_value("DisplayVersion").ok();
            if let Some(dir) = loc {
                let p = PathBuf::from(&dir);
                if p.join(EXE_NAME).exists() {
                    return (Some(p), ver);
                }
            }
        }
        let def = default_install_dir();
        if def.join(EXE_NAME).exists() {
            return (Some(def), None);
        }
        (None, None)
    }

    pub fn stop_running_app() {
        let _ = Command::new("taskkill")
            .args(["/F", "/IM", EXE_NAME])
            .creation_flags(CREATE_NO_WINDOW)
            .output();
        let _ = Command::new("taskkill")
            .args(["/F", "/IM", "clickerfox.exe"])
            .creation_flags(CREATE_NO_WINDOW)
            .output();
        thread::sleep(Duration::from_millis(250));
    }

    pub fn pick_folder_dialog(initial: Option<&str>) -> Option<String> {
        unsafe {
            let com_ok = CoInitializeEx(None, COINIT_APARTMENTTHREADED).is_ok();
            let result = (|| -> windows::core::Result<String> {
                let dialog: IFileOpenDialog =
                    CoCreateInstance(&FileOpenDialog, None, CLSCTX_ALL)?;
                let opts = dialog.GetOptions()?;
                dialog.SetOptions(
                    opts | FOS_PICKFOLDERS | FOS_FORCEFILESYSTEM | FOS_PATHMUSTEXIST,
                )?;

                let title = to_wide(OsStr::new("Выберите папку установки ClickerFox"));
                dialog.SetTitle(PCWSTR(title.as_ptr()))?;

                let _ = initial;
                dialog.Show(None)?;
                let item = dialog.GetResult()?;
                let pwstr = item.GetDisplayName(SIGDN_FILESYSPATH)?;
                let path = pwstr.to_string()?;
                CoTaskMemFree(Some(pwstr.0 as *const _));
                Ok(path)
            })();

            if com_ok {
                CoUninitialize();
            }

            result.ok()
        }
    }

    pub fn create_shortcut(
        lnk_path: &Path,
        target_exe: &Path,
        working_dir: &Path,
        description: &str,
    ) -> Result<(), String> {
        if let Some(parent) = lnk_path.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Не удалось создать папку для ярлыка: {}", e))?;
        }

        unsafe {
            let com_ok = CoInitializeEx(None, COINIT_APARTMENTTHREADED).is_ok();
            let res = (|| -> windows::core::Result<()> {
                let link: IShellLinkW =
                    CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER)?;
                let target_w = to_wide(target_exe.as_os_str());
                let work_w = to_wide(working_dir.as_os_str());
                let desc_w = to_wide(OsStr::new(description));
                let lnk_w = to_wide(lnk_path.as_os_str());

                link.SetPath(PCWSTR(target_w.as_ptr()))?;
                link.SetWorkingDirectory(PCWSTR(work_w.as_ptr()))?;
                link.SetDescription(PCWSTR(desc_w.as_ptr()))?;
                link.SetIconLocation(PCWSTR(target_w.as_ptr()), 0)?;

                let persist: IPersistFile = link.cast()?;
                persist.Save(PCWSTR(lnk_w.as_ptr()), true)?;
                Ok(())
            })();

            if com_ok {
                CoUninitialize();
            }

            res.map_err(|e| format!("Ошибка создания ярлыка: {}", e))
        }
    }

    pub fn desktop_shortcut_path() -> Option<PathBuf> {
        dirs::desktop_dir().map(|d| d.join(format!("{}.lnk", APP_NAME)))
    }

    pub fn start_menu_shortcut_path() -> Option<PathBuf> {
        dirs::data_dir().map(|roaming| {
            roaming
                .join("Microsoft")
                .join("Windows")
                .join("Start Menu")
                .join("Programs")
                .join(format!("{}.lnk", APP_NAME))
        })
    }

    pub fn write_registry_entries(
        install_dir: &Path,
        exe_path: &Path,
        uninstaller_path: &Path,
        launch_on_startup: bool,
    ) -> Result<(), String> {
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let (key, _) = hkcu
            .create_subkey(UNINSTALL_REG_PATH)
            .map_err(|e| format!("Не удалось записать данные в реестр: {}", e))?;

        let estimated_kb = ((PAYLOAD_UNCOMPRESSED_BYTES / 1024).max(1)) as u32;
        let uninstall_cmd = format!("\"{}\" --uninstall", uninstaller_path.display());

        let _ = key.set_value("DisplayName", &APP_NAME);
        let _ = key.set_value("DisplayVersion", &APP_VERSION);
        let _ = key.set_value("Publisher", &"mozr");
        let _ = key.set_value("InstallLocation", &install_dir.to_string_lossy().to_string());
        let _ = key.set_value("DisplayIcon", &exe_path.to_string_lossy().to_string());
        let _ = key.set_value("UninstallString", &uninstall_cmd);
        let _ = key.set_value("QuietUninstallString", &uninstall_cmd);
        let _ = key.set_value("NoModify", &1u32);
        let _ = key.set_value("NoRepair", &1u32);
        let _ = key.set_value("EstimatedSize", &estimated_kb);

        if let Ok((run_key, _)) = hkcu.create_subkey(RUN_REG_PATH) {
            if launch_on_startup {
                let _ = run_key.set_value(APP_NAME, &format!("\"{}\"", exe_path.display()));
            } else {
                let _ = run_key.delete_value(APP_NAME);
            }
        }

        Ok(())
    }

    pub fn is_autostart_enabled() -> bool {
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        if let Ok(run_key) = hkcu.open_subkey_with_flags(RUN_REG_PATH, KEY_READ) {
            let val: Result<String, _> = run_key.get_value(APP_NAME);
            return val.map(|s| !s.trim().is_empty()).unwrap_or(false);
        }
        false
    }

    pub fn remove_registry_entries() {
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let _ = hkcu.delete_subkey_all(UNINSTALL_REG_PATH);
        if let Ok(run_key) = hkcu.open_subkey_with_flags(RUN_REG_PATH, KEY_WRITE) {
            let _ = run_key.delete_value(APP_NAME);
        }
    }

    pub fn schedule_dir_cleanup(dir: &Path) {
        let cmd = format!(
            "ping 127.0.0.1 -n 2 > nul & rd /s /q \"{}\"",
            dir.display()
        );
        let _ = Command::new("cmd")
            .args(["/C", &cmd])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn();
    }
}

#[cfg(not(windows))]
mod win_platform {
    use super::*;

    pub fn read_existing_install() -> (Option<PathBuf>, Option<String>) {
        (None, None)
    }
    pub fn stop_running_app() {}
    pub fn pick_folder_dialog(_initial: Option<&str>) -> Option<String> {
        None
    }
    pub fn create_shortcut(_l: &Path, _t: &Path, _w: &Path, _d: &str) -> Result<(), String> {
        Ok(())
    }
    pub fn desktop_shortcut_path() -> Option<PathBuf> {
        None
    }
    pub fn start_menu_shortcut_path() -> Option<PathBuf> {
        None
    }
    pub fn write_registry_entries(_d: &Path, _e: &Path, _u: &Path, _a: bool) -> Result<(), String> {
        Ok(())
    }
    pub fn is_autostart_enabled() -> bool {
        false
    }
    pub fn remove_registry_entries() {}
    pub fn schedule_dir_cleanup(_dir: &Path) {}
}

pub use win_platform::{pick_folder_dialog, read_existing_install};

pub fn get_installer_info(
    is_uninstall_mode: bool,
    is_update_mode: bool,
    should_relaunch: bool,
) -> InstallerInfo {
    let (existing_dir, existing_version) = read_existing_install();
    let default_dir = existing_dir
        .clone()
        .unwrap_or_else(default_install_dir)
        .to_string_lossy()
        .to_string();

    InstallerInfo {
        version: APP_VERSION.to_string(),
        default_dir,
        existing_dir: existing_dir.map(|p| p.to_string_lossy().to_string()),
        existing_version,
        payload_size_bytes: PAYLOAD_UNCOMPRESSED_BYTES,
        is_uninstall_mode,
        is_update_mode,
        should_relaunch,
    }
}

pub fn run_install<F>(options: &InstallOptions, mut on_progress: F) -> Result<String, String>
where
    F: FnMut(ProgressEvent),
{
    let raw_dir = options.install_dir.trim();
    if raw_dir.is_empty() {
        return Err("Укажите папку установки".to_string());
    }
    let install_dir = PathBuf::from(raw_dir);

    // Step 0: Prepare folder and stop active instance
    on_progress(ProgressEvent {
        step_index: 0,
        percent: 8,
        label: "Подготовка папки установки".to_string(),
    });
    win_platform::stop_running_app();
    fs::create_dir_all(&install_dir)
        .map_err(|e| format!("Нет доступа к папке «{}»: {}", install_dir.display(), e))?;

    // Step 1: Stream-decompress embedded ClickerFox.exe
    let exe_path = install_dir.join(EXE_NAME);
    on_progress(ProgressEvent {
        step_index: 1,
        percent: 16,
        label: "Распаковка ClickerFox.exe".to_string(),
    });

    let mut decoder = GzDecoder::new(PAYLOAD_GZ);
    let mut out_file = File::create(&exe_path)
        .map_err(|e| format!("Не удалось записать {}: {}", exe_path.display(), e))?;

    let mut buf = [0u8; 64 * 1024];
    let mut written: u64 = 0;
    let total = PAYLOAD_UNCOMPRESSED_BYTES.max(1);
    let mut last_pct: u8 = 16;

    loop {
        let n = decoder
            .read(&mut buf)
            .map_err(|e| format!("Ошибка распаковки архива: {}", e))?;
        if n == 0 {
            break;
        }
        out_file
            .write_all(&buf[..n])
            .map_err(|e| format!("Ошибка записи на диск: {}", e))?;
        written += n as u64;
        // Map decompression across 16% -> 76%
        let pct = (16 + ((written.saturating_mul(60)) / total)).min(76) as u8;
        if pct >= last_pct + 4 || pct == 76 {
            last_pct = pct;
            on_progress(ProgressEvent {
                step_index: 1,
                percent: pct,
                label: "Распаковка ClickerFox.exe".to_string(),
            });
        }
    }
    out_file
        .flush()
        .map_err(|e| format!("Ошибка завершения записи: {}", e))?;
    drop(out_file);

    // Copy self as Uninstall.exe inside the install directory
    let uninstaller_path = install_dir.join(UNINSTALLER_NAME);
    if let Ok(current_exe) = std::env::current_exe() {
        if current_exe != uninstaller_path {
            let _ = fs::copy(&current_exe, &uninstaller_path);
        }
    }

    // Step 2: Create Desktop & Start Menu shortcuts
    on_progress(ProgressEvent {
        step_index: 2,
        percent: 84,
        label: "Создание ярлыков".to_string(),
    });

    if options.create_desktop_shortcut {
        if let Some(desktop_lnk) = win_platform::desktop_shortcut_path() {
            win_platform::create_shortcut(
                &desktop_lnk,
                &exe_path,
                &install_dir,
                "ClickerFox — автокликер мыши и клавиатуры на Rust",
            )?;
        }
    }

    if options.create_start_menu_shortcut {
        if let Some(start_lnk) = win_platform::start_menu_shortcut_path() {
            win_platform::create_shortcut(
                &start_lnk,
                &exe_path,
                &install_dir,
                "ClickerFox — автокликер мыши и клавиатуры на Rust",
            )?;
        }
    }

    // Step 3: Register in Windows Apps & Features + optional autostart
    on_progress(ProgressEvent {
        step_index: 3,
        percent: 94,
        label: "Регистрация в Windows".to_string(),
    });
    win_platform::write_registry_entries(
        &install_dir,
        &exe_path,
        &uninstaller_path,
        options.launch_on_startup,
    )?;

    on_progress(ProgressEvent {
        step_index: 4,
        percent: 100,
        label: "Установка завершена".to_string(),
    });

    Ok(exe_path.to_string_lossy().to_string())
}

pub fn run_auto_update<F>(mut on_progress: F) -> Result<String, String>
where
    F: FnMut(ProgressEvent),
{
    let (existing, _) = read_existing_install();
    let dir = existing.unwrap_or_else(default_install_dir);
    let opts = InstallOptions {
        install_dir: dir.to_string_lossy().to_string(),
        create_desktop_shortcut: win_platform::desktop_shortcut_path()
            .map(|p| p.exists())
            .unwrap_or(false),
        create_start_menu_shortcut: true,
        launch_on_startup: win_platform::is_autostart_enabled(),
    };

    on_progress(ProgressEvent {
        step_index: 0,
        percent: 10,
        label: "Закрытие предыдущей версии".to_string(),
    });
    // Give the exiting ClickerFox process a moment to release file handles cleanly
    thread::sleep(Duration::from_millis(320));

    let exe_path = run_install(&opts, |mut ev| {
        ev.label = match ev.step_index {
            0 => "Закрытие предыдущей версии".to_string(),
            1 => format!("Обновление ClickerFox до v{}", APP_VERSION),
            2 => "Обновление ярлыков".to_string(),
            3 => "Завершение обновления".to_string(),
            _ => format!("Обновлено до v{}", APP_VERSION),
        };
        on_progress(ev);
    })?;

    Ok(exe_path)
}

pub fn run_silent_install(should_relaunch: bool) -> Result<(), String> {
    let exe_path = run_auto_update(|_| {})?;
    if should_relaunch {
        let _ = launch_installed_exe(&exe_path);
    }
    Ok(())
}

pub fn run_uninstall<F>(mut on_progress: F) -> Result<(), String>
where
    F: FnMut(ProgressEvent),
{
    let (existing, _) = read_existing_install();
    let install_dir = existing.unwrap_or_else(default_install_dir);

    on_progress(ProgressEvent {
        step_index: 0,
        percent: 25,
        label: "Остановка ClickerFox".to_string(),
    });
    win_platform::stop_running_app();

    on_progress(ProgressEvent {
        step_index: 1,
        percent: 55,
        label: "Удаление ярлыков и записей реестра".to_string(),
    });
    if let Some(desktop_lnk) = win_platform::desktop_shortcut_path() {
        let _ = fs::remove_file(desktop_lnk);
    }
    if let Some(start_lnk) = win_platform::start_menu_shortcut_path() {
        let _ = fs::remove_file(start_lnk);
    }
    win_platform::remove_registry_entries();

    on_progress(ProgressEvent {
        step_index: 2,
        percent: 85,
        label: "Удаление файлов программы".to_string(),
    });
    let _ = fs::remove_file(install_dir.join(EXE_NAME));
    if install_dir.exists() {
        win_platform::schedule_dir_cleanup(&install_dir);
    }

    on_progress(ProgressEvent {
        step_index: 3,
        percent: 100,
        label: "ClickerFox удалён".to_string(),
    });

    Ok(())
}

pub fn launch_installed_exe(exe_path: &str) -> Result<(), String> {
    let path = PathBuf::from(exe_path);
    let mut cmd = Command::new(&path);
    if let Some(parent) = path.parent() {
        cmd.current_dir(parent);
    }
    cmd.spawn()
        .map_err(|e| format!("Не удалось запустить ClickerFox: {}", e))?;
    Ok(())
}
