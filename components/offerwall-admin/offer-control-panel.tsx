"use client"

import { formatMoney } from "@/lib/money"
import { useState, useTransition } from "react"
import { toast } from "sonner"
import { Eye, EyeOff, Gift, Search, Sparkles, Star, Zap } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { EmptyState, Panel } from "@/components/shared/ui-kit"
import { LocalTime } from "@/components/shared/local-time"
import { OfferIcon } from "@/components/home/offer-icon"
import {
  createBoost,
  endBoost,
  getOfferControl,
  setOfferRule,
  type BoostRow,
  type OfferControlRow,
} from "@/app/actions/offerwall-console"

type View = "all" | "hidden" | "featured"

// datetime-local wants local "YYYY-MM-DDTHH:mm".
function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function nextWeekend(): [Date, Date] {
  const now = new Date()
  const start = new Date(now)
  const day = now.getDay() // 0 Sun .. 6 Sat
  const toSat = day === 6 ? 0 : day === 0 ? -1 : 6 - day
  start.setDate(now.getDate() + toSat)
  start.setHours(0, 0, 0, 0)
  const begin = start < now ? now : start
  const end = new Date(start)
  end.setDate(start.getDate() + 2)
  return [begin, end]
}

export function OfferControlPanel({
  wallId,
  walls,
  initial,
}: {
  wallId: number | null
  walls: { id: number; name: string; publisher: string | null }[]
  initial: { offers: OfferControlRow[]; boosts: BoostRow[]; counts: { hidden: number; featured: number } }
}) {
  const [offers, setOffers] = useState(initial.offers)
  const [boosts, setBoosts] = useState(initial.boosts)
  const [counts, setCounts] = useState(initial.counts)
  const [query, setQuery] = useState("")
  const [view, setView] = useState<View>("all")
  const [loading, startLoad] = useTransition()
  const [busyOffer, setBusyOffer] = useState<number | null>(null)

  const [boostOpen, setBoostOpen] = useState(false)
  const [boost, setBoost] = useState(() => {
    const now = new Date()
    const end = new Date(now.getTime() + 24 * 3600 * 1000)
    return { multiplier: "2", label: "", start: toLocalInput(now), end: toLocalInput(end), wall: String(wallId ?? 0) }
  })
  const [savingBoost, setSavingBoost] = useState(false)

  const scopeName = wallId === null ? "every wall" : "this wall"

  function reload(next: { q?: string; v?: View } = {}) {
    startLoad(async () => {
      try {
        const data = await getOfferControl({ wallId, search: next.q ?? query, view: next.v ?? view })
        setOffers(data.offers)
        setBoosts(data.boosts)
        setCounts(data.counts)
      } catch {
        toast.error("Couldn't load offers")
      }
    })
  }

  async function setRule(o: OfferControlRow, action: "hide" | "feature" | null) {
    setBusyOffer(o.id)
    try {
      await setOfferRule({ wallId: wallId ?? 0, offerId: o.id, action })
      setOffers((list) => list.map((x) => (x.id === o.id ? { ...x, rule: action } : x)))
      setCounts((c) => {
        const next = { ...c }
        if (o.rule === "hide") next.hidden--
        if (o.rule === "feature") next.featured--
        if (action === "hide") next.hidden++
        if (action === "feature") next.featured++
        return next
      })
      toast.success(
        action === "hide" ? `Hidden on ${scopeName}` : action === "feature" ? `Featured on ${scopeName}` : "Back to normal",
      )
    } catch {
      toast.error("Couldn't save")
    } finally {
      setBusyOffer(null)
    }
  }

  async function saveBoost() {
    setSavingBoost(true)
    try {
      const res = await createBoost({
        wallId: Number(boost.wall),
        multiplier: Number(boost.multiplier),
        label: boost.label,
        startsAt: new Date(boost.start).toISOString(),
        endsAt: new Date(boost.end).toISOString(),
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success("Boost saved")
      setBoostOpen(false)
      reload()
    } catch {
      toast.error("Couldn't save the boost")
    } finally {
      setSavingBoost(false)
    }
  }

  async function stopBoost(id: number) {
    try {
      await endBoost(id)
      toast.success("Boost ended")
      reload()
    } catch {
      toast.error("Couldn't end the boost")
    }
  }

  const presets: { label: string; range: () => [Date, Date] }[] = [
    { label: "Next 24 hours", range: () => [new Date(), new Date(Date.now() + 24 * 3600e3)] },
    { label: "This weekend", range: nextWeekend },
    { label: "Next 7 days", range: () => [new Date(), new Date(Date.now() + 7 * 24 * 3600e3)] },
  ]

  return (
    <div className="space-y-5">
      <Panel
        icon={Zap}
        title="Points boosts"
        description="Users earn more points while a boost runs, and the wall shows a banner. Publisher payouts don't change; the extra points are in the publisher's own currency."
        action={
          <Button size="sm" onClick={() => setBoostOpen((v) => !v)} className="gap-1.5">
            <Zap className="h-4 w-4" /> {boostOpen ? "Close" : "New boost"}
          </Button>
        }
      >
        {boostOpen && (
          <div className="mb-4 space-y-3 rounded-xl bg-white/[0.03] p-4">
            <div>
              <p className="text-[12.5px] font-medium text-[#A3A1B5]">How much more</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {["1.5", "2", "3"].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setBoost((b) => ({ ...b, multiplier: m }))}
                    className={`pressable rounded-full px-4 py-1.5 text-[13.5px] font-semibold ring-1 ring-inset ${
                      boost.multiplier === m ? "bg-[#8B6CFF] text-white ring-white/30" : "bg-[#0C0C12] text-[#ECEBF5] ring-white/10"
                    }`}
                  >
                    {m}x
                  </button>
                ))}
                <Input
                  type="number"
                  step="0.1"
                  min="1.1"
                  max="10"
                  value={boost.multiplier}
                  onChange={(e) => setBoost((b) => ({ ...b, multiplier: e.target.value }))}
                  className="h-9 w-24 bg-[#0C0C12]"
                  aria-label="Custom multiplier"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {presets.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    const [s, e] = p.range()
                    setBoost((b) => ({ ...b, start: toLocalInput(s), end: toLocalInput(e) }))
                  }}
                  className="pressable rounded-full bg-[#0C0C12] px-3 py-1 text-[12.5px] font-semibold text-[#ECEBF5] ring-1 ring-inset ring-white/10"
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-[12.5px] font-medium text-[#A3A1B5]">Starts</span>
                <Input type="datetime-local" value={boost.start} onChange={(e) => setBoost((b) => ({ ...b, start: e.target.value }))} className="mt-1 bg-[#0C0C12]" />
              </label>
              <label className="block">
                <span className="text-[12.5px] font-medium text-[#A3A1B5]">Ends</span>
                <Input type="datetime-local" value={boost.end} onChange={(e) => setBoost((b) => ({ ...b, end: e.target.value }))} className="mt-1 bg-[#0C0C12]" />
              </label>
              <label className="block">
                <span className="text-[12.5px] font-medium text-[#A3A1B5]">Banner text (optional)</span>
                <Input value={boost.label} onChange={(e) => setBoost((b) => ({ ...b, label: e.target.value }))} placeholder={`${boost.multiplier}x points weekend`} className="mt-1 bg-[#0C0C12]" />
              </label>
              {wallId === null && (
                <label className="block">
                  <span className="text-[12.5px] font-medium text-[#A3A1B5]">Which walls</span>
                  <select
                    value={boost.wall}
                    onChange={(e) => setBoost((b) => ({ ...b, wall: e.target.value }))}
                    className="mt-1 h-11 w-full rounded-xl border border-white/[0.1] bg-[#0C0C12] px-3 text-[14px]"
                  >
                    <option value="0">Every wall</option>
                    {walls.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                        {w.publisher ? ` (${w.publisher})` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <div className="flex justify-end">
              <Button onClick={saveBoost} disabled={savingBoost}>
                {savingBoost ? "Saving…" : "Save boost"}
              </Button>
            </div>
          </div>
        )}

        {boosts.length === 0 ? (
          <p className="text-[13.5px] text-[#A3A1B5]">No boosts in the last 30 days.</p>
        ) : (
          <ul className="space-y-2">
            {boosts.map((b) => (
              <li key={b.id} className="flex items-center gap-3 rounded-2xl bg-white/[0.03] px-3.5 py-2.5">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${
                    b.state === "running" ? "bg-amber-400 text-[#FFC857]" : "bg-[#0C0C12] text-[#A3A1B5] ring-1 ring-inset ring-white/10"
                  }`}
                >
                  {b.multiplier}x
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold text-[#ECEBF5]">
                    {b.label || `${b.multiplier}x points`}{" "}
                    <span className="font-medium text-[#A3A1B5]">· {b.wallId === 0 ? "every wall" : b.wallName ?? `wall #${b.wallId}`}</span>
                  </p>
                  <p className="truncate text-[12px] text-[#A3A1B5]">
                    {b.state === "running" ? "Running" : b.state === "scheduled" ? "Starts" : "Ended"}{" "}
                    {b.state === "scheduled" ? <LocalTime value={b.startsAt} mode="short" /> : null}
                    {b.state !== "scheduled" ? (
                      <>
                        · {b.state === "running" ? "ends" : ""} <LocalTime value={b.endsAt} mode="short" />
                      </>
                    ) : (
                      <>
                        {" "}
                        → <LocalTime value={b.endsAt} mode="short" />
                      </>
                    )}
                  </p>
                </div>
                {b.state !== "ended" && (
                  <Button size="sm" variant="outline" onClick={() => stopBoost(b.id)}>
                    {b.state === "running" ? "End now" : "Cancel"}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel
        icon={Gift}
        title="Offers on the wall"
        description={`Hide offers that don't belong on ${scopeName}, or feature the ones you want users to see first.`}
        bodyClassName="px-0 sm:px-0"
      >
        <div className="flex flex-col gap-2 px-5 pb-3 sm:flex-row sm:items-center sm:px-6">
          <form
            className="relative flex-1"
            onSubmit={(e) => {
              e.preventDefault()
              reload()
            }}
          >
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A3A1B5]" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search offers, then press Enter" className="pl-10" />
          </form>
          <div className="flex gap-1.5">
            {(
              [
                ["all", "All"],
                ["featured", `Featured (${counts.featured})`],
                ["hidden", `Hidden (${counts.hidden})`],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                type="button"
                onClick={() => {
                  setView(v)
                  reload({ v })
                }}
                className={`pressable shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-semibold ring-1 ring-inset ${
                  view === v ? "bg-[#8B6CFF] text-white ring-white/30" : "bg-[#0C0C12] text-[#ECEBF5] ring-white/10"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className={loading ? "opacity-60 transition-opacity" : "transition-opacity"}>
          {offers.length === 0 ? (
            <EmptyState icon={Gift} title="No offers here" description={view === "all" ? "Try another search." : `Nothing is ${view} on ${scopeName}.`} />
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {offers.map((o) => (
                <li key={o.id} className="flex items-center gap-3 px-5 py-3 sm:px-6" style={{ contentVisibility: "auto", containIntrinsicSize: "0 72px" }}>
                  <OfferIcon src={o.image} name={o.name} className={`h-11 w-11 shrink-0 rounded-xl ${o.rule === "hide" ? "opacity-40" : ""}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className={`truncate text-[14px] font-semibold ${o.rule === "hide" ? "text-[#A3A1B5] line-through" : "text-[#ECEBF5]"}`}>{o.name}</p>
                      {o.rule === "feature" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFC857]/[0.12] px-2 py-0.5 text-[11.5px] font-semibold text-[#FFC857]">
                          <Star className="h-3 w-3" /> Featured
                        </span>
                      )}
                      {o.rule === "hide" && <span className="rounded-full bg-[#8B6CFF]/[0.12] px-2 py-0.5 text-[11.5px] font-semibold text-[#A3A1B5]">Hidden</span>}
                      {!o.rule && o.inherited && (
                        <span className="rounded-full bg-[#8B6CFF]/[0.12] px-2 py-0.5 text-[11.5px] font-semibold text-[#A3A1B5]">
                          {o.inherited === "hide" ? "Hidden on every wall" : "Featured on every wall"}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[12.5px] text-[#A3A1B5]">
                      {formatMoney(o.payout)} · {o.category || "Other"}
                      {o.source ? ` · ${o.source.replace(/^network:/, "")}` : ""} · {o.clicks30} clicks, {o.conversions30} conversions (30d)
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <Button
                      size="sm"
                      variant={o.rule === "feature" ? "default" : "outline"}
                      disabled={busyOffer === o.id}
                      onClick={() => setRule(o, o.rule === "feature" ? null : "feature")}
                      aria-label={o.rule === "feature" ? `Stop featuring ${o.name}` : `Feature ${o.name}`}
                      className="gap-1"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span className="hidden sm:inline">{o.rule === "feature" ? "Featured" : "Feature"}</span>
                    </Button>
                    <Button
                      size="sm"
                      variant={o.rule === "hide" ? "default" : "outline"}
                      disabled={busyOffer === o.id}
                      onClick={() => setRule(o, o.rule === "hide" ? null : "hide")}
                      aria-label={o.rule === "hide" ? `Show ${o.name}` : `Hide ${o.name}`}
                      className="gap-1"
                    >
                      {o.rule === "hide" ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                      <span className="hidden sm:inline">{o.rule === "hide" ? "Show" : "Hide"}</span>
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Panel>
    </div>
  )
}
