import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Keycap } from "./ui/keycap";
import { SegmentedControl } from "./ui/segmented-control";
import {
  captureTargetKeyFromEvent,
  QUICK_TARGET_KEYS,
} from "@/lib/keys";
import { setHotkeyRecording } from "@/lib/tauri";
import type { ClickAction, ClickerConfig } from "@/lib/types";
import { cn } from "@/lib/utils";

interface KeyboardTargetPanelProps {
  config: ClickerConfig;
  onPatch: (patch: Partial<ClickerConfig>) => void;
}

const KEY_ACTIONS: Array<{ value: ClickAction; label: string }> = [
  { value: "single", label: "Нажатие" },
  { value: "double", label: "Двойное" },
  { value: "hold", label: "Удержание" },
];

export function KeyboardTargetPanel({
  config,
  onPatch,
}: KeyboardTargetPanelProps) {
  const [capturing, setCapturing] = useState(false);

  useEffect(() => {
    if (!capturing) return;

    void setHotkeyRecording(true);

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === "Escape") {
        setCapturing(false);
        return;
      }
      const captured = captureTargetKeyFromEvent(e);
      if (captured) {
        onPatch({ keyboardKey: captured });
        setCapturing(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      void setHotkeyRecording(false);
    };
  }, [capturing, onPatch]);

  const conflictsWithHotkey =
    config.keyboardKey.vk === config.hotkeyVk &&
    !config.keyboardKey.ctrl &&
    !config.keyboardKey.alt &&
    !config.keyboardKey.shift &&
    !config.hotkey.includes("+");

  return (
    <div className="cf-panel-swap flex flex-col gap-3">
      {/* Tactile key recorder row */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setCapturing((v) => !v)}
          aria-pressed={capturing}
          className={cn(
            "cf-tap flex h-10 flex-1 items-center justify-between rounded-lg border px-3 cursor-pointer",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f07838]",
            capturing
              ? "cf-recording-box bg-[#1b1613]"
              : "border-[#ededed]/[0.09] bg-[#0f0f10] hover:border-[#ededed]/[0.18]",
          )}
        >
          <span className="text-[12.5px] text-[#a1a1a6]">
            {capturing ? "Нажмите клавишу · Esc" : "Клавиша"}
          </span>
          <Keycap
            key={capturing ? "rec" : config.keyboardKey.label}
            size="md"
            accent={capturing}
            className="cf-count-bump"
          >
            {capturing ? "…" : config.keyboardKey.label}
          </Keycap>
        </button>

        <div className="flex items-center gap-1">
          {QUICK_TARGET_KEYS.slice(0, 3).map((item) => {
            const selected =
              config.keyboardKey.vk === item.vk &&
              !config.keyboardKey.ctrl &&
              !config.keyboardKey.shift &&
              !config.keyboardKey.alt;
            return (
              <button
                key={item.label}
                type="button"
                aria-pressed={selected}
                onClick={() => onPatch({ keyboardKey: item })}
                className={cn(
                  "cf-tap h-10 px-2.5 rounded-lg font-mono text-[12px] cursor-pointer border",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f07838]",
                  selected
                    ? "border-[#f07838]/45 bg-[#261d18] text-[#f49b6a]"
                    : "border-[#ededed]/[0.08] bg-[#232325] text-[#a1a1a6] hover:bg-[#2b2b2e] hover:text-[#ededed]",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {conflictsWithHotkey && (
        <div
          role="alert"
          className="cf-panel-swap flex items-center gap-2 rounded-lg border border-[#e5484d]/30 bg-[#e5484d]/10 px-3 py-2 text-[12px] text-[#f28b8e]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          <span>Совпадает с горячей клавишей {config.hotkey}</span>
        </div>
      )}

      {/* Full-word key action selector */}
      <SegmentedControl
        ariaLabel="Тип нажатия клавиши"
        fullWidth
        size="md"
        options={KEY_ACTIONS}
        value={config.keyboardAction}
        onChange={(keyboardAction) => onPatch({ keyboardAction })}
      />
    </div>
  );
}
