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

export function QuickSearch({ compact = false, wide = false }: { compact?: boolean; wide?: boolean }) {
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
  const openSearch = () => {
    setUsed(true)
    setOpen(true)
  }

  return (
    <>
      {wide ? (
        <button
          type="button"
          onClick={openSearch}
          onPointerEnter={prefetch}
          onFocus={prefetch}
          className="flex h-11 w-full max-w-[520px] items-center gap-2.5 rounded-[10px] border border-white/10 bg-[#0C0C12] px-3.5 text-left text-[14px] text-[#A3A1B5] transition-colors hover:border-white/20 hover:text-[#CFCDE0]"
        >
          <Search aria-hidden="true" className="size-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate">Search offers, walls, conversions, or jump to a page</span>
          <kbd className="shrink-0 rounded-md border border-white/[0.14] px-1.5 py-0.5 font-sans text-[12px] text-[#A3A1B5]">{mac ? "⌘K" : "Ctrl K"}</kbd>
        </button>
      ) : (
        <button
          type="button"
          onClick={openSearch}
          onPointerEnter={prefetch}
          onFocus={prefetch}
          aria-label="Search"
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-white/10 bg-[#0C0C12] text-[#CFCDE0] transition-colors hover:border-white/20 hover:text-white",
            compact && "w-10",
          )}
        >
          <Search aria-hidden="true" className="size-[18px]" />
        </button>
      )}

      {used && <QuickSearchDialog open={open} onOpenChange={setOpen} mac={mac} />}
    </>
  )
}
