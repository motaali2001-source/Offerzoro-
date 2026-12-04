"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { AlertTriangle, ChevronRight, LayoutGrid, Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { EmptyState } from "@/components/shared/ui-kit"
import { LocalTime } from "@/components/shared/local-time"
import { toggleOfferwallActive } from "@/app/actions/admin-offerwall"
import type { WallSummary } from "@/app/actions/offerwall-console"

const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export function WallsList({ walls: initial }: { walls: WallSummary[] }) {
  const [walls, setWalls] = useState(initial)
  const [query, setQuery] = useState("")
  const [busy, setBusy] = useState<number | null>(null)

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return walls
    return walls.filter((w) => `${w.name} ${w.publisherName ?? ""} ${w.publisherAffId ?? ""} ${w.id}`.toLowerCase().includes(q))
  }, [walls, query])

  async function toggle(w: WallSummary, next: boolean) {
    setBusy(w.id)
    try {
      await toggleOfferwallActive(w.id, next)
      setWalls((list) => list.map((x) => (x.id === w.id ? { ...x, isActive: next } : x)))
      toast.success(`${w.name} is ${next ? "live" : "paused"}`)
    } catch {
      toast.error("Couldn't change that wall")
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="overflow-hidden rounded-[24px] bg-white ring-1 ring-[#0B0A1F]/[0.06] shadow-[0_18px_40px_-34px_rgba(11,10,31,0.35)]">
      <div className="flex flex-col gap-3 border-b border-[#0B0A1F]/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#0B0A1F]">All walls</h2>
          <p className="text-[13px] text-[#6B6A80]">Last 30 days. Tap a wall to see everything about it.</p>
        </div>
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B0A1F]/40" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search wall or publisher" className="pl-10" />
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState icon={LayoutGrid} title={walls.length ? "No wall matches" : "No offerwalls yet"} description={walls.length ? "Try another name." : "Publishers create walls from their dashboard."} />
      ) : (
        <ul className="divide-y divide-[#0B0A1F]/[0.06]">
          {shown.map((w) => {
            const cr = w.clicks30 ? (w.conversions30 / w.clicks30) * 100 : 0
            return (
              <li key={w.id} className="relative flex items-center gap-3 px-4 py-4 hover:bg-[#FAFAFD] sm:px-6" style={{ contentVisibility: "auto", containIntrinsicSize: "0 92px" }}>
                <Link href={`/dashboard/offerwalls/${w.id}`} className="absolute inset-0" aria-label={`Open ${w.name}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-[15px] font-semibold text-[#0B0A1F]">{w.name}</p>
                    <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${w.isActive ? "bg-emerald-50 text-emerald-700" : "bg-[#F2F1F8] text-[#6B6A80]"}`}>
                      {w.isActive ? "Live" : "Paused"}
                    </span>
                    {!w.hasPostback && w.isActive && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11.5px] font-semibold text-amber-800">
                        <AlertTriangle className="h-3 w-3" /> No reward URL
                      </span>
                    )}
                    {w.failedPostbacks7d > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11.5px] font-semibold text-rose-700">
                        <AlertTriangle className="h-3 w-3" /> {w.failedPostbacks7d} failed postback{w.failedPostbacks7d === 1 ? "" : "s"}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[12.5px] text-[#6B6A80]">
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
                  <Switch checked={w.isActive} disabled={busy === w.id} onCheckedChange={(v) => toggle(w, v)} aria-label={`${w.isActive ? "Pause" : "Turn on"} ${w.name}`} />
                </div>
                <ChevronRight className="hidden h-4 w-4 shrink-0 text-[#6B6A80] sm:block" />
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-[11.5px] text-[#6B6A80]">{label}</p>
      <p className="truncate font-semibold tabular-nums text-[#0B0A1F]">{value}</p>
    </div>
  )
}
