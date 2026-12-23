"use client"

import { useEffect, useState } from "react"
import dynamic from "next/dynamic"
import { Loader2, MessageCircle, X } from "lucide-react"
import { cn } from "@/lib/utils"

// The chat itself loads when someone opens it, not with every page. Pointing
// at or focusing the button starts the download early.
const loadChat = () => import("@/components/publisher/support-chat")
const SupportChat = dynamic(() => loadChat().then((m) => m.SupportChat), {
  ssr: false,
  loading: () => (
    <div className="grid flex-1 place-items-center text-white/40">
      <Loader2 className="h-6 w-6 animate-spin" aria-label="Loading support chat" />
    </div>
  ),
})

/** Floating chat button on every publisher page. */
export function SupportWidget() {
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)

  useEffect(() => {
    const check = async () => {
      if (document.visibilityState !== "visible") return
      try {
        const r = await fetch("/api/support/conversations", { cache: "no-store" })
        if (r.ok) setUnread(((await r.json()) as { unread: number }).unread)
      } catch {
        /* offline */
      }
    }
    // The first check waits until the page has finished loading.
    const first = setTimeout(check, 2500)
    const t = setInterval(check, 30000)
    return () => {
      clearTimeout(first)
      clearInterval(t)
    }
  }, [])

  useEffect(() => {
    const openIt = () => setOpen(true)
    window.addEventListener("oz:open-support", openIt)
    return () => window.removeEventListener("oz:open-support", openIt)
  }, [])

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-[80] flex flex-col bg-[#07080C] pt-[env(safe-area-inset-top)] lg:inset-auto lg:bottom-24 lg:right-6 lg:h-[620px] lg:max-h-[calc(100dvh-8rem)] lg:w-[390px] lg:overflow-hidden lg:rounded-[24px] lg:border lg:border-white/[0.1] lg:bg-[#0B0C12] lg:pt-0 lg:shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)]">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full text-white/50 hover:bg-white/[0.08] hover:text-white lg:hidden"
            aria-label="Close support"
          >
            <X className="h-4 w-4" />
          </button>
          <SupportChat variant="widget" onUnread={setUnread} />
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onPointerEnter={() => void loadChat().catch(() => undefined)}
        onFocus={() => void loadChat().catch(() => undefined)}
        aria-label={open ? "Close support chat" : "Open support chat"}
        className={cn(
          "fixed bottom-[96px] right-4 z-[81] flex h-14 w-14 items-center justify-center rounded-full text-white shadow-[0_16px_40px_-12px_rgba(124,92,255,0.8)] transition-transform hover:scale-105 lg:bottom-6 lg:right-6",
          "bg-[linear-gradient(135deg,#8C70FF,#5B3DF5)]",
          open && "max-lg:hidden",
        )}
      >
        {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
        {!open && unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FF5C7A] px-1 text-[11px] font-bold ring-2 ring-[#07080C]">{unread}</span>
        )}
      </button>
    </>
  )
}
