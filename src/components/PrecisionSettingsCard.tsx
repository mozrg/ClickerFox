import { SlidersHorizontal } from "lucide-react";
import type { ClickerConfig } from "@/lib/types";

interface PrecisionSettingsCardProps {
  config: ClickerConfig;
  onPatch: (patch: Partial<ClickerConfig>) => void;
}

function parseNonNegInt(raw: string, max: number, min = 0): number {
  const cleaned = raw.replace(/[^0-9]/g, "");
  if (!cleaned) return min;
  const num = Number.parseInt(cleaned, 10);
  if (Number.isNaN(num)) return min;
  return Math.max(min, Math.min(max, num));
}

export function PrecisionSettingsCard({
  config,
  onPatch,
}: PrecisionSettingsCardProps) {
  const rows = [
    {
      id: "repeat-limit",
      label: "Лимит повторов",
      hint: "0 — без ограничений",
      value: config.repeatLimit,
      onChange: (val: number) => onPatch({ repeatLimit: val }),
      min: 0,
      max: 10_000_000,
    },
    {
      id: "jitter-ms",
      label: "Случайный разброс",
      hint: "± миллисекунд к паузе",
      value: config.jitterMs,
      onChange: (val: number) => onPatch({ jitterMs: val }),
      min: 0,
      max: 60_000,
    },
    {
      id: "start-delay",
      label: "Пауза перед стартом",
      hint: "секунд с кнопки UI",
      value: config.startDelaySec,
      onChange: (val: number) => onPatch({ startDelaySec: val }),
      min: 0,
      max: 30,
    },
    {
      id: "hold-duration",
      label: "Длительность удержания",
      hint: "миллисекунд для «Удержание»",
      value: config.holdDurationMs,
      onChange: (val: number) => onPatch({ holdDurationMs: val }),
      min: 10,
      max: 60_000,
    },
  ];

  return (
    <section
      aria-labelledby="precision-heading"
      className="cf-card flex flex-col gap-2.5 rounded-xl p-3.5"
    >
      <div className="flex items-center gap-2">
        <SlidersHorizontal className="h-4 w-4 text-[#85858b]" strokeWidth={1.5} />
        <h2
          id="precision-heading"
          className="text-[13.5px] font-medium text-[#ededed]"
        >
          Точность и ограничения
        </h2>
      </div>

      <div className="flex flex-col divide-y divide-[#ededed]/[0.07]">
        {rows.map((row) => (
          <div
            key={row.id}
            className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
          >
            <div className="flex flex-col min-w-0">
              <label
                htmlFor={row.id}
                className="text-[13px] font-medium text-[#ededed] leading-snug"
              >
                {row.label}
              </label>
              <span className="text-[11.5px] text-[#85858b] leading-snug">
                {row.hint}
              </span>
            </div>

            <input
              id={row.id}
              type="text"
              inputMode="numeric"
              value={String(row.value)}
              onChange={(e) =>
                row.onChange(parseNonNegInt(e.target.value, row.max, row.min))
              }
              className="h-8 w-24 shrink-0 rounded-lg border border-[#ededed]/[0.1] bg-[#0f0f10] px-2.5 text-right font-mono text-[13px] font-medium text-[#ededed] tabular-nums focus:border-[#f07838]/60 focus:outline-none transition-colors duration-150"
            />
          </div>
        ))}
      </div>
    </section>
  );
}
