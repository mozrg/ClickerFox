import { cn } from "@/lib/utils";

interface FoxMarkProps {
  className?: string;
  active?: boolean;
}

/** Flat geometric ClickerFox emblem — no gradients, no glow. */
export function FoxMark({ className, active = false }: FoxMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("h-5 w-5 shrink-0", className)}
    >
      {/* Outer ears */}
      <polygon
        points="6,6 12.5,12 7,17"
        fill={active ? "#f07838" : "#d96b30"}
      />
      <polygon
        points="26,6 19.5,12 25,17"
        fill={active ? "#f07838" : "#d96b30"}
      />
      {/* Crown and cheeks */}
      <polygon
        points="12.5,12 19.5,12 16,19"
        fill={active ? "#f4884c" : "#f07838"}
      />
      <polygon
        points="7,17 12.5,12 16,19 10.5,22.5"
        fill={active ? "#f07838" : "#e37033"}
      />
      <polygon
        points="25,17 19.5,12 16,19 21.5,22.5"
        fill={active ? "#c95822" : "#bc5423"}
      />
      {/* Chin */}
      <polygon points="10.5,22.5 16,19 16,26.5" fill="#ededed" />
      <polygon points="21.5,22.5 16,19 16,26.5" fill="#cfcfd4" />
      {/* Nose */}
      <polygon points="14.5,24 16,23 17.5,24 16,26.5" fill="#141415" />
    </svg>
  );
}
