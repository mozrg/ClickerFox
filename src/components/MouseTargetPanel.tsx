import { SegmentedControl } from "./ui/segmented-control";
import { MOUSE_BUTTON_SHORT } from "@/lib/format";
import type { ClickAction, ClickerConfig, MouseButton } from "@/lib/types";

interface MouseTargetPanelProps {
  config: ClickerConfig;
  onPatch: (patch: Partial<ClickerConfig>) => void;
}

const MOUSE_OPTIONS: Array<{ value: MouseButton; label: string }> = [
  { value: "left", label: MOUSE_BUTTON_SHORT.left },
  { value: "right", label: MOUSE_BUTTON_SHORT.right },
  { value: "middle", label: MOUSE_BUTTON_SHORT.middle },
  { value: "x1", label: MOUSE_BUTTON_SHORT.x1 },
  { value: "x2", label: MOUSE_BUTTON_SHORT.x2 },
];

const ACTION_OPTIONS: Array<{ value: ClickAction; label: string }> = [
  { value: "single", label: "Одинарный" },
  { value: "double", label: "Двойной" },
  { value: "hold", label: "Удержание" },
];

export function MouseTargetPanel({ config, onPatch }: MouseTargetPanelProps) {
  return (
    <div className="cf-panel-swap flex flex-col gap-3">
      {/* Full-size sliding mouse button selector */}
      <SegmentedControl
        ariaLabel="Выбор кнопки мыши"
        accent
        fullWidth
        size="md"
        options={MOUSE_OPTIONS}
        value={config.mouseButton}
        onChange={(mouseButton) => onPatch({ mouseButton })}
        className="font-mono"
      />

      {/* Full-word click action selector */}
      <SegmentedControl
        ariaLabel="Тип клика мыши"
        fullWidth
        size="md"
        options={ACTION_OPTIONS}
        value={config.mouseAction}
        onChange={(mouseAction) => onPatch({ mouseAction })}
      />
    </div>
  );
}
