'use client'

import { formatMoney } from "@/lib/money"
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
import { LocalTime } from '@/components/shared/local-time'
import { OfferIcon } from '@/components/home/offer-icon'
import { cn } from '@/lib/utils'
import { Check, X, Loader2, Search, RotateCcw, SlidersHorizontal, CheckCheck, Inbox } from 'lucide-react'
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
  
  const handleReject = async (id: number) => {
    setProcessingId(id)
    startTransition(async () => {
      try {
        await rejectConversion(id)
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
          <ul className="divide-y divide-[#0F1222]/[0.05]">
            {pendingConversions.map((conv) => {
              const offerLabel = conv.offerName || conv.offerNameRaw || (conv.externalOfferId ? `#${conv.externalOfferId}` : 'Unknown offer')
              const who = conv.affiliateName || (conv.affiliateAffId ? `#${conv.affiliateAffId}` : 'Unattributed')
              return (
                <li key={conv.id} className="flex flex-col gap-3 rounded-2xl px-2.5 py-3.5 transition-colors hover:bg-[#F7F8FA] sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={() => setOpenId(conv.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    aria-label={`Open details for ${offerLabel}`}
                  >
                    <OfferIcon name={offerLabel} className="h-11 w-11 shrink-0 rounded-lg text-[15px]" />
                    <div className="min-w-0">
                      <p className="truncate text-[14.5px] font-semibold">{offerLabel}</p>
                      <p className="flex min-w-0 items-center gap-1.5 truncate text-[12.5px] text-[#5F6479]">
                        <span className="truncate">
                          <span className="font-medium text-[#0F1222]/75">{who}</span>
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
                      <Button size="icon-sm" variant="outline" onClick={() => handleReject(conv.id)} disabled={busy(conv.id) || bulk.running} className="text-rose-600" aria-label="Reject">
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

      <section className="overflow-hidden rounded-2xl bg-white ring-1 ring-[#0F1222]/[0.06] shadow-[0_18px_40px_-34px_rgba(28,20,66,0.35)]">
        <header className="flex flex-col gap-3 border-b border-[#0F1222]/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.02em]">{hasSearched ? 'Search results' : 'Recent conversions'}</h2>
            <p className="text-[13px] text-[#5F6479]">
              {hasSearched ? `${conversions.length} result${conversions.length === 1 ? '' : 's'}` : 'Already approved or rejected'}
            </p>
          </div>
          <div className="flex gap-2">
            {hasSearched && (
              <Button variant="ghost" size="sm" onClick={handleReset} disabled={isSearching}>
                <RotateCcw /> Reset
              </Button>
            )}
            <Button variant={showFilters ? 'secondary' : 'outline'} size="sm" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}>
              <SlidersHorizontal /> Search
            </Button>
          </div>
        </header>

        {showFilters && (
          <div className="portal-enter border-b border-[#0F1222]/[0.06] bg-[#F7F8FA] p-4 sm:px-6">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {[
                ['f-ip', 'IP address', 'ipAddress', 'e.g. 203.0.113.5', 'text'],
                ['f-offer', 'Offer ID', 'offerId', 'e.g. 12', 'text'],
                ['f-aff', 'Publisher ID', 'affiliateId', 'e.g. 1042', 'text'],
                ['f-email', 'Publisher email', 'affiliateEmail', 'name@example.com', 'email'],
                ['f-start', 'From', 'startDate', '', 'date'],
                ['f-end', 'To', 'endDate', '', 'date'],
              ].map(([id, label, key, ph, type]) => (
                <div key={id} className="space-y-1.5">
                  <Label htmlFor={id}>{label}</Label>
                  <Input
                    id={id}
                    type={type}
                    placeholder={ph}
                    className="bg-white"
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
                    className="cursor-pointer focus-visible:bg-[#F2F0FF] focus-visible:outline-none"
                  >
                    <TableCell className="max-w-[240px] truncate font-semibold">{renderOffer(conv)}</TableCell>
                    <TableCell>{renderAffiliate(conv)}</TableCell>
                    <TableCell className="font-semibold">{formatMoney(conv.payout)}</TableCell>
                    <TableCell>
                      <Badge variant={conv.status === 'approved' ? 'success' : conv.status === 'rejected' || conv.status === 'chargeback' ? 'destructive' : 'secondary'} className="capitalize">
                        {conv.status === 'chargeback' ? 'reversed' : conv.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-[12px] text-[#0F1222]/55">
                      <span className="flex items-center gap-1.5">
                        {ipDot(conv.ipAddress)}
                        {conv.ipAddress || '—'}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-[12px] text-[#0F1222]/45" title={conv.clickId}>
                      {conv.clickId.slice(0, 12)}
                    </TableCell>
                    <TableCell className="text-[13px] text-[#0F1222]/60">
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
    </div>
  )
}
