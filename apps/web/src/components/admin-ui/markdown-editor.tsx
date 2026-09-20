"use client"

import { useRef } from "react"
import { cn } from "cn"

import { Label } from "@/components/admin-ui/label"
import { Textarea } from "@/components/admin-ui/textarea"

function wrapSelection(
  value: string,
  start: number,
  end: number,
  before: string,
  after = before
) {
  return {
    next: `${value.slice(0, start)}${before}${value.slice(start, end) || "متن"}${after}${value.slice(end)}`,
    caret: start + before.length + (end - start || 3) + after.length,
  }
}

const TOOLS = [
  { label: "B", title: "ضخیم", before: "**", after: "**" },
  { label: "I", title: "ایتالیک", before: "*", after: "*" },
  { label: "U", title: "زیرخط", before: "<u>", after: "</u>" },
  { label: "H1", title: "عنوان ۱", before: "# ", after: "" },
  { label: "H2", title: "عنوان ۲", before: "## ", after: "" },
  { label: "≡", title: "فهرست", before: "- ", after: "" },
  { label: "•", title: "نقطه‌ای", before: "* ", after: "" },
  { label: "⇥", title: "پیوند", before: "[", after: "](url)" },
] as const

function MarkdownEditor({
  id = "markdown-editor",
  label = "توضیحات",
  required,
  value,
  onChange,
  maxLength = 2000,
  className,
}: {
  id?: string
  label?: string
  required?: boolean
  value: string
  onChange: (value: string) => void
  maxLength?: number
  className?: string
}) {
  const area = useRef<HTMLTextAreaElement>(null)

  function apply(before: string, after: string) {
    const el = area.current
    const start = el?.selectionStart ?? value.length
    const end = el?.selectionEnd ?? value.length
    const { next, caret } = wrapSelection(value, start, end, before, after)
    onChange(next.slice(0, maxLength))
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(caret, caret)
    })
  }

  return (
    <div className={cn("grid gap-1", className)}>
      <Label htmlFor={id} className="justify-start text-xs font-medium leading-4 text-muted-foreground">
        {label}
        {required ? <span className="text-destructive">*</span> : null}
      </Label>
      <div className="overflow-hidden rounded-xl border border-border bg-background">
        <div
          dir="ltr"
          className="flex flex-wrap items-center gap-1 border-b border-muted bg-muted px-2 py-1.5"
        >
          {TOOLS.map((tool) => (
            <button
              key={tool.title}
              type="button"
              title={tool.title}
              aria-label={tool.title}
              className="rounded px-1.5 py-0.5 text-xs font-medium leading-4 text-muted-foreground hover:bg-background"
              onClick={() => apply(tool.before, tool.after)}
            >
              {tool.label}
            </button>
          ))}
        </div>
        <Textarea
          ref={area}
          id={id}
          dir="rtl"
          value={value}
          maxLength={maxLength}
          onChange={(event) => onChange(event.target.value)}
          className="min-h-80 field-sizing-fixed rounded-none border-0 px-3 py-2.5 leading-5 focus-visible:ring-0"
        />
        <p className="px-3 py-2 text-start text-[10px] leading-[15px] text-[#90a1b9]">
          {value.length}/{maxLength}
        </p>
      </div>
    </div>
  )
}

export { MarkdownEditor }
