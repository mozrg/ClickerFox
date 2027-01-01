import type { ClickAction, ClickerConfig, IntervalUnit, MouseButton } from "./types";

export const UNIT_MS: Record<IntervalUnit, number> = {
  milliseconds: 1,
  seconds: 1_000,
  minutes: 60_000,
  hours: 3_600_000,
};

export const UNIT_SHORT_LABEL: Record<IntervalUnit, string> = {
  milliseconds: "мс",
  seconds: "сек",
  minutes: "мин",
  hours: "ч",
};

export const UNIT_FULL_LABEL: Record<IntervalUnit, string> = {
  milliseconds: "Миллисекунды",
  seconds: "Секунды",
  minutes: "Минуты",
  hours: "Часы",
};

export const MOUSE_BUTTON_LABEL: Record<MouseButton, string> = {
  left: "Левая (ЛКМ)",
  right: "Правая (ПКМ)",
  middle: "Средняя (СКМ)",
  x1: "Боковая 1 (X1)",
  x2: "Боковая 2 (X2)",
};

export const MOUSE_BUTTON_SHORT: Record<MouseButton, string> = {
  left: "ЛКМ",
  right: "ПКМ",
  middle: "СКМ",
  x1: "X1",
  x2: "X2",
};

export const ACTION_LABEL: Record<ClickAction, string> = {
  single: "Одинарный",
  double: "Двойной",
  hold: "Удержание",
};

export function computeEffectiveIntervalMs(cfg: ClickerConfig): number {
  if (cfg.useCompoundInterval) {
    const total =
      cfg.compoundHours * 3_600_000 +
      cfg.compoundMinutes * 60_000 +
      cfg.compoundSeconds * 1_000 +
      cfg.compoundMillis;
    return Math.max(1, total);
  }
  return Math.max(1, cfg.intervalValue * UNIT_MS[cfg.intervalUnit]);
}

export function formatDurationCompact(ms: number): string {
  const safe = Math.max(1, Math.round(ms));
  if (safe < 1_000) return `${safe} мс`;

  const hours = Math.floor(safe / 3_600_000);
  const mins = Math.floor((safe % 3_600_000) / 60_000);
  const secs = Math.floor((safe % 60_000) / 1_000);
  const remMs = safe % 1_000;

  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} ч`);
  if (mins > 0) parts.push(`${mins} мин`);
  if (secs > 0) parts.push(`${secs} сек`);
  if (remMs > 0 && hours === 0) parts.push(`${remMs} мс`);
  return parts.join(" ");
}

export function formatCadenceRate(ms: number): string {
  const safe = Math.max(1, ms);
  const cps = 1_000 / safe;
  if (cps >= 10) return `${Math.round(cps)} клик/с`;
  if (cps >= 1) return `${cps.toFixed(1)} клик/с`;
  const cpm = 60_000 / safe;
  if (cpm >= 1) return `${cpm >= 10 ? Math.round(cpm) : cpm.toFixed(1)} клик/мин`;
  const cph = 3_600_000 / safe;
  return `${cph >= 10 ? Math.round(cph) : cph.toFixed(1)} клик/ч`;
}

export function formatCount(value: number): string {
  return value.toLocaleString("ru-RU");
}

export function formatTargetSummary(cfg: ClickerConfig): string {
  if (cfg.mode === "mouse") {
    return MOUSE_BUTTON_SHORT[cfg.mouseButton];
  }
  return cfg.keyboardKey.label;
}
