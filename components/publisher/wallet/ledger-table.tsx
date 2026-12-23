"use client"

import { Fragment, useEffect, useRef, useState, type ComponentType } from "react"
import Link from "next/link"
import {
  ArrowDownToLine,
  ChevronDown,
  CornerDownLeft,
  LayoutGrid,
  Link2,
  Loader2,
  Minus,
  Plus,
  Receipt,
  ScrollText,
  Search,
  Send,
  Sparkles,
  Star,
  Undo2,
  Users,
  X,
} from "lucide-react"
import { LEDGER_FILTERS, LEDGER_PERIODS, type LedgerEntry, type LedgerFilter, type LedgerKind, type LedgerPage, type LedgerPeriod } from "@/lib/payouts/ledger-types"
import { amountText, dayTitle, money, monthTitle, shortDate, weekdayDate } from "@/components/publisher/wallet/format"
import { EmptyNote, Surface, SurfaceHead } from "@/components/publisher/studio"
import { cn } from "@/lib/utils"

/*
 * The statement: every movement of money with the balance after it, by
 * month on a computer and by day on a phone. Filters, search and the period
 * reload from the server; a line opens to show its details.
 */

const PAGE = 25

type Icon = ComponentType<{ className?: string }>
const KIND: Record<LedgerKind, { icon: Icon; tone: string }> = {
  earning: { icon: LayoutGrid, tone: "bg-[#7C5CFF]/15 text-[#C2B6FF]" },
  review: { icon: LayoutGrid, tone: "bg-[#F6C454]/12 text-[#F6C454]" },
  bonus: { icon: Star, tone: "bg-[#7C5CFF]/15 text-[#C2B6FF]" },
  referral: { icon: Users, tone: "bg-[#3DDC97]/12 text-[#3DDC97]" },
  reversal: { icon: Undo2, tone: "bg-[#EF4444]/12 text-[#FF8080]" },
  adjustment: { icon: Plus, tone: "bg-white/[0.06] text-white/70" },
  payout: { icon: Send, tone: "bg-[#5AC8FA]/12 text-[#5AC8FA]" },
  returned: { icon: CornerDownLeft, tone: "bg-[#F6C454]/12 text-[#F6C454]" },
}
const PAYOUT: Record<string, { label: string; tone: string }> = {
  pending: { label: "Being sent", tone: "bg-[#F6C454]/15 text-[#F6C454]" },
  approved: { label: "Being sent", tone: "bg-[#F6C454]/15 text-[#F6C454]" },
  processing: { label: "Being sent", tone: "bg-[#F6C454]/15 text-[#F6C454]" },
  completed: { label: "Paid", tone: "bg-[#3DDC97]/15 text-[#3DDC97]" },
  rejected: { label: "Returned", tone: "bg-[#FF8080]/15 text-[#FF8080]" },
  cancelled: { label: "Cancelled", tone: "bg-white/10 text-white/60" },
  failed: { label: "Failed", tone: "bg-[#FF8080]/15 text-[#FF8080]" },
}

function LineIcon({ e }: { e: LedgerEntry }) {
  const [broken, setBroken] = useState(false)
  const k = KIND[e.kind]
  const earned = e.kind === "earning" || e.kind === "review"
  const Glyph: Icon = earned ? (e.source === "offerwall" ? LayoutGrid : e.source === "smart" ? Sparkles : Link2) : e.kind === "adjustment" && e.amount < 0 ? Minus : k.icon
  const img = earned && e.image && !broken ? e.image : null
  return (
    <span className={cn("relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", img ? "bg-white/[0.05]" : k.tone)}>
      {img ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={img} alt="" width={36} height={36} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="h-9 w-9 rounded-xl object-cover" />
      ) : (
        <Glyph className="h-4 w-4" />
      )}
      {e.kind === "review" && <span aria-hidden="true" className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#F6C454] ring-2 ring-[#0D0E14]" />}
    </span>
  )
}

function Pill({ tone, children }: { tone: string; children: string }) {
  return <span className={cn("inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-medium", tone)}>{children}</span>
}

function Status({ e }: { e: LedgerEntry }) {
  if (e.kind === "review") return <Pill tone="bg-[#F6C454]/15 text-[#F6C454]">In review</Pill>
  if (e.kind === "payout") {
    const s = PAYOUT[e.status ?? ""] ?? PAYOUT.pending
    return <Pill tone={s.tone}>{s.label}</Pill>
  }
  return <span className="text-[12.5px] text-white/50">{e.amount < 0 ? "Debited" : "Credited"}</span>
}

function Amount({ e, className }: { e: LedgerEntry; className?: string }) {
  const tone = !e.counts ? "text-white/40" : e.kind === "payout" ? "text-white" : e.amount > 0 ? "text-[#3DDC97]" : e.amount < 0 ? "text-[#FF8080]" : "text-white"
  return <span className={cn("whitespace-nowrap font-display text-[15px] font-semibold tracking-[-0.02em] tabular-nums", tone, className)}>{amountText(e.amount, e.counts)}</span>
}

function Facts({ e }: { e: LedgerEntry }) {
  return (
    <div className="portal-enter rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4">
      <dl className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
        <div className="min-w-0">
          <dt className="text-[12px] text-white/40">When</dt>
          <dd className="mt-0.5 text-[13.5px] text-white">
            {weekdayDate(e.day)}, {e.time} <span className="text-white/45">India time</span>
          </dd>
        </div>
        {e.facts.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-[12px] text-white/40">{k}</dt>
            <dd className="mt-0.5 break-words text-[13.5px] text-white">{v}</dd>
          </div>
        ))}
        {e.counts && (
          <div className="min-w-0">
            <dt className="text-[12px] text-white/40">Balance after</dt>
            <dd className="mt-0.5 text-[13.5px] tabular-nums text-white">{money(e.balanceAfter)}</dd>
          </div>
        )}
      </dl>
      {e.receipt && (
        <Link href={e.receipt} target="_blank" className="mt-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12.5px] font-medium text-[#C2B6FF] hover:bg-white/[0.05] hover:text-white">
          <Receipt className="h-3.5 w-3.5" /> Receipt
        </Link>
      )}
    </div>
  )
}

export function LedgerTable({ initial, initialFilter = "all", today }: { initial: LedgerPage; initialFilter?: LedgerFilter; today: string }) {
  const [filter, setFilter] = useState<LedgerFilter>(initialFilter)
  const [period, setPeriod] = useState<LedgerPeriod>("all")
  const [q, setQ] = useState("")
  const [query, setQuery] = useState("")
  const [data, setData] = useState<LedgerPage>(initial)
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [fresh, setFresh] = useState<Set<string>>(() => new Set())
  const firstRun = useRef(true)
  const live = useRef<AbortController | null>(null)

  const url = (path: "ledger" | "statement", offset = 0) =>
    `/api/publisher/wallet/${path}?filter=${filter}&period=${period}&q=${encodeURIComponent(query)}${path === "ledger" ? `&offset=${offset}&limit=${PAGE}` : ""}`

  useEffect(() => {
    const t = window.setTimeout(() => setQuery(q.trim()), 300)
    return () => window.clearTimeout(t)
  }, [q])

  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false
      return
    }
    live.current?.abort()
    const c = new AbortController()
    live.current = c
    setLoading(true)
    setError(null)
    fetch(url("ledger"), { signal: c.signal, cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((page: LedgerPage) => {
        setData(page)
        setOpen(null)
        setFresh(new Set())
      })
      .catch((err: Error) => {
        if (err.name !== "AbortError") setError("Your transactions didn't load. Check your connection and try again.")
      })
      .finally(() => {
        if (live.current === c) setLoading(false)
      })
    return () => c.abort()
    // url() reads these three
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, period, query])

  const more = () => {
    setLoadingMore(true)
    setError(null)
    fetch(url("ledger", data.entries.length), { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((page: LedgerPage) => {
        setData((d) => {
          const seen = new Set(d.entries.map((x) => x.id))
          return { entries: [...d.entries, ...page.entries.filter((x) => !seen.has(x.id))], total: page.total, months: { ...d.months, ...page.months } }
        })
        setFresh(new Set(page.entries.map((x) => x.id)))
      })
      .catch(() => setError("More transactions didn't load. Try again."))
      .finally(() => setLoadingMore(false))
  }

  const narrowed = filter !== "all" || period !== "all" || query !== ""
  const clear = () => {
    setFilter("all")
    setPeriod("all")
    setQ("")
    setQuery("")
  }
  const toggle = (id: string) => setOpen((o) => (o === id ? null : id))

  // Months for the table, days for the phone list.
  const months: { key: string; entries: LedgerEntry[] }[] = []
  const days: { key: string; entries: LedgerEntry[] }[] = []
  for (const e of data.entries) {
    const m = e.day.slice(0, 7)
    if (months[months.length - 1]?.key !== m) months.push({ key: m, entries: [] })
    months[months.length - 1].entries.push(e)
    if (days[days.length - 1]?.key !== e.day) days.push({ key: e.day, entries: [] })
    days[days.length - 1].entries.push(e)
  }

  return (
    <Surface className="overflow-hidden">
      <div aria-busy={loading} className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 sm:px-6">
        <SurfaceHead label="All transactions" title={<span id="ledger-title">Every movement of money, with your balance after it</span>} />
        <a
          href={url("statement")}
          download
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-white/12 px-3 text-[12.5px] font-medium text-white/80 transition-colors hover:bg-white/[0.06] hover:text-white"
        >
          <ArrowDownToLine className="h-3.5 w-3.5" /> CSV
        </a>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 px-5 sm:px-6">
        <label className="relative min-w-0 flex-1 sm:max-w-[320px]">
          <span className="sr-only">Search transactions</span>
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search offers and notes"
            className="h-9 w-full rounded-full border border-white/[0.08] bg-white/[0.03] pl-9 pr-8 text-[13.5px] text-white outline-none transition-colors placeholder:text-white/35 focus:border-[#7C5CFF]/70 [&::-webkit-search-cancel-button]:hidden"
          />
          {q && (
            <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-white/40 hover:bg-white/[0.08] hover:text-white">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </label>
        <label className="relative">
          <span className="sr-only">Period</span>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as LedgerPeriod)}
            className="h-9 appearance-none rounded-full border border-white/[0.08] bg-white/[0.03] pl-3.5 pr-8 text-[13px] font-medium text-white/80 outline-none focus:border-[#7C5CFF]/70 [&>option]:bg-[#12151F]"
          >
            {LEDGER_PERIODS.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
        </label>
      </div>

      <div role="group" aria-label="Show" className="mt-3 flex gap-1.5 overflow-x-auto px-5 pb-4 [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden">
        {LEDGER_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              "shrink-0 rounded-full px-3 py-1 text-[12.5px] font-medium transition-colors",
              filter === f.key ? "bg-[#8B6CFF]/25 text-white" : "bg-white/[0.05] text-white/60 hover:text-white",
            )}
          >
            {f.label}
          </button>
        ))}
        {loading && <Loader2 aria-label="Loading" className="my-auto ml-1 h-3.5 w-3.5 shrink-0 animate-spin text-white/40" />}
      </div>

      {error && (
        <p role="alert" className="mx-5 mb-4 rounded-xl border border-[#FF8080]/25 bg-[#EF4444]/10 px-3.5 py-2.5 text-[13.5px] text-[#FF8080] sm:mx-6">
          {error}
        </p>
      )}
      {data.entries.length === 0 ? (
        <div className={cn("border-t border-white/[0.06] transition-opacity", loading && "opacity-50")}>
          <EmptyNote
            icon={ScrollText}
            title={narrowed ? "No transactions match" : "No money has moved yet"}
            text={narrowed ? "Try another filter, period or search." : "Earnings show up here as soon as an advertiser approves a conversion."}
            action={
              narrowed ? (
                <button type="button" onClick={clear} className="rounded-full border border-white/12 px-4 py-1.5 text-[13px] font-medium text-white/80 hover:bg-white/[0.06]">
                  Show everything
                </button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className={cn("transition-opacity duration-200", loading && "opacity-50")}>
          {/* Computer: a statement table, by month */}
          <table className="hidden w-full table-fixed border-collapse text-left md:table">
            <thead>
              <tr className="border-y border-white/[0.06] text-[12px] text-white/40">
                <th scope="col" className="w-[96px] py-2.5 pl-6 font-medium">
                  Date
                </th>
                <th scope="col" className="py-2.5 font-medium">
                  Description
                </th>
                <th scope="col" className="w-[124px] py-2.5 font-medium">
                  Status
                </th>
                <th scope="col" className="w-[128px] py-2.5 pr-4 text-right font-medium">
                  Amount
                </th>
                <th scope="col" className="w-[128px] py-2.5 pr-6 text-right font-medium">
                  Balance
                </th>
              </tr>
            </thead>
            <tbody>
              {months.map((m) => {
                const t = data.months[m.key]
                return (
                  <Fragment key={m.key}>
                    <tr className="border-b border-white/[0.06] bg-white/[0.02]">
                      <th colSpan={5} scope="colgroup" className="px-6 py-2.5 text-left">
                        <span className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                          <span className="text-[13.5px] font-semibold text-white">{monthTitle(m.key)}</span>
                          {t && (
                            <span className="flex gap-5 text-[12.5px] font-medium tabular-nums">
                              {t.in > 0 && <span className="text-[#3DDC97]">{amountText(t.in)} in</span>}
                              {t.out < 0 && <span className="text-white/50">{amountText(t.out)} out</span>}
                            </span>
                          )}
                        </span>
                      </th>
                    </tr>
                    {m.entries.map((e) => {
                      const isOpen = open === e.id
                      return (
                        <Fragment key={e.id}>
                          <tr className={cn("group border-b border-white/[0.05] transition-colors hover:bg-white/[0.025]", isOpen && "bg-white/[0.03]", fresh.has(e.id) && "portal-enter")}>
                            <td className="py-3 pl-6 text-[13px] tabular-nums text-white/50">{shortDate(e.day)}</td>
                            <td className="min-w-0 py-2.5 pr-4">
                              <button
                                type="button"
                                aria-expanded={isOpen}
                                aria-controls={`ledger-${e.id}`}
                                onClick={() => toggle(e.id)}
                                className="flex w-full min-w-0 items-center gap-3 rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFF]/60"
                              >
                                <LineIcon e={e} />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-[14px] font-medium text-white">{e.title}</span>
                                  <span className="block truncate text-[12.5px] text-white/45">{e.detail}</span>
                                </span>
                                <ChevronDown
                                  aria-hidden="true"
                                  className={cn("h-4 w-4 shrink-0 text-white/35 opacity-0 transition-[opacity,transform] duration-300 group-hover:opacity-100", isOpen && "rotate-180 opacity-100")}
                                />
                              </button>
                            </td>
                            <td className="py-3">
                              <Status e={e} />
                            </td>
                            <td className="py-3 pr-4 text-right">
                              <Amount e={e} />
                            </td>
                            <td className="py-3 pr-6 text-right text-[13px] tabular-nums text-white/45">
                              {e.counts ? (
                                money(e.balanceAfter)
                              ) : (
                                <span title="Not in your balance until it's approved">
                                  <span aria-hidden="true">—</span>
                                  <span className="sr-only">Not in your balance yet</span>
                                </span>
                              )}
                            </td>
                          </tr>
                          {isOpen && (
                            <tr id={`ledger-${e.id}`} className="border-b border-white/[0.05] bg-white/[0.03]">
                              <td colSpan={5} className="pb-4 pl-[144px] pr-6">
                                <Facts e={e} />
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      )
                    })}
                  </Fragment>
                )
              })}
            </tbody>
          </table>

          {/* Phone: a list, by day */}
          <ul className="border-t border-white/[0.06] md:hidden">
            {days.map((d) => (
              <li key={d.key}>
                <p className="bg-white/[0.02] px-5 py-2 text-[12.5px] font-semibold text-white/50">{dayTitle(d.key, today)}</p>
                <ul>
                  {d.entries.map((e) => {
                    const isOpen = open === e.id
                    return (
                      <li key={e.id} className={cn("border-b border-white/[0.05] last:border-b-0", fresh.has(e.id) && "portal-enter")}>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-controls={`ledger-m-${e.id}`}
                          onClick={() => toggle(e.id)}
                          className={cn("flex w-full items-center gap-3 px-5 py-3 text-left outline-none focus-visible:bg-white/[0.04]", isOpen && "bg-white/[0.03]")}
                        >
                          <LineIcon e={e} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[14px] font-medium text-white">{e.title}</span>
                            <span className="block truncate text-[12.5px] text-white/45">{e.detail}</span>
                          </span>
                          <span className="shrink-0 text-right">
                            <Amount e={e} className="block" />
                            <span className="block text-[12px] tabular-nums text-white/40">
                              {e.kind === "payout" ? (PAYOUT[e.status ?? ""] ?? PAYOUT.pending).label : e.counts ? money(e.balanceAfter) : "In review"}
                            </span>
                          </span>
                        </button>
                        {isOpen && (
                          <div id={`ledger-m-${e.id}`} className="px-5 pb-4">
                            <Facts e={e} />
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] px-5 py-3 sm:px-6">
            <p className="text-[12.5px] tabular-nums text-white/45">
              Showing {data.entries.length.toLocaleString("en-US")} of {data.total.toLocaleString("en-US")}
            </p>
            {data.entries.length < data.total && (
              <button
                type="button"
                onClick={more}
                disabled={loadingMore}
                className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-[#C2B6FF] transition-colors hover:bg-white/[0.05] hover:text-white disabled:opacity-60"
              >
                {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />} Load more
              </button>
            )}
          </div>
        </div>
      )}
    </Surface>
  )
}
