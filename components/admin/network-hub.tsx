"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Check, Copy, Eye, EyeOff, Loader2, Pause, Play, RefreshCw, Settings2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { OfferIcon } from "@/components/home/offer-icon"
import { setNetworkPaused, syncNetworkNow, type NetworkEntry } from "@/app/actions/network-hub"
import { ToroxConnectDialog, ToroxPanel } from "@/components/admin/torox-connect"
import { TrafficIconPanel } from "@/components/admin/trafficicon-panel"
import { LootablyConnectDialog, LootablyPanel } from "@/components/admin/lootably-connect"
import { GemiAdConnectDialog, GemiAdPanel } from "@/components/admin/gemiad-connect"
import { cn } from "@/lib/utils"

const money = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

function ago(iso: string | null) {
  if (!iso) return "never"
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (mins < 1) return "just now"
  if (mins < 60) return `${mins}m ago`
  const h = Math.round(mins / 60)
  if (h < 48) return `${h}h ago`
  return `${Math.round(h / 24)}d ago`
}

const STATUS: Record<NetworkEntry["status"], { label: string; tone: string; dot: string }> = {
  serving: { label: "Serving offers", tone: "bg-[#4BE3B0]/[0.12] text-[#4BE3B0] ring-[#4BE3B0]/30", dot: "bg-emerald-500" },
  idle: { label: "No live offers", tone: "bg-white/[0.03] text-[#A3A1B5] ring-white/10", dot: "bg-white/25" },
  paused: { label: "Paused", tone: "bg-[#FFC857]/[0.12] text-[#FFC857] ring-[#FFC857]/30", dot: "bg-amber-500" },
  "needs-setup": { label: "Needs setup", tone: "bg-white/[0.03] text-[#A3A1B5] ring-white/10", dot: "bg-white/20" },
  error: { label: "Sync error", tone: "bg-[#FF8A80]/[0.12] text-[#FF8A80] ring-[#FF8A80]/30", dot: "bg-rose-500" },
}

const KIND_LABEL = { "built-in": "Built-in", custom: "Custom API", other: "Other source" }

function PostbackRow({ url, label = "Postback" }: { url: string; label?: string }) {
  const [show, setShow] = useState(false)
  const [copied, setCopied] = useState(false)
  const masked = url.replace(/(token=)([^&]{4})[^&]*/, (_m, k, head) => `${k}${head}••••••••`)
  return (
    <div className="flex items-center gap-2 rounded-2xl bg-canvas px-3 py-2 ring-1 ring-inset ring-ink/[0.06]">
      <span className="shrink-0 text-[12.5px] font-medium text-muted-foreground">{label}</span>
      <code className="min-w-0 flex-1 truncate font-mono text-[12px] text-ink" title={show ? url : undefined}>
        {show ? url : masked}
      </code>
      <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide token" : "Show token"} className="rounded-full p-1.5 text-muted-foreground hover:bg-white/[0.06] hover:text-ink">
        {show ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
      </button>
      <button
        type="button"
        aria-label="Copy postback URL"
        onClick={async () => {
          await navigator.clipboard.writeText(url)
          setCopied(true)
          toast.success("Postback URL copied")
          setTimeout(() => setCopied(false), 1500)
        }}
        className="rounded-full p-1.5 text-muted-foreground hover:bg-white/[0.06] hover:text-ink"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-[#4BE3B0]" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  )
}

function NetworkCard({ n }: { n: NetworkEntry }) {
  const router = useRouter()
  const [busy, setBusy] = useState<"sync" | "pause" | null>(null)
  const [connecting, setConnecting] = useState(false)
  const [, startTransition] = useTransition()
  const s = STATUS[n.status]
  const hue = Array.from(n.name).reduce((t, c) => t + c.charCodeAt(0), 0) % 360

  const run = async (kind: "sync" | "pause") => {
    setBusy(kind)
    try {
      if (kind === "sync") {
        const r = await syncNetworkNow(n.key)
        r.ok ? toast.success(`${n.name}: ${r.message}`) : toast.error(`${n.name}: ${r.message}`)
      } else {
        const r = await setNetworkPaused(n.key, !n.paused)
        toast.success(n.paused ? `${n.name} resumed · ${r.changed} offers live again` : `${n.name} paused · ${r.changed} offers hidden from walls`)
      }
      startTransition(() => router.refresh())
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong")
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className={cn("flex flex-col rounded-2xl bg-[#0C0C12] p-5 ring-1 sm:p-6", n.status === "error" ? "ring-[#FF8A80]/30" : "ring-ink/[0.06]")}>
      <div className="flex items-start gap-3">
        <span
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-[17px] font-semibold text-white"
          style={{ background: `linear-gradient(135deg, hsl(${hue} 65% 55%), hsl(${(hue + 40) % 360} 70% 38%))` }}
        >
          {n.name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-semibold tracking-[-0.01em] text-ink">{n.name}</p>
          <p className="text-[12px] text-muted-foreground">
            {KIND_LABEL[n.kind]} · <span className="font-mono">{n.key}</span>
          </p>
        </div>
        <span className={cn("flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold ring-1 ring-inset", s.tone)}>
          <span className={cn("h-1.5 w-1.5 rounded-full", s.dot)} />
          {s.label}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { label: "Live offers", value: `${n.offersActive.toLocaleString("en-US")}`, sub: `of ${n.offersTotal.toLocaleString("en-US")}` },
          { label: "Conversions", value: n.conversions30d.toLocaleString("en-US"), sub: "last 30 days" },
          { label: "Revenue", value: money(n.revenue30d), sub: `margin ${money(n.revenue30d - n.payout30d)}` },
          { label: n.kind === "custom" ? "Last sync" : "Offers updated", value: ago(n.lastSyncedAt), sub: n.lastConversion ? `last conv. ${ago(n.lastConversion)}` : "no conversions yet" },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl bg-white/[0.03] p-3 ring-1 ring-inset ring-ink/[0.04]">
            <p className="text-[11px] text-muted-foreground">{k.label}</p>
            <p className="mt-0.5 truncate text-[17px] font-semibold tabular-nums text-ink">{k.value}</p>
            <p className="truncate text-[11px] text-muted-foreground">{k.sub}</p>
          </div>
        ))}
      </div>

      {n.topOffers.length > 0 && (
        <div className="mt-4 flex items-center gap-2">
          <span className="text-[12.5px] font-medium text-muted-foreground">Top</span>
          <div className="flex min-w-0 flex-1 gap-2 overflow-hidden">
            {n.topOffers.map((o) => (
              <a key={o.id} href={`/dashboard/offers/${o.id}`} className="flex min-w-0 items-center gap-2 rounded-full bg-white/[0.05] py-1 pl-1 pr-3 hover:bg-[#8B6CFF]/[0.14]">
                <OfferIcon src={o.image} name={o.name} className="h-6 w-6 shrink-0 rounded-full text-[10px]" />
                <span className="truncate text-[12px] font-medium text-ink">{o.name}</span>
              </a>
            ))}
          </div>
        </div>
      )}

      {n.status === "needs-setup" && n.missingEnv.length > 0 && (
        <div className="mt-4 rounded-2xl bg-canvas p-3 text-[12px] text-muted-foreground ring-1 ring-inset ring-ink/[0.06]">
          <p className="font-semibold text-ink">Add these in Vercel → Settings → Environment Variables, then redeploy:</p>
          <p className="mt-1 font-mono">{n.missingEnv.join(", ")}</p>
        </div>
      )}
      {n.lastSyncMessage && (
        <p className="mt-4 rounded-2xl bg-[#FF8A80]/[0.12] p-3 text-[12px] text-[#FF8A80] ring-1 ring-inset ring-[#FF8A80]/30">{n.lastSyncMessage}</p>
      )}

      {n.connect === "torox" && <ToroxPanel n={n} onEdit={() => setConnecting(true)} />}
      {n.connect === "torox" && connecting && <ToroxConnectDialog open onOpenChange={setConnecting} setup={n.setup} />}
      {n.connect === "lootably" && <LootablyPanel n={n} onEdit={() => setConnecting(true)} postback={n.postbackUrl && n.lootably ? <PostbackRow url={n.postbackUrl} /> : null} webhook={n.lootably?.webhookUrl ? <PostbackRow url={n.lootably.webhookUrl} label="Webhook" /> : null} />}
      {n.connect === "lootably" && connecting && <LootablyConnectDialog open onOpenChange={setConnecting} setup={n.lootably ?? null} />}
      {n.connect === "gemiad" && <GemiAdPanel n={n} onEdit={() => setConnecting(true)} postback={n.postbackUrl && n.gemiad ? <PostbackRow url={n.postbackUrl} /> : null} />}
      {n.connect === "gemiad" && connecting && <GemiAdConnectDialog open onOpenChange={setConnecting} setup={n.gemiad ?? null} />}
      {n.connect === "trafficicon" && <TrafficIconPanel n={n} postback={n.postbackUrl ? <PostbackRow url={n.postbackUrl} /> : null} />}

      {n.postbackUrl && n.connect !== "trafficicon" && n.connect !== "lootably" && n.connect !== "gemiad" && (n.connect !== "torox" || n.configured) && (
        <div className="mt-4 space-y-2">
          <PostbackRow url={n.postbackUrl} label={n.minimalPostbackUrl ? "Custom" : "Postback"} />
          {n.minimalPostbackUrl && <PostbackRow url={n.minimalPostbackUrl} label="Minimal" />}
          {n.minimalPostbackUrl && (
            <p className="px-1 text-[12px] leading-relaxed text-muted-foreground">
              Use <b className="font-semibold text-ink">Custom</b> (Torox recommends it for API offers, which is how OfferZoro uses Torox). <b className="font-semibold text-ink">Minimal</b> also works: Torox adds its parameters to the end itself.
            </p>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {(n.kind !== "other" || n.paused) && (
          <Button size="sm" variant="outline" disabled={!n.canSync || busy !== null} onClick={() => run("sync")}>
            {busy === "sync" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-1 h-4 w-4" />}
            Sync now
          </Button>
        )}
        <Button
          size="sm"
          variant={n.paused ? "default" : "outline"}
          disabled={busy !== null || (n.offersTotal === 0 && !n.paused && n.kind !== "custom")}
          onClick={() => run("pause")}
          className={n.paused ? "bg-[#8B6CFF] hover:bg-[#9C82FF]" : ""}
        >
          {busy === "pause" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : n.paused ? <Play className="mr-1 h-4 w-4" /> : <Pause className="mr-1 h-4 w-4" />}
          {n.paused ? "Resume network" : "Pause network"}
        </Button>
        {n.kind === "custom" && (
          <Button size="sm" variant="ghost" asChild>
            <a href="#custom-networks">
              <Settings2 className="mr-1 h-4 w-4" />
              Edit setup
            </a>
          </Button>
        )}
      </div>
    </div>
  )
}

export function NetworkHub({
  entries,
  totals,
}: {
  entries: NetworkEntry[]
  totals: { serving: number; activeOffers: number; conversions30d: number; revenue30d: number }
}) {
  const [filter, setFilter] = useState<"all" | "serving" | "attention">("all")
  const shown = entries.filter((e) =>
    filter === "all" ? true : filter === "serving" ? e.status === "serving" : ["error", "paused", "needs-setup", "idle"].includes(e.status),
  )
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Networks serving offers", value: `${totals.serving} of ${entries.length}` },
          { label: "Live offers", value: totals.activeOffers.toLocaleString("en-US") },
          { label: "Conversions · 30 days", value: totals.conversions30d.toLocaleString("en-US") },
          { label: "Revenue · 30 days", value: money(totals.revenue30d) },
        ].map((k, i) => (
          <div key={k.label} className={cn("rounded-xl p-4 ring-1 sm:p-5", i === 0 ? "portal-glow text-white ring-[#8B6CFF]/40" : "bg-[#0C0C12] ring-ink/[0.06] shadow-[0_14px_34px_-30px_rgba(28,20,66,0.35)]")}>
            <p className={cn("text-[12px]", i === 0 ? "text-[#D3CBFF]" : "text-muted-foreground")}>{k.label}</p>
            <p className="mt-2 text-[26px] font-semibold tracking-[-0.03em] tabular-nums">{k.value}</p>
          </div>
        ))}
      </div>

      <div className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-white/[0.055] p-1 [scrollbar-width:none]">
        {(
          [
            ["all", `All (${entries.length})`],
            ["serving", "Serving"],
            ["attention", "Needs attention"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={cn("shrink-0 rounded-full px-4 py-2 text-[13.5px] font-semibold transition-colors", filter === id ? "bg-[#0C0C12] text-ink shadow-[0_1px_2px_rgba(28,20,66,0.08),0_4px_12px_-6px_rgba(28,20,66,0.18)]" : "text-ink/55 hover:text-ink")}
          >
            {label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-2xl bg-[#0C0C12] p-10 text-center text-sm text-muted-foreground ring-1 ring-ink/[0.06]">Nothing here.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {shown.map((n) => (
            <NetworkCard key={n.key} n={n} />
          ))}
        </div>
      )}
    </div>
  )
}
