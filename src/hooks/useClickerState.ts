import { useCallback, useEffect, useRef, useState } from "react";
import {
  getSnapshot,
  resetCounter,
  saveClickerConfig,
  startClicker,
  stopClicker,
  subscribeConfigChanges,
  subscribeEngineState,
  toggleClicker,
} from "@/lib/tauri";
import {
  DEFAULT_CONFIG,
  DEFAULT_STATE,
  type ClickerConfig,
  type EngineStatePayload,
} from "@/lib/types";

export function useClickerState() {
  const [config, setConfig] = useState<ClickerConfig>(DEFAULT_CONFIG);
  const [state, setState] = useState<EngineStatePayload>(DEFAULT_STATE);
  const [appVersion, setAppVersion] = useState<string>("1.0.0");
  const [isLoaded, setIsLoaded] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);
  const configRef = useRef<ClickerConfig>(DEFAULT_CONFIG);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    let active = true;
    let unlistenState: (() => void) | null = null;
    let unlistenConfig: (() => void) | null = null;

    async function init() {
      try {
        const snap = await getSnapshot();
        if (!active) return;
        setConfig(snap.config);
        configRef.current = snap.config;
        setState(snap.state);
        setAppVersion(snap.appVersion);
        setIsLoaded(true);
      } catch {
        if (active) setIsLoaded(true);
      }

      unlistenState = await subscribeEngineState((nextState) => {
        if (active) setState(nextState);
      });
      unlistenConfig = await subscribeConfigChanges((nextConfig) => {
        if (active) {
          setConfig(nextConfig);
          configRef.current = nextConfig;
        }
      });
    }

    void init();

    return () => {
      active = false;
      unlistenState?.();
      unlistenConfig?.();
    };
  }, []);

  const patchConfig = useCallback(async (patch: Partial<ClickerConfig>) => {
    const prev = configRef.current;
    const optimistic: ClickerConfig = { ...prev, ...patch };
    setConfig(optimistic);
    configRef.current = optimistic;
    setConfigError(null);

    try {
      const saved = await saveClickerConfig(optimistic);
      setConfig(saved);
      configRef.current = saved;
      return true;
    } catch (err) {
      setConfig(prev);
      configRef.current = prev;
      setConfigError(typeof err === "string" ? err : "Не удалось сохранить настройку");
      return false;
    }
  }, []);

  const handleToggle = useCallback(async (fromUi: boolean) => {
    await toggleClicker(fromUi);
  }, []);

  const handleStart = useCallback(async (fromUi: boolean) => {
    await startClicker(fromUi);
  }, []);

  const handleStop = useCallback(async () => {
    await stopClicker();
  }, []);

  const handleResetCounter = useCallback(async () => {
    await resetCounter();
  }, []);

  return {
    config,
    state,
    appVersion,
    isLoaded,
    configError,
    clearConfigError: () => setConfigError(null),
    patchConfig,
    toggle: handleToggle,
    start: handleStart,
    stop: handleStop,
    resetCounter: handleResetCounter,
  };
}
