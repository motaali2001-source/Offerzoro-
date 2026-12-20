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
import { cn } from "@/lib/utils"

/*
 * The statement: every movement of money with the balance after it, by
 * month on a computer and by day on a phone. Filters, search and the period
 * reload from the server; a line opens to show its details.
 */

const PAGE = 25

type Icon = ComponentType<{ className?: string }>
const KIND: Record<LedgerKind, { icon: Icon; tone: string }> = {
  earning: { icon: LayoutGrid, tone: "bg-pz/[0.16] text-pz-text" },
  review: { icon: LayoutGrid, tone: "bg-oz-warn/[0.14] text-oz-warn" },
  bonus: { icon: Star, tone: "bg-pz/[0.16] text-pz-text" },
  referral: { icon: Users, tone: "bg-oz-good/[0.13] text-oz-good" },
  reversal: { icon: Undo2, tone: "bg-oz-bad/[0.12] text-oz-bad" },
  adjustment: { icon: Plus, tone: "bg-oz-ink/[0.07] text-oz-body" },
  payout: { icon: Send, tone: "bg-oz-info/[0.13] text-oz-info" },
  returned: { icon: CornerDownLeft, tone: "bg-oz-warn/[0.14] text-oz-warn" },
}
const PAYOUT: Record<string, { label: string; tone: string }> = {
  pending: { label: "Being sent", tone: "bg-oz-info/15 text-oz-info" },
  approved: { label: "Being sent", tone: "bg-oz-info/15 text-oz-info" },
  processing: { label: "Being sent", tone: "bg-oz-info/15 text-oz-info" },
  completed: { label: "Paid", tone: "bg-oz-good/15 text-oz-good" },
  rejected: { label: "Returned", tone: "bg-oz-bad/15 text-oz-bad" },
  cancelled: { label: "Cancelled", tone: "bg-oz-ink/10 text-oz-muted" },
  failed: { label: "Failed", tone: "bg-oz-bad/15 text-oz-bad" },
}

function LineIcon({ e }: { e: LedgerEntry }) {
  const [broken, setBroken] = useState(false)
  const k = KIND[e.kind]
  const earned = e.kind === "earning" || e.kind === "review"
  const Glyph: Icon = earned ? (e.source === "offerwall" ? LayoutGrid : e.source === "smart" ? Sparkles : Link2) : e.kind === "adjustment" && e.amount < 0 ? Minus : k.icon
  const img = earned && e.image && !broken ? e.image : null
  return (
    <span className={cn("relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", img ? "bg-oz-ink/[0.06]" : k.tone)}>
      {img ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={img} alt="" width={40} height={40} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="h-10 w-10 rounded-xl object-cover" />
      ) : (
        <Glyph className="h-[18px] w-[18px]" />
      )}
      {e.kind === "review" && <span aria-hidden="true" className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-oz-warn ring-2 ring-[var(--pz-card-a)]" />}
    </span>
  )
}

function Pill({ tone, children }: { tone: string; children: string }) {
  return <span className={cn("inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-semibold", tone)}>{children}</span>
}

function Status({ e }: { e: LedgerEntry }) {
  if (e.kind === "review") return <Pill tone="bg-oz-warn/15 text-oz-warn">In review</Pill>
  if (e.kind === "payout") {
    const s = PAYOUT[e.status ?? ""] ?? PAYOUT.pending
    return <Pill tone={s.tone}>{s.label}</Pill>
  }
  return <span className="text-[14px] text-oz-muted">{e.amount < 0 ? "Debited" : "Credited"}</span>
}

function Amount({ e, className }: { e: LedgerEntry; className?: string }) {
  const tone = !e.counts ? "text-oz-faint" : e.kind === "payout" ? "text-oz-ink" : e.amount > 0 ? "text-oz-good" : e.amount < 0 ? "text-oz-bad" : "text-oz-ink"
  return <span className={cn("num whitespace-nowrap text-[15.5px] font-semibold", tone, className)}>{amountText(e.amount, e.counts)}</span>
}

function Facts({ e }: { e: LedgerEntry }) {
  return (
    <div className="pz-row-in rounded-2xl bg-oz-ink/[0.035] p-4 ring-1 ring-inset ring-oz-ink/[0.06]">
      <dl className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
        <div className="min-w-0">
          <dt className="text-[13px] text-oz-faint">When</dt>
          <dd className="mt-0.5 text-[14.5px] text-oz-ink">
            {weekdayDate(e.day)}, {e.time} <span className="text-oz-muted">India time</span>
          </dd>
        </div>
        {e.facts.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-[13px] text-oz-faint">{k}</dt>
            <dd className="mt-0.5 break-words text-[14.5px] text-oz-ink">{v}</dd>
          </div>
        ))}
        {e.counts && (
          <div className="min-w-0">
            <dt className="text-[13px] text-oz-faint">Balance after</dt>
            <dd className="num mt-0.5 text-[14.5px] text-oz-ink">{money(e.balanceAfter)}</dd>
          </div>
        )}
      </dl>
      {e.receipt && (
        <Link href={e.receipt} target="_blank" className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-oz-ink/[0.07] px-3.5 py-1.5 text-[14px] font-semibold text-oz-ink transition-colors hover:bg-oz-ink/[0.12]">
          <Receipt className="h-4 w-4" /> Receipt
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
    <section aria-labelledby="ledger-title" aria-busy={loading} className="pz-card overflow-hidden rounded-[24px]">
      <div className="flex items-start gap-3 px-5 pt-5 sm:px-6">
        <div className="mr-auto min-w-0">
          <h2 id="ledger-title" className="text-[20px] font-semibold leading-tight text-oz-ink">
            Transactions
          </h2>
          <p className="mt-1 text-[14.5px] text-oz-muted">Every movement of money, with your balance after it</p>
        </div>
        <a
          href={url("statement")}
          download
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-[14.5px] font-semibold text-oz-ink ring-1 ring-inset ring-oz-ink/[0.12] transition-colors hover:bg-oz-ink/[0.06]"
        >
          <ArrowDownToLine className="h-4 w-4" /> <span className="hidden sm:inline">Download</span> CSV
        </a>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 px-5 sm:px-6">
        <label className="relative min-w-0 flex-1 sm:max-w-[340px]">
          <span className="sr-only">Search transactions</span>
          <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-oz-faint" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search offers and notes"
            className="h-10 w-full rounded-full bg-oz-ink/[0.045] pl-10 pr-9 text-[15px] text-oz-ink ring-1 ring-inset ring-oz-ink/[0.09] outline-none transition-shadow placeholder:text-oz-faint focus:ring-2 focus:ring-pz/60 [&::-webkit-search-cancel-button]:hidden"
          />
          {q && (
            <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-oz-faint hover:bg-oz-ink/[0.08] hover:text-oz-ink">
              <X className="h-4 w-4" />
            </button>
          )}
        </label>
        <label className="relative">
          <span className="sr-only">Period</span>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as LedgerPeriod)}
            className="h-10 appearance-none rounded-full bg-oz-ink/[0.045] pl-4 pr-9 text-[14.5px] font-medium text-oz-ink ring-1 ring-inset ring-oz-ink/[0.09] outline-none focus:ring-2 focus:ring-pz/60"
          >
            {LEDGER_PERIODS.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-oz-faint" />
        </label>
      </div>

      <div role="group" aria-label="Show" className="-mx-px mt-3 flex gap-1.5 overflow-x-auto px-5 pb-4 [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden">
        {LEDGER_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              "h-9 shrink-0 rounded-full px-3.5 text-[14px] font-semibold transition-colors",
              filter === f.key ? "bg-oz-ink text-[var(--oz-on-ink)]" : "bg-oz-ink/[0.05] text-oz-muted hover:bg-oz-ink/[0.09] hover:text-oz-ink",
            )}
          >
            {f.label}
          </button>
        ))}
        {loading && <Loader2 aria-label="Loading" className="my-auto ml-1 h-4 w-4 shrink-0 animate-spin text-oz-faint" />}
      </div>

      {error && (
        <p role="alert" className="mx-5 mb-4 rounded-xl bg-oz-bad/10 px-3.5 py-2.5 text-[14.5px] text-oz-bad sm:mx-6">
          {error}
        </p>
      )}

      {data.entries.length === 0 ? (
        <div className={cn("flex flex-col items-center border-t border-oz-ink/[0.07] px-6 py-14 text-center transition-opacity", loading && "opacity-50")}>
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-oz-ink/[0.06] text-oz-muted">
            <ScrollText className="h-5 w-5" />
          </span>
          <p className="mt-4 text-[16px] font-semibold text-oz-ink">{narrowed ? "No transactions match" : "No money has moved yet"}</p>
          <p className="mt-1 max-w-[360px] text-[14.5px] text-oz-muted">
            {narrowed ? "Try another filter, period or search." : "Earnings show up here as soon as an advertiser approves a conversion."}
          </p>
          {narrowed && (
            <button type="button" onClick={clear} className="mt-4 rounded-full px-4 py-2 text-[14.5px] font-semibold text-pz-text ring-1 ring-inset ring-oz-ink/[0.12] hover:bg-oz-ink/[0.05]">
              Show everything
            </button>
          )}
        </div>
      ) : (
        <div className={cn("transition-opacity duration-200", loading && "opacity-50")}>
          {/* Computer: a statement table, by month */}
          <table className="hidden w-full table-fixed border-collapse text-left md:table">
            <thead>
              <tr className="border-y border-oz-ink/[0.07] text-[13px] text-oz-faint">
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
                    <tr className="border-b border-oz-ink/[0.06] bg-oz-ink/[0.025]">
                      <th colSpan={5} scope="colgroup" className="px-6 py-2.5 text-left">
                        <span className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                          <span className="text-[14.5px] font-semibold text-oz-ink">{monthTitle(m.key)}</span>
                          {t && (
                            <span className="num flex gap-5 text-[14px] font-medium">
                              {t.in > 0 && <span className="text-oz-good">{amountText(t.in)} in</span>}
                              {t.out < 0 && <span className="text-oz-muted">{amountText(t.out)} out</span>}
                            </span>
                          )}
                        </span>
                      </th>
                    </tr>
                    {m.entries.map((e) => {
                      const isOpen = open === e.id
                      return (
                        <Fragment key={e.id}>
                          <tr className={cn("group border-b border-oz-ink/[0.05] transition-colors hover:bg-oz-ink/[0.025]", isOpen && "bg-oz-ink/[0.03]", fresh.has(e.id) && "pz-row-in")}>
                            <td className="num py-3 pl-6 text-[14px] text-oz-muted">{shortDate(e.day)}</td>
                            <td className="min-w-0 py-2.5 pr-4">
                              <button
                                type="button"
                                aria-expanded={isOpen}
                                aria-controls={`ledger-${e.id}`}
                                onClick={() => toggle(e.id)}
                                className="flex w-full min-w-0 items-center gap-3 rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-pz/60"
                              >
                                <LineIcon e={e} />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-[15px] font-semibold text-oz-ink">{e.title}</span>
                                  <span className="block truncate text-[13.5px] text-oz-muted">{e.detail}</span>
                                </span>
                                <ChevronDown
                                  aria-hidden="true"
                                  className={cn("h-4 w-4 shrink-0 text-oz-faint opacity-0 transition-[opacity,transform] duration-300 group-hover:opacity-100", isOpen && "rotate-180 opacity-100")}
                                />
                              </button>
                            </td>
                            <td className="py-3">
                              <Status e={e} />
                            </td>
                            <td className="py-3 pr-4 text-right">
                              <Amount e={e} />
                            </td>
                            <td className="num py-3 pr-6 text-right text-[14px] text-oz-muted">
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
                            <tr id={`ledger-${e.id}`} className="border-b border-oz-ink/[0.05] bg-oz-ink/[0.03]">
                              <td colSpan={5} className="pb-4 pl-[148px] pr-6">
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
          <ul className="border-t border-oz-ink/[0.07] md:hidden">
            {days.map((d) => (
              <li key={d.key}>
                <p className="bg-oz-ink/[0.025] px-5 py-2 text-[14px] font-semibold text-oz-muted">{dayTitle(d.key, today)}</p>
                <ul>
                  {d.entries.map((e) => {
                    const isOpen = open === e.id
                    return (
                      <li key={e.id} className={cn("border-b border-oz-ink/[0.05] last:border-b-0", fresh.has(e.id) && "pz-row-in")}>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-controls={`ledger-m-${e.id}`}
                          onClick={() => toggle(e.id)}
                          className={cn("flex w-full items-center gap-3 px-5 py-3 text-left outline-none focus-visible:bg-oz-ink/[0.04]", isOpen && "bg-oz-ink/[0.03]")}
                        >
                          <LineIcon e={e} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[15px] font-semibold text-oz-ink">{e.title}</span>
                            <span className="block truncate text-[13.5px] text-oz-muted">{e.detail}</span>
                          </span>
                          <span className="shrink-0 text-right">
                            <Amount e={e} className="block" />
                            <span className="num block text-[13px] text-oz-faint">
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

          <div className="flex items-center justify-between gap-3 border-t border-oz-ink/[0.07] px-5 py-3.5 sm:px-6">
            <p className="num text-[14px] text-oz-muted">
              Showing {data.entries.length.toLocaleString("en-US")} of {data.total.toLocaleString("en-US")}
            </p>
            {data.entries.length < data.total && (
              <button
                type="button"
                onClick={more}
                disabled={loadingMore}
                className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[14.5px] font-semibold text-pz-text transition-colors hover:bg-oz-ink/[0.05] disabled:opacity-60"
              >
                {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />} Load more
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
