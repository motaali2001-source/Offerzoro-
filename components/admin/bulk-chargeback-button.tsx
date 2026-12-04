"use client"

import { useState, useTransition } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Zap, AlertTriangle, Loader2, Search } from "lucide-react"
import {
  previewBulkChargeback,
  bulkPushChargeback,
  type BulkChargebackFilters,
} from "@/app/actions/admin"

interface PreviewMatch {
  id: number
  affiliateName: string
  affiliateAffId: string | null
  affiliateEmail: string
  offerName: string
  payout: string | null
  ipAddress: string | null
  createdAt: Date
}

const EMPTY: BulkChargebackFilters = {
  offerId: "",
  affiliateId: "",
  affiliateEmail: "",
  startDate: "",
  endDate: "",
}

export function BulkChargebackButton({ onComplete }: { onComplete?: () => void }) {
  const [open, setOpen] = useState(false)
  const [filters, setFilters] = useState<BulkChargebackFilters>(EMPTY)
  const [reason, setReason] = useState("")
  const [matches, setMatches] = useState<PreviewMatch[] | null>(null)
  const [totalAmount, setTotalAmount] = useState(0)
  const [isPreviewing, startPreview] = useTransition()
  const [isPushing, startPush] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const update = (key: keyof BulkChargebackFilters, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }))
    setMatches(null)
  }

  const hasFilter = Boolean(
    filters.offerId?.trim() ||
      filters.affiliateId?.trim() ||
      filters.affiliateEmail?.trim() ||
      filters.startDate?.trim() ||
      filters.endDate?.trim(),
  )

  const reset = () => {
    setFilters(EMPTY)
    setReason("")
    setMatches(null)
    setTotalAmount(0)
    setError(null)
  }

  const close = () => {
    setOpen(false)
    reset()
  }

  const handlePreview = () => {
    setError(null)
    startPreview(async () => {
      try {
        const res = await previewBulkChargeback(filters)
        setMatches(res.matches as PreviewMatch[])
        setTotalAmount(res.totalAmount)
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to preview")
      }
    })
  }

  const handlePush = () => {
    setError(null)
    startPush(async () => {
      try {
        await bulkPushChargeback({ filters, reason })
        close()
        onComplete?.()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to push chargeback")
      }
    })
  }

  return (
    <>
      <Button variant="outline" className="h-11" onClick={() => setOpen(true)}>
        <Zap className="h-4 w-4 mr-2" />
        Push Chargeback
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-orange-500" />
                Push Chargeback
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Filter approved conversions, then charge back every match in one action.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="bc-offer">Offer ID</Label>
                  <Input id="bc-offer" placeholder="e.g. 12" value={filters.offerId} onChange={(e) => update("offerId", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bc-aff">Affiliate ID</Label>
                  <Input id="bc-aff" placeholder="Publisher ID, e.g. 122" value={filters.affiliateId} onChange={(e) => update("affiliateId", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bc-email">Affiliate Email</Label>
                  <Input id="bc-email" type="email" placeholder="affiliate@example.com" value={filters.affiliateEmail} onChange={(e) => update("affiliateEmail", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bc-reason">Reason</Label>
                  <Input id="bc-reason" placeholder="Reason for chargeback" value={reason} onChange={(e) => setReason(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bc-start">From Date</Label>
                  <Input id="bc-start" type="date" value={filters.startDate} onChange={(e) => update("startDate", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bc-end">To Date</Label>
                  <Input id="bc-end" type="date" value={filters.endDate} onChange={(e) => update("endDate", e.target.value)} />
                </div>
              </div>

              <Button variant="outline" onClick={handlePreview} disabled={!hasFilter || isPreviewing} className="w-full">
                {isPreviewing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                Preview Matches
              </Button>

              {!hasFilter && (
                <p className="text-xs text-muted-foreground">Add at least one filter to preview matches.</p>
              )}

              {error && (
                <div className="flex items-center gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700 ">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  {error}
                </div>
              )}

              {matches && (
                <div className="rounded-lg border">
                  <div className="flex items-center justify-between border-b bg-[#F4F9FC] p-3">
                    <span className="text-sm font-medium">
                      {matches.length} approved conversion{matches.length === 1 ? "" : "s"} match
                    </span>
                    <span className="text-sm font-semibold text-red-600">
                      -${totalAmount.toFixed(2)}
                    </span>
                  </div>
                  {matches.length > 0 && (
                    <div className="max-h-48 overflow-y-auto">
                      <table className="w-full text-sm">
                        <thead className="border-b text-left text-xs text-muted-foreground">
                          <tr>
                            <th className="p-2">ID</th>
                            <th className="p-2">Affiliate</th>
                            <th className="p-2">Offer</th>
                            <th className="p-2">Payout</th>
                          </tr>
                        </thead>
                        <tbody>
                          {matches.map((m) => (
                            <tr key={m.id} className="border-b last:border-0">
                              <td className="p-2 font-mono text-xs">#{m.id}</td>
                              <td className="p-2">{m.affiliateName}</td>
                              <td className="p-2">{m.offerName}</td>
                              <td className="p-2 text-red-600">
                                -${parseFloat(m.payout?.toString() || "0").toFixed(2)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={close}>
                  Cancel
                </Button>
                <Button
                  onClick={handlePush}
                  disabled={!matches || matches.length === 0 || isPushing}
                  className="bg-orange-600 hover:bg-orange-700 text-white"
                >
                  {isPushing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
                  Charge Back {matches?.length ?? 0} Conversion{matches && matches.length === 1 ? "" : "s"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  )
}
