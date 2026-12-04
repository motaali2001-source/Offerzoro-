"use client"

import { formatMoney } from "@/lib/money"
import { useEffect, useMemo, useRef, useState } from "react"
import {
  ArrowDownWideNarrow,
  ChevronLeft,
  ChevronRight,
  Globe,
  ListChecks,
  Monitor,
  Search,
  Smartphone,
  TrendingUp,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { GetLinkButton } from "@/components/publisher/get-link-button"
import { OfferIcon } from "@/components/home/offer-icon"
import { EmptyState } from "@/components/shared/ui-kit"
import { cn } from "@/lib/utils"

interface ConversionEvent {
  id?: string
  action?: string
  payout?: number
}

interface Offer {
  id: number
  name: string
  description: string | null
  image: string | null
  category: string
  payoutAmount: string
  payoutType?: string | null
  countries: string[] | null
  devices: string[] | null
  epc: string | null
  popularity?: number | null
  conversionEvents?: ConversionEvent[] | null
}

interface MyOffer {
  offerId: number
  trackingLink: string | null
}

interface OffersListProps {
  offers: Offer[]
  myOffers: MyOffer[]
  initialQuery?: string
}

const PAGE_SIZE = 24

const SORTS = {
  popular: "Most popular",
  payout: "Highest payout",
  epc: "Best EPC",
  name: "A to Z",
} as const
type SortKey = keyof typeof SORTS

function flag(code: string | null): string {
  if (!code || code.length !== 2) return ""
  try {
    return String.fromCodePoint(...code.toUpperCase().split("").map((c) => 127397 + c.charCodeAt(0)))
  } catch {
    return ""
  }
}

const titleCase = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)
const num = (v: string | null | undefined) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

function DeviceIcons({ devices }: { devices: string[] | null }) {
  if (!devices || devices.length === 0) {
    return (
      <span className="inline-flex items-center gap-1" title="All devices">
        <Globe className="h-3.5 w-3.5" /> All
      </span>
    )
  }
  const mobile = devices.some((d) => d === "android" || d === "ios" || d === "mobile")
  const desktop = devices.includes("desktop")
  return (
    <span className="inline-flex items-center gap-1.5" title={devices.join(", ")}>
      {mobile && <Smartphone className="h-3.5 w-3.5" />}
      {desktop && <Monitor className="h-3.5 w-3.5" />}
      <span className="capitalize">{devices.length > 2 ? `${devices.length} devices` : devices.join(" · ")}</span>
    </span>
  )
}

function Countries({ countries }: { countries: string[] | null }) {
  if (!countries || countries.length === 0) {
    return (
      <span className="inline-flex items-center gap-1">
        <Globe className="h-3.5 w-3.5" /> Worldwide
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1" title={countries.join(", ")}>
      <span className="text-[14px] leading-none">{countries.slice(0, 3).map(flag).join(" ")}</span>
      {countries.length > 3 && <span className="text-[#0B0A1F]/45">+{countries.length - 3}</span>}
    </span>
  )
}

export function OffersList({ offers, myOffers, initialQuery = "" }: OffersListProps) {
  const [search, setSearch] = useState(initialQuery)
  const [category, setCategory] = useState("all")
  const [sort, setSort] = useState<SortKey>("popular")
  const [selected, setSelected] = useState<Offer | null>(null)
  const [page, setPage] = useState(1)
  const topRef = useRef<HTMLDivElement>(null)

  const categories = useMemo(() => {
    const counts = new Map<string, number>()
    for (const o of offers) counts.set(o.category, (counts.get(o.category) || 0) + 1)
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1])
  }, [offers])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = offers.filter((o) => {
      const matchesSearch = !q || o.name.toLowerCase().includes(q) || String(o.id) === q
      return matchesSearch && (category === "all" || o.category === category)
    })
    const sorted = [...list]
    if (sort === "payout") sorted.sort((a, b) => num(b.payoutAmount) - num(a.payoutAmount))
    else if (sort === "epc") sorted.sort((a, b) => num(b.epc) - num(a.epc))
    else if (sort === "name") sorted.sort((a, b) => a.name.localeCompare(b.name))
    else sorted.sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))
    return sorted
  }, [offers, search, category, sort])

  useEffect(() => setPage(1), [search, category, sort])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const goTo = (p: number) => {
    setPage(p)
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const linkFor = useMemo(() => new Map(myOffers.map((o) => [o.offerId, o.trackingLink])), [myOffers])

  return (
    <div ref={topRef} className="scroll-mt-24 space-y-4">
      {/* Toolbar */}
      <div className="rounded-[24px] bg-white p-3 ring-1 ring-[#0B0A1F]/[0.06] shadow-[0_14px_34px_-30px_rgba(11,10,31,0.35)] sm:p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B0A1F]/40" />
            <Input
              type="search"
              inputMode="search"
              placeholder="Search by offer name or ID"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 pr-10 [&::-webkit-search-cancel-button]:hidden"
              aria-label="Search offers"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[#0B0A1F]/45 hover:bg-[#0B0A1F]/[0.06] hover:text-[#0B0A1F]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <label className="relative flex items-center">
            <ArrowDownWideNarrow className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#0B0A1F]/45" />
            <span className="sr-only">Sort offers</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="h-11 w-full appearance-none rounded-xl border border-[#E4E2EE] bg-[#F7F6FC] pl-10 pr-9 text-[14px] font-medium text-[#0B0A1F] outline-none focus:border-[#7C6CFF] focus:bg-white focus:ring-4 focus:ring-[#6C5CFF]/15 sm:w-[190px]"
            >
              {Object.entries(SORTS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <ChevronRight className="pointer-events-none absolute right-3 h-4 w-4 rotate-90 text-[#0B0A1F]/40" />
          </label>
        </div>

        <div className="-mx-3 mt-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5 [scrollbar-width:none] sm:-mx-4 sm:px-4 [&::-webkit-scrollbar]:hidden">
          {[["all", offers.length] as [string, number], ...categories].map(([cat, count]) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              aria-pressed={category === cat}
              className={cn(
                "inline-flex h-9 shrink-0 select-none items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-[background-color,color,transform] duration-150 active:scale-95",
                category === cat ? "bg-[#0B0A1F] text-white" : "bg-[#0B0A1F]/[0.05] text-[#0B0A1F]/65 hover:bg-[#0B0A1F]/[0.09] hover:text-[#0B0A1F]",
              )}
            >
              {cat === "all" ? "All" : titleCase(cat)}
              <span className={cn("tabular-nums", category === cat ? "text-white/55" : "text-[#0B0A1F]/35")}>{count}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between px-1 text-[13px] text-[#6B6A80]">
        <span>
          {filtered.length === 0
            ? "No offers match"
            : `${filtered.length.toLocaleString("en-US")} offer${filtered.length === 1 ? "" : "s"}`}
        </span>
        {totalPages > 1 && (
          <span className="tabular-nums">
            Page {currentPage} of {totalPages}
          </span>
        )}
      </div>

      {/* Offer list */}
      <div className="overflow-hidden rounded-[24px] bg-white ring-1 ring-[#0B0A1F]/[0.06] shadow-[0_18px_40px_-34px_rgba(11,10,31,0.35)]">
        <div className="hidden grid-cols-[minmax(0,2.4fr)_minmax(0,0.8fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)_120px] items-center gap-4 border-b border-[#0B0A1F]/[0.06] px-5 py-3 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#0B0A1F]/45 lg:grid">
          <span>Offer</span>
          <span>Payout</span>
          <span>EPC</span>
          <span>Devices</span>
          <span>Countries</span>
          <span className="text-right">Link</span>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No offers found"
            description="Try another name, or clear the filters to see every available offer."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch("")
                  setCategory("all")
                }}
              >
                Clear filters
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-[#0B0A1F]/[0.05]">
            {paged.map((offer) => (
              <li
                key={offer.id}
                className="group grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3.5 py-3 transition-colors hover:bg-[#F7F6FC] sm:px-5 lg:grid-cols-[minmax(0,2.4fr)_minmax(0,0.8fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)_120px] lg:gap-4"
                onClick={() => setSelected(offer)}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <OfferIcon src={offer.image} name={offer.name} className="h-12 w-12 shrink-0 rounded-[14px] text-[16px]" />
                  <div className="min-w-0">
                    <p className="truncate text-[14.5px] font-semibold tracking-[-0.01em] text-[#0B0A1F]">{offer.name}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 truncate text-[12.5px] text-[#6B6A80]">
                      <span>{titleCase(offer.category)}</span>
                      <span className="text-[#0B0A1F]/20">·</span>
                      <span className="font-mono text-[11.5px]">#{offer.id}</span>
                    </p>
                    {/* phone-only meta line */}
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-[#0B0A1F]/55 lg:hidden">
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                        <TrendingUp className="h-3 w-3" /> EPC ${num(offer.epc).toFixed(2)}
                      </span>
                      <Countries countries={offer.countries} />
                    </p>
                  </div>
                </div>

                <span className="hidden text-[15px] font-semibold tabular-nums text-[#0B0A1F] lg:block">{formatMoney(num(offer.payoutAmount))}</span>
                <span className="hidden text-[14px] font-medium tabular-nums text-emerald-700 lg:block">${num(offer.epc).toFixed(2)}</span>
                <span className="hidden text-[13px] text-[#0B0A1F]/65 lg:block">
                  <DeviceIcons devices={offer.devices} />
                </span>
                <span className="hidden text-[13px] text-[#0B0A1F]/65 lg:block">
                  <Countries countries={offer.countries} />
                </span>
                <div className="flex flex-col items-end gap-1.5 lg:flex-row lg:justify-end" onClick={(e) => e.stopPropagation()}>
                  <span className="text-[16px] font-semibold tabular-nums tracking-[-0.02em] text-[#0B0A1F] lg:hidden">{formatMoney(num(offer.payoutAmount))}</span>
                  <GetLinkButton
                    offerId={offer.id}
                    offerName={offer.name}
                    offerImage={offer.image}
                    payout={offer.payoutAmount}
                    category={offer.category}
                    existingLink={linkFor.get(offer.id) ?? null}
                    compact
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {totalPages > 1 && (
        <nav className="flex items-center justify-center gap-2" aria-label="Pages">
          <Button variant="outline" size="icon" disabled={currentPage === 1} onClick={() => goTo(currentPage - 1)} aria-label="Previous page">
            <ChevronLeft />
          </Button>
          <span className="min-w-[96px] text-center text-[13.5px] font-semibold tabular-nums text-[#0B0A1F]/70">
            {currentPage} / {totalPages}
          </span>
          <Button variant="outline" size="icon" disabled={currentPage === totalPages} onClick={() => goTo(currentPage + 1)} aria-label="Next page">
            <ChevronRight />
          </Button>
        </nav>
      )}

      {/* Offer details */}
      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-h-[92dvh] gap-0 overflow-hidden rounded-[28px] border-0 p-0 sm:max-w-lg">
          {selected && (
            <>
              <div className="portal-glow relative bg-[#0B0A1F] px-6 pb-6 pt-7 text-white">
                <DialogHeader className="text-left">
                  <div className="flex items-center gap-4 pr-6">
                    <OfferIcon src={selected.image} name={selected.name} className="h-16 w-16 shrink-0 rounded-[20px] text-[22px] ring-4 ring-white/10" />
                    <div className="min-w-0">
                      <DialogTitle className="truncate text-[21px] text-white">{selected.name}</DialogTitle>
                      <DialogDescription className="mt-0.5 text-[13px] text-white/60">
                        {titleCase(selected.category)} · Offer #{selected.id}
                      </DialogDescription>
                    </div>
                  </div>
                </DialogHeader>
                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <div className="rounded-2xl bg-white/[0.07] px-4 py-3 ring-1 ring-inset ring-white/10">
                    <p className="text-[12px] text-white/55">Payout</p>
                    <p className="mt-0.5 text-[22px] font-semibold tabular-nums">{formatMoney(num(selected.payoutAmount))}</p>
                  </div>
                  <div className="rounded-2xl bg-white/[0.07] px-4 py-3 ring-1 ring-inset ring-white/10">
                    <p className="text-[12px] text-white/55">EPC</p>
                    <p className="mt-0.5 text-[22px] font-semibold tabular-nums text-emerald-300">${num(selected.epc).toFixed(2)}</p>
                  </div>
                </div>
              </div>

              <div className="max-h-[42dvh] space-y-5 overflow-y-auto px-6 py-5">
                <div className="grid grid-cols-2 gap-3 text-[13px]">
                  <div>
                    <p className="text-[12px] font-medium text-[#6B6A80]">Devices</p>
                    <p className="mt-1 text-[#0B0A1F]/80">
                      <DeviceIcons devices={selected.devices} />
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] font-medium text-[#6B6A80]">Countries</p>
                    <p className="mt-1 text-[#0B0A1F]/80">
                      {selected.countries && selected.countries.length > 0
                        ? `${selected.countries.slice(0, 8).map(flag).join(" ")}${selected.countries.length > 8 ? ` +${selected.countries.length - 8}` : ""}`
                        : "Worldwide"}
                    </p>
                  </div>
                </div>

                {selected.description && (
                  <div>
                    <p className="text-[12px] font-medium text-[#6B6A80]">How to complete it</p>
                    <p className="mt-1 text-[14px] leading-relaxed text-[#0B0A1F]/80">{selected.description}</p>
                  </div>
                )}

                {selected.conversionEvents && selected.conversionEvents.length > 0 && (
                  <div>
                    <p className="flex items-center gap-1.5 text-[12px] font-medium text-[#6B6A80]">
                      <ListChecks className="h-3.5 w-3.5" /> Steps ({selected.conversionEvents.length})
                    </p>
                    <ol className="mt-2 space-y-1.5">
                      {selected.conversionEvents.map((event, idx) => (
                        <li key={event.id || idx} className="flex items-center gap-3 rounded-xl bg-[#F7F6FC] px-3 py-2.5">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#6C5CFF] text-[11px] font-bold text-white">
                            {idx + 1}
                          </span>
                          <span className="flex-1 text-[13.5px] text-[#0B0A1F]/80">{event.action || `Step ${idx + 1}`}</span>
                          {typeof event.payout === "number" && event.payout > 0 && (
                            <span className="text-[13.5px] font-semibold tabular-nums text-emerald-700">{formatMoney(event.payout)}</span>
                          )}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>

              <div className="border-t border-[#0B0A1F]/[0.06] bg-[#F7F6FC] px-6 py-4">
                <GetLinkButton
                  offerId={selected.id}
                  offerName={selected.name}
                  offerImage={selected.image}
                  payout={selected.payoutAmount}
                  category={selected.category}
                  existingLink={linkFor.get(selected.id) ?? null}
                />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
