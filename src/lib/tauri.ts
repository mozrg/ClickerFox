import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  DEFAULT_CONFIG,
  DEFAULT_STATE,
  type AppSnapshot,
  type ClickerConfig,
  type EngineStatePayload,
} from "./types";
import { computeEffectiveIntervalMs } from "./format";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

// Local preview fallback so the UI can also be inspected in a regular browser
let mockConfig: ClickerConfig = { ...DEFAULT_CONFIG };
let mockState: EngineStatePayload = { ...DEFAULT_STATE };
let mockTimer: number | null = null;
const mockStateListeners = new Set<(s: EngineStatePayload) => void>();
const mockConfigListeners = new Set<(c: ClickerConfig) => void>();

function notifyMock() {
  for (const fn of mockStateListeners) fn({ ...mockState });
  for (const fn of mockConfigListeners) fn({ ...mockConfig });
}

export async function getSnapshot(): Promise<AppSnapshot> {
  if (isTauriRuntime()) {
    return invoke<AppSnapshot>("get_snapshot");
  }
  return {
    config: { ...mockConfig },
    state: {
      ...mockState,
      effectiveIntervalMs: computeEffectiveIntervalMs(mockConfig),
    },
    appVersion: "1.0.0",
  };
}

export async function saveClickerConfig(config: ClickerConfig): Promise<ClickerConfig> {
  if (isTauriRuntime()) {
    return invoke<ClickerConfig>("update_config", { config });
  }
  mockConfig = { ...config };
  mockState.effectiveIntervalMs = computeEffectiveIntervalMs(config);
  notifyMock();
  return mockConfig;
}

export async function startClicker(fromUi: boolean): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("start_clicker", { fromUi });
    return;
  }
  if (mockTimer !== null) return;
  mockState = {
    ...mockState,
    status: "running",
    clickCount: 0,
    effectiveIntervalMs: computeEffectiveIntervalMs(mockConfig),
  };
  notifyMock();
  mockTimer = window.setInterval(() => {
    mockState = {
      ...mockState,
      clickCount: mockState.clickCount + 1,
      totalSessionClicks: mockState.totalSessionClicks + 1,
      lastTickMs: Date.now(),
    };
    notifyMock();
  }, Math.max(40, Math.min(computeEffectiveIntervalMs(mockConfig), 2000)));
}

export async function stopClicker(): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("stop_clicker");
    return;
  }
  if (mockTimer !== null) {
    window.clearInterval(mockTimer);
    mockTimer = null;
  }
  mockState = { ...mockState, status: "idle", countdownRemaining: 0 };
  notifyMock();
}

export async function toggleClicker(fromUi: boolean): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("toggle_clicker", { fromUi });
    return;
  }
  if (mockState.status === "idle") {
    await startClicker(fromUi);
  } else {
    await stopClicker();
  }
}

export async function resetCounter(): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("reset_counter");
    return;
  }
  mockState = { ...mockState, clickCount: 0, totalSessionClicks: 0 };
  notifyMock();
}

export async function setHotkeyRecording(recording: boolean): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("set_hotkey_recording", { recording });
  }
}

export async function showMainWindow(): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("show_main_window");
  }
}

export async function hideToTray(): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("hide_to_tray");
  }
}

export async function openTrayWindow(): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("open_tray_window");
  }
}

export async function hideTrayWindow(): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("hide_tray_window");
  }
}

export async function quitApp(): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("quit_app");
  }
}

export async function minimizeWindow(): Promise<void> {
  if (isTauriRuntime()) {
    await getCurrentWindow().minimize();
  }
}

export async function closeMainWindow(): Promise<void> {
  if (isTauriRuntime()) {
    await getCurrentWindow().close();
  }
}

export async function startWindowDrag(): Promise<void> {
  if (isTauriRuntime()) {
    await getCurrentWindow().startDragging();
  }
}

export async function subscribeEngineState(
  cb: (state: EngineStatePayload) => void,
): Promise<UnlistenFn> {
  if (isTauriRuntime()) {
    return listen<EngineStatePayload>("clicker://state", (event) => cb(event.payload));
  }
  mockStateListeners.add(cb);
  return () => {
    mockStateListeners.delete(cb);
  };
}

export async function subscribeConfigChanges(
  cb: (config: ClickerConfig) => void,
): Promise<UnlistenFn> {
  if (isTauriRuntime()) {
    return listen<ClickerConfig>("clicker://config", (event) => cb(event.payload));
  }
  mockConfigListeners.add(cb);
  return () => {
    mockConfigListeners.delete(cb);
  };
}

export async function subscribeTrayOpened(cb: () => void): Promise<UnlistenFn> {
  if (isTauriRuntime()) {
    return listen("clicker://tray-opened", () => cb());
  }
  return () => {};
}
