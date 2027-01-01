use crate::config::{save_config, ClickerConfig, ClickerMode, TriggerMode};
use crate::hotkey::{register_global_hotkey, unregister_all_hotkeys};
use crate::input::{is_vk_pressed, send_keyboard, send_mouse, HighResTimerGuard};
use serde::Serialize;
use std::sync::{Arc, Condvar, Mutex};
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::image::Image;
use tauri::{AppHandle, Emitter};

pub const TRAY_ID: &str = "main-tray";

static TRAY_IDLE_PNG: &[u8] = include_bytes!("../icons/tray-idle.png");
static TRAY_ACTIVE_PNG: &[u8] = include_bytes!("../icons/tray-active.png");

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum EngineStatus {
    Idle,
    Countdown,
    Running,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EngineStatePayload {
    pub status: EngineStatus,
    pub countdown_remaining: u64,
    pub click_count: u64,
    pub total_session_clicks: u64,
    pub effective_interval_ms: u64,
    pub last_tick_ms: u64,
    pub hotkey_registered: bool,
    pub hotkey_error: Option<String>,
}

struct SharedState {
    config: ClickerConfig,
    status: EngineStatus,
    countdown_remaining: u64,
    click_count: u64,
    total_session_clicks: u64,
    last_tick_ms: u64,
    generation: u64,
    is_recording_hotkey: bool,
    hotkey_registered: bool,
    hotkey_error: Option<String>,
}

#[derive(Clone)]
pub struct ClickerEngine {
    shared: Arc<(Mutex<SharedState>, Condvar)>,
}

impl ClickerEngine {
    pub fn new(initial_config: ClickerConfig) -> Self {
        Self {
            shared: Arc::new((
                Mutex::new(SharedState {
                    config: initial_config,
                    status: EngineStatus::Idle,
                    countdown_remaining: 0,
                    click_count: 0,
                    total_session_clicks: 0,
                    last_tick_ms: 0,
                    generation: 0,
                    is_recording_hotkey: false,
                    hotkey_registered: false,
                    hotkey_error: None,
                }),
                Condvar::new(),
            )),
        }
    }

    pub fn config(&self) -> ClickerConfig {
        self.shared.0.lock().unwrap().config.clone()
    }

    pub fn state_payload(&self) -> EngineStatePayload {
        let guard = self.shared.0.lock().unwrap();
        Self::build_payload(&guard)
    }

    fn build_payload(guard: &SharedState) -> EngineStatePayload {
        EngineStatePayload {
            status: guard.status,
            countdown_remaining: guard.countdown_remaining,
            click_count: guard.click_count,
            total_session_clicks: guard.total_session_clicks,
            effective_interval_ms: guard.config.effective_interval_ms(),
            last_tick_ms: guard.last_tick_ms,
            hotkey_registered: guard.hotkey_registered,
            hotkey_error: guard.hotkey_error.clone(),
        }
    }

    pub fn emit_state(&self, app: &AppHandle) {
        let payload = self.state_payload();
        let _ = app.emit("clicker://state", &payload);
    }

    pub fn emit_config(&self, app: &AppHandle) {
        let cfg = self.config();
        let _ = app.emit("clicker://config", &cfg);
    }

    pub fn init_hotkey(&self, app: &AppHandle) {
        let hotkey = self.config().hotkey;
        let res = register_global_hotkey(app, &hotkey);
        {
            let mut guard = self.shared.0.lock().unwrap();
            match res {
                Ok(()) => {
                    guard.hotkey_registered = true;
                    guard.hotkey_error = None;
                }
                Err(err) => {
                    guard.hotkey_registered = false;
                    guard.hotkey_error = Some(err);
                }
            }
        }
        self.emit_state(app);
    }

    pub fn set_hotkey_recording(&self, app: &AppHandle, recording: bool) {
        {
            let mut guard = self.shared.0.lock().unwrap();
            guard.is_recording_hotkey = recording;
        }
        if recording {
            unregister_all_hotkeys(app);
        } else {
            self.init_hotkey(app);
        }
    }

    pub fn update_config(&self, app: &AppHandle, mut next: ClickerConfig) -> Result<ClickerConfig, String> {
        next.sanitize();
        let prev_hotkey = self.config().hotkey;
        let hotkey_changed = prev_hotkey != next.hotkey;

        if hotkey_changed {
            match register_global_hotkey(app, &next.hotkey) {
                Ok(()) => {
                    let mut guard = self.shared.0.lock().unwrap();
                    guard.hotkey_registered = true;
                    guard.hotkey_error = None;
                }
                Err(err) => {
                    // Restore previous hotkey if new registration failed
                    let _ = register_global_hotkey(app, &prev_hotkey);
                    let mut guard = self.shared.0.lock().unwrap();
                    guard.hotkey_error = Some(err.clone());
                    drop(guard);
                    self.emit_state(app);
                    return Err(err);
                }
            }
        }

        {
            let mut guard = self.shared.0.lock().unwrap();
            guard.config = next.clone();
        }
        save_config(app, &next);
        self.emit_config(app);
        self.emit_state(app);
        Ok(next)
    }

    pub fn on_hotkey_pressed(&self, app: &AppHandle) {
        let (is_recording, status, trigger_mode) = {
            let guard = self.shared.0.lock().unwrap();
            (
                guard.is_recording_hotkey,
                guard.status,
                guard.config.trigger_mode,
            )
        };
        if is_recording {
            return;
        }
        match trigger_mode {
            TriggerMode::Toggle => {
                if status == EngineStatus::Idle {
                    self.start(app, false, false);
                } else {
                    self.stop(app);
                }
            }
            TriggerMode::Hold => {
                if status == EngineStatus::Idle {
                    self.start(app, false, true);
                }
            }
        }
    }

    pub fn toggle(&self, app: &AppHandle, from_ui: bool) {
        let status = self.shared.0.lock().unwrap().status;
        if status == EngineStatus::Idle {
            self.start(app, from_ui, false);
        } else {
            self.stop(app);
        }
    }

    pub fn reset_counter(&self, app: &AppHandle) {
        {
            let mut guard = self.shared.0.lock().unwrap();
            guard.click_count = 0;
            guard.total_session_clicks = 0;
        }
        self.emit_state(app);
    }

    pub fn stop(&self, app: &AppHandle) {
        let was_active = {
            let (lock, cvar) = &*self.shared;
            let mut guard = lock.lock().unwrap();
            let active = guard.status != EngineStatus::Idle;
            guard.generation = guard.generation.wrapping_add(1);
            guard.status = EngineStatus::Idle;
            guard.countdown_remaining = 0;
            cvar.notify_all();
            active
        };

        if was_active {
            update_tray_visual(app, false);
        }
        self.emit_state(app);
    }

    pub fn start(&self, app: &AppHandle, from_ui: bool, hold_hotkey_mode: bool) {
        let (my_gen, delay_sec) = {
            let (lock, cvar) = &*self.shared;
            let mut guard = lock.lock().unwrap();
            if guard.status != EngineStatus::Idle {
                return;
            }
            guard.generation = guard.generation.wrapping_add(1);
            let my_gen = guard.generation;
            let delay_sec = if from_ui {
                guard.config.start_delay_sec
            } else {
                0
            };
            guard.click_count = 0;
            if delay_sec > 0 {
                guard.status = EngineStatus::Countdown;
                guard.countdown_remaining = delay_sec;
            } else {
                guard.status = EngineStatus::Running;
                guard.countdown_remaining = 0;
            }
            cvar.notify_all();
            (my_gen, delay_sec)
        };

        update_tray_visual(app, true);
        self.emit_state(app);

        let shared = Arc::clone(&self.shared);
        let app_handle = app.clone();

        thread::spawn(move || {
            let _timer_guard = HighResTimerGuard::new();
            let (lock, cvar) = &*shared;

            // Optional countdown when launched from the UI button
            if delay_sec > 0 {
                for rem in (1..=delay_sec).rev() {
                    {
                        let mut guard = lock.lock().unwrap();
                        if guard.generation != my_gen {
                            return;
                        }
                        guard.countdown_remaining = rem;
                        let payload = ClickerEngine::build_payload(&guard);
                        drop(guard);
                        let _ = app_handle.emit("clicker://state", &payload);
                    }
                    let guard = lock.lock().unwrap();
                    let (guard, _) = cvar
                        .wait_timeout_while(guard, Duration::from_secs(1), |g| {
                            g.generation == my_gen
                        })
                        .unwrap();
                    if guard.generation != my_gen {
                        return;
                    }
                }

                let mut guard = lock.lock().unwrap();
                if guard.generation != my_gen {
                    return;
                }
                guard.status = EngineStatus::Running;
                guard.countdown_remaining = 0;
                let payload = ClickerEngine::build_payload(&guard);
                drop(guard);
                let _ = app_handle.emit("clicker://state", &payload);
            }

            let mut rng_state = now_ms() ^ 0x9E37_79B9_7F4A_7C15;
            let mut last_emit = Instant::now() - Duration::from_millis(100);

            loop {
                // Read current live config each cycle so real-time interval/target edits take effect immediately
                let cfg = {
                    let guard = lock.lock().unwrap();
                    if guard.generation != my_gen {
                        return;
                    }
                    guard.config.clone()
                };

                if hold_hotkey_mode && !is_vk_pressed(cfg.hotkey_vk) {
                    break;
                }

                // Perform the actual mouse or keyboard input
                match cfg.mode {
                    ClickerMode::Mouse => {
                        send_mouse(cfg.mouse_button, cfg.mouse_action, cfg.hold_duration_ms);
                    }
                    ClickerMode::Keyboard => {
                        send_keyboard(&cfg.keyboard_key, cfg.keyboard_action, cfg.hold_duration_ms);
                    }
                }

                let tick_now = now_ms();
                let mut should_stop = false;
                let mut maybe_payload = None;

                {
                    let mut guard = lock.lock().unwrap();
                    if guard.generation != my_gen {
                        return;
                    }
                    guard.click_count = guard.click_count.saturating_add(1);
                    guard.total_session_clicks = guard.total_session_clicks.saturating_add(1);
                    guard.last_tick_ms = tick_now;

                    if cfg.repeat_limit > 0 && guard.click_count >= cfg.repeat_limit {
                        should_stop = true;
                    }

                    let emit_due = should_stop
                        || cfg.effective_interval_ms() >= 50
                        || last_emit.elapsed() >= Duration::from_millis(45);
                    if emit_due {
                        maybe_payload = Some(ClickerEngine::build_payload(&guard));
                        last_emit = Instant::now();
                    }
                }

                if let Some(payload) = maybe_payload {
                    let _ = app_handle.emit("clicker://state", &payload);
                }

                if should_stop {
                    break;
                }

                // Compute next wait duration with optional jitter
                let base_ms = cfg.effective_interval_ms();
                let wait_ms = if cfg.jitter_ms > 0 {
                    let span = cfg.jitter_ms.saturating_mul(2).saturating_add(1);
                    let r = next_rand(&mut rng_state) % span;
                    let signed_delta = r as i64 - cfg.jitter_ms as i64;
                    ((base_ms as i64) + signed_delta).max(1) as u64
                } else {
                    base_ms
                };

                // Interruptible wait (also polls key release every 15ms in Hold trigger mode)
                let deadline = Instant::now() + Duration::from_millis(wait_ms);
                loop {
                    let now = Instant::now();
                    if now >= deadline {
                        break;
                    }
                    let remaining = deadline - now;
                    let slice = if hold_hotkey_mode {
                        remaining.min(Duration::from_millis(15))
                    } else {
                        remaining.min(Duration::from_millis(250))
                    };

                    let guard = lock.lock().unwrap();
                    let (guard, _) = cvar
                        .wait_timeout_while(guard, slice, |g| g.generation == my_gen)
                        .unwrap();
                    if guard.generation != my_gen {
                        return;
                    }
                    let hotkey_vk = guard.config.hotkey_vk;
                    drop(guard);

                    if hold_hotkey_mode && !is_vk_pressed(hotkey_vk) {
                        // Hotkey released -> exit loop cleanly
                        let mut guard = lock.lock().unwrap();
                        if guard.generation == my_gen {
                            guard.status = EngineStatus::Idle;
                            guard.countdown_remaining = 0;
                            let payload = ClickerEngine::build_payload(&guard);
                            drop(guard);
                            update_tray_visual(&app_handle, false);
                            let _ = app_handle.emit("clicker://state", &payload);
                        }
                        return;
                    }
                }
            }

            // Natural completion (repeat limit reached or hold released)
            let mut guard = lock.lock().unwrap();
            if guard.generation == my_gen {
                guard.status = EngineStatus::Idle;
                guard.countdown_remaining = 0;
                let payload = ClickerEngine::build_payload(&guard);
                drop(guard);
                update_tray_visual(&app_handle, false);
                let _ = app_handle.emit("clicker://state", &payload);
            }
        });
    }
}

fn update_tray_visual(app: &AppHandle, active: bool) {
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let bytes = if active { TRAY_ACTIVE_PNG } else { TRAY_IDLE_PNG };
        if let Ok(icon) = Image::from_bytes(bytes) {
            let _ = tray.set_icon(Some(icon));
        }
        let tip = if active {
            "ClickerFox — Активен"
        } else {
            "ClickerFox — Остановлен"
        };
        let _ = tray.set_tooltip(Some(tip));
    }
}

fn next_rand(state: &mut u64) -> u64 {
    let mut x = *state;
    x ^= x << 13;
    x ^= x >> 7;
    x ^= x << 17;
    *state = x;
    x
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}
