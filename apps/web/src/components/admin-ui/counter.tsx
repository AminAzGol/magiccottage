"use client"

import { useState } from "react"
import { cn } from "cn"
import { MinusIcon, PlusIcon } from "lucide-react"

function Counter({
  className,
  value,
  defaultValue = 1,
  min = 0,
  max,
  onChange,
  label = "تعداد",
}: {
  className?: string
  value?: number
  defaultValue?: number
  min?: number
  max?: number
  onChange?: (value: number) => void
  label?: string
}) {
  const [uncontrolled, setUncontrolled] = useState(defaultValue)
  const count = value ?? uncontrolled

  function setCount(next: number) {
    const clamped = Math.min(max ?? next, Math.max(min, next))
    if (value === undefined) setUncontrolled(clamped)
    onChange?.(clamped)
  }

  return (
    <div
      dir="ltr"
      className={cn("inline-flex items-center justify-center gap-2 text-sm font-semibold text-foreground", className)}
      role="group"
      aria-label={label}
    >
      <button
        type="button"
        disabled={count <= min}
        onClick={() => setCount(count - 1)}
        aria-label="کاهش"
        className="inline-flex size-6 items-center justify-center rounded-lg bg-muted text-foreground disabled:opacity-40"
      >
        <MinusIcon className="size-3" />
      </button>
      <span className="min-w-6 text-center tabular-nums leading-5" aria-live="polite">
        {count}
      </span>
      <button
        type="button"
        disabled={max !== undefined && count >= max}
        onClick={() => setCount(count + 1)}
        aria-label="افزایش"
        className="inline-flex size-6 items-center justify-center rounded-lg bg-muted text-foreground disabled:opacity-40"
      >
        <PlusIcon className="size-3" />
      </button>
    </div>
  )
}

export { Counter }
