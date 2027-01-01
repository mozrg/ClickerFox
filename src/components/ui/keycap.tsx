import * as React from "react";
import { cn } from "@/lib/utils";

type KeycapVariant = "default" | "accent" | "on-light" | "on-danger";

interface KeycapProps extends React.HTMLAttributes<HTMLElement> {
  accent?: boolean;
  variant?: KeycapVariant;
  size?: "sm" | "md" | "lg";
}

const sizeMap = {
  sm: "h-6 min-w-6 px-1.5 text-[11px] rounded-[5px]",
  md: "h-7 min-w-7 px-2 text-[12px] rounded-[6px]",
  lg: "h-10 min-w-12 px-3.5 text-[14px] rounded-[8px]",
};

export function Keycap({
  children,
  accent = false,
  variant,
  size = "md",
  className,
  ...props
}: KeycapProps) {
  const resolved: KeycapVariant = variant ?? (accent ? "accent" : "default");

  return (
    <kbd
      className={cn(
        "inline-flex items-center justify-center font-mono font-medium leading-none tracking-normal select-none",
        resolved === "default" && "cf-keycap text-[#ededed]",
        resolved === "accent" && "cf-keycap cf-keycap-accent",
        resolved === "on-light" && "cf-keycap-on-light",
        resolved === "on-danger" && "cf-keycap-on-danger",
        sizeMap[size],
        className,
      )}
      {...props}
    >
      {children}
    </kbd>
  );
}
