import { useEffect, useState } from "react";
import { AlertCircle, Command } from "lucide-react";
import { Keycap } from "./ui/keycap";
import { SegmentedControl } from "./ui/segmented-control";
import {
  captureHotkeyFromEvent,
  QUICK_HOTKEYS,
  splitShortcutTokens,
} from "@/lib/keys";
import { setHotkeyRecording } from "@/lib/tauri";
import type { ClickerConfig, TriggerMode } from "@/lib/types";
import { cn } from "@/lib/utils";

interface HotkeySettingsCardProps {
  config: ClickerConfig;
  hotkeyError: string | null;
  onPatch: (patch: Partial<ClickerConfig>) => Promise<boolean>;
}

const TRIGGER_OPTIONS: Array<{ value: TriggerMode; label: string }> = [
  { value: "toggle", label: "Переключение" },
  { value: "hold", label: "Удержание" },
];

export function HotkeySettingsCard({
  config,
  hotkeyError,
  onPatch,
}: HotkeySettingsCardProps) {
  const [recording, setRecording] = useState(false);

  useEffect(() => {
    if (!recording) return;

    void setHotkeyRecording(true);

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.code === "Escape") {
        setRecording(false);
        return;
      }

      const captured = captureHotkeyFromEvent(e);
      if (captured) {
        setRecording(false);
        void onPatch({ hotkey: captured.shortcut, hotkeyVk: captured.vk });
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      void setHotkeyRecording(false);
    };
  }, [recording, onPatch]);

  const tokens = splitShortcutTokens(config.hotkey);

  return (
    <section
      aria-labelledby="hotkey-heading"
      className="cf-card flex flex-col gap-2.5 rounded-xl p-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Command className="h-4 w-4 text-[#85858b]" strokeWidth={1.5} />
          <h2
            id="hotkey-heading"
            className="text-[13.5px] font-medium text-[#ededed]"
          >
            Горячая клавиша
          </h2>
        </div>

        <SegmentedControl
          ariaLabel="Режим срабатывания горячей клавиши"
          size="xs"
          options={TRIGGER_OPTIONS}
          value={config.triggerMode}
          onChange={(triggerMode) => void onPatch({ triggerMode })}
        />
      </div>

      {/* Hotkey recorder row */}
      <div
        className={cn(
          "flex items-center justify-between gap-2 rounded-lg border bg-[#0f0f10] px-3 h-10 transition-colors duration-180",
          recording ? "cf-recording-box bg-[#1b1613]" : "border-[#ededed]/[0.08]",
        )}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {recording ? (
            <span className="cf-panel-swap text-[12.5px] text-[#f49b6a] truncate">
              Нажмите клавишу · Esc отмена
            </span>
          ) : (
            <div key={config.hotkey} className="cf-count-bump flex items-center gap-1.5">
              {tokens.map((token, idx) => (
                <span key={`${token}-${idx}`} className="inline-flex items-center gap-1.5">
                  {idx > 0 && <span className="text-[12px] text-[#85858b]">+</span>}
                  <Keycap size="md" accent>
                    {token}
                  </Keycap>
                </span>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setRecording((v) => !v)}
          className={cn(
            "cf-tap h-7 shrink-0 rounded-md px-3 text-[12px] font-medium cursor-pointer border",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f07838]",
            recording
              ? "border-[#f07838]/45 bg-[#261d18] text-[#f49b6a]"
              : "border-[#ededed]/[0.1] bg-[#232325] text-[#ededed] hover:bg-[#2b2b2e]",
          )}
        >
          {recording ? "Отмена" : "Изменить"}
        </button>
      </div>

      {/* Quick hotkey options */}
      <div className="flex items-center gap-1.5">
        {QUICK_HOTKEYS.map((preset) => {
          const selected = config.hotkey === preset.shortcut;
          return (
            <button
              key={preset.shortcut}
              type="button"
              aria-pressed={selected}
              onClick={() =>
                void onPatch({ hotkey: preset.shortcut, hotkeyVk: preset.vk })
              }
              className={cn(
                "cf-tap h-7 flex-1 rounded-md font-mono text-[11.5px] cursor-pointer border truncate px-1.5",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f07838]",
                selected
                  ? "border-[#f07838]/45 bg-[#261d18] text-[#f49b6a]"
                  : "border-[#ededed]/[0.07] bg-[#232325] text-[#a1a1a6] hover:bg-[#2b2b2e] hover:text-[#ededed]",
              )}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {hotkeyError && (
        <div
          role="alert"
          className="cf-panel-swap flex items-center gap-2 rounded-lg border border-[#e5484d]/30 bg-[#e5484d]/10 px-3 py-2 text-[12px] text-[#f28b8e]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          <span>{hotkeyError}</span>
        </div>
      )}
    </section>
  );
}
