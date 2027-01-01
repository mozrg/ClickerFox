import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Keyboard,
  Minus,
  Mouse,
  Play,
  Plus,
  Power,
  RotateCcw,
  Square,
} from "lucide-react";
import { FoxMark } from "./FoxMark";
import { Button } from "./ui/button";
import { Keycap } from "./ui/keycap";
import { SegmentedControl } from "./ui/segmented-control";
import { useClickerState } from "@/hooks/useClickerState";
import {
  computeEffectiveIntervalMs,
  formatCadenceRate,
  formatCount,
  formatDurationCompact,
  formatTargetSummary,
  MOUSE_BUTTON_SHORT,
  UNIT_SHORT_LABEL,
} from "@/lib/format";
import {
  captureTargetKeyFromEvent,
  splitShortcutTokens,
} from "@/lib/keys";
import {
  quitApp,
  setHotkeyRecording,
  showMainWindow,
  subscribeTrayOpened,
} from "@/lib/tauri";
import type { ClickerMode, IntervalUnit, MouseButton } from "@/lib/types";
import { cn } from "@/lib/utils";

const MODE_OPTIONS: Array<{ value: ClickerMode; label: React.ReactNode }> = [
  {
    value: "mouse",
    label: (
      <>
        <Mouse className="h-3.5 w-3.5" strokeWidth={1.5} />
        <span>Мышь</span>
      </>
    ),
  },
  {
    value: "keyboard",
    label: (
      <>
        <Keyboard className="h-3.5 w-3.5" strokeWidth={1.5} />
        <span>Клавиатура</span>
      </>
    ),
  },
];

const MOUSE_OPTIONS: Array<{ value: MouseButton; label: string }> = [
  { value: "left", label: MOUSE_BUTTON_SHORT.left },
  { value: "right", label: MOUSE_BUTTON_SHORT.right },
  { value: "middle", label: MOUSE_BUTTON_SHORT.middle },
  { value: "x1", label: MOUSE_BUTTON_SHORT.x1 },
  { value: "x2", label: MOUSE_BUTTON_SHORT.x2 },
];

const UNIT_OPTIONS: Array<{ value: IntervalUnit; label: string }> = [
  { value: "milliseconds", label: UNIT_SHORT_LABEL.milliseconds },
  { value: "seconds", label: UNIT_SHORT_LABEL.seconds },
  { value: "minutes", label: UNIT_SHORT_LABEL.minutes },
  { value: "hours", label: UNIT_SHORT_LABEL.hours },
];

const METER_SLOTS = Array.from({ length: 12 }, (_, i) => i);

export function TrayPopover() {
  const { config, state, patchConfig, toggle, resetCounter } = useClickerState();
  const [capturingKey, setCapturingKey] = useState(false);
  const [openKey, setOpenKey] = useState(0);

  const isRunning = state.status === "running";
  const isCountdown = state.status === "countdown";
  const isActive = isRunning || isCountdown;
  const effectiveMs = computeEffectiveIntervalMs(config);
  const hotkeyTokens = splitShortcutTokens(config.hotkey);

  useEffect(() => {
    let unlisten: (() => void) | null = null;
    void subscribeTrayOpened(() => {
      setCapturingKey(false);
      setOpenKey((k) => k + 1);
    }).then((fn) => {
      unlisten = fn;
    });
    return () => unlisten?.();
  }, []);

  useEffect(() => {
    if (!capturingKey) return;
    void setHotkeyRecording(true);

    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === "Escape") {
        setCapturingKey(false);
        return;
      }
      const captured = captureTargetKeyFromEvent(e);
      if (captured) {
        void patchConfig({ keyboardKey: captured });
        setCapturingKey(false);
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      void setHotkeyRecording(false);
    };
  }, [capturingKey, patchConfig]);

  const stepAmount =
    config.intervalUnit === "milliseconds"
      ? config.intervalValue >= 100
        ? 50
        : 10
      : 1;

  const adjustInterval = (delta: number) => {
    const next = Math.max(1, Math.min(999_999, config.intervalValue + delta));
    void patchConfig({ useCompoundInterval: false, intervalValue: next });
  };

  const activeSlot = isRunning ? state.clickCount % METER_SLOTS.length : -1;

  return (
    <div className="h-screen w-screen p-2.5 bg-transparent">
      <div
        key={openKey}
        className="cf-tray-reveal cf-tray-surface flex h-full w-full flex-col overflow-hidden rounded-[16px] border border-[#ededed]/[0.13] bg-[#161618] text-[#ededed]"
      >
        {/* Hero Tray Header with emblem tile & direct Start/Stop button */}
        <header className="flex items-center justify-between gap-3 border-b border-[#ededed]/[0.08] bg-[#101012] px-4 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border transition-colors duration-200",
                isRunning
                  ? "border-[#f07838]/45 bg-[#291b14]"
                  : "border-[#ededed]/[0.09] bg-[#1c1c1f]",
              )}
            >
              <FoxMark active={isActive} className="h-5 w-5" />
            </div>

            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[14px] font-medium text-[#ededed] leading-tight">
                  ClickerFox
                </span>
                <span className="relative flex h-2 w-2 items-center justify-center">
                  {isRunning && (
                    <span className="cf-live-ring absolute inset-0 rounded-full bg-[#4cc38a]" />
                  )}
                  <span
                    className={cn(
                      "relative h-2 w-2 rounded-full transition-colors duration-200",
                      isRunning
                        ? "bg-[#4cc38a]"
                        : isCountdown
                          ? "bg-[#f07838]"
                          : "bg-[#525258]",
                    )}
                  />
                </span>
              </div>
              <span
                role="status"
                aria-live="polite"
                className="truncate font-mono text-[11.5px] text-[#85858b]"
              >
                {isRunning
                  ? "Активен"
                  : isCountdown
                    ? `Старт через ${state.countdownRemaining} с`
                    : `${formatTargetSummary(config)} · ${formatDurationCompact(effectiveMs)}`}
              </span>
            </div>
          </div>

          <Button
            variant={isActive ? "danger" : "primary"}
            size="md"
            onClick={() => void toggle(true)}
            className="shrink-0 px-3.5"
          >
            {isActive ? (
              <Square
                key="tray-stop"
                className="cf-icon-pop h-3.5 w-3.5 fill-current"
                strokeWidth={1.5}
              />
            ) : (
              <Play
                key="tray-play"
                className="cf-icon-pop h-3.5 w-3.5 fill-current"
                strokeWidth={1.5}
              />
            )}
            <span>{isActive ? "Стоп" : "Старт"}</span>
          </Button>
        </header>

        {/* Live Telemetry & Precision Rhythm Strip */}
        <div className="flex flex-col gap-2 border-b border-[#ededed]/[0.07] bg-[#131315] px-4 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span
                key={state.clickCount}
                className={cn(
                  "font-mono text-[18px] font-medium leading-none text-[#ededed] tabular-nums",
                  state.clickCount > 0 && "cf-count-bump",
                )}
              >
                {formatCount(state.clickCount)}
              </span>
              <span className="text-[11.5px] text-[#85858b]">кликов</span>
              {state.clickCount > 0 && (
                <button
                  type="button"
                  onClick={() => void resetCounter()}
                  aria-label="Сбросить счётчик"
                  className="cf-tap inline-flex h-5 w-5 items-center justify-center rounded text-[#85858b] hover:bg-[#232325] hover:text-[#ededed] cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span
                key={effectiveMs}
                className="cf-count-bump font-mono text-[12px] font-medium text-[#f49b6a] tabular-nums"
              >
                {formatCadenceRate(effectiveMs)}
              </span>
              <span className="inline-flex items-center gap-0.5">
                {hotkeyTokens.map((t, idx) => (
                  <Keycap key={`${t}-${idx}`} size="sm">
                    {t}
                  </Keycap>
                ))}
              </span>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="grid grid-cols-12 gap-1 rounded-[5px] bg-[#0d0d0e] p-1 border border-[#ededed]/[0.05]"
          >
            {METER_SLOTS.map((slot) => {
              const isLit = isRunning && slot === activeSlot;
              const isTrail =
                isRunning &&
                (slot === (activeSlot + METER_SLOTS.length - 1) % METER_SLOTS.length ||
                  slot === (activeSlot + METER_SLOTS.length - 2) % METER_SLOTS.length);
              return (
                <span
                  key={slot}
                  className={cn(
                    "h-1 rounded-[2px] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]",
                    isLit
                      ? "bg-[#f07838] scale-y-150"
                      : isTrail
                        ? "bg-[#f07838]/40"
                        : isCountdown && slot < 4
                          ? "bg-[#f07838]/55"
                          : "bg-[#232325]",
                  )}
                />
              );
            })}
          </div>
        </div>

        {/* Spacious Quick Controls */}
        <div className="flex flex-1 flex-col gap-3 p-3.5">
          {/* Mode + Target */}
          <div className="flex flex-col gap-2">
            <SegmentedControl
              ariaLabel="Режим кликера в трее"
              fullWidth
              size="md"
              options={MODE_OPTIONS}
              value={config.mode}
              onChange={(mode) => void patchConfig({ mode })}
            />

            {config.mode === "mouse" ? (
              <div key="tray-mouse" className="cf-panel-swap">
                <SegmentedControl
                  ariaLabel="Кнопка мыши в трее"
                  accent
                  fullWidth
                  size="md"
                  options={MOUSE_OPTIONS}
                  value={config.mouseButton}
                  onChange={(mouseButton) => void patchConfig({ mouseButton })}
                  className="font-mono"
                />
              </div>
            ) : (
              <div key="tray-kb" className="cf-panel-swap">
                <button
                  type="button"
                  onClick={() => setCapturingKey((v) => !v)}
                  className={cn(
                    "cf-tap flex h-9 w-full items-center justify-between rounded-lg border px-3 cursor-pointer",
                    capturingKey
                      ? "cf-recording-box bg-[#1b1613]"
                      : "border-[#ededed]/[0.09] bg-[#0f0f10] hover:border-[#ededed]/[0.18]",
                  )}
                >
                  <span className="text-[12.5px] text-[#a1a1a6]">
                    {capturingKey ? "Нажмите клавишу · Esc" : "Целевая клавиша"}
                  </span>
                  <Keycap size="sm" accent={capturingKey}>
                    {capturingKey ? "…" : config.keyboardKey.label}
                  </Keycap>
                </button>
              </div>
            )}
          </div>

          {/* Interval Stepper + Unit Switcher */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center h-9 rounded-lg border border-[#ededed]/[0.1] bg-[#0f0f10] px-1.5 focus-within:border-[#f07838]/60 transition-colors duration-150">
              <button
                type="button"
                aria-label="Уменьшить интервал"
                onClick={() => adjustInterval(-stepAmount)}
                className="cf-tap inline-flex h-7 w-8 items-center justify-center rounded-md text-[#a1a1a6] hover:bg-[#232325] hover:text-[#ededed] cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
              <input
                type="text"
                inputMode="numeric"
                aria-label="Значение интервала"
                value={String(config.intervalValue)}
                onChange={(e) => {
                  const num = Number.parseInt(
                    e.target.value.replace(/[^0-9]/g, "") || "1",
                    10,
                  );
                  void patchConfig({
                    useCompoundInterval: false,
                    intervalValue: Math.max(1, Math.min(999_999, num)),
                  });
                }}
                className="w-full bg-transparent text-center font-mono text-[15px] font-medium text-[#ededed] tabular-nums focus:outline-none"
              />
              <button
                type="button"
                aria-label="Увеличить интервал"
                onClick={() => adjustInterval(stepAmount)}
                className="cf-tap inline-flex h-7 w-8 items-center justify-center rounded-md text-[#a1a1a6] hover:bg-[#232325] hover:text-[#ededed] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>

            <SegmentedControl
              ariaLabel="Единица времени в трее"
              accent
              fullWidth
              size="md"
              options={UNIT_OPTIONS}
              value={config.intervalUnit}
              onChange={(intervalUnit) =>
                void patchConfig({ useCompoundInterval: false, intervalUnit })
              }
            />
          </div>
        </div>

        {/* Tray Footer Rail */}
        <footer className="flex h-11 shrink-0 items-center justify-between border-t border-[#ededed]/[0.08] bg-[#101012] px-3">
          <button
            type="button"
            onClick={() => void showMainWindow()}
            className="cf-tap inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-medium text-[#a1a1a6] hover:bg-[#232325] hover:text-[#ededed] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f07838]"
          >
            <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
            <span>Открыть окно</span>
          </button>

          <button
            type="button"
            onClick={() => void quitApp()}
            className="cf-tap inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-medium text-[#85858b] hover:bg-[#c9363b]/15 hover:text-[#e5484d] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f07838]"
          >
            <Power className="h-4 w-4" strokeWidth={1.5} />
            <span>Выход</span>
          </button>
        </footer>
      </div>
    </div>
  );
}
