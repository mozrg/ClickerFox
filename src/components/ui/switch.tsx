import * as React from "react";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cn } from "@/lib/utils";

export const Switch = React.forwardRef<
  React.ComponentRef<typeof SwitchPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitive.Root
    ref={ref}
    className={cn(
      "peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-[#ededed]/[0.1] p-0.5",
      "bg-[#232325] data-[state=checked]:bg-[#f07838] data-[state=checked]:border-[#f07838]",
      "transition-[background-color,border-color,transform] duration-180 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f07838] focus-visible:ring-offset-2 focus-visible:ring-offset-[#19191b]",
      "disabled:cursor-not-allowed disabled:opacity-45",
      className,
    )}
    {...props}
  >
    <SwitchPrimitive.Thumb
      className={cn(
        "pointer-events-none block h-3.5 w-3.5 rounded-full bg-[#ededed] data-[state=checked]:bg-[#141210]",
        "transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
        "translate-x-0 data-[state=checked]:translate-x-4",
      )}
    />
  </SwitchPrimitive.Root>
));
Switch.displayName = "Switch";
