"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { AlertTriangle, Check, ChevronRight, Clock, LayoutGrid, Loader2, Lock, Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { EmptyState } from "@/components/shared/ui-kit"
import { LocalTime } from "@/components/shared/local-time"
import { reviewOfferwall, toggleOfferwallActive } from "@/app/actions/admin-offerwall"
import type { WallSummary } from "@/app/actions/offerwall-console"

const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

type Filter = "all" | "review" | "live" | "paused"

export function WallsList({ walls: initial, canManage = true }: { walls: WallSummary[]; canManage?: boolean }) {
  const [walls, setWalls] = useState(initial)
  const [query, setQuery] = useState("")
  const [busy, setBusy] = useState<number | null>(null)
  const pending = walls.filter((w) => w.review === "pending").length
  const [filter, setFilter] = useState<Filter>(pending ? "review" : "all")
  const [rejecting, setRejecting] = useState<WallSummary | null>(null)
  const [note, setNote] = useState("")

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return walls.filter((w) => {
      if (filter === "review" && w.review !== "pending") return false
      if (filter === "live" && !w.isActive) return false
      if (filter === "paused" && w.isActive) return false
      return !q || `${w.name} ${w.publisherName ?? ""} ${w.publisherAffId ?? ""} ${w.id}`.toLowerCase().includes(q)
    })
  }, [walls, query, filter])

  async function decide(w: WallSummary, decision: "approve" | "reject", reason?: string) {
    setBusy(w.id)
    try {
      await reviewOfferwall(w.id, decision, reason)
      setWalls((list) =>
        list.map((x) => (x.id === w.id ? { ...x, isActive: decision === "approve", review: decision === "approve" ? "approved" : "rejected", reviewNote: reason ?? null } : x)),
      )
      toast.success(decision === "approve" ? `${w.name} approved and live` : `${w.name} turned down. The publisher was emailed.`)
      setRejecting(null)
      setNote("")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save")
    } finally {
      setBusy(null)
    }
  }

  const filters: { id: Filter; label: string; n: number }[] = [
    { id: "all", label: "All", n: walls.length },
    { id: "review", label: "Waiting for review", n: pending },
    { id: "live", label: "Live", n: walls.filter((w) => w.isActive).length },
    { id: "paused", label: "Paused", n: walls.filter((w) => !w.isActive).length },
  ]

  async function toggle(w: WallSummary, next: boolean) {
    setBusy(w.id)
    try {
      await toggleOfferwallActive(w.id, next)
      setWalls((list) => list.map((x) => (x.id === w.id ? { ...x, isActive: next, review: next ? "approved" : "suspended" } : x)))
      toast.success(`${w.name} is ${next ? "live" : "paused"}`)
    } catch {
      toast.error("Couldn't change that wall")
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="overflow-hidden rounded-2xl bg-[#0C0C12] ring-1 ring-white/[0.06] shadow-[0_18px_40px_-34px_rgba(28,20,66,0.35)]">
      <div className="flex flex-col gap-3 border-b border-white/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#ECEBF5]">All walls</h2>
          <p className="text-[13px] text-[#A3A1B5]">Last 30 days. Tap a wall to see everything about it.</p>
        </div>
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A3A1B5]" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search wall or publisher" className="pl-10" />
        </div>
      </div>
      <div className="flex gap-1.5 overflow-x-auto border-b border-white/[0.06] px-4 py-2.5 sm:px-6" role="tablist" aria-label="Filter walls">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors ${
              filter === f.id ? "bg-[#8B6CFF] text-white" : "text-[#A3A1B5] hover:bg-[#8B6CFF]/[0.12] hover:text-[#ECEBF5]"
            }`}
          >
            {f.label}
            <span
              className={`rounded-full px-1.5 text-[11.5px] tabular-nums ${
                filter === f.id ? "bg-white/20" : f.id === "review" && f.n > 0 ? "bg-[#FFC857]/[0.12] text-[#FFC857]" : "bg-white/[0.06]"
              }`}
            >
              {f.n}
            </span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <EmptyState
          icon={filter === "review" ? Check : LayoutGrid}
          title={filter === "review" && !query ? "Nothing waiting for review" : walls.length ? "No wall matches" : "No offerwalls yet"}
          description={filter === "review" && !query ? "New walls show up here when approval is on." : walls.length ? "Try another name or filter." : "Publishers create walls from their dashboard."}
        />
      ) : (
        <ul className="divide-y divide-white/[0.06]">
          {shown.map((w) => {
            const cr = w.clicks30 ? (w.conversions30 / w.clicks30) * 100 : 0
            return (
              <li key={w.id} className="relative flex items-center gap-3 px-4 py-4 hover:bg-[#8B6CFF]/[0.06] sm:px-6" style={{ contentVisibility: "auto", containIntrinsicSize: "0 92px" }}>
                <Link href={`/dashboard/offerwalls/${w.id}`} className="absolute inset-0" aria-label={`Open ${w.name}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-[15px] font-semibold text-[#ECEBF5]">{w.name}</p>
                    {w.review === "pending" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFC857]/[0.12] px-2 py-0.5 text-[11.5px] font-semibold text-[#FFC857]">
                        <Clock className="h-3 w-3" /> Waiting for review
                      </span>
                    ) : (
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${w.isActive ? "bg-[#4BE3B0]/[0.12] text-[#4BE3B0]" : w.review === "rejected" || w.review === "suspended" ? "bg-[#FF8A80]/[0.12] text-[#FF8A80]" : "bg-[#8B6CFF]/[0.12] text-[#A3A1B5]"}`}>
                        {!w.isActive && w.review === "suspended" && <Lock className="h-3 w-3" />}
                        {w.isActive ? "Live" : w.review === "rejected" ? "Turned down" : w.review === "suspended" ? "Paused by team" : "Paused"}
                      </span>
                    )}
                    {!w.hasPostback && w.isActive && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFC857]/[0.12] px-2 py-0.5 text-[11.5px] font-semibold text-[#FFC857]">
                        <AlertTriangle className="h-3 w-3" /> No reward URL
                      </span>
                    )}
                    {w.failedPostbacks7d > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FF8A80]/[0.12] px-2 py-0.5 text-[11.5px] font-semibold text-[#FF8A80]">
                        <AlertTriangle className="h-3 w-3" /> {w.failedPostbacks7d} failed postback{w.failedPostbacks7d === 1 ? "" : "s"}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[12.5px] text-[#A3A1B5]">
                    {w.publisherName ?? "Unknown publisher"}
                    {w.publisherAffId ? ` · ${w.publisherAffId}` : ""} · {w.currencyName} · {w.pointsPerDollar.toLocaleString("en-US")}/$1 · users get {w.userPayoutPercent}%
                  </p>
                  <div className="mt-2.5 grid grid-cols-3 gap-x-4 gap-y-1 text-[12.5px] sm:grid-cols-6">
                    <Stat label="Clicks" value={w.clicks30.toLocaleString("en-US")} />
                    <Stat label="Conversions" value={w.conversions30.toLocaleString("en-US")} />
                    <Stat label="Conv. rate" value={`${cr.toFixed(1)}%`} />
                    <Stat label="Publisher earned" value={money(w.payout30)} />
                    <Stat label="Users" value={w.users30.toLocaleString("en-US")} />
                    <Stat label="Last activity" value={w.lastActivity ? <LocalTime value={w.lastActivity} mode="short" /> : "—"} />
                  </div>
                </div>
                <div className="relative z-10 flex shrink-0 items-center gap-2">
                  {w.review === "pending" && canManage ? (
                    <div className="flex flex-col gap-1.5 sm:flex-row">
                      <Button size="sm" disabled={busy === w.id} onClick={() => decide(w, "approve")} className="bg-emerald-600 hover:bg-emerald-700">
                        {busy === w.id ? <Loader2 className="animate-spin" /> : <Check />} Approve
                      </Button>
                      <Button size="sm" variant="outline" disabled={busy === w.id} onClick={() => setRejecting(w)}>
                        <X /> Turn down
                      </Button>
                    </div>
                  ) : canManage ? (
                    <Switch checked={w.isActive} disabled={busy === w.id} onCheckedChange={(v) => toggle(w, v)} aria-label={`${w.isActive ? "Pause" : "Turn on"} ${w.name}`} />
                  ) : null}
                </div>
                <ChevronRight className="hidden h-4 w-4 shrink-0 text-[#A3A1B5] sm:block" />
              </li>
            )
          })}
        </ul>
      )}

      <Dialog open={!!rejecting} onOpenChange={(o) => !o && setRejecting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Turn down {rejecting?.name}?</DialogTitle>
            <DialogDescription>The wall stays off. The publisher gets your note by email and on their wall page.</DialogDescription>
          </DialogHeader>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} maxLength={600} placeholder="What should they change? e.g. The reward rate looks too high for your audience." autoFocus />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejecting(null)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={!rejecting || busy === rejecting.id || note.trim().length < 4} onClick={() => rejecting && decide(rejecting, "reject", note)}>
              {rejecting && busy === rejecting.id && <Loader2 className="animate-spin" />} Turn down
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-[11.5px] text-[#A3A1B5]">{label}</p>
      <p className="truncate font-semibold tabular-nums text-[#ECEBF5]">{value}</p>
    </div>
  )
}
