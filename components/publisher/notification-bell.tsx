"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { AlertTriangle, Bell, BellRing, CircleDollarSign, FileText, Megaphone, MessageCircle, Sparkles, Wallet, XCircle } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { OfferIcon } from "@/components/home/offer-icon"
import type { Notice } from "@/lib/panel/notifications"
import { cn } from "@/lib/utils"

const ICONS = {
  conversion: CircleDollarSign,
  rejected: XCircle,
  reversed: XCircle,
  payout: Wallet,
  offer: Sparkles,
  postback: AlertTriangle,
  support: MessageCircle,
  announcement: Megaphone,
  invoice: FileText,
} as const

const TONES = {
  good: "bg-oz-good/15 text-oz-good",
  warn: "bg-oz-warn/15 text-oz-warn",
  bad: "bg-oz-bad/15 text-oz-bad",
  brand: "bg-pz/18 text-pz-soft",
} as const

function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return "just now"
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`
  const d = Math.floor(s / 86_400)
  return d === 1 ? "yesterday" : `${d} days ago`
}

/**
 * The bell in the top bar: conversions, payouts, new offers and postback
 * problems. Refreshes every minute and whenever the live stats change;
 * opening it marks everything as read.
 */
export function NotificationBell() {
  const [items, setItems] = useState<Notice[]>([])
  const [unread, setUnread] = useState(0)
  const [seenAt, setSeenAt] = useState<string | null>(null)
  const [highlightAfter, setHighlightAfter] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const lastLoad = useRef(0)

  const load = useCallback(async () => {
    lastLoad.current = Date.now()
    try {
      const res = await fetch("/api/publisher/notifications", { cache: "no-store" })
      if (!res.ok) return
      const data = (await res.json()) as { items: Notice[]; unread: number; seenAt: string }
      setItems(data.items)
      setUnread(data.unread)
      setSeenAt(data.seenAt)
    } catch {
      /* signed out or offline: keep what we have */
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => {
    void load()
    const tick = window.setInterval(() => {
      if (document.visibilityState === "visible") void load()
    }, 60_000)
    // A new conversion moves the live stats: refresh the bell soon after.
    const onStats = () => {
      if (Date.now() - lastLoad.current > 15_000) void load()
    }
    window.addEventListener("statsUpdated", onStats)
    return () => {
      window.clearInterval(tick)
      window.removeEventListener("statsUpdated", onStats)
    }
  }, [load])

  const onOpenChange = (next: boolean) => {
    setOpen(next)
    if (next && unread > 0) {
      // Keep the new ones marked while the list is open, then clear the badge.
      setHighlightAfter(seenAt)
      setUnread(0)
      void fetch("/api/publisher/notifications", { method: "POST" })
        .then((r) => (r.ok ? (r.json() as Promise<{ seenAt: string }>) : null))
        .then((r) => r && setSeenAt(r.seenAt))
        .catch(() => undefined)
    }
    if (!next) setHighlightAfter(null)
  }

  const Icon = unread > 0 ? BellRing : Bell
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={unread > 0 ? `Notifications, ${unread} new` : "Notifications"}
          className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-oz-ink/[0.08] bg-oz-ink/[0.04] text-oz-body transition-colors hover:border-oz-ink/[0.16] hover:text-oz-ink data-[state=open]:border-oz-ink/[0.16] data-[state=open]:text-oz-ink"
        >
          <Icon key={unread > 0 ? "ring" : "still"} className={cn("h-[17px] w-[17px]", unread > 0 && "pz-ring text-oz-ink")} />
          {unread > 0 && (
            <span className="pz-pop absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#D93036] px-1 text-[11px] font-bold leading-none text-white ring-2 ring-oz-canvas">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={10}
        className="w-[min(380px,calc(100vw-24px))] overflow-hidden rounded-[22px] border border-oz-ink/10 bg-oz-surface/95 p-0 text-oz-ink shadow-[0_30px_80px_-24px_rgb(var(--pz-shade)/calc(var(--pz-k)*0.95))] backdrop-blur-xl"
      >
        <div className="flex items-center justify-between border-b border-oz-ink/[0.07] px-4 py-3">
          <p className="text-[15.5px] font-semibold">Notifications</p>
          <span className="text-[13px] text-oz-faint">Last 14 days</span>
        </div>
        {!loaded ? (
          <div className="space-y-3 p-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-11 animate-pulse rounded-xl bg-oz-ink/[0.04]" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-oz-ink/[0.05] text-oz-faint">
              <Bell className="h-5 w-5" />
            </span>
            <p className="mt-3 text-[15.5px] font-medium">You&apos;re all caught up</p>
            <p className="mt-1 text-[14px] text-oz-faint">Conversions, payouts and new offers show up here.</p>
          </div>
        ) : (
          <ul className="max-h-[min(460px,70vh)] divide-y divide-oz-ink/[0.05] overflow-y-auto overscroll-contain">
            {items.map((n) => {
              const KindIcon = ICONS[n.kind]
              const fresh = highlightAfter !== null && n.at > highlightAfter
              return (
                <li key={n.id}>
                  <Link
                    href={n.href}
                    onClick={() => onOpenChange(false)}
                    className={cn("flex items-start gap-3 px-4 py-3 transition-colors hover:bg-oz-ink/[0.04]", fresh && "bg-pz/[0.07]")}
                  >
                    {n.image && (n.kind === "offer" || n.kind === "conversion") ? (
                      <span className="relative shrink-0">
                        <OfferIcon src={n.image} name={n.text} className="h-9 w-9 rounded-[10px] text-[13px] ring-1 ring-oz-ink/10" />
                        <span className={cn("absolute -bottom-1 -right-1 flex h-[18px] w-[18px] items-center justify-center rounded-full ring-2 ring-oz-surface", TONES[n.tone])}>
                          <KindIcon className="h-3 w-3" />
                        </span>
                      </span>
                    ) : (
                      <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", TONES[n.tone])}>
                        <KindIcon className="h-[17px] w-[17px]" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[14.5px] font-medium text-oz-ink">{n.title}</span>
                        <span className="shrink-0 text-[12.5px] text-oz-faint">{ago(n.at)}</span>
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-[13.5px] leading-snug text-oz-muted">{n.text}</span>
                    </span>
                    {fresh && <span aria-label="New" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-pz" />}
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  )
}
