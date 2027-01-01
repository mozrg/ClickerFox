import { Play, RotateCcw, Square } from "lucide-react";
import { Button } from "./ui/button";
import { Keycap } from "./ui/keycap";
import {
  computeEffectiveIntervalMs,
  formatCadenceRate,
  formatCount,
  formatTargetSummary,
} from "@/lib/format";
import { splitShortcutTokens } from "@/lib/keys";
import type { ClickerConfig, EngineStatePayload } from "@/lib/types";
import { cn } from "@/lib/utils";

interface TelemetryBannerProps {
  config: ClickerConfig;
  state: EngineStatePayload;
  onToggle: () => void;
  onResetCounter: () => void;
}

export function TelemetryBanner({
  config,
  state,
  onToggle,
  onResetCounter,
}: TelemetryBannerProps) {
  const isRunning = state.status === "running";
  const isCountdown = state.status === "countdown";
  const isActive = isRunning || isCountdown;
  const intervalMs = computeEffectiveIntervalMs(config);
  const hotkeyTokens = splitShortcutTokens(config.hotkey);

  const statusText = isRunning
    ? "Выполняется"
    : isCountdown
      ? `Старт через ${state.countdownRemaining} с`
      : "Готов к работе";

  const targetSummary = formatTargetSummary(config);
  const repeatProgress =
    config.repeatLimit > 0
      ? Math.min(100, Math.round((state.clickCount / config.repeatLimit) * 100))
      : null;

  return (
    <section
      aria-label="Управление и телеметрия"
      className={cn(
        "cf-card relative overflow-hidden rounded-xl p-4 flex flex-col gap-3",
        isRunning && "border-[#4cc38a]/25",
      )}
    >
      {/* Top status + cadence rate */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0" role="status" aria-live="polite">
          <span className="relative flex h-2 w-2 shrink-0 items-center justify-center">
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
          <span className="text-[13px] font-medium text-[#ededed] truncate">
            {statusText}
          </span>
          <span className="text-[#525258]">·</span>
          <span
            key={`${config.mode}-${targetSummary}`}
            className="cf-panel-swap font-mono text-[12px] text-[#a1a1a6] truncate"
          >
            {config.mode === "mouse" ? "Мышь" : "Клавиатура"} {targetSummary}
          </span>
        </div>

        <span
          key={intervalMs}
          className="cf-count-bump shrink-0 font-mono text-[12.5px] font-medium text-[#f49b6a] tabular-nums"
        >
          {formatCadenceRate(intervalMs)}
        </span>
      </div>

      {/* Bottom counter + full-size Start/Stop trigger */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-2 min-w-0">
          <span
            key={state.clickCount}
            className={cn(
              "font-mono text-[28px] font-medium leading-none tracking-[-0.02em] text-[#ededed] tabular-nums",
              state.clickCount > 0 && "cf-count-bump",
            )}
          >
            {formatCount(state.clickCount)}
          </span>
          <span className="text-[12px] text-[#85858b]">
            {config.repeatLimit > 0
              ? `из ${formatCount(config.repeatLimit)}`
              : "кликов"}
          </span>
          {(state.clickCount > 0 || state.totalSessionClicks > 0) && (
            <button
              type="button"
              onClick={onResetCounter}
              aria-label="Сбросить счётчик кликов"
              title="Сбросить счётчик"
              className="cf-tap inline-flex h-6 w-6 items-center justify-center rounded-md text-[#85858b] hover:bg-[#232325] hover:text-[#ededed] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f07838]"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          )}
        </div>

        <Button
          variant={isActive ? "danger" : "primary"}
          size="lg"
          onClick={onToggle}
          className="min-w-[168px] justify-between"
        >
          <span className="inline-flex items-center gap-2">
            {isActive ? (
              <Square
                key="stop"
                className="cf-icon-pop h-3.5 w-3.5 fill-current"
                strokeWidth={1.5}
              />
            ) : (
              <Play
                key="play"
                className="cf-icon-pop h-3.5 w-3.5 fill-current"
                strokeWidth={1.5}
              />
            )}
            <span>{isActive ? "Остановить" : "Запустить"}</span>
          </span>

          <span className="inline-flex items-center gap-1 ml-2">
            {hotkeyTokens.map((token, idx) => (
              <Keycap
                key={`${token}-${idx}`}
                size="sm"
                variant={isActive ? "on-danger" : "on-light"}
              >
                {token}
              </Keycap>
            ))}
          </span>
        </Button>
      </div>

      {/* Tactile live cadence hairline */}
      <div className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0f0f10]">
        {repeatProgress !== null ? (
          <div
            className="h-full bg-[#f07838] transition-[width] duration-180 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ width: `${repeatProgress}%` }}
          />
        ) : isRunning && state.lastTickMs > 0 ? (
          <div
            key={state.lastTickMs}
            className="cf-tick-bar h-full w-full bg-[#f07838]"
          />
        ) : isCountdown ? (
          <div className="h-full w-1/3 bg-[#f07838]/65 transition-[width] duration-300" />
        ) : null}
      </div>
    </section>
  );
}
