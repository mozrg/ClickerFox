import { Clock, Minus, Plus } from "lucide-react";
import { SegmentedControl } from "./ui/segmented-control";
import {
  computeEffectiveIntervalMs,
  formatDurationCompact,
  UNIT_SHORT_LABEL,
} from "@/lib/format";
import type { ClickerConfig, IntervalUnit } from "@/lib/types";
import { cn } from "@/lib/utils";

interface IntervalPanelProps {
  config: ClickerConfig;
  onPatch: (patch: Partial<ClickerConfig>) => void;
}

const MODE_OPTIONS = [
  { value: "unit" as const, label: "Обычный" },
  { value: "compound" as const, label: "Ч : М : С : МС" },
];

const UNIT_OPTIONS: Array<{ value: IntervalUnit; label: string }> = [
  { value: "milliseconds", label: UNIT_SHORT_LABEL.milliseconds },
  { value: "seconds", label: UNIT_SHORT_LABEL.seconds },
  { value: "minutes", label: UNIT_SHORT_LABEL.minutes },
  { value: "hours", label: UNIT_SHORT_LABEL.hours },
];

const PRESETS: Array<{ label: string; value: number; unit: IntervalUnit }> = [
  { label: "10 мс", value: 10, unit: "milliseconds" },
  { label: "50 мс", value: 50, unit: "milliseconds" },
  { label: "100 мс", value: 100, unit: "milliseconds" },
  { label: "1 сек", value: 1, unit: "seconds" },
  { label: "1 мин", value: 1, unit: "minutes" },
];

function parseNonNegInt(raw: string, max: number, min = 0): number {
  const cleaned = raw.replace(/[^0-9]/g, "");
  if (!cleaned) return min;
  const num = Number.parseInt(cleaned, 10);
  if (Number.isNaN(num)) return min;
  return Math.max(min, Math.min(max, num));
}

export function IntervalPanel({ config, onPatch }: IntervalPanelProps) {
  const effectiveMs = computeEffectiveIntervalMs(config);

  const stepAmount =
    config.intervalUnit === "milliseconds"
      ? config.intervalValue >= 100
        ? 50
        : 10
      : 1;

  const handleStep = (delta: number) => {
    const nextVal = Math.max(1, Math.min(999_999, config.intervalValue + delta));
    onPatch({ useCompoundInterval: false, intervalValue: nextVal });
  };

  return (
    <section
      aria-labelledby="interval-heading"
      className="cf-card rounded-xl p-4 flex flex-col gap-3"
    >
      {/* Card Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-[#85858b]" strokeWidth={1.5} />
          <h2
            id="interval-heading"
            className="text-[14px] font-medium text-[#ededed]"
          >
            Интервал
          </h2>
        </div>

        <SegmentedControl
          ariaLabel="Формат интервала"
          size="xs"
          options={MODE_OPTIONS}
          value={config.useCompoundInterval ? "compound" : "unit"}
          onChange={(v) => onPatch({ useCompoundInterval: v === "compound" })}
        />
      </div>

      {/* Main controls */}
      {!config.useCompoundInterval ? (
        <div key="unit-mode" className="cf-panel-swap flex flex-col gap-2.5">
          {/* Full-width numeric stepper */}
          <div className="flex items-center rounded-lg border border-[#ededed]/[0.1] bg-[#0f0f10] px-1.5 h-10 focus-within:border-[#f07838]/60 transition-colors duration-180">
            <button
              type="button"
              onClick={() => handleStep(-stepAmount)}
              aria-label="Уменьшить интервал"
              className="cf-tap inline-flex h-7 w-9 shrink-0 items-center justify-center rounded-md text-[#a1a1a6] hover:bg-[#232325] hover:text-[#ededed] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f07838]"
            >
              <Minus className="h-4 w-4" strokeWidth={1.5} />
            </button>

            <input
              id="interval-value"
              type="text"
              inputMode="numeric"
              aria-label="Значение интервала"
              value={String(config.intervalValue)}
              onChange={(e) =>
                onPatch({
                  intervalValue: parseNonNegInt(e.target.value, 999_999, 1),
                })
              }
              className="w-full bg-transparent text-center font-mono text-[17px] font-medium text-[#ededed] tabular-nums focus:outline-none"
            />

            <button
              type="button"
              onClick={() => handleStep(stepAmount)}
              aria-label="Увеличить интервал"
              className="cf-tap inline-flex h-7 w-9 shrink-0 items-center justify-center rounded-md text-[#a1a1a6] hover:bg-[#232325] hover:text-[#ededed] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f07838]"
            >
              <Plus className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>

          {/* Full-width gliding unit picker */}
          <SegmentedControl
            ariaLabel="Единица времени"
            accent
            fullWidth
            size="md"
            options={UNIT_OPTIONS}
            value={config.intervalUnit}
            onChange={(unit) => onPatch({ intervalUnit: unit })}
          />

          {/* Comfortable quick presets */}
          <div className="grid grid-cols-5 gap-1.5">
            {PRESETS.map((preset) => {
              const isSelected =
                !config.useCompoundInterval &&
                config.intervalValue === preset.value &&
                config.intervalUnit === preset.unit;
              return (
                <button
                  key={preset.label}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() =>
                    onPatch({
                      useCompoundInterval: false,
                      intervalValue: preset.value,
                      intervalUnit: preset.unit,
                    })
                  }
                  className={cn(
                    "cf-tap h-8 rounded-lg font-mono text-[12px] tabular-nums cursor-pointer border",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f07838]",
                    isSelected
                      ? "border-[#f07838]/45 bg-[#261d18] text-[#f49b6a]"
                      : "border-[#ededed]/[0.07] bg-[#232325] text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#2b2b2e]",
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div key="compound-mode" className="cf-panel-swap flex flex-col gap-3">
          <div className="grid grid-cols-4 gap-2">
            {(
              [
                { key: "compoundHours", label: "Часы", max: 999 },
                { key: "compoundMinutes", label: "Минуты", max: 59 },
                { key: "compoundSeconds", label: "Секунды", max: 59 },
                { key: "compoundMillis", label: "Миллисек", max: 999 },
              ] as const
            ).map((field) => (
              <div key={field.key} className="flex flex-col gap-1">
                <label htmlFor={field.key} className="text-[12px] text-[#85858b]">
                  {field.label}
                </label>
                <input
                  id={field.key}
                  type="text"
                  inputMode="numeric"
                  value={String(config[field.key])}
                  onChange={(e) =>
                    onPatch({
                      [field.key]: parseNonNegInt(e.target.value, field.max, 0),
                    })
                  }
                  className="h-10 w-full rounded-lg border border-[#ededed]/[0.1] bg-[#0f0f10] px-2 text-center font-mono text-[15px] font-medium text-[#ededed] tabular-nums focus:border-[#f07838]/60 focus:outline-none transition-colors duration-150"
                />
              </div>
            ))}
          </div>

          <div className="flex h-9 items-center justify-between rounded-lg border border-[#ededed]/[0.06] bg-[#0f0f10] px-3 text-[12.5px]">
            <span className="text-[#85858b]">Итоговый период</span>
            <span className="font-mono text-[#ededed] tabular-nums">
              раз в {formatDurationCompact(effectiveMs)}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
