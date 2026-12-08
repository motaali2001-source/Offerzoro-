"use client"

import { useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Eye,
  Loader2,
  PauseCircle,
  Play,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  Undo2,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Panel } from "@/components/shared/ui-kit"
import {
  clearReversalAlert,
  deleteReversalRule,
  holdPublisherPayouts,
  pauseOfferNow,
  previewBulkReversal,
  runBulkReversal,
  runReversalRulesNow,
  saveReversalRule,
  undoReversalBatch,
  type ReversalPickers,
  type ReversalsOverview,
} from "@/app/actions/reversals-admin"
import type { ReversalFilters, ReversalPreview } from "@/lib/reversals/core"
import type { Dimension, ReportRow } from "@/lib/reversals/report"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

/* ------------------------------------------------------------------ helpers */

const money = (v: number) => formatMoney(v)
const int = (v: number) => v.toLocaleString("en-US")
const pct = (v: number) => `${Number(v.toFixed(1))}%`
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
const shortDay = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })

/** The bulk-reversal tab with these filters filled in. */
export function bulkHref(f: ReversalFilters) {
  const q = new URLSearchParams({ tab: "bulk" })
  if (f.from) q.set("from", f.from)
  if (f.to) q.set("to", f.to)
  const list = (k: string, v?: (string | number)[]) => v?.length && q.set(k, v.join(","))
  list("offers", f.offerIds)
  list("publishers", f.affiliateIds)
  list("networks", f.networks)
  list("countries", f.countries)
  list("subs", f.subIds)
  list("ips", f.ips)
  if (f.maxSeconds) q.set("secs", String(f.maxSeconds))
  if (f.statuses?.length === 1) q.set("status", f.statuses[0])
  return `/dashboard/reversals?${q.toString()}`
}

function rateTone(rate: number) {
  return rate >= 30 ? "text-oz-bad" : rate >= 15 ? "text-oz-warn" : "text-oz-ink"
}

function RateBar({ rate }: { rate: number }) {
  return (
    <span className="flex items-center justify-end gap-2">
      <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-oz-soft-2 sm:block" aria-hidden="true">
        <span className={cn("block h-full rounded-full", rate >= 30 ? "bg-oz-bad" : rate >= 15 ? "bg-oz-warn" : "bg-[#8A94A8]")} style={{ width: `${Math.min(rate, 100)}%` }} />
      </span>
      <span className={cn("w-12 text-right font-semibold tabular-nums", rateTone(rate))}>{pct(rate)}</span>
    </span>
  )
}

/* ------------------------------------------------------------------ range bar */

export function RangeBar({ from, to, base }: { from: string; to: string; base: string }) {
  const router = useRouter()
  const [a, setA] = useState(from)
  const [b, setB] = useState(to)
  const go = (f: string, t: string) => {
    const u = new URL(base, "http://x")
    u.searchParams.set("from", f)
    u.searchParams.set("to", t)
    router.push(`${u.pathname}?${u.searchParams.toString()}`)
  }
  const preset = (days: number) => {
    const end = new Date()
    const start = new Date(end.getTime() - (days - 1) * 86400000)
    const iso = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })
    go(iso(start), iso(end))
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex rounded-full bg-oz-soft-2 p-0.5">
        {[7, 30, 90].map((d) => (
          <button key={d} type="button" onClick={() => preset(d)} className="rounded-full px-3 py-1.5 text-[12.5px] font-semibold text-oz-body hover:bg-white hover:text-oz-ink">
            {d} days
          </button>
        ))}
      </div>
      <Input type="date" value={a} onChange={(e) => setA(e.target.value)} className="h-9 w-[150px] text-[13px]" aria-label="From" />
      <span className="text-oz-muted">–</span>
      <Input type="date" value={b} onChange={(e) => setB(e.target.value)} className="h-9 w-[150px] text-[13px]" aria-label="To" />
      <Button size="sm" variant="outline" onClick={() => go(a, b)} disabled={!a || !b}>
        Apply
      </Button>
    </div>
  )
}

/* ------------------------------------------------------------------ trend */

export function TrendChart({ trend }: { trend: ReversalsOverview["report"]["trend"] }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(1, ...trend.map((d) => d.bad))
  const W = 720
  const H = 160
  const gap = trend.length > 60 ? 1 : 2
  const bw = Math.max(2, (W - gap * (trend.length - 1)) / Math.max(1, trend.length))
  const h = hover !== null ? trend[hover] : null
  const totalBad = trend.reduce((s, d) => s + d.bad, 0)
  return (
    <div>
      <div className="mb-2 flex min-h-[20px] items-baseline justify-between gap-3 text-[12.5px] text-oz-muted">
        {h ? (
          <span>
            <b className="font-semibold text-oz-ink">{shortDay(h.day)}</b> · {int(h.bad)} reversed or rejected of {int(h.conversions)} · {money(h.lost)} lost
          </span>
        ) : (
          <span>Reversed and rejected conversions per day</span>
        )}
        <span className="tabular-nums">peak {int(max)}</span>
      </div>
      {totalBad === 0 ? (
        <div className="flex h-[160px] items-center justify-center rounded-xl bg-oz-soft text-[13px] text-oz-muted">No reversals in this period.</div>
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} className="h-[160px] w-full" preserveAspectRatio="none" role="img" aria-label="Reversals per day" onMouseLeave={() => setHover(null)}>
          <line x1="0" x2={W} y1={H - 0.5} y2={H - 0.5} stroke="var(--oz-line)" />
          {trend.map((d, i) => {
            const bh = d.bad ? Math.max(3, (d.bad / max) * (H - 8)) : 0
            const x = i * (bw + gap)
            return (
              <g key={d.day} onMouseEnter={() => setHover(i)}>
                <rect x={x} y={0} width={bw + gap} height={H} fill="transparent" />
                {bh > 0 && <rect x={x} y={H - bh} width={bw} height={bh} rx={Math.min(3, bw / 2)} fill={hover === i ? "#A11F24" : "#D9534F"} />}
              </g>
            )
          })}
        </svg>
      )}
      <div className="mt-1 flex justify-between text-[11.5px] text-oz-muted">
        <span>{trend[0] ? shortDay(trend[0].day) : ""}</span>
        <span>{trend.length ? shortDay(trend[trend.length - 1].day) : ""}</span>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ breakdown */

const DIM_LABELS: Record<Dimension, string> = { offer: "Offer", publisher: "Publisher", network: "Network", country: "Country", sub: "Sub ID", day: "Day" }

export function ReversalBreakdown({ data }: { data: ReversalsOverview }) {
  const router = useRouter()
  const [busy, start] = useTransition()
  const [holdFor, setHoldFor] = useState<ReportRow | null>(null)
  const { report, dim } = data
  const base = (d: Dimension) => `/dashboard/reversals?dim=${d}&from=${report.from}&to=${report.to}`

  const filterFor = (r: ReportRow): ReversalFilters => {
    const f: ReversalFilters = { from: report.from, to: report.to, statuses: ["approved", "pending"] }
    if (dim === "offer" && r.id) f.offerIds = [r.id]
    if (dim === "publisher" && r.id) f.affiliateIds = [r.id]
    if (dim === "network") f.networks = [r.key]
    if (dim === "country") f.countries = [r.key]
    if (dim === "sub" && r.key) f.subIds = [r.key]
    if (dim === "day") return { ...f, from: r.key, to: r.key }
    return f
  }

  const pause = (r: ReportRow) =>
    start(async () => {
      const res = await pauseOfferNow(r.id!)
      if ("error" in res) return void toast.error(res.error)
      toast.success(`Paused ${r.label}`)
      router.refresh()
    })

  return (
    <Panel
      title="Where reversals come from"
      description="Sorted by money lost. Rate = reversed + rejected out of all conversions in the period."
      bodyClassName="px-0 pb-1"
    >
      <div className="overflow-x-auto px-5 pb-3">
        <div className="flex w-max gap-1 rounded-full bg-oz-soft-2 p-1" role="tablist">
          {(Object.keys(DIM_LABELS) as Dimension[]).map((d) => (
            <Link
              key={d}
              href={base(d)}
              role="tab"
              aria-selected={dim === d}
              scroll={false}
              className={cn("rounded-full px-3 py-1.5 text-[12.5px] font-semibold", dim === d ? "bg-white text-oz-ink shadow-[0_1px_2px_rgba(16,24,40,0.08)]" : "text-oz-muted hover:text-oz-ink")}
            >
              {DIM_LABELS[d]}
            </Link>
          ))}
        </div>
      </div>
      {report.rows.length === 0 ? (
        <p className="px-5 py-10 text-center text-[13.5px] text-oz-muted">Nothing was reversed in this period.</p>
      ) : (
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[760px] text-[13.5px]">
            <thead>
              <tr className="border-b border-oz-line text-left text-[12px] font-medium text-oz-muted">
                <th className="px-5 py-2.5 font-medium">{DIM_LABELS[dim]}</th>
                <th className="px-3 py-2.5 text-right font-medium">Conversions</th>
                <th className="px-3 py-2.5 text-right font-medium">Reversed</th>
                <th className="px-3 py-2.5 text-right font-medium">Rejected</th>
                <th className="px-3 py-2.5 text-right font-medium">Rate</th>
                <th className="px-3 py-2.5 text-right font-medium">Lost</th>
                <th className="px-5 py-2.5 text-right font-medium">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {report.rows.map((r) => (
                <tr key={r.key} className="border-b border-oz-line/70 last:border-0 hover:bg-oz-soft/60">
                  <td className="max-w-[280px] px-5 py-2.5">
                    {dim === "publisher" && r.id ? (
                      <Link href={`/dashboard/affiliates/${r.id}`} className="block truncate font-medium text-oz-ink hover:underline">
                        {r.label}
                      </Link>
                    ) : dim === "network" ? (
                      <span className="font-medium capitalize text-oz-ink">{r.label}</span>
                    ) : dim === "day" ? (
                      <span className="font-medium text-oz-ink">{new Date(`${r.label}T00:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</span>
                    ) : (
                      <span className={cn("block truncate font-medium text-oz-ink", dim === "sub" && "font-mono text-[12.5px]")}>{dim === "country" && r.label === "??" ? "Unknown" : r.label}</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-oz-body">{int(r.conversions)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-oz-body">{int(r.reversed)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-oz-body">{int(r.rejected)}</td>
                  <td className="px-3 py-2.5">
                    <RateBar rate={r.rate} />
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-oz-ink">{money(r.lost)}</td>
                  <td className="px-5 py-2.5">
                    <div className="flex justify-end gap-1">
                      {data.canManage && (
                        <Button asChild size="sm" variant="ghost" className="h-8 px-2.5 text-[12.5px]" title="Reverse the conversions still paid or pending">
                          <Link href={bulkHref(filterFor(r))}>
                            <Undo2 /> Reverse rest
                          </Link>
                        </Button>
                      )}
                      {dim === "publisher" && r.id && data.canHold && (
                        <Button size="sm" variant="ghost" className="h-8 px-2.5 text-[12.5px]" onClick={() => setHoldFor(r)} disabled={busy}>
                          <PauseCircle /> Hold payouts
                        </Button>
                      )}
                      {dim === "offer" && r.id && data.canPause && (
                        <Button size="sm" variant="ghost" className="h-8 px-2.5 text-[12.5px]" onClick={() => pause(r)} disabled={busy}>
                          <PauseCircle /> Pause offer
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <HoldDialog row={holdFor} onClose={() => setHoldFor(null)} />
    </Panel>
  )
}

function HoldDialog({ row, onClose }: { row: { id: number | null; label: string; rate?: number } | null; onClose: () => void }) {
  const router = useRouter()
  const [reason, setReason] = useState("")
  const [busy, start] = useTransition()
  if (!row) return null
  const def = `High reversals${row.rate ? ` (${pct(row.rate)})` : ""}`
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Hold {row.label}&apos;s payouts?</DialogTitle>
          <DialogDescription>They keep earning, but no payout goes out until someone releases the hold (Payouts → On hold).</DialogDescription>
        </DialogHeader>
        <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={def} aria-label="Reason" />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={busy}
            onClick={() =>
              start(async () => {
                const r = await holdPublisherPayouts(row.id!, reason || def)
                if ("error" in r) return void toast.error(r.error)
                toast.success(`${row.label}'s payouts are on hold`)
                onClose()
                router.refresh()
              })
            }
          >
            {busy && <Loader2 className="animate-spin" />} Hold payouts
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ------------------------------------------------------------------ bulk */

function Picker({
  label,
  options,
  value,
  onChange,
  placeholder = "Any",
}: {
  label: string
  options: { value: string; label: string }[]
  value: string[]
  onChange: (v: string[]) => void
  placeholder?: string
}) {
  const [q, setQ] = useState("")
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (s ? options.filter((o) => o.label.toLowerCase().includes(s) || o.value.toLowerCase() === s) : options).slice(0, 200)
  }, [q, options])
  const names = value.map((v) => options.find((o) => o.value === v)?.label ?? v)
  return (
    <div className="min-w-0 space-y-1.5">
      <p className="text-[12.5px] font-medium text-oz-body">{label}</p>
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-oz-field bg-oz-surface px-3 text-left text-[13.5px] shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:border-oz-field-2"
          >
            <span className={cn("truncate", value.length ? "text-oz-ink" : "text-oz-muted")}>
              {value.length === 0 ? placeholder : value.length === 1 ? names[0] : `${names[0]} +${value.length - 1}`}
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-oz-muted" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[320px] p-0">
          <div className="flex items-center gap-2 border-b border-oz-line px-3">
            <Search className="h-4 w-4 text-oz-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${label.toLowerCase()}`} className="h-10 w-full bg-transparent text-[13.5px] outline-none" autoFocus />
          </div>
          <div className="max-h-[260px] overflow-y-auto p-1">
            {shown.length === 0 && <p className="px-3 py-6 text-center text-[13px] text-oz-muted">Nothing found</p>}
            {shown.map((o) => {
              const on = value.includes(o.value)
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
                  className={cn("flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13.5px] hover:bg-oz-soft", on && "font-medium")}
                >
                  <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded border", on ? "border-oz-brand bg-oz-brand text-white" : "border-oz-field")}>
                    {on && <Check className="h-3 w-3" strokeWidth={3} />}
                  </span>
                  <span className="truncate">{o.label}</span>
                </button>
              )
            })}
          </div>
          {value.length > 0 && (
            <div className="border-t border-oz-line p-1">
              <button type="button" onClick={() => onChange([])} className="w-full rounded-md px-2.5 py-2 text-left text-[13px] text-oz-muted hover:bg-oz-soft">
                Clear selection
              </button>
            </div>
          )}
        </PopoverContent>
      </Popover>
    </div>
  )
}

const listOf = (s: string) =>
  s
    .split(/[\s,;]+/)
    .map((x) => x.trim())
    .filter(Boolean)

const SPEEDS = [
  { v: "", l: "Any time" },
  { v: "10", l: "Under 10 seconds" },
  { v: "30", l: "Under 30 seconds" },
  { v: "60", l: "Under 1 minute" },
  { v: "300", l: "Under 5 minutes" },
]

export function BulkReversal({ pickers, initial, canManage }: { pickers: ReversalPickers; initial: ReversalFilters; canManage: boolean }) {
  const router = useRouter()
  const [f, setF] = useState({
    from: initial.from ?? "",
    to: initial.to ?? "",
    offerIds: (initial.offerIds ?? []).map(String),
    affiliateIds: (initial.affiliateIds ?? []).map(String),
    networks: initial.networks ?? [],
    countries: initial.countries ?? [],
    subIds: (initial.subIds ?? []).join(", "),
    ips: (initial.ips ?? []).join(", "),
    approved: !initial.statuses || initial.statuses.includes("approved"),
    pending: !initial.statuses || initial.statuses.includes("pending"),
    maxSeconds: initial.maxSeconds ? String(initial.maxSeconds) : "",
  })
  const [preview, setPreview] = useState<ReversalPreview | null>(null)
  const [reason, setReason] = useState("")
  const [confirm, setConfirm] = useState(false)
  const [busy, start] = useTransition()
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => {
    setF((x) => ({ ...x, [k]: v }))
    setPreview(null)
  }

  const filters = (): ReversalFilters => ({
    from: f.from || undefined,
    to: f.to || undefined,
    offerIds: f.offerIds.map(Number),
    affiliateIds: f.affiliateIds.map(Number),
    networks: f.networks,
    countries: f.countries,
    subIds: listOf(f.subIds),
    ips: listOf(f.ips),
    statuses: [...(f.approved ? ["approved" as const] : []), ...(f.pending ? ["pending" as const] : [])],
    maxSeconds: f.maxSeconds ? Number(f.maxSeconds) : undefined,
  })

  const doPreview = () =>
    start(async () => {
      if (!f.approved && !f.pending) return void toast.error("Pick approved, pending or both")
      const r = await previewBulkReversal(filters())
      if ("error" in r) return void toast.error(r.error)
      setPreview(r.preview)
    })

  const doRun = () =>
    start(async () => {
      const r = await runBulkReversal(filters(), reason)
      if ("error" in r) return void toast.error(r.error)
      toast.success(`Reversed ${int(r.count)} conversion${r.count === 1 ? "" : "s"} (${money(r.amount)}). You can undo it under History.`)
      setConfirm(false)
      setPreview(null)
      setReason("")
      router.push("/dashboard/reversals?tab=history")
      router.refresh()
    })

  const opt = {
    publishers: pickers.publishers.map((p) => ({ value: String(p.id), label: `${p.name} · #${p.id}` })),
    offers: pickers.offers.map((o) => ({ value: String(o.id), label: `${o.name} · #${o.id}` })),
    networks: pickers.networks.map((n) => ({ value: n, label: n === "direct" ? "Direct (your own offers)" : n.charAt(0).toUpperCase() + n.slice(1) })),
    countries: pickers.countries.map((c) => ({ value: c, label: c })),
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <Panel title="Pick the conversions" description="Combine any filters. Approved conversions are taken back from the balance; pending ones are rejected." icon={Search}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <p className="text-[12.5px] font-medium text-oz-body">From</p>
            <Input type="date" value={f.from} onChange={(e) => set("from", e.target.value)} className="h-10" />
          </div>
          <div className="space-y-1.5">
            <p className="text-[12.5px] font-medium text-oz-body">To</p>
            <Input type="date" value={f.to} onChange={(e) => set("to", e.target.value)} className="h-10" />
          </div>
          <Picker label="Publishers" options={opt.publishers} value={f.affiliateIds} onChange={(v) => set("affiliateIds", v)} />
          <Picker label="Offers" options={opt.offers} value={f.offerIds} onChange={(v) => set("offerIds", v)} />
          <Picker label="Networks" options={opt.networks} value={f.networks} onChange={(v) => set("networks", v)} />
          <Picker label="Countries" options={opt.countries} value={f.countries} onChange={(v) => set("countries", v)} />
          <div className="space-y-1.5">
            <p className="text-[12.5px] font-medium text-oz-body">Sub IDs</p>
            <Input value={f.subIds} onChange={(e) => set("subIds", e.target.value)} placeholder="Comma separated" className="h-10" />
          </div>
          <div className="space-y-1.5">
            <p className="text-[12.5px] font-medium text-oz-body">Visitor IPs</p>
            <Input value={f.ips} onChange={(e) => set("ips", e.target.value)} placeholder="Comma separated" className="h-10 font-mono text-[13px]" />
          </div>
          <div className="space-y-1.5">
            <p className="text-[12.5px] font-medium text-oz-body">Click to conversion</p>
            <div className="relative">
              <select
                value={f.maxSeconds}
                onChange={(e) => set("maxSeconds", e.target.value)}
                className="h-10 w-full appearance-none rounded-lg border border-oz-field bg-oz-surface px-3 pr-9 text-[13.5px] text-oz-ink"
              >
                {SPEEDS.map((s) => (
                  <option key={s.v} value={s.v}>
                    {s.l}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-oz-muted" />
            </div>
          </div>
          <div className="space-y-1.5">
            <p className="text-[12.5px] font-medium text-oz-body">Status</p>
            <div className="flex min-h-10 flex-wrap items-center gap-x-4 gap-y-2">
              <label className="flex items-center gap-2 text-[13.5px] text-oz-ink">
                <Switch checked={f.approved} onCheckedChange={(v) => set("approved", v)} /> Approved
              </label>
              <label className="flex items-center gap-2 text-[13.5px] text-oz-ink">
                <Switch checked={f.pending} onCheckedChange={(v) => set("pending", v)} /> Pending
              </label>
            </div>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-oz-line pt-4">
          <Button onClick={doPreview} disabled={busy}>
            {busy && !confirm ? <Loader2 className="animate-spin" /> : <Eye />} Preview
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setF({ from: "", to: "", offerIds: [], affiliateIds: [], networks: [], countries: [], subIds: "", ips: "", approved: true, pending: true, maxSeconds: "" })
              setPreview(null)
            }}
          >
            <RotateCcw /> Reset
          </Button>
          <p className="text-[12.5px] text-oz-muted">Nothing changes until you confirm. Up to 5,000 at a time.</p>
        </div>
      </Panel>

      <Panel title="Preview" description={preview ? "What would be reversed" : "Run a preview to see what these filters match."}>
        {!preview ? (
          <div className="flex min-h-[260px] flex-col items-center justify-center gap-2 rounded-xl bg-oz-soft text-center">
            <Undo2 className="h-6 w-6 text-oz-muted" />
            <p className="max-w-[280px] text-[13px] text-oz-muted">Pick filters on the left, then Preview. You&apos;ll see the total, who it affects, and a sample.</p>
          </div>
        ) : preview.count === 0 ? (
          <div className="flex min-h-[200px] items-center justify-center rounded-xl bg-oz-soft text-[13.5px] text-oz-muted">No paid or pending conversions match.</div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-oz-soft p-3">
                <p className="text-[12px] text-oz-muted">Conversions</p>
                <p className="text-[20px] font-semibold tabular-nums text-oz-ink">{int(preview.count)}</p>
                <p className="text-[11.5px] text-oz-muted">
                  {int(preview.approved)} approved · {int(preview.pending)} pending
                </p>
              </div>
              <div className="rounded-xl bg-oz-bad-soft p-3">
                <p className="text-[12px] text-oz-bad">Taken from publishers</p>
                <p className="text-[20px] font-semibold tabular-nums text-oz-bad">{money(preview.amount)}</p>
              </div>
              <div className="rounded-xl bg-oz-soft p-3">
                <p className="text-[12px] text-oz-muted">Your revenue on them</p>
                <p className="text-[20px] font-semibold tabular-nums text-oz-ink">{money(preview.revenue)}</p>
              </div>
            </div>
            {preview.tooMany && (
              <p className="flex items-center gap-2 rounded-lg bg-oz-warn-soft px-3 py-2 text-[13px] text-oz-warn">
                <AlertTriangle className="h-4 w-4" /> More than 5,000 match. Narrow the filters to reverse them.
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { t: "Publishers", rows: preview.publishers },
                { t: "Offers", rows: preview.offers },
              ].map((g) => (
                <div key={g.t}>
                  <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-oz-muted">{g.t}</p>
                  <ul className="space-y-1">
                    {g.rows.map((r) => (
                      <li key={r.id} className="flex items-center justify-between gap-2 text-[13px]">
                        <span className="truncate text-oz-ink">{r.name}</span>
                        <span className="shrink-0 tabular-nums text-oz-muted">
                          {int(r.count)} · {money(r.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="relative max-h-[220px] overflow-auto rounded-xl border border-oz-line">
              <table className="w-full min-w-[560px] text-[12.5px]">
                <thead className="sticky top-0 bg-oz-surface">
                  <tr className="border-b border-oz-line text-left text-oz-muted">
                    <th className="px-3 py-2 font-medium">When</th>
                    <th className="px-3 py-2 font-medium">Publisher</th>
                    <th className="px-3 py-2 font-medium">Offer</th>
                    <th className="px-3 py-2 font-medium">IP · sub</th>
                    <th className="px-3 py-2 text-right font-medium">Payout</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.sample.map((s) => (
                    <tr key={s.id} className="border-b border-oz-line/60 last:border-0">
                      <td className="whitespace-nowrap px-3 py-1.5 text-oz-muted">{when(s.date)}</td>
                      <td className="max-w-[120px] truncate px-3 py-1.5 text-oz-ink">{s.publisher}</td>
                      <td className="max-w-[140px] truncate px-3 py-1.5 text-oz-ink">{s.offer}</td>
                      <td className="max-w-[150px] truncate px-3 py-1.5 font-mono text-[11.5px] text-oz-muted">
                        {s.ip ?? "–"}
                        {s.subId ? ` · ${s.subId}` : ""}
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums text-oz-ink">{money(s.payout)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {canManage ? (
              <div className="space-y-2 border-t border-oz-line pt-4">
                <p className="text-[12.5px] font-medium text-oz-body">Reason (publishers see this on their Reversals tab)</p>
                <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Invalid traffic: conversions within seconds of the click" rows={2} />
                <Button variant="destructive" disabled={busy || preview.tooMany || reason.trim().length < 3} onClick={() => setConfirm(true)}>
                  <Undo2 /> Reverse {int(preview.count)} conversion{preview.count === 1 ? "" : "s"}
                </Button>
              </div>
            ) : (
              <p className="text-[12.5px] text-oz-muted">Your role can see reversals but not run them.</p>
            )}
          </div>
        )}
      </Panel>

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reverse {preview ? int(preview.count) : 0} conversions?</DialogTitle>
            <DialogDescription>
              {preview ? money(preview.amount) : ""} comes off {preview?.publishers.length === 1 ? preview.publishers[0].name : `${preview?.publishers.length ?? 0}+ publishers`}&apos;
              balances. You can undo the whole batch from History.
            </DialogDescription>
          </DialogHeader>
          <p className="rounded-lg bg-oz-soft px-3 py-2 text-[13px] text-oz-body">&ldquo;{reason.trim()}&rdquo;</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={doRun} disabled={busy}>
              {busy && <Loader2 className="animate-spin" />} Reverse now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/* ------------------------------------------------------------------ rules */

type RuleDraft = { scope: "publisher" | "offer"; threshold: string; minConversions: string; windowDays: string; action: "flag" | "hold" | "pause"; enabled: boolean }

export function RulesPanel({ data }: { data: ReversalsOverview }) {
  const router = useRouter()
  const [busy, start] = useTransition()
  const [edit, setEdit] = useState<{ id?: number; d: RuleDraft } | null>(null)
  const [holdFor, setHoldFor] = useState<{ id: number; label: string; rate: number } | null>(null)
  const can = data.canManage
  const act = (fn: () => Promise<{ error: string } | { ok: true }>, done: string) =>
    start(async () => {
      const r = await fn()
      if ("error" in r) return void toast.error(r.error)
      toast.success(done)
      router.refresh()
    })
  const actionText = (a: string) => (a === "hold" ? "Hold payouts" : a === "pause" ? "Pause offer" : "Flag for review")
  const open = data.hits.filter((h) => h.status === "open")

  return (
    <div className="space-y-5">
      <Panel
        title="Alerts"
        icon={ShieldAlert}
        description="Publishers and offers that went over a rule's limit. The rule already did its action; clear an alert once you've looked."
        bodyClassName="px-0 pb-1"
        action={
          can && (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => act(async () => {
              const r = await runReversalRulesNow()
              if ("ok" in r) toast.message(`${r.checked} rule${r.checked === 1 ? "" : "s"} checked, ${r.hits} new alert${r.hits === 1 ? "" : "s"}`)
              return r
            }, "Rules checked")}>
              {busy ? <Loader2 className="animate-spin" /> : <Play />} Check now
            </Button>
          )
        }
      >
        {data.hits.length === 0 ? (
          <p className="px-5 py-8 text-center text-[13.5px] text-oz-muted">No alerts. Rules run every day; you can also check now.</p>
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13.5px]">
              <thead>
                <tr className="border-b border-oz-line text-left text-[12px] text-oz-muted">
                  <th className="px-5 py-2.5 font-medium">Who</th>
                  <th className="px-3 py-2.5 text-right font-medium">Rate</th>
                  <th className="px-3 py-2.5 font-medium">Rule did</th>
                  <th className="px-3 py-2.5 font-medium">When</th>
                  <th className="px-5 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {data.hits.map((h) => (
                  <tr key={h.id} className={cn("border-b border-oz-line/70 last:border-0", h.status === "cleared" && "opacity-55")}>
                    <td className="px-5 py-2.5">
                      <Link href={h.scope === "offer" ? `/dashboard/offers?q=${h.targetId}` : `/dashboard/affiliates/${h.targetId}`} className="font-medium text-oz-ink hover:underline">
                        {h.targetName}
                      </Link>
                      <span className="ml-2 text-[12px] capitalize text-oz-muted">{h.scope}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <span className={cn("font-semibold tabular-nums", rateTone(h.rate))}>{pct(h.rate)}</span>
                      <span className="block text-[11.5px] text-oz-muted">
                        {int(h.reversed)} of {int(h.conversions)}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-oz-body">{actionText(h.action)}</td>
                    <td className="px-3 py-2.5 text-oz-muted">{when(h.at)}</td>
                    <td className="px-5 py-2.5">
                      <div className="flex justify-end gap-1">
                        {h.status === "open" && can && (
                          <Button asChild size="sm" variant="ghost" className="h-8 px-2.5 text-[12.5px]">
                            <Link href={bulkHref(h.scope === "offer" ? { offerIds: [h.targetId] } : { affiliateIds: [h.targetId] })}>
                              <Undo2 /> Reverse
                            </Link>
                          </Button>
                        )}
                        {h.status === "open" && h.scope === "publisher" && h.action !== "hold" && data.canHold && (
                          <Button size="sm" variant="ghost" className="h-8 px-2.5 text-[12.5px]" onClick={() => setHoldFor({ id: h.targetId, label: h.targetName, rate: h.rate })}>
                            <PauseCircle /> Hold
                          </Button>
                        )}
                        {h.status === "open" && h.scope === "offer" && h.action !== "pause" && data.canPause && (
                          <Button size="sm" variant="ghost" className="h-8 px-2.5 text-[12.5px]" disabled={busy} onClick={() => act(() => pauseOfferNow(h.targetId), `Paused ${h.targetName}`)}>
                            <PauseCircle /> Pause
                          </Button>
                        )}
                        {h.status === "open" && can && (
                          <Button size="sm" variant="ghost" className="h-8 px-2.5 text-[12.5px]" disabled={busy} onClick={() => act(() => clearReversalAlert(h.id), "Alert cleared")}>
                            <Check /> Clear
                          </Button>
                        )}
                        {h.status === "cleared" && <span className="text-[12px] text-oz-muted">Cleared</span>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {open.length > 0 && <span className="sr-only">{open.length} open alerts</span>}
      </Panel>

      <Panel
        title="Rules"
        description="Checked every day over the last N days. A publisher or offer is acted on once per rule until its alert is cleared."
        bodyClassName="px-0 pb-1"
        action={
          can && (
            <Button size="sm" onClick={() => setEdit({ d: { scope: "publisher", threshold: "25", minConversions: "20", windowDays: "30", action: "flag", enabled: true } })}>
              <Plus /> Add rule
            </Button>
          )
        }
      >
        <ul className="divide-y divide-oz-line">
          {data.rules.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <span className={cn("h-2 w-2 shrink-0 rounded-full", r.enabled ? "bg-oz-good" : "bg-oz-field-2")} aria-hidden="true" />
              <p className="min-w-0 flex-1 text-[13.5px] text-oz-ink">
                When a <b className="font-semibold">{r.scope}</b> has more than <b className="font-semibold">{r.threshold}%</b> reversed (at least {int(r.minConversions)} conversions in {r.windowDays} days) →{" "}
                <b className="font-semibold">{actionText(r.action).toLowerCase()}</b>
                {!r.enabled && <span className="ml-2 text-[12px] text-oz-muted">Off</span>}
                <span className="block text-[12px] text-oz-muted">
                  {r.openHits ? `${r.openHits} open alert${r.openHits === 1 ? "" : "s"} · ` : ""}
                  {r.lastRunAt ? `checked ${when(r.lastRunAt)}` : "not checked yet"}
                </span>
              </p>
              {can && (
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8"
                    onClick={() =>
                      setEdit({
                        id: r.id,
                        d: { scope: r.scope, threshold: String(r.threshold), minConversions: String(r.minConversions), windowDays: String(r.windowDays), action: r.action, enabled: r.enabled },
                      })
                    }
                  >
                    Edit
                  </Button>
                  <Button size="sm" variant="ghost" className="h-8 text-oz-bad" disabled={busy} onClick={() => act(() => deleteReversalRule(r.id), "Rule deleted")} aria-label="Delete rule">
                    <Trash2 />
                  </Button>
                </div>
              )}
            </li>
          ))}
          {data.rules.length === 0 && <li className="px-5 py-8 text-center text-[13.5px] text-oz-muted">No rules yet.</li>}
        </ul>
      </Panel>

      {edit && (
        <Dialog open onOpenChange={(o) => !o && setEdit(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{edit.id ? "Edit rule" : "New rule"}</DialogTitle>
              <DialogDescription>Acts automatically every day. Choose a limit that only real problems cross.</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-3">
              <label className="col-span-2 space-y-1.5 text-[12.5px] font-medium text-oz-body">
                Watch
                <select
                  value={edit.d.scope}
                  onChange={(e) => setEdit({ ...edit, d: { ...edit.d, scope: e.target.value as RuleDraft["scope"], action: "flag" } })}
                  className="mt-1 h-10 w-full rounded-lg border border-oz-field bg-oz-surface px-3 text-[13.5px] text-oz-ink"
                >
                  <option value="publisher">Each publisher</option>
                  <option value="offer">Each offer</option>
                </select>
              </label>
              <label className="space-y-1.5 text-[12.5px] font-medium text-oz-body">
                Reversed more than (%)
                <Input type="number" min={1} max={100} value={edit.d.threshold} onChange={(e) => setEdit({ ...edit, d: { ...edit.d, threshold: e.target.value } })} className="mt-1 h-10" />
              </label>
              <label className="space-y-1.5 text-[12.5px] font-medium text-oz-body">
                With at least (conversions)
                <Input type="number" min={5} value={edit.d.minConversions} onChange={(e) => setEdit({ ...edit, d: { ...edit.d, minConversions: e.target.value } })} className="mt-1 h-10" />
              </label>
              <label className="space-y-1.5 text-[12.5px] font-medium text-oz-body">
                Over the last (days)
                <Input type="number" min={1} max={180} value={edit.d.windowDays} onChange={(e) => setEdit({ ...edit, d: { ...edit.d, windowDays: e.target.value } })} className="mt-1 h-10" />
              </label>
              <label className="space-y-1.5 text-[12.5px] font-medium text-oz-body">
                Then
                <select
                  value={edit.d.action}
                  onChange={(e) => setEdit({ ...edit, d: { ...edit.d, action: e.target.value as RuleDraft["action"] } })}
                  className="mt-1 h-10 w-full rounded-lg border border-oz-field bg-oz-surface px-3 text-[13.5px] text-oz-ink"
                >
                  <option value="flag">Flag for review</option>
                  {edit.d.scope === "publisher" ? <option value="hold">Hold their payouts</option> : <option value="pause">Pause the offer</option>}
                </select>
              </label>
              <label className="col-span-2 flex items-center gap-2 text-[13.5px] text-oz-ink">
                <Switch checked={edit.d.enabled} onCheckedChange={(v) => setEdit({ ...edit, d: { ...edit.d, enabled: v } })} /> Rule is on
              </label>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEdit(null)}>
                Cancel
              </Button>
              <Button
                disabled={busy}
                onClick={() =>
                  start(async () => {
                    const r = await saveReversalRule(
                      { ...edit.d, threshold: Number(edit.d.threshold), minConversions: Number(edit.d.minConversions), windowDays: Number(edit.d.windowDays) },
                      edit.id,
                    )
                    if ("error" in r) return void toast.error(r.error)
                    toast.success("Rule saved")
                    setEdit(null)
                    router.refresh()
                  })
                }
              >
                {busy && <Loader2 className="animate-spin" />} Save rule
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      <HoldDialog row={holdFor} onClose={() => setHoldFor(null)} />
    </div>
  )
}

/* ------------------------------------------------------------------ history */

function filterSummary(f: ReversalFilters, pickers: ReversalPickers) {
  const name = (list: { id: number; name: string }[], id: number) => list.find((x) => x.id === id)?.name ?? `#${id}`
  const parts: string[] = []
  if (f.affiliateIds?.length) parts.push(f.affiliateIds.map((i) => name(pickers.publishers, i)).join(", "))
  if (f.offerIds?.length) parts.push(f.offerIds.map((i) => name(pickers.offers, i)).join(", "))
  if (f.networks?.length) parts.push(f.networks.join(", "))
  if (f.countries?.length) parts.push(f.countries.join(", "))
  if (f.subIds?.length) parts.push(`sub ${f.subIds.join(", ")}`)
  if (f.ips?.length) parts.push(`IP ${f.ips.slice(0, 3).join(", ")}${f.ips.length > 3 ? "…" : ""}`)
  if (f.maxSeconds) parts.push(`under ${f.maxSeconds}s`)
  if (f.from || f.to) parts.push(`${f.from ?? "start"} → ${f.to ?? "today"}`)
  return parts.join(" · ")
}

export function HistoryPanel({ data }: { data: ReversalsOverview }) {
  const router = useRouter()
  const [busy, start] = useTransition()
  const [undo, setUndo] = useState<number | null>(null)
  const batch = data.batches.find((b) => b.id === undo)
  return (
    <Panel title="Bulk reversals" description="Every batch, who ran it and why. Undo puts the money and statuses back." bodyClassName="px-0 pb-1">
      {data.batches.length === 0 ? (
        <p className="px-5 py-10 text-center text-[13.5px] text-oz-muted">No bulk reversals yet.</p>
      ) : (
        <ul className="divide-y divide-oz-line">
          {data.batches.map((b) => (
            <li key={b.id} className={cn("flex flex-wrap items-start gap-4 px-5 py-3.5", b.status === "undone" && "opacity-60")}>
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-medium text-oz-ink">
                  {int(b.conversions)} conversion{b.conversions === 1 ? "" : "s"} · {money(b.amount)}
                  {b.source === "rule" && <span className="ml-2 rounded-md bg-oz-soft-2 px-1.5 py-0.5 text-[11px] font-semibold text-oz-body">Rule</span>}
                  {b.status === "undone" && <span className="ml-2 rounded-md bg-oz-soft-2 px-1.5 py-0.5 text-[11px] font-semibold text-oz-body">Undone</span>}
                </p>
                <p className="mt-0.5 text-[13px] text-oz-body">&ldquo;{b.reason}&rdquo;</p>
                <p className="mt-0.5 truncate text-[12px] text-oz-muted">
                  #{b.id} · {b.by} · {when(b.at)}
                  {filterSummary(b.filters, data.pickers) ? ` · ${filterSummary(b.filters, data.pickers)}` : ""}
                  {b.undoneAt ? ` · undone by ${b.undoneBy} ${when(b.undoneAt)}` : ""}
                </p>
              </div>
              {b.status === "done" && data.canManage && (
                <Button size="sm" variant="outline" onClick={() => setUndo(b.id)}>
                  <RotateCcw /> Undo
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {batch && (
        <Dialog open onOpenChange={(o) => !o && setUndo(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Undo batch #{batch.id}?</DialogTitle>
              <DialogDescription>
                {int(batch.conversions)} conversions go back to approved or pending, and {money(batch.amount)} goes back to the publishers. Conversions changed since then are left as they are.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setUndo(null)}>
                <X /> Keep it
              </Button>
              <Button
                disabled={busy}
                onClick={() =>
                  start(async () => {
                    const r = await undoReversalBatch(batch.id)
                    if ("error" in r) return void toast.error(r.error)
                    toast.success(`${int(r.count)} conversions restored (${money(r.amount)})`)
                    setUndo(null)
                    router.refresh()
                  })
                }
              >
                {busy && <Loader2 className="animate-spin" />} Undo batch
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </Panel>
  )
}

