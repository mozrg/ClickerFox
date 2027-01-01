use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ClickerMode {
    Mouse,
    Keyboard,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum IntervalUnit {
    Milliseconds,
    Seconds,
    Minutes,
    Hours,
}

impl IntervalUnit {
    pub fn to_ms(self) -> u64 {
        match self {
            IntervalUnit::Milliseconds => 1,
            IntervalUnit::Seconds => 1_000,
            IntervalUnit::Minutes => 60_000,
            IntervalUnit::Hours => 3_600_000,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum MouseButton {
    Left,
    Right,
    Middle,
    X1,
    X2,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ClickAction {
    Single,
    Double,
    Hold,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TriggerMode {
    Toggle,
    Hold,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TargetKey {
    pub label: String,
    pub vk: u16,
    pub extended: bool,
    pub ctrl: bool,
    pub shift: bool,
    pub alt: bool,
}

impl Default for TargetKey {
    fn default() -> Self {
        Self {
            label: "Space".to_string(),
            vk: 0x20,
            extended: false,
            ctrl: false,
            shift: false,
            alt: false,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClickerConfig {
    pub mode: ClickerMode,
    pub use_compound_interval: bool,
    pub interval_value: u64,
    pub interval_unit: IntervalUnit,
    pub compound_hours: u64,
    pub compound_minutes: u64,
    pub compound_seconds: u64,
    pub compound_millis: u64,
    pub jitter_ms: u64,
    pub repeat_limit: u64,
    pub start_delay_sec: u64,
    pub mouse_button: MouseButton,
    pub mouse_action: ClickAction,
    pub hold_duration_ms: u64,
    pub keyboard_key: TargetKey,
    pub keyboard_action: ClickAction,
    pub hotkey: String,
    pub hotkey_vk: u16,
    pub trigger_mode: TriggerMode,
    pub minimize_to_tray: bool,
    pub always_on_top: bool,
    pub auto_check_updates: bool,
    #[serde(default)]
    pub launch_on_startup: bool,
}

impl Default for ClickerConfig {
    fn default() -> Self {
        Self {
            mode: ClickerMode::Mouse,
            use_compound_interval: false,
            interval_value: 100,
            interval_unit: IntervalUnit::Milliseconds,
            compound_hours: 0,
            compound_minutes: 0,
            compound_seconds: 0,
            compound_millis: 100,
            jitter_ms: 0,
            repeat_limit: 0,
            start_delay_sec: 3,
            mouse_button: MouseButton::Left,
            mouse_action: ClickAction::Single,
            hold_duration_ms: 60,
            keyboard_key: TargetKey::default(),
            keyboard_action: ClickAction::Single,
            hotkey: "F6".to_string(),
            hotkey_vk: 0x75,
            trigger_mode: TriggerMode::Toggle,
            minimize_to_tray: true,
            always_on_top: false,
            auto_check_updates: true,
            launch_on_startup: false,
        }
    }
}

impl ClickerConfig {
    pub fn sanitize(&mut self) {
        self.interval_value = self.interval_value.clamp(1, 999_999);
        self.compound_hours = self.compound_hours.min(999);
        self.compound_minutes = self.compound_minutes.min(59);
        self.compound_seconds = self.compound_seconds.min(59);
        self.compound_millis = self.compound_millis.min(999);
        self.jitter_ms = self.jitter_ms.min(60_000);
        self.repeat_limit = self.repeat_limit.min(10_000_000);
        self.start_delay_sec = self.start_delay_sec.min(30);
        self.hold_duration_ms = self.hold_duration_ms.clamp(10, 60_000);

        if self.hotkey.trim().is_empty() {
            self.hotkey = "F6".to_string();
            self.hotkey_vk = 0x75;
        }
        if self.keyboard_key.vk == 0 {
            self.keyboard_key = TargetKey::default();
        }
    }

    pub fn effective_interval_ms(&self) -> u64 {
        if self.use_compound_interval {
            let total = self
                .compound_hours
                .saturating_mul(3_600_000)
                .saturating_add(self.compound_minutes.saturating_mul(60_000))
                .saturating_add(self.compound_seconds.saturating_mul(1_000))
                .saturating_add(self.compound_millis);
            total.max(1)
        } else {
            self.interval_value
                .saturating_mul(self.interval_unit.to_ms())
                .max(1)
        }
    }
}

fn config_file_path(app: &AppHandle) -> Option<PathBuf> {
    let dir = app.path().app_config_dir().ok()?;
    Some(dir.join("config.json"))
}

pub fn load_config(app: &AppHandle) -> ClickerConfig {
    let Some(path) = config_file_path(app) else {
        return ClickerConfig::default();
    };
    let Ok(raw) = fs::read_to_string(path) else {
        return ClickerConfig::default();
    };
    let mut cfg: ClickerConfig = serde_json::from_str(&raw).unwrap_or_default();
    cfg.sanitize();
    cfg
}

pub fn save_config(app: &AppHandle, config: &ClickerConfig) {
    let Some(path) = config_file_path(app) else {
        return;
    };
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    if let Ok(json) = serde_json::to_string_pretty(config) {
        let _ = fs::write(path, json);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn unit_intervals_compute_exact_milliseconds() {
        let mut cfg = ClickerConfig::default();
        cfg.use_compound_interval = false;

        cfg.interval_value = 250;
        cfg.interval_unit = IntervalUnit::Milliseconds;
        assert_eq!(cfg.effective_interval_ms(), 250);

        cfg.interval_value = 5;
        cfg.interval_unit = IntervalUnit::Seconds;
        assert_eq!(cfg.effective_interval_ms(), 5_000);

        cfg.interval_value = 2;
        cfg.interval_unit = IntervalUnit::Minutes;
        assert_eq!(cfg.effective_interval_ms(), 120_000);

        cfg.interval_value = 1;
        cfg.interval_unit = IntervalUnit::Hours;
        assert_eq!(cfg.effective_interval_ms(), 3_600_000);
    }

    #[test]
    fn compound_interval_and_sanitize_clamp_bounds() {
        let mut cfg = ClickerConfig::default();
        cfg.use_compound_interval = true;
        cfg.compound_hours = 1;
        cfg.compound_minutes = 2;
        cfg.compound_seconds = 3;
        cfg.compound_millis = 450;
        assert_eq!(cfg.effective_interval_ms(), 3_723_450);

        cfg.compound_hours = 0;
        cfg.compound_minutes = 0;
        cfg.compound_seconds = 0;
        cfg.compound_millis = 0;
        assert_eq!(cfg.effective_interval_ms(), 1);

        cfg.interval_value = 0;
        cfg.hold_duration_ms = 2;
        cfg.hotkey = "   ".to_string();
        cfg.sanitize();
        assert_eq!(cfg.interval_value, 1);
        assert_eq!(cfg.hold_duration_ms, 10);
        assert_eq!(cfg.hotkey, "F6");
    }
}

