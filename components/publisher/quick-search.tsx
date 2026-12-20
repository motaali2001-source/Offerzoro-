"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Command as Cmdk } from "cmdk"
import { toast } from "sonner"
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Gift,
  House,
  LayoutGrid,
  LifeBuoy,
  Link2,
  ListChecks,
  Loader2,
  Plus,
  Search,
  Target,
  UserRound,
  Wallet,
  ShieldCheck,
  Undo2,
  Trophy,
  Users,
  Webhook,
  Zap,
} from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { OfferIcon } from "@/components/home/offer-icon"
import { StatusChip } from "@/components/publisher/studio"
import { GOAL_EVENT } from "@/lib/panel/events"
import type { SearchResults } from "@/lib/panel/search"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

type Entry = { id: string; label: string; hint?: string; icon: typeof House; keywords?: string; run: () => void }

const SUPPORT = `mailto:support@offerzoro.com?subject=${encodeURIComponent("OfferZoro publisher support")}`

const itemClass =
  "flex cursor-pointer select-none items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] text-oz-body outline-none data-[selected=true]:bg-oz-ink/[0.07] data-[selected=true]:text-oz-ink"

/**
 * Ctrl+K (⌘K on Mac) from anywhere in the panel: jump to a page, run an
 * action, or find an offer or a conversion.
 */
export function QuickSearch({ compact = false }: { compact?: boolean }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<SearchResults>({ offers: [], conversions: [] })
  const [searching, setSearching] = useState(false)
  const [mac, setMac] = useState(false)

  useEffect(() => {
    setMac(/mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent))
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setOpen((v) => !v)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  useEffect(() => {
    if (!open) {
      setQuery("")
      setResults({ offers: [], conversions: [] })
    }
  }, [open])

  // Offers and conversions come from the server, a moment after typing stops.
  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setResults({ offers: [], conversions: [] })
      setSearching(false)
      return
    }
    setSearching(true)
    const ctrl = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/publisher/search?q=${encodeURIComponent(q)}`, { cache: "no-store", signal: ctrl.signal })
        setResults(res.ok ? ((await res.json()) as SearchResults) : { offers: [], conversions: [] })
        setSearching(false)
      } catch (e) {
        if ((e as Error).name === "AbortError") return
        setResults({ offers: [], conversions: [] })
        setSearching(false)
      }
    }, 200)
    return () => {
      ctrl.abort()
      window.clearTimeout(timer)
    }
  }, [query])

  const go = (href: string) => {
    setOpen(false)
    router.push(href)
  }

  const entries = useMemo<{ pages: Entry[]; actions: Entry[] }>(
    () => ({
      pages: [
        { id: "home", label: "Home", icon: House, keywords: "dashboard overview", run: () => go("/publisher") },
        { id: "offers", label: "Offers", icon: Gift, keywords: "browse links campaigns", run: () => go("/publisher/offers") },
        { id: "smart", label: "Smart link", icon: Zap, keywords: "one link best offer", run: () => go("/publisher/smart-link") },
        { id: "walls", label: "Offerwalls", icon: LayoutGrid, keywords: "wall embed", run: () => go("/publisher/offerwall") },
        { id: "reports", label: "Reports", icon: BarChart3, keywords: "statistics insights stats", run: () => go("/publisher/statistics") },
        { id: "conversions", label: "Conversions", icon: ListChecks, keywords: "leads transactions", run: () => go("/publisher/conversions") },
        { id: "wallet", label: "Wallet", icon: Wallet, keywords: "payments payouts balance money", run: () => go("/publisher/payments") },
        { id: "postbacks", label: "Postbacks", icon: Webhook, keywords: "s2s callback url", run: () => go("/publisher/postbacks") },
        { id: "rewards", label: "Rewards & levels", icon: Trophy, keywords: "level bonus tier gold silver", run: () => go("/publisher/rewards") },
        { id: "invite", label: "Invite & earn", icon: Users, keywords: "referral refer friends link", run: () => go("/publisher/rewards/invite") },
        { id: "quality", label: "Traffic quality", icon: ShieldCheck, keywords: "fraud score approval", run: () => go("/publisher/quality") },
        { id: "reversals", label: "Reversals", icon: Undo2, keywords: "reversed rejected chargebacks taken back", run: () => go("/publisher/reversals") },
        { id: "profile", label: "Profile", icon: UserRound, keywords: "account details tax address", run: () => go("/publisher/profile") },
      ],
      actions: [
        {
          id: "copy-smart",
          label: "Copy my smart link",
          icon: Link2,
          keywords: "share url",
          run: async () => {
            setOpen(false)
            try {
              const res = await fetch("/api/publisher/smart-link", { cache: "no-store" })
              if (!res.ok) throw new Error()
              const { url } = (await res.json()) as { url: string }
              await navigator.clipboard.writeText(url)
              toast.success("Smart link copied")
            } catch {
              toast.error("Couldn't copy. Open Smart link to copy it.")
            }
          },
        },
        {
          id: "goal",
          label: "Set my monthly goal",
          icon: Target,
          keywords: "target earnings",
          run: () => {
            if (window.location.pathname !== "/publisher") return go("/publisher#goal")
            setOpen(false)
            document.getElementById("goal")?.scrollIntoView({ behavior: "smooth", block: "center" })
            window.setTimeout(() => window.dispatchEvent(new Event(GOAL_EVENT)), 200)
          },
        },
        { id: "payout", label: "Withdraw now", icon: Wallet, keywords: "withdraw cash out request payout", run: () => go("/publisher/payments?withdraw=1") },
        { id: "new-wall", label: "Create an offerwall", icon: Plus, keywords: "new wall", run: () => go("/publisher/offerwall/new") },
        { id: "test-pb", label: "Test my postback", icon: Webhook, keywords: "send test", run: () => go("/publisher/postbacks") },
        { id: "docs", label: "Integration docs", icon: BookOpen, keywords: "help guide api", run: () => go("/docs") },
        {
          id: "support",
          label: "Email support",
          icon: LifeBuoy,
          keywords: "help contact",
          run: () => {
            setOpen(false)
            window.location.href = SUPPORT
          },
        },
      ],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const q = query.trim().toLowerCase()
  const match = (e: Entry) => !q || `${e.label} ${e.keywords ?? ""}`.toLowerCase().includes(q)
  const pages = entries.pages.filter(match)
  const actions = entries.actions.filter(match)
  const nothing = !searching && !pages.length && !actions.length && !results.offers.length && !results.conversions.length

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Search (${mac ? "⌘K" : "Ctrl K"})`}
        title={`Search (${mac ? "⌘K" : "Ctrl K"})`}
        className={cn(
          "flex h-9 shrink-0 items-center gap-2 rounded-full border border-oz-ink/[0.08] bg-oz-ink/[0.04] text-oz-muted transition-colors hover:border-oz-ink/[0.16] hover:text-oz-ink",
          "pz-press w-9 justify-center",
        )}
      >
        <Search className="h-[16px] w-[16px]" />

      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          className="top-[10vh] max-w-[calc(100%-1.5rem)] translate-y-0 gap-0 overflow-hidden rounded-[24px] border border-oz-ink/10 bg-oz-surface p-0 text-oz-ink shadow-[0_40px_100px_-30px_rgb(var(--pz-shade)/calc(var(--pz-k)*0.95))] sm:top-[14vh] sm:max-w-[620px] sm:p-0"
        >
          <DialogTitle className="sr-only">Search the panel</DialogTitle>
          <DialogDescription className="sr-only">Pages, actions, offers and conversions</DialogDescription>
          <Cmdk shouldFilter={false} loop className="flex flex-col">
            <div className="flex items-center gap-3 border-b border-oz-ink/[0.07] px-4">
              {searching ? <Loader2 className="h-5 w-5 shrink-0 animate-spin text-oz-faint" /> : <Search className="h-5 w-5 shrink-0 text-oz-faint" />}
              <Cmdk.Input
                value={query}
                onValueChange={setQuery}
                autoFocus
                placeholder="Search offers, conversions, pages…"
                className="h-14 w-full bg-transparent text-[16.5px] text-oz-ink outline-none placeholder:text-oz-faint"
              />
              <kbd className="hidden shrink-0 rounded-md border border-oz-ink/10 px-1.5 py-0.5 text-[12px] text-oz-faint sm:block">Esc</kbd>
            </div>
            <Cmdk.List className="max-h-[min(440px,60vh)] overflow-y-auto overscroll-contain p-2 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[14px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]: [&_[cmdk-group-heading]]: [&_[cmdk-group-heading]]:text-oz-muted">
              {nothing && <div className="px-4 py-10 text-center text-[15px] text-oz-faint">Nothing matches “{query.trim()}”.</div>}

              {results.offers.length > 0 && (
                <Cmdk.Group heading="Offers">
                  {results.offers.map((o) => (
                    <Cmdk.Item key={`o${o.id}`} value={`offer-${o.id}`} onSelect={() => go(`/publisher/offers?q=${encodeURIComponent(o.name)}`)} className={itemClass}>
                      <OfferIcon src={o.image} name={o.name} className="h-8 w-8 shrink-0 rounded-[9px] text-[13px] ring-1 ring-oz-ink/10" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-oz-ink">{o.name}</span>
                        <span className="block truncate text-[13px] capitalize text-oz-faint">
                          {o.category} · #{o.id}
                        </span>
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums text-oz-good">{formatMoney(o.payout)}</span>
                    </Cmdk.Item>
                  ))}
                </Cmdk.Group>
              )}

              {results.conversions.length > 0 && (
                <Cmdk.Group heading="Conversions">
                  {results.conversions.map((c) => (
                    <Cmdk.Item
                      key={`c${c.id}`}
                      value={`conv-${c.id}`}
                      onSelect={() => go(`/publisher/conversions?${c.transactionId ? `q=${encodeURIComponent(c.transactionId)}&` : ""}open=${c.id}`)}
                      className={itemClass}
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-oz-ink/[0.05] text-oz-muted">
                        <ListChecks className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-oz-ink">{c.offerName}</span>
                        <span className="block truncate font-mono text-[12.5px] text-oz-faint">{c.transactionId || `#${c.id}`}</span>
                      </span>
                      <StatusChip status={c.status} />
                      <span className="shrink-0 font-semibold tabular-nums text-oz-ink">{formatMoney(c.payout)}</span>
                    </Cmdk.Item>
                  ))}
                </Cmdk.Group>
              )}

              {actions.length > 0 && (
                <Cmdk.Group heading="Actions">
                  {actions.map((a) => (
                    <Cmdk.Item key={a.id} value={a.id} onSelect={a.run} className={itemClass}>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-pz/15 text-pz-soft">
                        <a.icon className="h-4 w-4" />
                      </span>
                      <span className="flex-1">{a.label}</span>
                    </Cmdk.Item>
                  ))}
                </Cmdk.Group>
              )}

              {pages.length > 0 && (
                <Cmdk.Group heading="Go to">
                  {pages.map((p) => (
                    <Cmdk.Item key={p.id} value={p.id} onSelect={p.run} className={itemClass}>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-oz-ink/[0.05] text-oz-muted">
                        <p.icon className="h-4 w-4" />
                      </span>
                      <span className="flex-1">{p.label}</span>
                      <ArrowRight className="h-4 w-4 text-oz-ghost" />
                    </Cmdk.Item>
                  ))}
                </Cmdk.Group>
              )}
            </Cmdk.List>
            <div className="hidden items-center gap-4 border-t border-oz-ink/[0.07] px-4 py-2.5 text-[12.5px] text-oz-faint sm:flex">
              <span>↑↓ to move</span>
              <span>↵ to open</span>
              <span className="ml-auto">{mac ? "⌘K" : "Ctrl K"} to toggle</span>
            </div>
          </Cmdk>
        </DialogContent>
      </Dialog>
    </>
  )
}
