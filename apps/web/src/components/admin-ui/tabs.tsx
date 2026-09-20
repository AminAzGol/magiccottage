"use client"

import type { ComponentProps } from "react"
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

function Tabs({
  className,
  orientation = "horizontal",
  ...props
}: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      className={cn(
        "group/tabs flex gap-2 data-horizontal:flex-col",
        className
      )}
      {...props}
    />
  )
}

const tabsListVariants = cva(
  "group/tabs-list inline-flex w-fit items-center text-muted-foreground group-data-vertical/tabs:h-fit group-data-vertical/tabs:flex-col",
  {
    variants: {
      variant: {
        status: "h-auto flex-wrap gap-1 bg-transparent p-0",
        period: "h-auto gap-1 bg-transparent p-0",
        muted:
          "h-8 justify-center rounded-lg bg-muted p-[3px] group-data-vertical/tabs:h-fit",
      },
    },
    defaultVariants: {
      variant: "status",
    },
  }
)

function TabsList({
  className,
  variant = "status",
  ...props
}: TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  )
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "group/tabs-trigger relative inline-flex items-center justify-center gap-1.5 whitespace-nowrap font-medium transition-all outline-none select-none",
        "hover:text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        "group-data-[variant=status]/tabs-list:rounded-xl group-data-[variant=status]/tabs-list:px-4 group-data-[variant=status]/tabs-list:py-2 group-data-[variant=status]/tabs-list:text-sm group-data-[variant=status]/tabs-list:leading-5 group-data-[variant=status]/tabs-list:text-muted-foreground group-data-[variant=status]/tabs-list:data-active:bg-primary group-data-[variant=status]/tabs-list:data-active:text-primary-foreground group-data-[variant=status]/tabs-list:data-active:shadow-[0px_1px_1.5px_rgba(0,0,0,0.1)]",
        "group-data-[variant=period]/tabs-list:rounded-lg group-data-[variant=period]/tabs-list:px-3 group-data-[variant=period]/tabs-list:py-1.5 group-data-[variant=period]/tabs-list:text-xs group-data-[variant=period]/tabs-list:leading-4 group-data-[variant=period]/tabs-list:text-muted-foreground group-data-[variant=period]/tabs-list:data-active:bg-[#2b7fff] group-data-[variant=period]/tabs-list:data-active:text-primary-foreground group-data-[variant=period]/tabs-list:data-active:shadow-[0px_1px_1.5px_rgba(0,0,0,0.1)]",
        "group-data-[variant=muted]/tabs-list:h-[calc(100%-1px)] group-data-[variant=muted]/tabs-list:flex-1 group-data-[variant=muted]/tabs-list:rounded-md group-data-[variant=muted]/tabs-list:px-1.5 group-data-[variant=muted]/tabs-list:py-0.5 group-data-[variant=muted]/tabs-list:text-sm group-data-[variant=muted]/tabs-list:text-foreground/60 group-data-[variant=muted]/tabs-list:data-active:bg-background group-data-[variant=muted]/tabs-list:data-active:text-foreground group-data-[variant=muted]/tabs-list:data-active:shadow-sm",
        className
      )}
      {...props}
    />
  )
}

function TabsCount({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="tabs-count"
      className={cn(
        "inline-flex min-w-5 items-center justify-center rounded-lg bg-slate-100 px-1.5 py-0.5 text-xs font-bold leading-4 text-muted-foreground group-data-active/tabs-trigger:bg-[#51a2ff] group-data-active/tabs-trigger:text-primary-foreground",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn("flex-1 text-sm outline-none", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsCount, TabsContent, tabsListVariants }
