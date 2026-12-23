'use client'

import { Outcomes, summarizeConversions } from "@/components/shared/outcomes"
import { formatMoney } from "@/lib/money"
import { networkShort } from '@/lib/networks/labels'
import { useEffect, useState, useTransition } from 'react'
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
import { Panel, EmptyState } from '@/components/shared/ui-kit'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { LocalTime } from '@/components/shared/local-time'
import { OfferIcon } from '@/components/home/offer-icon'
import { cn } from '@/lib/utils'
import { Check, X, Loader2, Search, RotateCcw, SlidersHorizontal, CheckCheck, Inbox, Download } from 'lucide-react'
import { approveConversion, rejectConversion, searchAdminConversions, type ConversionSearchFilters } from '@/app/actions/admin'
import { captureIpQuality, getIpVerdicts, type IpVerdicts } from '@/app/actions/conversion-details'
import { ConversionDetailsDialog } from '@/components/admin/conversion-details-dialog'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

interface Conversion {
  id: number
  clickId: string
  affiliateId: number
  affiliateName: string | null
  affiliateAffId: string | null
  affiliateEmail?: string | null
  offerId: number
  offerName: string | null
  offerNameRaw?: string | null
  externalOfferId?: string | null
  sub1?: string | null
  sub2?: string | null
  externalUserId?: string | null
  revenue: string | null
  payout: string | null
  status: string
  ipAddress: string | null
  country?: string | null
  network?: string | null
  createdAt: Date
}

const EMPTY_FILTERS: ConversionSearchFilters = {
  ipAddress: '',
  offerId: '',
  affiliateId: '',
  affiliateEmail: '',
  status: '',
  startDate: '',
  endDate: '',
  country: '',
  network: '',
  subId: '',
  clickId: '',
  minPayout: '',
}

const NETWORKS = [
  ['', 'All networks'],
  ['adbreak', 'AdBreak Media'],
  ['torox', 'Torox'],
  ['trafficicon', 'Traffic Icon'],
  ['lootably', 'Lootably'],
  ['gemiad', 'GemiAd'],
  ['direct', 'Direct offers'],
]

const ymd = (d: Date) => d.toISOString().slice(0, 10)
const csvCell = (v: unknown) => {
  const s = String(v ?? '')
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
const networkLabel = (n?: string | null) => {
  const k = (n || '').toLowerCase()
  return networkShort(k)
}

export function ConversionApprovalTable({
  conversions: initialConversions,
  initialOpenId = null,
  initialFilters = null,
}: {
  conversions: Conversion[]
  initialOpenId?: number | null
  /** Set when the page was opened already filtered (e.g. from a publisher or offer page). */
  initialFilters?: ConversionSearchFilters | null
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [processingId, setProcessingId] = useState<number | null>(null)
  // Rejecting can't be undone, so it asks first (with an optional reason the publisher sees).
  const [rejectAsk, setRejectAsk] = useState<{ id: number; name: string } | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [conversions, setConversions] = useState<Conversion[]>(initialConversions)
  const [filters, setFilters] = useState<ConversionSearchFilters>(initialFilters ? { ...EMPTY_FILTERS, ...initialFilters } : EMPTY_FILTERS)
  const [isSearching, startSearch] = useTransition()
  const [hasSearched, setHasSearched] = useState(Boolean(initialFilters))
  const [showFilters, setShowFilters] = useState(Boolean(initialFilters))
  const [openId, setOpenId] = useState<number | null>(initialOpenId)
  const [ipVerdicts, setIpVerdicts] = useState<IpVerdicts>({})

  // IP quality dots: show what's already checked, then check pending
  // conversions' IPs that haven't been looked at yet (a few per visit).
  useEffect(() => {
    const ips = Array.from(new Set(conversions.map((c) => c.ipAddress).filter((ip): ip is string => !!ip)))
    if (ips.length === 0) return
    let cancelled = false
    getIpVerdicts(ips)
      .then((v) => !cancelled && setIpVerdicts((prev) => ({ ...prev, ...v })))
      .catch(() => {})
    const pendingIps = Array.from(new Set(conversions.filter((c) => c.status === 'pending').map((c) => c.ipAddress).filter((ip): ip is string => !!ip)))
    if (pendingIps.length) {
      captureIpQuality(pendingIps)
        .then((v) => !cancelled && setIpVerdicts((prev) => ({ ...prev, ...v })))
        .catch(() => {})
    }
    return () => {
      cancelled = true
    }
  }, [conversions])
  const [bulk, setBulk] = useState<{ armed: boolean; running: boolean; done: number }>({ armed: false, running: false, done: 0 })

  const updateFilter = (key: keyof ConversionSearchFilters, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }))
  }

  const handleSearch = () => {
    startSearch(async () => {
      try {
        const results = await searchAdminConversions(filters)
        setConversions(results as Conversion[])
        setHasSearched(true)
      } catch (error) {
        console.error('Failed to search conversions:', error)
      }
    })
  }

  const handleReset = () => {
    if (initialFilters) {
      // The starting list was already filtered: go back to the full list.
      router.push('/dashboard/conversions')
      return
    }
    setFilters(EMPTY_FILTERS)
    setConversions(initialConversions)
    setHasSearched(false)
  }

  const handleApprove = async (id: number) => {
    setProcessingId(id)
    startTransition(async () => {
      try {
        const result = await approveConversion(id)
        toast.success(result?.message || 'Conversion approved')
        router.refresh()
        if (hasSearched) {
          const results = await searchAdminConversions(filters)
          setConversions(results as Conversion[])
        } else {
          setConversions((prev) => prev.map((c) => (c.id === id ? { ...c, status: 'approved' } : c)))
        }
      } catch (error) {
        console.error('Failed to approve:', error)
        toast.error(error instanceof Error ? error.message : 'Failed to approve conversion')
      } finally {
        setProcessingId(null)
      }
    })
  }
  
  const handleReject = async (id: number, reason?: string) => {
    setProcessingId(id)
    startTransition(async () => {
      try {
        await rejectConversion(id, reason?.trim() || undefined)
        toast.success('Conversion rejected')
        router.refresh()
        if (hasSearched) {
          const results = await searchAdminConversions(filters)
          setConversions(results as Conversion[])
        } else {
          setConversions((prev) => prev.map((c) => (c.id === id ? { ...c, status: 'rejected' } : c)))
        }
      } catch (error) {
        console.error('Failed to reject:', error)
        toast.error(error instanceof Error ? error.message : 'Failed to reject conversion')
      } finally {
        setProcessingId(null)
      }
    })
  }
  
  const summary = conversions.reduce(
    (t, c) => {
      const pay = Number(c.payout || 0)
      const rev = Number(c.revenue || c.payout || 0)
      if (c.status === 'approved') {
        t.approved++
        t.payout += pay
        t.revenue += rev
      } else if (c.status === 'pending') {
        t.pending++
        t.pendingPayout += pay
      } else if (c.status === 'rejected') t.rejected++
      else if (c.status === 'chargeback') t.reversed++
      return t
    },
    { approved: 0, payout: 0, revenue: 0, pending: 0, pendingPayout: 0, rejected: 0, reversed: 0 },
  )

  const exportCsv = () => {
    const head = ['Conversion', 'Date', 'Status', 'Offer ID', 'Offer', 'Network', 'Publisher ID', 'Publisher', 'Revenue', 'Payout', 'Country', 'IP', 'Click ID', 'Sub1', 'Sub2']
    const body = conversions.map((c) => [
      c.id,
      new Date(c.createdAt).toISOString(),
      c.status === 'chargeback' ? 'reversed' : c.status,
      c.offerId,
      c.offerName || c.offerNameRaw || '',
      networkLabel(c.network),
      c.affiliateAffId || c.affiliateId,
      c.affiliateName || '',
      c.revenue ?? '',
      c.payout ?? '',
      c.country ?? '',
      c.ipAddress ?? '',
      c.clickId,
      c.sub1 ?? '',
      c.sub2 ?? '',
    ])
    const blob = new Blob([[head, ...body].map((l) => l.map(csvCell).join(',')).join('\n')], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `offerzoro-conversions-${ymd(new Date())}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const pendingConversions = conversions.filter(c => c.status === 'pending')
  const otherConversions = conversions.filter(c => c.status !== 'pending')

  // Affiliate cell: show the matched affiliate, or an "Unattributed" label for
  // postback conversions that couldn't be tied to an affiliate (affiliateId 0).
  const renderAffiliate = (conv: Conversion) => {
    if (conv.affiliateName || conv.affiliateAffId) {
      return (
        <div>
          <p className="font-medium">{conv.affiliateName ?? '—'}</p>
          <p className="text-xs text-muted-foreground font-mono">{conv.affiliateAffId ?? ''}</p>
        </div>
      )
    }
    return (
      <div>
        <p className="font-medium text-muted-foreground">Unattributed</p>
        {conv.sub2 || conv.externalUserId ? (
          <p className="text-xs text-muted-foreground font-mono">user: {conv.sub2 ?? conv.externalUserId}</p>
        ) : null}
      </div>
    )
  }

  // Offer cell: prefer the matched offer name, fall back to the network's
  // offer name / external offer id captured from the postback.
  const renderOffer = (conv: Conversion) => {
    const label = conv.offerName || conv.offerNameRaw || (conv.externalOfferId ? `#${conv.externalOfferId}` : '—')
    return <span>{label}</span>
  }

  // Approve every pending conversion in the current view, one at a time, so
  // each one goes through the normal approval (balance move + postbacks).
  const handleApproveAll = async () => {
    if (!bulk.armed) {
      setBulk({ armed: true, running: false, done: 0 })
      window.setTimeout(() => setBulk((b) => (b.running ? b : { ...b, armed: false })), 5000)
      return
    }
    const ids = pendingConversions.map((c) => c.id)
    setBulk({ armed: false, running: true, done: 0 })
    let ok = 0
    let failed = 0
    for (const id of ids) {
      try {
        await approveConversion(id)
        ok++
        setConversions((prev) => prev.map((c) => (c.id === id ? { ...c, status: 'approved' } : c)))
      } catch {
        failed++
      }
      setBulk((b) => ({ ...b, done: b.done + 1 }))
    }
    setBulk({ armed: false, running: false, done: 0 })
    if (failed) toast.error(`${ok} approved, ${failed} couldn't be approved`)
    else toast.success(`${ok} conversion${ok === 1 ? '' : 's'} approved`)
    router.refresh()
  }

  const busy = (id: number) => isPending && processingId === id

  const ipDot = (ip: string | null) => {
    const v = ip ? ipVerdicts[ip] : undefined
    if (!v) return null
    const cls = v === 'good' ? 'bg-emerald-500' : v === 'review' ? 'bg-amber-400' : 'bg-rose-500'
    const title = v === 'good' ? 'IP looks clean' : v === 'review' ? 'IP worth a look (VPN, proxy, data center or abuse)' : 'High-risk IP'
    return <span title={title} aria-label={title} className={cn('inline-block h-2 w-2 shrink-0 rounded-full', cls)} />
  }

  const onDialogStatus = (id: number, status: 'approved' | 'rejected') => {
    setConversions((prev) => prev.map((c) => (c.id === id ? { ...c, status } : c)))
    router.refresh()
  }

  return (
    <div className="space-y-5">
      <Outcomes rows={summarizeConversions(conversions)} scope={hasSearched ? "Current results · up to 500" : "Latest records · up to 100"} />
      <Panel
        title={`Waiting for review (${pendingConversions.length})`}
        description="Approving moves the money from pending to the publisher's available balance and fires their postback."
        action={
          pendingConversions.length > 1 ? (
            <Button
              size="sm"
              onClick={handleApproveAll}
              disabled={bulk.running}
              className={cn(bulk.armed ? 'bg-emerald-600 shadow-none hover:bg-emerald-500' : '')}
              variant={bulk.armed ? 'default' : 'outline'}
            >
              {bulk.running ? <Loader2 className="animate-spin" /> : <CheckCheck />}
              {bulk.running
                ? `Approving ${bulk.done}/${pendingConversions.length}…`
                : bulk.armed
                  ? `Tap again to approve ${pendingConversions.length}`
                  : 'Approve all'}
            </Button>
          ) : undefined
        }
        bodyClassName="px-2.5 sm:px-3"
      >
        {pendingConversions.length === 0 ? (
          <EmptyState icon={Inbox} title="Nothing to review" description="New conversions that need approval will land here." className="py-8" />
        ) : (
          <ul className="divide-y divide-white/[0.05]">
            {pendingConversions.map((conv) => {
              const offerLabel = conv.offerName || conv.offerNameRaw || (conv.externalOfferId ? `#${conv.externalOfferId}` : 'Unknown offer')
              const who = conv.affiliateName || (conv.affiliateAffId ? `#${conv.affiliateAffId}` : 'Unattributed')
              return (
                <li key={conv.id} className="flex flex-col gap-3 rounded-2xl px-2.5 py-3.5 transition-colors hover:bg-white/[0.03] sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={() => setOpenId(conv.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    aria-label={`Open details for ${offerLabel}`}
                  >
                    <OfferIcon name={offerLabel} className="h-11 w-11 shrink-0 rounded-lg text-[15px]" />
                    <div className="min-w-0">
                      <p className="truncate text-[14.5px] font-semibold">{offerLabel}</p>
                      <p className="flex min-w-0 items-center gap-1.5 truncate text-[12.5px] text-[#A3A1B5]">
                        <span className="truncate">
                          <span className="font-medium text-[#CFCDE0]">{who}</span>
                          {' · '}
                          <LocalTime value={conv.createdAt} mode="short" />
                        </span>
                        {conv.ipAddress && (
                          <span className="flex shrink-0 items-center gap-1 font-mono text-[11.5px]">
                            · {ipDot(conv.ipAddress)} {conv.ipAddress}
                          </span>
                        )}
                      </p>
                    </div>
                  </button>
                  <div className="flex items-center justify-between gap-3 pl-[56px] sm:justify-end sm:pl-0">
                    <span className="text-[16px] font-semibold tabular-nums">{formatMoney(conv.payout)}</span>
                    <div className="flex gap-1.5">
                      <Button size="sm" onClick={() => handleApprove(conv.id)} disabled={busy(conv.id) || bulk.running} className="bg-emerald-600 shadow-none hover:bg-emerald-500">
                        {busy(conv.id) ? <Loader2 className="animate-spin" /> : <Check />} Approve
                      </Button>
                      <Button size="icon-sm" variant="outline" onClick={() => {
                          setRejectReason('')
                          setRejectAsk({ id: conv.id, name: conv.offerName || 'this conversion' })
                        }} disabled={busy(conv.id) || bulk.running} className="text-[#FF8A80]" aria-label="Reject">
                        <X />
                      </Button>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Panel>

      <section className="overflow-hidden rounded-2xl bg-[#0C0C12] ring-1 ring-white/[0.09] shadow-[0_18px_40px_-34px_rgba(28,20,66,0.35)]">
        <header className="flex flex-col gap-3 border-b border-white/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.02em]">{hasSearched ? 'Search results' : 'Recent conversions'}</h2>
            <p className="text-[13px] text-[#A3A1B5]">
              {hasSearched ? (conversions.length >= 500 ? 'Newest 500 matches · totals below are for these' : `${conversions.length} result${conversions.length === 1 ? '' : 's'}`) : 'Already approved or rejected'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={conversions.length === 0}>
              <Download /> CSV
            </Button>
            {hasSearched && (
              <Button variant="ghost" size="sm" onClick={handleReset} disabled={isSearching}>
                <RotateCcw /> Reset
              </Button>
            )}
            <Button variant={showFilters ? 'secondary' : 'outline'} size="sm" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}>
              <SlidersHorizontal /> Filters
            </Button>
          </div>
        </header>

        {showFilters && (
          <div className="portal-enter border-b border-white/[0.06] bg-white/[0.03] p-4 sm:px-6">
            <div className="mb-3.5 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[12.5px] font-medium text-[#A3A1B5]">Quick dates</span>
              {[
                ['Today', 0],
                ['7 days', 6],
                ['30 days', 29],
                ['90 days', 89],
              ].map(([label, back]) => (
                <button
                  key={label as string}
                  type="button"
                  onClick={() => {
                    const end = new Date()
                    const start = new Date(Date.now() - (back as number) * 86400000)
                    setFilters((prev) => ({ ...prev, startDate: ymd(start), endDate: ymd(end) }))
                  }}
                  className={cn(
                    'rounded-full border px-3 py-1 text-[12.5px] font-medium',
                    filters.startDate === ymd(new Date(Date.now() - (back as number) * 86400000)) && filters.endDate === ymd(new Date())
                      ? 'border-white/30 bg-[#8B6CFF] text-white'
                      : 'border-white/[0.1] bg-[#0C0C12] text-[#CFCDE0] hover:border-white/[0.18]',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="f-status">Status</Label>
                <select
                  id="f-status"
                  value={filters.status || ''}
                  onChange={(e) => updateFilter('status', e.target.value)}
                  className="h-10 w-full rounded-md border border-white/[0.1] bg-[#0C0C12] px-3 text-[14px]"
                >
                  <option value="">Any status</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="chargeback">Chargeback</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="f-network">Network</Label>
                <select
                  id="f-network"
                  value={filters.network || ''}
                  onChange={(e) => updateFilter('network', e.target.value)}
                  className="h-10 w-full rounded-md border border-white/[0.1] bg-[#0C0C12] px-3 text-[14px]"
                >
                  {NETWORKS.map(([v, l]) => (
                    <option key={v || 'all'} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              {[
                ['f-offer', 'Offer ID', 'offerId', 'e.g. 12', 'text'],
                ['f-aff', 'Publisher ID', 'affiliateId', 'e.g. 1042', 'text'],
                ['f-email', 'Publisher email', 'affiliateEmail', 'name@example.com', 'email'],
                ['f-country', 'Country', 'country', 'e.g. US', 'text'],
                ['f-sub', 'Sub ID', 'subId', 'Any of sub1–sub5', 'text'],
                ['f-click', 'Click or transaction ID', 'clickId', 'Click, txn or conversion ID', 'text'],
                ['f-ip', 'IP address', 'ipAddress', 'e.g. 203.0.113.5', 'text'],
                ['f-min', 'Minimum payout', 'minPayout', 'e.g. 1.50', 'text'],
                ['f-start', 'From', 'startDate', '', 'date'],
                ['f-end', 'To', 'endDate', '', 'date'],
              ].map(([id, label, key, ph, type]) => (
                <div key={id} className="space-y-1.5">
                  <Label htmlFor={id}>{label}</Label>
                  <Input
                    id={id}
                    type={type}
                    placeholder={ph}
                    className="bg-[#0C0C12]"
                    maxLength={key === 'country' ? 2 : undefined}
                    value={(filters as Record<string, string>)[key] || ''}
                    onChange={(e) => updateFilter(key as keyof ConversionSearchFilters, e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  />
                </div>
              ))}
            </div>
            <div className="mt-4 flex gap-2">
              <Button onClick={handleSearch} disabled={isSearching}>
                {isSearching ? <Loader2 className="animate-spin" /> : <Search />}
                Search
              </Button>
              <Button variant="ghost" onClick={handleReset} disabled={isSearching}>
                Reset
              </Button>
            </div>
          </div>
        )}

        {hasSearched && conversions.length > 0 && (
          <dl className="grid grid-cols-2 border-b border-white/[0.06] sm:grid-cols-3 lg:grid-cols-6">
            {[
              ['Approved', summary.approved.toLocaleString('en-US')],
              ['Publisher earnings', formatMoney(summary.payout)],
              ['Revenue', formatMoney(summary.revenue)],
              ['Your margin', formatMoney(summary.revenue - summary.payout)],
              ['Pending', `${summary.pending} · ${formatMoney(summary.pendingPayout)}`],
              ['Chargebacks', summary.reversed.toLocaleString('en-US')],
            ].map(([k, v], i) => (
              <div key={k} className={cn('px-4 py-3 sm:px-6', i > 0 && 'border-l border-white/[0.06]')}>
                <dt className="text-[12px] text-[#A3A1B5]">{k}</dt>
                <dd className="mt-0.5 text-[15px] font-semibold tabular-nums text-[#ECEBF5]">{v}</dd>
              </div>
            ))}
          </dl>
        )}

        {otherConversions.length === 0 ? (
          <EmptyState title="No conversions here yet" className="py-10" />
        ) : (
          <div className={cn('transition-opacity', isSearching && 'opacity-50')} style={{ ['--table-edge' as string]: '1.5rem' }}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Offer</TableHead>
                  <TableHead>Publisher</TableHead>
                  <TableHead>Payout</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Country</TableHead>
                  <TableHead>IP</TableHead>
                  <TableHead>Click</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {otherConversions.map((conv) => (
                  <TableRow
                    key={conv.id}
                    tabIndex={0}
                    onClick={() => setOpenId(conv.id)}
                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setOpenId(conv.id))}
                    className="cursor-pointer focus-visible:bg-[#8B6CFF]/[0.12] focus-visible:outline-none"
                  >
                    <TableCell className="max-w-[240px] truncate font-semibold">{renderOffer(conv)}</TableCell>
                    <TableCell>{renderAffiliate(conv)}</TableCell>
                    <TableCell className="font-semibold">{formatMoney(conv.payout)}</TableCell>
                    <TableCell>
                      <Badge variant={conv.status === 'approved' ? 'success' : conv.status === 'rejected' || conv.status === 'chargeback' ? 'destructive' : 'secondary'} className="capitalize">
                        {conv.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-[13px] text-[#CFCDE0]">
                      {conv.country ? conv.country.toUpperCase() : '—'}
                      <span className="block text-[11.5px] text-[#A3A1B5]">{networkLabel(conv.network)}</span>
                    </TableCell>
                    <TableCell className="font-mono text-[12px] text-[#A3A1B5]">
                      <span className="flex items-center gap-1.5">
                        {ipDot(conv.ipAddress)}
                        {conv.ipAddress || '—'}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-[12px] text-[#A3A1B5]" title={conv.clickId}>
                      {conv.clickId.slice(0, 12)}
                    </TableCell>
                    <TableCell className="text-[13px] text-[#CFCDE0]">
                      <LocalTime value={conv.createdAt} mode="short" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <ConversionDetailsDialog conversionId={openId} onOpenChange={(o) => !o && setOpenId(null)} onStatusChange={onDialogStatus} />

      <Dialog open={rejectAsk !== null} onOpenChange={(o) => !o && setRejectAsk(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reject {rejectAsk?.name}?</DialogTitle>
            <DialogDescription>
              The publisher won&apos;t be paid for it, and this can&apos;t be undone. They see your reason on their Reversals tab.
            </DialogDescription>
          </DialogHeader>
          <textarea
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            rows={3}
            maxLength={300}
            placeholder="Reason (optional), e.g. duplicate or fraud"
            className="w-full resize-none rounded-xl border border-white/[0.1] bg-white/[0.03] px-3.5 py-2.5 text-[14px] outline-none focus:border-[#8B6CFF]"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectAsk(null)}>
              Keep it
            </Button>
            <Button
              className="bg-rose-600 shadow-none hover:bg-rose-500"
              onClick={() => {
                if (!rejectAsk) return
                handleReject(rejectAsk.id, rejectReason)
                setRejectAsk(null)
              }}
            >
              <X /> Reject conversion
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
