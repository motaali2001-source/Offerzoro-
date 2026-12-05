'use client'

import { formatMoney } from "@/lib/money"
import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Search, RotateCcw, Loader2, Clock, CheckCircle2, XCircle, ListChecks, Download, SlidersHorizontal, Wallet, Target, Percent } from 'lucide-react'
import { StatGrid, StatTile, EmptyState } from '@/components/shared/ui-kit'
import { LocalTime, formatLocal } from '@/components/shared/local-time'
import { cn } from '@/lib/utils'
import { searchPublisherConversions, type PublisherConversionFilters } from '@/app/actions/publisher'
import { OfferIcon } from '@/components/home/offer-icon'
import { ConversionSheet } from '@/components/publisher/conversion-sheet'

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
}: {
  conversions: PublisherConversion[]
}) {
  const [conversions, setConversions] = useState<PublisherConversion[]>(initialConversions)
  const [filters, setFilters] = useState<PublisherConversionFilters>(EMPTY_FILTERS)
  const [isSearching, startSearch] = useTransition()
  const [hasSearched, setHasSearched] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [selected, setSelected] = useState<PublisherConversion | null>(null)

  const updateFilter = (key: keyof PublisherConversionFilters, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }))
  }

  const handleSearch = (override?: Partial<PublisherConversionFilters>) => {
    const applied = { ...filters, ...(override ?? {}) }
    startSearch(async () => {
      try {
        const results = await searchPublisherConversions(applied)
        setConversions(results as PublisherConversion[])
        setHasSearched(true)
      } catch (error) {
        console.error('Failed to search conversions:', error)
      }
    })
  }

  const handleReset = () => {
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

  // Status summary computed from the full initial dataset so the totals stay
  // stable regardless of the active filter. Pending shows immediately here.
  const summary = ['pending', 'approved', 'rejected'].map((s) => {
    const rows = initialConversions.filter((c) => c.status === s)
    const total = rows.reduce((sum, c) => sum + parseFloat(c.payout?.toString() || '0'), 0)
    return { status: s, count: rows.length, total }
  })

  const statusMeta: Record<
    string,
    { label: string; icon: typeof Clock; className: string }
  > = {
    pending: { label: 'Pending', icon: Clock, className: 'text-amber-500' },
    approved: { label: 'Approved', icon: CheckCircle2, className: 'text-green-600' },
    rejected: { label: 'Rejected', icon: XCircle, className: 'text-destructive' },
  }

  const statusTabs = [
    { value: '', label: 'All', icon: ListChecks },
    { value: 'pending', label: 'Pending', icon: Clock },
    { value: 'approved', label: 'Approved', icon: CheckCircle2 },
    { value: 'rejected', label: 'Rejected', icon: XCircle },
  ]


  const earned = summary.find((x) => x.status === 'approved')
  const pending = summary.find((x) => x.status === 'pending')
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
      <StatGrid>
        <StatTile icon={Target} label="Conversions" value={initialConversions.length.toLocaleString('en-US')} hint="Most recent 200" />
        <StatTile icon={Wallet} tone="green" label="Earned" value={formatMoney(earned?.total ?? 0)} hint={`${earned?.count ?? 0} approved`} />
        <StatTile icon={Clock} tone="amber" label="Pending" value={formatMoney(pending?.total ?? 0)} hint={`${pending?.count ?? 0} in review`} />
        <StatTile icon={Percent} tone="sky" label="Approval rate" value={`${initialConversions.length ? Math.round(((earned?.count ?? 0) / initialConversions.length) * 100) : 0}%`} hint="Of these conversions" />
      </StatGrid>

      <div className="rounded-[24px] bg-white p-3 ring-1 ring-[#1C1442]/[0.06] shadow-[0_14px_34px_-30px_rgba(28,20,66,0.35)] sm:p-4">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
            {statusTabs.map((tab) => {
              const Icon = tab.icon
              const isActive = (filters.status || '') === tab.value
              return (
                <button
                  key={tab.value || 'all'}
                  type="button"
                  onClick={() => handleStatusFilter(tab.value)}
                  disabled={isSearching}
                  aria-pressed={isActive}
                  className={cn(
                    'inline-flex h-10 shrink-0 select-none items-center gap-1.5 rounded-full px-4 text-[13.5px] font-semibold transition-[background-color,color,transform] duration-150 active:scale-95 disabled:opacity-60',
                    isActive ? 'bg-[#1C1442] text-white' : 'bg-[#1C1442]/[0.05] text-[#1C1442]/65 hover:bg-[#1C1442]/[0.09]',
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              )
            })}
          </div>
          <div className="flex flex-1 gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1C1442]/40" />
              <Input
                placeholder="Search by offer name"
                value={filters.offerName || ''}
                onChange={(e) => updateFilter('offerName', e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                className="pl-10"
                aria-label="Search by offer name"
              />
            </div>
            <Button variant="outline" size="icon" className="h-11 w-11 shrink-0 lg:w-auto lg:px-4" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters} aria-label="More filters">
              <SlidersHorizontal />
              <span className="hidden lg:inline">Filters</span>
              {activeFilters > 0 && <span className="rounded-full bg-[#6A4CFF] px-1.5 text-[11px] text-white">{activeFilters}</span>}
            </Button>
            <Button className="h-11 shrink-0" onClick={() => handleSearch()} disabled={isSearching}>
              {isSearching ? <Loader2 className="animate-spin" /> : <Search />}
              <span className="hidden sm:inline">Search</span>
            </Button>
          </div>
        </div>

        {showFilters && (
          <div className="portal-enter mt-4 border-t border-[#1C1442]/[0.06] pt-4">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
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
                  className="h-11 w-full rounded-xl border border-[#E7E1FB] bg-[#F8F6FF] px-3.5 text-base text-[#1C1442] outline-none focus:border-[#7C61FF] focus:bg-white focus:ring-4 focus:ring-[#6A4CFF]/15 md:text-[14px]"
                >
                  <option value="">All postbacks</option>
                  <option value="sent">Sent</option>
                  <option value="pending">Pending</option>
                  <option value="failed">Failed</option>
                </select>
              </div>
              {field('pf-start', 'From', 'startDate', '', { type: 'date' })}
              {field('pf-end', 'To', 'endDate', '', { type: 'date' })}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button onClick={() => handleSearch()} disabled={isSearching}>
                {isSearching ? <Loader2 className="animate-spin" /> : <Search />}
                Apply filters
              </Button>
              <Button variant="ghost" onClick={handleReset} disabled={isSearching}>
                <RotateCcw /> Reset
              </Button>
            </div>
          </div>
        )}
      </div>

      <section className="overflow-hidden rounded-[24px] bg-white ring-1 ring-[#1C1442]/[0.06] shadow-[0_18px_40px_-34px_rgba(28,20,66,0.35)]">
        <header className="flex flex-wrap items-center justify-between gap-3 px-5 pb-3 pt-5 sm:px-6">
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.02em]">{hasSearched ? 'Search results' : 'Latest conversions'}</h2>
            <p className="text-[13px] text-[#6B6589]">
              {conversions.length.toLocaleString('en-US')} conversion{conversions.length === 1 ? '' : 's'}
              {hasSearched ? ' match your filters' : ''}
            </p>
          </div>
          <div className="flex gap-2">
            {hasSearched && (
              <Button variant="ghost" size="sm" onClick={handleReset}>
                <RotateCcw /> Clear
              </Button>
            )}
            {conversions.length > 0 && (
              <Button variant="outline" size="sm" onClick={downloadExcel}>
                <Download /> Export CSV
              </Button>
            )}
          </div>
        </header>

        {conversions.length === 0 ? (
          <EmptyState
            icon={ListChecks}
            title={hasSearched ? 'Nothing matches these filters' : 'No conversions yet'}
            description={hasSearched ? 'Try a wider date range or clear a filter.' : 'When your traffic completes an offer, it will appear here within seconds.'}
          />
        ) : (
          <>
            <ul className={cn('divide-y divide-[#1C1442]/[0.05] px-2 pb-2 transition-opacity md:hidden', isSearching && 'opacity-50')}>
              {conversions.map((conv) => {
                const amount = parseFloat(conv.payout?.toString() || '0')
                return (
                  <li key={conv.id}>
                    <button type="button" onClick={() => setSelected(conv)} className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition-colors active:bg-[#F8F6FF]">
                    <OfferIcon src={conv.offerImage} name={conv.offerName} className="h-11 w-11 shrink-0 rounded-[14px] text-sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14.5px] font-semibold tracking-[-0.01em]">{conv.offerName}</p>
                      <p className="mt-0.5 truncate text-[12.5px] text-[#6B6589]">
                        <LocalTime value={conv.createdAt} mode="short" />
                        {conv.country ? ` · ${conv.country}` : ''}
                        {conv.sub1 ? ` · ${conv.sub1}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className={cn('text-[15px] font-semibold tabular-nums', conv.status === 'rejected' && 'text-[#1C1442]/40 line-through')}>{formatMoney(amount)}</span>
                      <Badge variant={conv.status === 'approved' ? 'success' : conv.status === 'rejected' ? 'destructive' : 'warning'} className="capitalize">
                        {conv.status}
                      </Badge>
                    </div>
                    </button>
                  </li>
                )
              })}
            </ul>
            <div className={cn('hidden transition-opacity md:block', isSearching && 'opacity-50')} style={{ ['--table-edge' as string]: '1.5rem' }}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Offer</TableHead>
                    <TableHead>Payout</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Postback</TableHead>
                    <TableHead>Sub IDs</TableHead>
                    <TableHead>Country / IP</TableHead>
                    <TableHead>Click ID</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {conversions.map((conv) => (
                    <TableRow
                      key={conv.id}
                      tabIndex={0}
                      onClick={() => setSelected(conv)}
                      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setSelected(conv))}
                      className="cursor-pointer focus-visible:bg-[#F5F1FF] focus-visible:outline-none"
                    >
                      <TableCell className="min-w-[220px]">
                        <div className="flex items-center gap-3">
                          <OfferIcon src={conv.offerImage} name={conv.offerName} className="h-10 w-10 shrink-0 rounded-xl text-xs" />
                          <div className="min-w-0">
                            <p className="max-w-[240px] truncate text-[14px] font-semibold text-[#1C1442]">{conv.offerName}</p>
                            <p className="text-[12px] text-[#6B6589]">Offer #{conv.offerId || '—'}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className={cn('font-semibold', conv.status === 'rejected' ? 'text-[#1C1442]/40 line-through' : 'text-[#1C1442]')}>
                        {formatMoney(conv.payout)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={conv.status === 'approved' ? 'success' : conv.status === 'rejected' ? 'destructive' : 'warning'} className="capitalize">
                          {conv.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={conv.postbackStatus === 'sent' ? 'success' : conv.postbackStatus === 'failed' ? 'destructive' : 'secondary'}
                          className="capitalize"
                          title={conv.postbackResponse || conv.postbackUrl || 'No postback attempt recorded'}
                        >
                          {conv.postbackStatus || 'pending'}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-[12.5px] text-[#1C1442]/60">{[conv.sub1, conv.sub2].filter(Boolean).join(' · ') || '—'}</TableCell>
                      <TableCell className="text-[13px] text-[#1C1442]/65">
                        {conv.country || '—'}
                        <span className="ml-1.5 font-mono text-[12px] text-[#1C1442]/40" title={conv.ipAddress || ''}>
                          {conv.ipAddress ? conv.ipAddress.split('.').slice(0, 3).join('.') + '.*' : ''}
                        </span>
                      </TableCell>
                      <TableCell className="font-mono text-[12px] text-[#1C1442]/55" title={conv.clickId}>
                        {conv.clickId.length > 12 ? `${conv.clickId.slice(0, 12)}…` : conv.clickId}
                      </TableCell>
                      <TableCell className="text-[13px] text-[#1C1442]/65">
                        <LocalTime value={conv.createdAt} mode="short" />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </section>

      <ConversionSheet conversion={selected} onOpenChange={(o) => !o && setSelected(null)} />
    </div>
  )
}
