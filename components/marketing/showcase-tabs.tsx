"use client"

import { useState, type ReactNode } from "react"
import { cn } from "@/lib/utils"

/** A row of tabs that swaps a product preview panel. */
export function ShowcaseTabs({ tabs }: { tabs: { id: string; label: string; title: string; text: string; panel: ReactNode }[] }) {
  const [active, setActive] = useState(tabs[0]?.id)
  const current = tabs.find((t) => t.id === active) ?? tabs[0]
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:gap-14">
      <div>
        <div role="tablist" aria-label="Product preview" className="flex flex-col gap-2">
          {tabs.map((t) => {
            const on = t.id === current?.id
            return (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={on}
                onClick={() => setActive(t.id)}
                className={cn(
                  "rounded-2xl border p-5 text-left transition-colors",
                  on ? "border-oz-brand-line bg-oz-surface shadow-[0_12px_32px_-20px_rgba(15,18,34,0.3)]" : "border-transparent hover:bg-oz-surface/60",
                )}
              >
                <span className={cn("text-[13px] font-semibold uppercase tracking-[0.12em]", on ? "text-oz-brand-text" : "text-oz-faint")}>{t.label}</span>
                <span className="mt-1.5 block text-[18px] font-semibold tracking-[-0.02em] text-oz-ink">{t.title}</span>
                <span className={cn("mt-1 block text-[15px] leading-relaxed text-oz-muted", !on && "hidden sm:block")}>{t.text}</span>
              </button>
            )
          })}
        </div>
      </div>
      <div role="tabpanel" className="mist-panel flex min-h-[380px] items-center justify-center rounded-[24px] border border-oz-line p-6 sm:p-10">
        {current?.panel}
      </div>
    </div>
  )
}
