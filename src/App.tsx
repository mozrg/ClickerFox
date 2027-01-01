import { useEffect, useState } from "react";
import { Keyboard, Mouse } from "lucide-react";
import { TitleBar } from "@/components/TitleBar";
import { TelemetryBanner } from "@/components/TelemetryBanner";
import { IntervalPanel } from "@/components/IntervalPanel";
import { MouseTargetPanel } from "@/components/MouseTargetPanel";
import { KeyboardTargetPanel } from "@/components/KeyboardTargetPanel";
import { HotkeySettingsCard } from "@/components/HotkeySettingsCard";
import { PrecisionSettingsCard } from "@/components/PrecisionSettingsCard";
import { SystemTabPanel } from "@/components/SystemTabPanel";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useClickerState } from "@/hooks/useClickerState";
import { useUpdater } from "@/hooks/useUpdater";
import type { ClickerMode } from "@/lib/types";

type AppTab = "clicker" | "params" | "system";

const NAV_TABS: Array<{ value: AppTab; label: string }> = [
  { value: "clicker", label: "Кликер" },
  { value: "params", label: "Параметры" },
  { value: "system", label: "Система" },
];

const TARGET_MODE_OPTIONS: Array<{ value: ClickerMode; label: React.ReactNode }> = [
  {
    value: "mouse",
    label: (
      <>
        <Mouse className="h-4 w-4" strokeWidth={1.5} />
        <span>Мышь</span>
      </>
    ),
  },
  {
    value: "keyboard",
    label: (
      <>
        <Keyboard className="h-4 w-4" strokeWidth={1.5} />
        <span>Клавиатура</span>
      </>
    ),
  },
];

export default function App() {
  const {
    config,
    state,
    appVersion,
    isLoaded,
    configError,
    patchConfig,
    toggle,
    resetCounter,
  } = useClickerState();

  const { updater, checkForUpdates, installUpdate } = useUpdater(
    config.autoCheckUpdates,
    isLoaded,
  );

  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    const q = new URLSearchParams(window.location.search).get("tab");
    return q === "params" || q === "system" ? q : "clicker";
  });
  const [bootReady, setBootReady] = useState(false);

  useEffect(() => {
    if (!isLoaded) return;
    const minTimer = window.setTimeout(() => {
      const splash = document.getElementById("cf-boot-splash");
      if (splash) {
        splash.classList.add("is-leaving");
        window.setTimeout(() => splash.remove(), 300);
      }
      setBootReady(true);
    }, 420);
    return () => window.clearTimeout(minTimer);
  }, [isLoaded]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#141415] text-[#ededed]">
      <TitleBar
        status={state.status}
        appVersion={appVersion}
        updater={updater}
        onOpenUpdates={() => setActiveTab("system")}
      />

      {/* Top 3-tab gliding navigation */}
      <nav aria-label="Разделы ClickerFox" className="shrink-0 px-4 pt-3 pb-1">
        <SegmentedControl
          ariaLabel="Переключение разделов"
          fullWidth
          size="md"
          options={NAV_TABS}
          value={activeTab}
          onChange={setActiveTab}
        />
      </nav>

      {/* Main spacious single-column workspace */}
      <main className="flex-1 overflow-hidden px-4 pt-2 pb-4">
        {activeTab === "clicker" && (
          <div key="tab-clicker" className="cf-panel-swap flex flex-col gap-3">
            <div className="cf-stagger cf-delay-1" data-ready={bootReady}>
              <TelemetryBanner
                config={config}
                state={state}
                onToggle={() => void toggle(true)}
                onResetCounter={() => void resetCounter()}
              />
            </div>

            <section
              aria-label="Устройство и кнопка"
              data-ready={bootReady}
              className="cf-stagger cf-delay-2 cf-card rounded-xl p-4 flex flex-col gap-3"
            >
              <SegmentedControl
                ariaLabel="Режим кликера"
                fullWidth
                size="lg"
                options={TARGET_MODE_OPTIONS}
                value={config.mode}
                onChange={(mode) => void patchConfig({ mode })}
              />

              {config.mode === "mouse" ? (
                <MouseTargetPanel
                  config={config}
                  onPatch={(patch) => void patchConfig(patch)}
                />
              ) : (
                <KeyboardTargetPanel
                  config={config}
                  onPatch={(patch) => void patchConfig(patch)}
                />
              )}
            </section>

            <div className="cf-stagger cf-delay-3" data-ready={bootReady}>
              <IntervalPanel
                config={config}
                onPatch={(patch) => void patchConfig(patch)}
              />
            </div>
          </div>
        )}

        {activeTab === "params" && (
          <div key="tab-params" className="cf-panel-swap flex flex-col gap-3">
            <HotkeySettingsCard
              config={config}
              hotkeyError={configError ?? state.hotkeyError}
              onPatch={patchConfig}
            />

            <PrecisionSettingsCard
              config={config}
              onPatch={(patch) => void patchConfig(patch)}
            />
          </div>
        )}

        {activeTab === "system" && (
          <SystemTabPanel
            key="tab-system"
            appVersion={appVersion}
            config={config}
            updater={updater}
            onPatch={(patch) => void patchConfig(patch)}
            onCheckUpdates={() => void checkForUpdates(false)}
            onInstallUpdate={() => void installUpdate()}
          />
        )}
      </main>
    </div>
  );
}
