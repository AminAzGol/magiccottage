"use client"

import { Radio as RadioPrimitive } from "@base-ui/react/radio"
import { cn } from "cn"

function RadioOption({
  className,
  children,
  variant = "row",
  ...props
}: RadioPrimitive.Root.Props & {
  variant?: "row" | "inline" | "plain" | "error"
}) {
  return (
    <RadioPrimitive.Root
      data-slot="radio-option"
      data-variant={variant}
      className={cn(
        "group/radio-option flex cursor-pointer items-center gap-2 text-sm font-medium leading-5 outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
        variant === "row" &&
          "justify-between rounded-xl border border-border bg-background px-3 py-2 text-muted-foreground data-checked:border-[#8ec5ff] data-checked:bg-secondary data-checked:text-primary",
        variant === "inline" &&
          "w-fit justify-end rounded-full border border-[#51a2ff] bg-secondary px-3 py-1.5 text-xs leading-4 text-primary",
        variant === "plain" &&
          "w-fit justify-end gap-1 text-xs leading-4 text-muted-foreground data-checked:text-primary",
        variant === "error" &&
          "justify-between rounded-xl border border-destructive bg-destructive/5 px-3 py-2 text-destructive",
        className
      )}
      {...props}
    >
      <span className="min-w-0 text-start">{children}</span>
      <span
        className={cn(
          "relative flex aspect-square shrink-0 items-center justify-center rounded-full border-2 border-input",
          variant === "inline" || variant === "plain" ? "size-3" : "size-4",
          "in-data-checked:border-primary",
          variant === "error" && "border-destructive in-data-checked:border-destructive"
        )}
      >
        <RadioPrimitive.Indicator className="flex items-center justify-center">
          <span
            className={cn(
              "rounded-full bg-primary",
              variant === "inline" || variant === "plain" ? "size-1.5" : "size-2",
              variant === "error" && "bg-destructive"
            )}
          />
        </RadioPrimitive.Indicator>
      </span>
    </RadioPrimitive.Root>
  )
}

export { RadioOption }
