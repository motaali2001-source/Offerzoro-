"use client"

import { useEffect, useState } from "react"
import dynamic from "next/dynamic"
import { Search } from "lucide-react"
import { cn } from "@/lib/utils"

// The search window, and the command-menu library behind it, load the first
// time someone opens search instead of with every page. Pointing at or
// focusing the button starts the download early.
const loadDialog = () => import("@/components/publisher/quick-search-dialog")
const QuickSearchDialog = dynamic(() => loadDialog().then((m) => m.QuickSearchDialog), { ssr: false })

export function QuickSearch({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false)
  const [used, setUsed] = useState(false)
  const [mac, setMac] = useState(false)

  useEffect(() => {
    setMac(/mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent))
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setUsed(true)
        setOpen((v) => !v)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const prefetch = () => void loadDialog().catch(() => undefined)

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setUsed(true)
          setOpen(true)
        }}
        onPointerEnter={prefetch}
        onFocus={prefetch}
        aria-label="Search"
        className={cn(
          "flex h-9 shrink-0 items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.04] text-white/55 transition-colors hover:border-white/[0.16] hover:text-white",
          compact ? "w-9 justify-center" : "w-9 justify-center xl:w-auto xl:justify-start xl:pl-3 xl:pr-2",
        )}
      >
        <Search className="h-[16px] w-[16px]" />
        {!compact && (
          <span className="hidden items-center gap-6 text-[13px] xl:flex">
            Search
            <kbd className="rounded-md border border-white/10 bg-white/[0.05] px-1.5 py-0.5 font-sans text-[11px] text-white/45">{mac ? "⌘K" : "Ctrl K"}</kbd>
          </span>
        )}
      </button>

      {used && <QuickSearchDialog open={open} onOpenChange={setOpen} mac={mac} />}
    </>
  )
}
