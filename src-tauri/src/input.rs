use crate::config::{ClickAction, MouseButton, TargetKey};
use std::thread;
use std::time::Duration;

#[cfg(windows)]
mod platform {
    use super::*;
    use std::mem::size_of;
    use windows_sys::Win32::Foundation::{POINT, RECT};
    use windows_sys::Win32::Media::{timeBeginPeriod, timeEndPeriod};
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
        GetAsyncKeyState, MapVirtualKeyW, SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, INPUT_MOUSE,
        KEYBDINPUT, KEYEVENTF_EXTENDEDKEY, KEYEVENTF_KEYUP, MAPVK_VK_TO_VSC, MOUSEEVENTF_LEFTDOWN,
        MOUSEEVENTF_LEFTUP, MOUSEEVENTF_MIDDLEDOWN, MOUSEEVENTF_MIDDLEUP, MOUSEEVENTF_RIGHTDOWN,
        MOUSEEVENTF_RIGHTUP, MOUSEEVENTF_XDOWN, MOUSEEVENTF_XUP, MOUSEINPUT, VK_CONTROL, VK_MENU,
        VK_SHIFT,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetCursorPos, SystemParametersInfoW, SPI_GETWORKAREA,
    };

    const XBUTTON1_DATA: u32 = 0x0001;
    const XBUTTON2_DATA: u32 = 0x0002;

    pub struct HighResTimerGuard;

    impl HighResTimerGuard {
        pub fn new() -> Self {
            unsafe {
                timeBeginPeriod(1);
            }
            Self
        }
    }

    impl Drop for HighResTimerGuard {
        fn drop(&mut self) {
            unsafe {
                timeEndPeriod(1);
            }
        }
    }

    fn send_inputs(inputs: &[INPUT]) {
        if inputs.is_empty() {
            return;
        }
        unsafe {
            SendInput(
                inputs.len() as u32,
                inputs.as_ptr(),
                size_of::<INPUT>() as i32,
            );
        }
    }

    fn mouse_input(flags: u32, data: u32) -> INPUT {
        INPUT {
            r#type: INPUT_MOUSE,
            Anonymous: INPUT_0 {
                mi: MOUSEINPUT {
                    dx: 0,
                    dy: 0,
                    mouseData: data,
                    dwFlags: flags,
                    time: 0,
                    dwExtraInfo: 0,
                },
            },
        }
    }

    fn key_input(vk: u16, extended: bool, key_up: bool) -> INPUT {
        let scan = unsafe { MapVirtualKeyW(vk as u32, MAPVK_VK_TO_VSC) as u16 };
        let mut flags = 0u32;
        if extended {
            flags |= KEYEVENTF_EXTENDEDKEY;
        }
        if key_up {
            flags |= KEYEVENTF_KEYUP;
        }
        INPUT {
            r#type: INPUT_KEYBOARD,
            Anonymous: INPUT_0 {
                ki: KEYBDINPUT {
                    wVk: vk,
                    wScan: scan,
                    dwFlags: flags,
                    time: 0,
                    dwExtraInfo: 0,
                },
            },
        }
    }

    fn mouse_flags(button: MouseButton) -> (u32, u32, u32) {
        match button {
            MouseButton::Left => (MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP, 0),
            MouseButton::Right => (MOUSEEVENTF_RIGHTDOWN, MOUSEEVENTF_RIGHTUP, 0),
            MouseButton::Middle => (MOUSEEVENTF_MIDDLEDOWN, MOUSEEVENTF_MIDDLEUP, 0),
            MouseButton::X1 => (MOUSEEVENTF_XDOWN, MOUSEEVENTF_XUP, XBUTTON1_DATA),
            MouseButton::X2 => (MOUSEEVENTF_XDOWN, MOUSEEVENTF_XUP, XBUTTON2_DATA),
        }
    }

    pub fn send_mouse(button: MouseButton, action: ClickAction, hold_ms: u64) {
        let (down_flag, up_flag, data) = mouse_flags(button);
        let down = mouse_input(down_flag, data);
        let up = mouse_input(up_flag, data);

        match action {
            ClickAction::Single => {
                send_inputs(&[down, up]);
            }
            ClickAction::Double => {
                send_inputs(&[down, up]);
                thread::sleep(Duration::from_millis(20));
                send_inputs(&[down, up]);
            }
            ClickAction::Hold => {
                send_inputs(&[down]);
                thread::sleep(Duration::from_millis(hold_ms.max(10)));
                send_inputs(&[up]);
            }
        }
    }

    fn push_modifiers_down(key: &TargetKey, seq: &mut Vec<INPUT>) {
        if key.ctrl {
            seq.push(key_input(VK_CONTROL, false, false));
        }
        if key.shift {
            seq.push(key_input(VK_SHIFT, false, false));
        }
        if key.alt {
            seq.push(key_input(VK_MENU, false, false));
        }
    }

    fn push_modifiers_up(key: &TargetKey, seq: &mut Vec<INPUT>) {
        if key.alt {
            seq.push(key_input(VK_MENU, false, true));
        }
        if key.shift {
            seq.push(key_input(VK_SHIFT, false, true));
        }
        if key.ctrl {
            seq.push(key_input(VK_CONTROL, false, true));
        }
    }

    pub fn send_keyboard(key: &TargetKey, action: ClickAction, hold_ms: u64) {
        match action {
            ClickAction::Single => {
                let mut seq = Vec::with_capacity(8);
                push_modifiers_down(key, &mut seq);
                seq.push(key_input(key.vk, key.extended, false));
                seq.push(key_input(key.vk, key.extended, true));
                push_modifiers_up(key, &mut seq);
                send_inputs(&seq);
            }
            ClickAction::Double => {
                let mut tap = Vec::with_capacity(8);
                push_modifiers_down(key, &mut tap);
                tap.push(key_input(key.vk, key.extended, false));
                tap.push(key_input(key.vk, key.extended, true));
                push_modifiers_up(key, &mut tap);
                send_inputs(&tap);
                thread::sleep(Duration::from_millis(24));
                send_inputs(&tap);
            }
            ClickAction::Hold => {
                let mut down_seq = Vec::with_capacity(4);
                push_modifiers_down(key, &mut down_seq);
                down_seq.push(key_input(key.vk, key.extended, false));
                send_inputs(&down_seq);

                thread::sleep(Duration::from_millis(hold_ms.max(10)));

                let mut up_seq = Vec::with_capacity(4);
                up_seq.push(key_input(key.vk, key.extended, true));
                push_modifiers_up(key, &mut up_seq);
                send_inputs(&up_seq);
            }
        }
    }

    pub fn is_vk_pressed(vk: u16) -> bool {
        if vk == 0 {
            return false;
        }
        unsafe { (GetAsyncKeyState(vk as i32) as u16 & 0x8000) != 0 }
    }

    pub fn get_work_area() -> Option<(i32, i32, i32, i32)> {
        let mut rect = RECT {
            left: 0,
            top: 0,
            right: 0,
            bottom: 0,
        };
        let ok = unsafe {
            SystemParametersInfoW(
                SPI_GETWORKAREA,
                0,
                &mut rect as *mut RECT as *mut _,
                0,
            )
        };
        if ok != 0 {
            Some((rect.left, rect.top, rect.right, rect.bottom))
        } else {
            None
        }
    }

    pub fn get_cursor_pos() -> Option<(i32, i32)> {
        let mut pt = POINT { x: 0, y: 0 };
        let ok = unsafe { GetCursorPos(&mut pt) };
        if ok != 0 {
            Some((pt.x, pt.y))
        } else {
            None
        }
    }

    const RUN_REG_PATH: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
    const APP_REG_NAME: &str = "ClickerFox";

    pub fn get_autostart_enabled() -> bool {
        use winreg::enums::{HKEY_CURRENT_USER, KEY_READ};
        use winreg::RegKey;

        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        if let Ok(key) = hkcu.open_subkey_with_flags(RUN_REG_PATH, KEY_READ) {
            let val: Result<String, _> = key.get_value(APP_REG_NAME);
            return val.map(|s| !s.trim().is_empty()).unwrap_or(false);
        }
        false
    }

    pub fn set_autostart_enabled(enabled: bool) -> Result<(), String> {
        use winreg::enums::HKEY_CURRENT_USER;
        use winreg::RegKey;

        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let (key, _) = hkcu
            .create_subkey(RUN_REG_PATH)
            .map_err(|e| format!("Не удалось открыть реестр автозагрузки: {}", e))?;

        if enabled {
            let exe = std::env::current_exe()
                .map_err(|e| format!("Не удалось определить путь приложения: {}", e))?;
            let value = format!("\"{}\"", exe.display());
            key.set_value(APP_REG_NAME, &value)
                .map_err(|e| format!("Не удалось включить автозагрузку: {}", e))?;
        } else {
            let _ = key.delete_value(APP_REG_NAME);
        }
        Ok(())
    }
}

#[cfg(not(windows))]
mod platform {
    use super::*;

    pub struct HighResTimerGuard;
    impl HighResTimerGuard {
        pub fn new() -> Self {
            Self
        }
    }

    pub fn send_mouse(_button: MouseButton, _action: ClickAction, _hold_ms: u64) {}
    pub fn send_keyboard(_key: &TargetKey, _action: ClickAction, _hold_ms: u64) {}
    pub fn is_vk_pressed(_vk: u16) -> bool {
        false
    }
    pub fn get_work_area() -> Option<(i32, i32, i32, i32)> {
        None
    }
    pub fn get_cursor_pos() -> Option<(i32, i32)> {
        None
    }
    pub fn get_autostart_enabled() -> bool {
        false
    }
    pub fn set_autostart_enabled(_enabled: bool) -> Result<(), String> {
        Ok(())
    }
}

pub use platform::{
    get_autostart_enabled, get_cursor_pos, get_work_area, is_vk_pressed, send_keyboard,
    send_mouse, set_autostart_enabled, HighResTimerGuard,
};
