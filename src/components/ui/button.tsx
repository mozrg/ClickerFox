import * as React from "react";
import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "accent" | "danger" | "secondary" | "ghost";
type ButtonSize = "xs" | "sm" | "md" | "lg" | "icon";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-[#ededed] text-[#141415] hover:bg-[#ffffff] active:scale-[0.97] border border-transparent",
  accent:
    "bg-[#f07838] text-[#141210] hover:bg-[#f4874d] active:scale-[0.97] border border-transparent",
  danger:
    "bg-[#c9363b] text-[#ffffff] hover:bg-[#d74045] active:scale-[0.97] border border-transparent",
  secondary:
    "bg-[#232325] text-[#ededed] hover:bg-[#2b2b2e] active:scale-[0.97] border border-[#ededed]/[0.09] cf-top-highlight",
  ghost:
    "bg-transparent text-[#a1a1a6] hover:bg-[#232325] hover:text-[#ededed] active:scale-[0.96] border border-transparent",
};

const sizeClasses: Record<ButtonSize, string> = {
  xs: "h-7 px-2.5 text-[12px] rounded-[7px] gap-1.5",
  sm: "h-8 px-3 text-[12.5px] rounded-lg gap-1.5",
  md: "h-9 px-3.5 text-[13px] rounded-[9px] gap-2",
  lg: "h-10 px-4 text-[13.5px] rounded-[9px] gap-2",
  icon: "h-7 w-7 p-0 rounded-md justify-center",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "secondary", size = "md", type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "inline-flex items-center justify-center font-medium cursor-pointer select-none whitespace-nowrap",
          "transition-[background-color,color,border-color,transform,opacity] duration-160 ease-[cubic-bezier(0.22,1,0.36,1)]",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f07838] focus-visible:ring-offset-1 focus-visible:ring-offset-[#141415]",
          "disabled:pointer-events-none disabled:opacity-45",
          variantClasses[variant],
          sizeClasses[size],
          className,
        )}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";
