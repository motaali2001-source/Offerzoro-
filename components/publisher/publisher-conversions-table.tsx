'use client'

import { Outcomes, summarizeConversions } from "@/components/shared/outcomes"
import { formatMoney } from "@/lib/money"
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { Search, Loader2, ListChecks, Download, SlidersHorizontal, Send, X } from 'lucide-react'
import { EmptyNote, StatusChip } from '@/components/publisher/studio'
import { LocalTime, formatLocal } from '@/components/shared/local-time'
import { cn } from '@/lib/utils'
import { searchPublisherConversions, type PublisherConversionFilters } from '@/app/actions/publisher'
import { OfferIcon } from '@/components/home/offer-icon'
import { ConversionSheet } from '@/components/publisher/conversion-sheet'

const PAGE_ROWS = 50

interface PublisherConversion {
  id: number
  clickId: string
  transactionId: string | null
  status: string
  payout: string | null
  ipAddress: string | null
  country: string | null
  createdAt: Date
  offerId?: number
  offerName: string
  offerImage?: string | null
  sub1?: string | null
  sub2?: string | null
  postbackStatus?: string | null
  postbackUrl?: string | null
  postbackResponse?: string | null
  postbackSentAt?: Date | null
}

const EMPTY_FILTERS: PublisherConversionFilters = {
  ipAddress: '',
  country: '',
  transactionId: '',
  clickId: '',
  externalOfferId: '',
  postbackStatus: '',
  offerId: '',
  offerName: '',
  sub1: '',
  sub2: '',
  sub3: '',
  status: '',
  startDate: '',
  endDate: '',
}

export function PublisherConversionsTable({
  conversions: initialConversions,
  initialQuery = '',
  initialOpenId = null,
}: {
  conversions: PublisherConversion[]
  /** Transaction ID to search for on arrival (from quick search). */
  initialQuery?: string
  /** Conversion to open on arrival (from quick search or a notification). */
  initialOpenId?: number | null
}) {
  const [conversions, setConversions] = useState<PublisherConversion[]>(initialConversions)
  const [filters, setFilters] = useState<PublisherConversionFilters>(EMPTY_FILTERS)
  const [isSearching, startSearch] = useTransition()
  const request = useRef(0)
  const [failed, setFailed] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [selected, setSelected] = useState<PublisherConversion | null>(null)
  // Rows are drawn 50 at a time: the page sends up to 200, and drawing them all
  // up front made the page several times heavier to load.
  const [shown, setShown] = useState(PAGE_ROWS)
  useEffect(() => setShown(PAGE_ROWS), [conversions])

  const updateFilter = (key: keyof PublisherConversionFilters, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }))
  }

  const handleSearch = (override?: Partial<PublisherConversionFilters>) => {
    setFailed(false)
    const id = ++request.current
    const applied = { ...filters, ...(override ?? {}) }
    startSearch(async () => {
      try {
        const results = await searchPublisherConversions(applied)
        if (request.current !== id) return
        setConversions(results as PublisherConversion[])
        setHasSearched(true)
      } catch (error) {
        if (request.current !== id) return
        setFailed(true)
        console.error('Failed to search conversions:', error)
      }
    })
  }

  // Arriving from quick search: run that search, then open the conversion.
  const pendingOpen = useRef<number | null>(initialOpenId)
  useEffect(() => {
    if (initialQuery) {
      setFilters((prev) => ({ ...prev, transactionId: initialQuery }))
      handleSearch({ transactionId: initialQuery })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery])
  useEffect(() => {
    if (pendingOpen.current === null) return
    const hit = conversions.find((c) => c.id === pendingOpen.current)
    if (hit) {
      setSelected(hit)
      pendingOpen.current = null
    }
  }, [conversions])

  const handleReset = () => {
    request.current++
    setFailed(false)
    setFilters(EMPTY_FILTERS)
    setConversions(initialConversions)
    setHasSearched(false)
  }

  const downloadExcel = () => {
    const header = [
      "Click ID",
      "Offer ID",
      "Offer Name",
      "Sub1",
      "Sub2",
      "Payout",
      "IP Address",
      "Country",
      "Status",
      "Transaction ID",
      "Postback Status",
      "Postback Response",
      "Postback Sent At",
      "Date",
    ]
    const rows = conversions.map((c) => [
      c.clickId,
      c.offerId || "",
      c.offerName,
      c.sub1 || "",
      c.sub2 || "",
      c.payout || "0",
      c.ipAddress || "",
      c.country || "",
      c.status,
      c.transactionId || "",
      c.postbackStatus || "pending",
      c.postbackResponse || "",
      c.postbackSentAt ? formatLocal(c.postbackSentAt) : "",
      formatLocal(c.createdAt),
    ])

    // Convert to CSV format
    const csvContent = [
      header.map((h) => `"${h}"`).join(","),
      ...rows.map((row) =>
        row.map((cell) => `"${cell}"`).join(",")
      ),
    ].join("\n")

    // Create a Blob and download
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
    const link = document.createElement("a")
    const url = URL.createObjectURL(blob)
    link.setAttribute("href", url)
    link.setAttribute("download", `conversions-${new Date().getTime()}.csv`)
    link.style.visibility = "hidden"
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // Quick status filter (All / Pending / Approved / Rejected)
  const handleStatusFilter = (status: string) => {
    setFilters((prev) => ({ ...prev, status }))
    handleSearch({ status })
  }

  const summary = summarizeConversions(conversions)
  const statusTabs = [
    { value: "", label: "All" },
    { value: "approved", label: "Approved" },
    { value: "pending", label: "Pending" },
    { value: "chargeback", label: "Chargebacks" },
    { value: "rejected", label: "Rejected" },
  ]

  // Group by day. The server and the first browser paint use UTC days (so
  // they match); after hydration the groups switch to the visitor's own days.
  const [localDays, setLocalDays] = useState(false)
  useEffect(() => setLocalDays(true), [])
  const groups = useMemo(() => {
    const dayKey = (d: Date) =>
      localDays
        ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
        : d.toISOString().slice(0, 10)
    const label = (key: string) => {
      if (localDays) {
        const now = new Date()
        const today = dayKey(now)
        const y = new Date(now)
        y.setDate(now.getDate() - 1)
        if (key === today) return 'Today'
        if (key === dayKey(y)) return 'Yesterday'
      }
      return new Date(`${key}T00:00:00${localDays ? '' : 'Z'}`).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        ...(localDays ? {} : { timeZone: 'UTC' }),
      })
    }
    const map = new Map<string, PublisherConversion[]>()
    for (const c of conversions) {
      const k = dayKey(new Date(c.createdAt))
      const list = map.get(k)
      if (list) list.push(c)
      else map.set(k, [c])
    }
    return Array.from(map.entries()).map(([key, rows]) => ({
      key,
      label: label(key),
      rows,
      total: rows.filter((r) => r.status === 'approved').reduce((sum, r) => sum + (parseFloat(r.payout?.toString() || '0') || 0), 0),
    }))
  }, [conversions, localDays])
  const visibleGroups = useMemo(() => {
    let left = shown
    const out: typeof groups = []
    for (const g of groups) {
      if (left <= 0) break
      out.push({ ...g, rows: g.rows.slice(0, left) })
      left -= g.rows.length
    }
    return out
  }, [groups, shown])
  const hidden = Math.max(0, conversions.length - shown)

  const activeFilters = Object.entries(filters).filter(([k, v]) => k !== 'status' && v).length

  const field = (id: string, label: string, key: keyof PublisherConversionFilters, placeholder: string, extra?: { type?: string; upper?: boolean }) => (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={extra?.type}
        placeholder={placeholder}
        value={(filters[key] as string) || ''}
        onChange={(e) => updateFilter(key, extra?.upper ? e.target.value.toUpperCase() : e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
      />
    </div>
  )

  return (
    <div className="space-y-5">
      <Outcomes rows={summary} scope={conversions.length >= 200 ? "Latest 200 matches" : "Current results"}
        active={filters.status} disabled={isSearching} onSelect={handleStatusFilter} />
      {failed && <p role="alert" className="text-sm text-oz-bad">Search failed. The previous results are still shown. Please retry.</p>}

      {/* Search, status and tools */}
      <div className="space-y-3">
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
            <input
              placeholder="Find offer"
              value={filters.offerName || ''}
              onChange={(e) => updateFilter('offerName', e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              aria-label="Search by offer name"
              className="h-11 w-full rounded-full border border-white/10 bg-white/[0.04] pl-11 pr-24 text-[15px] text-white outline-none placeholder:text-white/35 focus:border-[#8C70FF] focus:ring-4 focus:ring-[#7C5CFF]/20 md:text-[14px]"
            />
            <button
              type="button"
              onClick={() => handleSearch()}
              disabled={isSearching}
              className="absolute right-1.5 top-1/2 flex h-8 -translate-y-1/2 items-center gap-1.5 rounded-full bg-white px-3.5 text-[13px] font-semibold text-[#07080C] disabled:opacity-60"
            >
              {isSearching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Search'}
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowFilters(true)}
            aria-label="More filters"
            className={cn(
              'relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-colors sm:w-auto sm:gap-2 sm:px-4',
              activeFilters > 0 ? 'border-[#7C5CFF]/50 bg-[#7C5CFF]/15 text-white' : 'border-white/10 bg-white/[0.04] text-white/70 hover:text-white',
            )}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span className="hidden text-[13px] font-medium sm:inline">Filters</span>
            {activeFilters > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#7C5CFF] px-1 text-[11px] font-semibold text-white sm:static">
                {activeFilters}
              </span>
            )}
          </button>
          {conversions.length > 0 && (
            <button
              type="button"
              onClick={downloadExcel}
              aria-label="Export CSV"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/70 hover:text-white"
            >
              <Download className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
          <div className="flex flex-wrap gap-x-5 gap-y-1 border-b border-white/[0.07]">
            {statusTabs.map((tab) => {
              const isActive = (filters.status || '') === tab.value
              return (
                <button
                  key={tab.value || 'all'}
                  type="button"
                  onClick={() => handleStatusFilter(tab.value)}
                  disabled={isSearching}
                  aria-pressed={isActive}
                  className={cn(
                    'relative -mb-px whitespace-nowrap pb-3 pt-1 text-[14px] font-medium transition-colors disabled:opacity-60',
                    isActive ? 'text-white' : 'text-oz-muted hover:text-white/80',
                  )}
                >
                  {tab.label}
                  {isActive && <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[linear-gradient(90deg,#8C70FF,#5FD4FF)]" />}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <Sheet open={showFilters} onOpenChange={setShowFilters}>
        <SheetContent side="right" className="w-full gap-0 border-white/10 bg-[#0E0F17] p-0 sm:max-w-[440px]">
          <div className="border-b border-white/[0.07] px-6 pb-4 pt-6">
            <SheetTitle className="font-display text-[20px] font-semibold tracking-[-0.03em] text-white">Find conversions</SheetTitle>
            <SheetDescription className="mt-1 text-[13px] text-white/50">Look up a click, a transaction, a sub ID or a date range.</SheetDescription>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-5">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {field('pf-click', 'Click ID', 'clickId', 'Tracking click ID')}
              {field('pf-transaction', 'Transaction ID', 'transactionId', 'Network transaction')}
              {field('pf-offer', 'Offer ID', 'offerId', 'e.g. 12')}
              {field('pf-external-offer', 'Network offer ID', 'externalOfferId', 'Advertiser offer ID')}
              {field('pf-ip', 'IP address', 'ipAddress', 'e.g. 203.0.113.5')}
              {field('pf-country', 'Country', 'country', 'e.g. US', { upper: true })}
              {field('pf-sub1', 'Sub ID 1', 'sub1', 'Campaign ID')}
              {field('pf-sub2', 'Sub ID 2', 'sub2', 'Source')}
              {field('pf-sub3', 'Sub ID 3', 'sub3', 'Placement')}
              <div className="space-y-1.5">
                <Label htmlFor="pf-postback">Postback status</Label>
                <select
                  id="pf-postback"
                  value={filters.postbackStatus || ''}
                  onChange={(e) => updateFilter('postbackStatus', e.target.value)}
                  className="h-10 w-full rounded-lg border border-white/10 bg-white/[0.04] px-3 text-base text-white outline-none focus:border-[#8C70FF] focus:ring-4 focus:ring-[#7C5CFF]/20 md:text-[14px]"
                >
                  <option value="">All postbacks</option>
                  <option value="sent">Sent</option>
                  <option value="retrying">Retrying</option>
                  <option value="pending">Pending</option>
                  <option value="failed">Failed</option>
                </select>
              </div>
              {field('pf-start', 'From', 'startDate', '', { type: 'date' })}
              {field('pf-end', 'To', 'endDate', '', { type: 'date' })}
            </div>
          </div>
          <div className="flex gap-2 border-t border-white/[0.07] px-6 py-4">
            <Button variant="frost" className="h-11 flex-1 rounded-full" onClick={handleReset} disabled={isSearching}>
              Reset
            </Button>
            <Button
              variant="bright"
              className="h-11 flex-1 rounded-full font-semibold"
              onClick={() => {
                handleSearch()
                setShowFilters(false)
              }}
              disabled={isSearching}
            >
              {isSearching ? <Loader2 className="animate-spin" /> : null}
              Show results
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <div className="flex items-center justify-between gap-3 text-[13px] text-oz-muted">
        <span>
          {conversions.length.toLocaleString('en-US')} conversion{conversions.length === 1 ? '' : 's'}
          {hasSearched ? ' match your search' : ''}
        </span>
        {hasSearched && (
          <button type="button" onClick={handleReset} disabled={isSearching} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-medium text-[#C2B6FF] hover:bg-white/[0.05]">
            <X className="h-3.5 w-3.5" /> Clear search
          </button>
        )}
      </div>

      {conversions.length === 0 ? (
        <div className="rounded-[22px] border border-dashed border-white/10">
          <EmptyNote
            icon={ListChecks}
            title={hasSearched ? 'Nothing matches this search' : 'No conversions yet'}
            text={hasSearched ? 'Try a wider date range or clear a filter.' : 'When your traffic completes an offer, it shows up here within seconds.'}
          />
        </div>
      ) : (
        <div className={cn('space-y-6 transition-opacity', isSearching && 'opacity-50')}>
          {visibleGroups.map((g) => (
            <section key={g.key} aria-label={g.label}>
              <div className="mb-2 flex items-center gap-3">
                <h3 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-oz-muted">{g.label}</h3>
                <span className="h-px flex-1 bg-white/[0.06]" />
                <span className="text-[12px] tabular-nums text-oz-muted">Approved · {formatMoney(g.total)}</span>
              </div>
              <ul className="overflow-hidden rounded-[20px] border border-white/[0.07] bg-[linear-gradient(180deg,rgba(255,255,255,0.035),rgba(255,255,255,0.012))]">
                {g.rows.map((conv, i) => {
                  const amount = parseFloat(conv.payout?.toString() || '0')
                  return (
                    <li key={conv.id} className={cn(i > 0 && 'border-t border-white/[0.06]')}>
                      <button
                        type="button"
                        onClick={() => setSelected(conv)}
                        className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/[0.03] focus-visible:bg-white/[0.04] focus-visible:outline-none sm:px-5"
                      >
                        <OfferIcon src={conv.offerImage} name={conv.offerName} className="h-11 w-11 shrink-0 rounded-xl text-sm ring-1 ring-white/10" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14.5px] font-medium text-white">{conv.offerName}</p>
                          <p className="mt-0.5 flex min-w-0 items-center gap-1.5 truncate text-[12.5px] text-oz-muted">
                            <LocalTime value={conv.createdAt} mode="time" />
                            {conv.country ? <span>· {conv.country}</span> : null}
                            {conv.sub1 ? <span className="hidden truncate font-mono text-[11.5px] sm:inline">· {conv.sub1}</span> : null}
                            <span className="hidden font-mono text-[11.5px] text-white/30 md:inline">· {conv.clickId?.length > 14 ? `${conv.clickId.slice(0, 14)}…` : conv.clickId}</span>
                          </p>
                        </div>
                        <span
                          className={cn(
                            'hidden items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] sm:inline-flex',
                            conv.postbackStatus === 'sent'
                              ? 'text-[#3DDC97]'
                              : conv.postbackStatus === 'failed'
                                ? 'text-[#FF8080]'
                                : conv.postbackStatus === 'retrying'
                                  ? 'text-[#F6C454]'
                                  : 'text-white/35',
                          )}
                          title={conv.postbackResponse || conv.postbackUrl || 'No postback attempt recorded'}
                        >
                          <Send className="h-3 w-3" />
                          {conv.postbackStatus || 'not sent'}
                        </span>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span className={cn('text-[15px] font-semibold tabular-nums text-white', conv.status === 'rejected' && 'text-white/60 line-through', conv.status === 'chargeback' && 'text-oz-bad')}>
                            {formatMoney(amount)}
                          </span>
                          <StatusChip status={conv.status} />
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
          {hidden > 0 && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setShown((n) => n + PAGE_ROWS)}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.04] px-5 text-[14px] font-medium text-white/80 transition-colors hover:border-white/[0.18] hover:text-white"
              >
                Show {Math.min(PAGE_ROWS, hidden)} more
                <span className="text-white/45">({hidden.toLocaleString('en-US')} left)</span>
              </button>
            </div>
          )}
        </div>
      )}

      <ConversionSheet conversion={selected} onOpenChange={(o) => !o && setSelected(null)} />
    </div>
  )
}
