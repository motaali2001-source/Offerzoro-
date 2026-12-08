"use client"

import { formatMoney } from "@/lib/money"
import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { ArrowRight, ArrowUpDown, Check, Globe, ListChecks, Monitor, Search, Smartphone, Sparkles, TrendingUp, X, Zap } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { GetLinkButton } from "@/components/publisher/get-link-button"
import { OfferIcon } from "@/components/home/offer-icon"
import { EmptyNote } from "@/components/publisher/studio"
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
  summary: { total: number; categories: number; best: number; linked: number }
}

const STEP = 24

const SORTS = {
  popular: "Most popular",
  payout: "Highest payout",
  epc: "Best EPC",
  name: "A to Z",
} as const
type SortKey = keyof typeof SORTS

const DEVICES = {
  all: "All devices",
  mobile: "Mobile",
  desktop: "Desktop",
} as const
type DeviceKey = keyof typeof DEVICES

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

const isMobile = (devices: string[] | null) => !devices || devices.length === 0 || devices.some((d) => d === "android" || d === "ios" || d === "mobile")
const isDesktop = (devices: string[] | null) => !devices || devices.length === 0 || devices.includes("desktop")

function deviceText(devices: string[] | null) {
  if (!devices || devices.length === 0) return "All devices"
  const names = devices.map((d) => (d === "ios" ? "iOS" : titleCase(d)))
  return names.length > 2 ? `${names.length} devices` : names.join(" · ")
}

function countryText(countries: string[] | null) {
  if (!countries || countries.length === 0) return "Worldwide"
  const shown = countries.slice(0, 3).map(flag).join(" ")
  return countries.length > 3 ? `${shown} +${countries.length - 3}` : shown
}

function Chip({ children, tone }: { children: React.ReactNode; tone?: "good" }) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1 truncate rounded-full px-2 py-1 text-[11.5px]",
        tone === "good" ? "bg-[#10B981]/[0.12] font-medium text-[#3DDC97]" : "bg-white/[0.05] text-white/60",
      )}
    >
      {children}
    </span>
  )
}

export function OffersList({ offers, myOffers, initialQuery = "", summary }: OffersListProps) {
  const [search, setSearch] = useState(initialQuery)
  const [category, setCategory] = useState("all")
  const [sort, setSort] = useState<SortKey>("popular")
  const [device, setDevice] = useState<DeviceKey>("all")
  const [selected, setSelected] = useState<Offer | null>(null)
  const [visible, setVisible] = useState(STEP)
  const catKey = (c: string | null | undefined) => (c || "other").trim().toLowerCase()
  const resultsRef = useRef<HTMLDivElement>(null)

  const categories = useMemo(() => {
    const counts = new Map<string, number>()
    // "Gaming" and "gaming" from different feeds are one category.
    for (const o of offers) counts.set(catKey(o.category), (counts.get(catKey(o.category)) || 0) + 1)
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1])
  }, [offers])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = offers.filter((o) => {
      const matchesSearch = !q || o.name.toLowerCase().includes(q) || String(o.id) === q
      const matchesDevice = device === "all" || (device === "mobile" ? isMobile(o.devices) : isDesktop(o.devices))
      return matchesSearch && matchesDevice && (category === "all" || catKey(o.category) === category)
    })
    const sorted = [...list]
    if (sort === "payout") sorted.sort((a, b) => num(b.payoutAmount) - num(a.payoutAmount))
    else if (sort === "epc") sorted.sort((a, b) => num(b.epc) - num(a.epc))
    else if (sort === "name") sorted.sort((a, b) => a.name.localeCompare(b.name))
    else sorted.sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))
    return sorted
  }, [offers, search, category, sort, device])

  useEffect(() => setVisible(STEP), [search, category, sort, device])

  const shown = filtered.slice(0, visible)
  const linkFor = useMemo(() => new Map(myOffers.map((o) => [o.offerId, o.trackingLink])), [myOffers])
  const filtersOn = search.trim() !== "" || category !== "all" || device !== "all"

  const reset = () => {
    setSearch("")
    setCategory("all")
    setDevice("all")
  }

  return (
    <div className="space-y-5">
      {/* Search hero */}
      <section className="mn-edge relative overflow-hidden rounded-[26px] bg-[#0C0D15] px-5 pb-5 pt-6 sm:px-7 sm:pb-7 sm:pt-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-36 h-[380px] w-[560px] rounded-full bg-[radial-gradient(closest-side,rgba(124,92,255,0.36),transparent)]"
        />
        <div aria-hidden="true" className="mn-grain" />
        <div className="relative">
          <h1 className="font-display text-[26px] font-semibold leading-[1.08] tracking-[-0.035em] text-white sm:text-[32px]">Find an offer to promote</h1>
          <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[13.5px] text-white/55">
            <span>
              <b className="font-semibold text-white">{summary.total.toLocaleString("en-US")}</b> live offers
            </span>
            <span aria-hidden="true" className="text-white/20">
              /
            </span>
            <span>
              <b className="font-semibold text-white">{summary.categories}</b> categories
            </span>
            <span aria-hidden="true" className="text-white/20">
              /
            </span>
            <span>
              top payout <b className="font-semibold text-[#3DDC97]">{formatMoney(summary.best)}</b>
            </span>
            {summary.linked > 0 && (
              <>
                <span aria-hidden="true" className="text-white/20">
                  /
                </span>
                <span>
                  <b className="font-semibold text-white">{summary.linked}</b> linked by you
                </span>
              </>
            )}
          </p>
          <div className="relative mt-5">
            <Search className="pointer-events-none absolute left-5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-white/40" />
            <input
              type="search"
              inputMode="search"
              placeholder="Search by name or offer ID"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search offers"
              className="h-14 w-full rounded-full border border-white/10 bg-white/[0.05] pl-12 pr-12 text-[16px] text-white outline-none transition-[border-color,box-shadow,background-color] placeholder:text-white/35 focus:border-[#8C70FF] focus:bg-white/[0.07] focus:shadow-[0_0_0_4px_rgba(124,92,255,0.18)] [&::-webkit-search-cancel-button]:hidden"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <Link
            href="/publisher/smart-link"
            className="group mt-3 flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-2.5 transition-colors hover:border-[#8C70FF]/40 hover:bg-[#7C5CFF]/10"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#8C70FF,#5FD4FF)] text-[#07080C]">
              <Zap className="h-4 w-4" strokeWidth={2.4} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-medium text-white">Not sure which offer? Use your smart link</span>
              <span className="block truncate text-[12px] text-white/45">One link that sends each visitor to the best offer for their country and device</span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-white/40 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
          </Link>
        </div>
      </section>

      {/* Category tabs, device and sort */}
      <div ref={resultsRef} className="scroll-mt-24">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="-mx-4 min-w-0 flex-1 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden">
            <div role="tablist" aria-label="Categories" className="flex w-max gap-5 border-b border-white/[0.07]">
              {[["all", offers.length] as [string, number], ...categories].map(([cat]) => {
                const on = category === cat
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => setCategory(cat)}
                    className={cn(
                      "relative -mb-px whitespace-nowrap pb-3 pt-1 text-[14px] font-medium transition-colors",
                      on ? "text-white" : "text-white/45 hover:text-white/80",
                    )}
                  >
                    {cat === "all" ? "All offers" : titleCase(cat)}
                    {on && <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[linear-gradient(90deg,#8C70FF,#5FD4FF)]" />}
                  </button>
                )
              })}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-full border border-white/[0.08] bg-white/[0.03] p-1">
              {(Object.keys(DEVICES) as DeviceKey[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={device === d}
                  onClick={() => setDevice(d)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                    device === d ? "bg-white/[0.1] text-white" : "text-white/50 hover:text-white",
                  )}
                >
                  {d === "mobile" && <Smartphone className="h-3.5 w-3.5" />}
                  {d === "desktop" && <Monitor className="h-3.5 w-3.5" />}
                  {d === "all" ? "All" : <span className="sr-only sm:not-sr-only">{DEVICES[d]}</span>}
                </button>
              ))}
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="ml-auto flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-white/[0.08] bg-white/[0.03] px-3.5 text-[12.5px] font-medium text-white/75 hover:text-white lg:ml-0"
                >
                  <ArrowUpDown className="h-3.5 w-3.5" />
                  {SORTS[sort]}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 rounded-2xl border-white/10 bg-[#11121A] p-1.5">
                {(Object.keys(SORTS) as SortKey[]).map((k) => (
                  <DropdownMenuItem
                    key={k}
                    onSelect={() => setSort(k)}
                    className="justify-between rounded-xl px-2.5 py-2 text-[13.5px] text-white/80 focus:bg-white/[0.06] focus:text-white"
                  >
                    {SORTS[k]}
                    {sort === k && <Check className="h-4 w-4 text-[#B2A4FF]" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between text-[13px] text-white/45">
          <span>
            {filtered.length === 0 ? "Nothing matches yet" : `Showing ${shown.length.toLocaleString("en-US")} of ${filtered.length.toLocaleString("en-US")}`}
          </span>
          {filtersOn && (
            <button type="button" onClick={reset} className="rounded-full px-2.5 py-1 text-[13px] font-medium text-[#C2B6FF] hover:bg-white/[0.05]">
              Clear filters
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[22px] border border-dashed border-white/10">
          <EmptyNote
            icon={Search}
            title="No offers found"
            text="Try another name, or clear the filters to see every available offer."
            action={
              <Button variant="frost" className="h-10 rounded-full px-5" onClick={reset}>
                Clear filters
              </Button>
            }
          />
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((offer) => {
            const linked = linkFor.has(offer.id)
            return (
              <li key={offer.id} className="group flex flex-col overflow-hidden rounded-[22px] border border-white/[0.07] bg-[linear-gradient(180deg,rgba(255,255,255,0.04),rgba(255,255,255,0.015))] transition-colors hover:border-white/[0.15]">
                <button type="button" onClick={() => setSelected(offer)} className="flex-1 p-4 text-left outline-none focus-visible:bg-white/[0.04]">
                  <div className="flex items-start gap-3.5">
                    <OfferIcon src={offer.image} name={offer.name} className="h-14 w-14 shrink-0 rounded-2xl text-[18px] ring-1 ring-white/10" />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-[15px] font-semibold leading-snug tracking-[-0.01em] text-white">{offer.name}</p>
                      <p className="mt-1 truncate text-[12.5px] text-white/45">
                        {titleCase(offer.category)} · #{offer.id}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-display text-[18px] font-semibold tracking-[-0.03em] tabular-nums text-white">{formatMoney(num(offer.payoutAmount))}</p>
                      <p className="text-[11px] uppercase tracking-[0.08em] text-white/35">{offer.payoutType || "CPA"}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    <Chip tone="good">
                      <TrendingUp className="h-3 w-3" /> EPC ${num(offer.epc).toFixed(2)}
                    </Chip>
                    <Chip>
                      {isMobile(offer.devices) && offer.devices?.length ? <Smartphone className="h-3 w-3" /> : null}
                      {deviceText(offer.devices)}
                    </Chip>
                    <Chip>
                      {offer.countries?.length ? null : <Globe className="h-3 w-3" />}
                      {countryText(offer.countries)}
                    </Chip>
                  </div>
                </button>
                <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] px-4 py-3">
                  <span className={cn("inline-flex items-center gap-1.5 text-[12px]", linked ? "text-[#3DDC97]" : "text-white/35")}>
                    {linked ? <Check className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
                    {linked ? "Link ready" : offer.conversionEvents?.length ? `${offer.conversionEvents.length} steps` : "Single step"}
                  </span>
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
            )
          })}
        </ul>
      )}

      {visible < filtered.length && (
        <div className="flex justify-center pt-2">
          <Button variant="frost" className="h-11 rounded-full px-6" onClick={() => setVisible((v) => v + STEP)}>
            Show {Math.min(STEP, filtered.length - visible)} more offers
          </Button>
        </div>
      )}

      {/* Offer details */}
      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-h-[92dvh] gap-0 overflow-hidden rounded-[26px] border border-white/10 bg-[#0E0F17] p-0 sm:max-w-lg">
          {selected && (
            <>
              <div className="relative overflow-hidden px-6 pb-6 pt-8">
                <OfferIcon src={selected.image} name={selected.name} className="pointer-events-none absolute inset-0 h-full w-full scale-150 opacity-35 blur-3xl" />
                <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-[#0E0F17]/30 to-[#0E0F17]" />
                <div className="relative flex flex-col items-center text-center">
                  <OfferIcon src={selected.image} name={selected.name} className="h-20 w-20 rounded-[22px] text-[26px] shadow-[0_18px_40px_-14px_rgba(0,0,0,0.9)] ring-1 ring-white/20" />
                  <DialogTitle className="mt-4 text-[20px] font-semibold tracking-[-0.02em] text-white">{selected.name}</DialogTitle>
                  <DialogDescription className="mt-1 text-[13px] text-white/55">
                    {titleCase(selected.category)} · Offer #{selected.id}
                  </DialogDescription>
                  <div className="mt-5 grid w-full grid-cols-3 divide-x divide-white/[0.08] rounded-2xl border border-white/[0.08] bg-white/[0.04]">
                    <div className="px-2 py-3">
                      <p className="text-[11.5px] text-white/45">Payout</p>
                      <p className="mt-0.5 font-display text-[17px] font-semibold tabular-nums text-white">{formatMoney(num(selected.payoutAmount))}</p>
                    </div>
                    <div className="px-2 py-3">
                      <p className="text-[11.5px] text-white/45">EPC</p>
                      <p className="mt-0.5 font-display text-[17px] font-semibold tabular-nums text-[#3DDC97]">${num(selected.epc).toFixed(2)}</p>
                    </div>
                    <div className="px-2 py-3">
                      <p className="text-[11.5px] text-white/45">Type</p>
                      <p className="mt-0.5 font-display text-[17px] font-semibold text-white">{selected.payoutType || "CPA"}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="max-h-[38dvh] space-y-5 overflow-y-auto px-6 pb-5">
                <dl className="grid grid-cols-2 gap-3 text-[13px]">
                  <div className="rounded-2xl bg-white/[0.03] px-3.5 py-3">
                    <dt className="text-[12px] text-white/45">Devices</dt>
                    <dd className="mt-1 text-white/85">{deviceText(selected.devices)}</dd>
                  </div>
                  <div className="rounded-2xl bg-white/[0.03] px-3.5 py-3">
                    <dt className="text-[12px] text-white/45">Countries</dt>
                    <dd className="mt-1 text-white/85">
                      {selected.countries && selected.countries.length > 0
                        ? `${selected.countries.slice(0, 8).map(flag).join(" ")}${selected.countries.length > 8 ? ` +${selected.countries.length - 8}` : ""}`
                        : "Worldwide"}
                    </dd>
                  </div>
                </dl>

                {selected.description && (
                  <div>
                    <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-white/40">How to complete it</p>
                    <p className="mt-2 text-[14px] leading-relaxed text-white/75">{selected.description}</p>
                  </div>
                )}

                {selected.conversionEvents && selected.conversionEvents.length > 0 && (
                  <div>
                    <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.12em] text-white/40">
                      <ListChecks className="h-3.5 w-3.5" /> Steps ({selected.conversionEvents.length})
                    </p>
                    <ol className="relative mt-3 space-y-3 border-l border-white/10 pl-5">
                      {selected.conversionEvents.map((event, idx) => (
                        <li key={event.id || idx} className="relative flex items-center gap-3">
                          <span className="absolute -left-[26px] flex h-3 w-3 items-center justify-center rounded-full bg-[#7C5CFF] ring-4 ring-[#0E0F17]" />
                          <span className="flex-1 text-[13.5px] text-white/80">{event.action || `Step ${idx + 1}`}</span>
                          {typeof event.payout === "number" && event.payout > 0 && (
                            <span className="text-[13.5px] font-semibold tabular-nums text-[#3DDC97]">{formatMoney(event.payout)}</span>
                          )}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>

              <div className="border-t border-white/[0.07] px-6 py-4">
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
