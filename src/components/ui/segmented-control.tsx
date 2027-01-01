import * as React from "react";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface SegmentedOption<T extends string> {
  value: T;
  label: React.ReactNode;
  ariaLabel?: string;
}

interface SegmentedControlProps<T extends string> {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  accent?: boolean;
  size?: "xs" | "sm" | "md" | "lg";
  fullWidth?: boolean;
  className?: string;
}

const heightBySize = {
  xs: "h-6 text-[11.5px]",
  sm: "h-7 text-[12px]",
  md: "h-8 text-[13px]",
  lg: "h-9 text-[13px]",
};

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  accent = false,
  size = "sm",
  fullWidth = false,
  className,
}: SegmentedControlProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Map<T, HTMLButtonElement>>(new Map());
  const [thumb, setThumb] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const measure = useCallback(() => {
    const activeEl = itemRefs.current.get(value);
    if (!activeEl) return;
    setThumb({
      left: activeEl.offsetLeft,
      width: activeEl.offsetWidth,
      ready: true,
    });
  }, [value]);

  useLayoutEffect(() => {
    measure();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(container);
    return () => ro.disconnect();
  }, [measure, options.length]);

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "relative inline-grid items-center rounded-lg border border-[#ededed]/[0.07] bg-[#0f0f10] p-0.5 select-none",
        fullWidth && "grid w-full",
        className,
      )}
      style={{
        gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
      }}
    >
      {/* Smooth sliding indicator thumb */}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute top-0.5 bottom-0.5 left-0 rounded-[6px]",
          "transition-[transform,width,opacity,background-color,border-color] duration-220 ease-[cubic-bezier(0.22,1,0.36,1)]",
          accent
            ? "bg-[#261d18] border border-[#f07838]/40"
            : "bg-[#232325] border border-[#ededed]/[0.09] cf-top-highlight",
        )}
        style={{
          width: thumb.width,
          transform: `translate3d(${thumb.left}px, 0, 0)`,
          opacity: thumb.ready ? 1 : 0,
        }}
      />

      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              if (el) itemRefs.current.set(opt.value, el);
              else itemRefs.current.delete(opt.value);
            }}
            type="button"
            aria-pressed={selected}
            aria-label={opt.ariaLabel}
            onClick={() => onChange(opt.value)}
            className={cn(
              "relative z-10 inline-flex items-center justify-center gap-1.5 rounded-[6px] px-2 font-medium cursor-pointer whitespace-nowrap",
              "transition-[color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96]",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f07838]",
              heightBySize[size],
              selected
                ? accent
                  ? "text-[#f49b6a]"
                  : "text-[#ededed]"
                : "text-[#85858b] hover:text-[#d0d0d5]",
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
