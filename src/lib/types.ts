export type ClickerMode = "mouse" | "keyboard";

export type IntervalUnit = "milliseconds" | "seconds" | "minutes" | "hours";

export type MouseButton = "left" | "right" | "middle" | "x1" | "x2";

export type ClickAction = "single" | "double" | "hold";

export type TriggerMode = "toggle" | "hold";

export type EngineStatus = "idle" | "countdown" | "running";

export interface TargetKey {
  label: string;
  vk: number;
  extended: boolean;
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
}

export interface ClickerConfig {
  mode: ClickerMode;
  useCompoundInterval: boolean;
  intervalValue: number;
  intervalUnit: IntervalUnit;
  compoundHours: number;
  compoundMinutes: number;
  compoundSeconds: number;
  compoundMillis: number;
  jitterMs: number;
  repeatLimit: number;
  startDelaySec: number;
  mouseButton: MouseButton;
  mouseAction: ClickAction;
  holdDurationMs: number;
  keyboardKey: TargetKey;
  keyboardAction: ClickAction;
  hotkey: string;
  hotkeyVk: number;
  triggerMode: TriggerMode;
  minimizeToTray: boolean;
  alwaysOnTop: boolean;
  autoCheckUpdates: boolean;
  launchOnStartup: boolean;
}

export interface EngineStatePayload {
  status: EngineStatus;
  countdownRemaining: number;
  clickCount: number;
  totalSessionClicks: number;
  effectiveIntervalMs: number;
  lastTickMs: number;
  hotkeyRegistered: boolean;
  hotkeyError: string | null;
}

export interface AppSnapshot {
  config: ClickerConfig;
  state: EngineStatePayload;
  appVersion: string;
}

export const DEFAULT_CONFIG: ClickerConfig = {
  mode: "mouse",
  useCompoundInterval: false,
  intervalValue: 100,
  intervalUnit: "milliseconds",
  compoundHours: 0,
  compoundMinutes: 0,
  compoundSeconds: 0,
  compoundMillis: 100,
  jitterMs: 0,
  repeatLimit: 0,
  startDelaySec: 3,
  mouseButton: "left",
  mouseAction: "single",
  holdDurationMs: 60,
  keyboardKey: {
    label: "Space",
    vk: 0x20,
    extended: false,
    ctrl: false,
    shift: false,
    alt: false,
  },
  keyboardAction: "single",
  hotkey: "F6",
  hotkeyVk: 0x75,
  triggerMode: "toggle",
  minimizeToTray: true,
  alwaysOnTop: false,
  autoCheckUpdates: true,
  launchOnStartup: false,
};

export const DEFAULT_STATE: EngineStatePayload = {
  status: "idle",
  countdownRemaining: 0,
  clickCount: 0,
  totalSessionClicks: 0,
  effectiveIntervalMs: 100,
  lastTickMs: 0,
  hotkeyRegistered: true,
  hotkeyError: null,
};
