"use client"

import { useState, useEffect, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { StatGrid, StatTile } from "@/components/shared/ui-kit"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { 
  Search, Filter, Calendar, User, Package, DollarSign, 
  AlertTriangle, CheckCircle, XCircle, Clock, RefreshCw,
  ChevronDown, Download
} from "lucide-react"
import { BulkChargebackButton } from "@/components/admin/bulk-chargeback-button"

interface Chargeback {
  id: number
  conversionId: number
  affiliateId: number
  affiliateName: string
  offerId: number
  offerName: string
  amount: string
  reason: string | null
  status: string
  processedAt: string | null
  createdAt: string
  externalUserId?: string
}

interface Conversion {
  id: number
  affiliateId: number
  affiliateName: string
  offerId: number
  offerName: string
  payout: string
  status: string
  createdAt: string
  externalUserId?: string
}

export function ChargebacksManager() {
  const [chargebacks, setChargebacks] = useState<Chargeback[]>([])
  const [conversions, setConversions] = useState<Conversion[]>([])
  const [loading, setLoading] = useState(true)
  const [showFilters, setShowFilters] = useState(false)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [selectedConversion, setSelectedConversion] = useState<number | null>(null)
  const [chargebackReason, setChargebackReason] = useState("")
  const [processing, setProcessing] = useState<number | null>(null)

  const [filters, setFilters] = useState({
    search: "",
    offerId: "",
    userId: "",
    status: "",
    dateFrom: "",
    dateTo: "",
  })

  useEffect(() => {
    fetchData()
  }, [])

  async function fetchData() {
    setLoading(true)
    try {
      const [cbRes, convRes] = await Promise.all([
        fetch("/api/admin/chargebacks"),
        fetch("/api/admin/conversions?status=approved"),
      ])
      const cbData = await cbRes.json()
      const convData = await convRes.json()
      setChargebacks(cbData.chargebacks || [])
      setConversions(convData.conversions || [])
    } catch (error) {
      console.error("Failed to fetch data:", error)
    } finally {
      setLoading(false)
    }
  }

  const filteredChargebacks = useMemo(() => {
    return chargebacks.filter(cb => {
      const matchesSearch = !filters.search || 
        cb.affiliateName.toLowerCase().includes(filters.search.toLowerCase()) ||
        cb.offerName.toLowerCase().includes(filters.search.toLowerCase())
      
      const matchesOffer = !filters.offerId || cb.offerId.toString() === filters.offerId
      const matchesStatus = !filters.status || cb.status === filters.status
      
      const cbDate = new Date(cb.createdAt)
      const matchesDateFrom = !filters.dateFrom || cbDate >= new Date(filters.dateFrom)
      const matchesDateTo = !filters.dateTo || cbDate <= new Date(filters.dateTo + "T23:59:59")
      
      return matchesSearch && matchesOffer && matchesStatus && matchesDateFrom && matchesDateTo
    })
  }, [chargebacks, filters])

  const stats = useMemo(() => {
    const total = chargebacks.length
    const pending = chargebacks.filter(cb => cb.status === "pending").length
    const approved = chargebacks.filter(cb => cb.status === "approved").length
    const rejected = chargebacks.filter(cb => cb.status === "rejected").length
    const totalAmount = chargebacks
      .filter(cb => cb.status === "approved")
      .reduce((sum, cb) => sum + parseFloat(cb.amount || "0"), 0)
    return { total, pending, approved, rejected, totalAmount }
  }, [chargebacks])

  async function handleCreateChargeback() {
    if (!selectedConversion) return
    setProcessing(-1)
    try {
      const res = await fetch("/api/admin/chargebacks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversionId: selectedConversion, reason: chargebackReason }),
      })
      if (res.ok) {
        setShowCreateModal(false)
        setSelectedConversion(null)
        setChargebackReason("")
        fetchData()
      }
    } catch (error) {
      console.error("Failed to create chargeback:", error)
    } finally {
      setProcessing(null)
    }
  }

  async function handleProcessChargeback(id: number, action: "approve" | "reject") {
    setProcessing(id)
    try {
      const res = await fetch(`/api/admin/chargebacks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      })
      if (res.ok) {
        fetchData()
      }
    } catch (error) {
      console.error("Failed to process chargeback:", error)
    } finally {
      setProcessing(null)
    }
  }

  const uniqueOffers = useMemo(() => {
    const offers = new Map<number, string>()
    chargebacks.forEach(cb => offers.set(cb.offerId, cb.offerName))
    return Array.from(offers.entries())
  }, [chargebacks])

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="portal-shimmer h-[104px] rounded-[22px]" />
          ))}
        </div>
        <div className="portal-shimmer h-96 rounded-[24px]" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <StatGrid>
        <StatTile icon={AlertTriangle} tone="violet" label="Chargebacks" value={stats.total} />
        <StatTile icon={Clock} tone="amber" label="Pending" value={stats.pending} />
        <StatTile icon={CheckCircle} tone="green" label="Approved" value={stats.approved} />
        <StatTile icon={DollarSign} tone="rose" label="Charged back" value={`$${stats.totalAmount.toFixed(2)}`} />
      </StatGrid>

      {/* Actions Bar */}
      <div className="flex flex-col justify-between gap-2.5 rounded-[24px] bg-white p-3 ring-1 ring-[#1C1442]/[0.06] shadow-[0_14px_34px_-30px_rgba(28,20,66,0.35)] sm:flex-row sm:p-4">
        <div className="flex flex-1 gap-2">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1C1442]/40" />
            <Input
              placeholder="Search publisher or offer..."
              value={filters.search}
              onChange={(e) => setFilters(f => ({ ...f, search: e.target.value }))}
              className="pl-10"
            />
          </div>
          <Button
            variant={showFilters ? "secondary" : "outline"}
            size="icon"
            className="h-11 w-11"
            onClick={() => setShowFilters(!showFilters)}
            aria-label="Filters"
          >
            <Filter className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" className="h-11 w-11" onClick={fetchData} aria-label="Refresh">
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex gap-2">
          <BulkChargebackButton onComplete={fetchData} />
          <Button variant="destructive" className="h-11" onClick={() => setShowCreateModal(true)}>
            <AlertTriangle className="h-4 w-4 mr-2" />
            Create Chargeback
          </Button>
        </div>
      </div>

      {/* Filters Panel */}
      {showFilters && (
        <Card>
          <CardContent className="p-4">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Offer</label>
                <select
                  value={filters.offerId}
                  onChange={(e) => setFilters(f => ({ ...f, offerId: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-lg bg-background text-sm"
                >
                  <option value="">All Offers</option>
                  {uniqueOffers.map(([id, name]) => (
                    <option key={id} value={id}>{name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Status</label>
                <select
                  value={filters.status}
                  onChange={(e) => setFilters(f => ({ ...f, status: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-lg bg-background text-sm"
                >
                  <option value="">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">From Date</label>
                <Input
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) => setFilters(f => ({ ...f, dateFrom: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">To Date</label>
                <Input
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) => setFilters(f => ({ ...f, dateTo: e.target.value }))}
                />
              </div>
              <div className="flex items-end">
                <Button
                  variant="ghost"
                  onClick={() => setFilters({ search: "", offerId: "", userId: "", status: "", dateFrom: "", dateTo: "" })}
                  className="w-full"
                >
                  Clear Filters
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Chargebacks Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Chargeback History ({filteredChargebacks.length})</CardTitle>
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
        </CardHeader>
        <CardContent>
          {filteredChargebacks.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <AlertTriangle className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No chargebacks found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b bg-[#F8F6FF]">
                  <tr className="text-left text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#1C1442]/45">
                    <th className="p-3">ID</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Publisher</th>
                    <th className="p-3">Offer</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3">Reason</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredChargebacks.map((cb) => (
                    <tr key={cb.id} className="border-b last:border-0 hover:bg-[#F8F6FF]">
                      <td className="p-3 font-mono text-xs">#{cb.id}</td>
                      <td className="p-3 text-sm text-muted-foreground">
                        {new Date(cb.createdAt).toLocaleDateString()}
                      </td>
                      <td className="p-3">
                        <p className="font-medium text-sm">{cb.affiliateName}</p>
                        <p className="text-xs text-muted-foreground">ID: {cb.affiliateId}</p>
                      </td>
                      <td className="p-3">
                        <p className="text-sm">{cb.offerName}</p>
                        <p className="text-xs text-muted-foreground">ID: {cb.offerId}</p>
                      </td>
                      <td className="p-3 font-semibold text-red-600">
                        -${parseFloat(cb.amount || "0").toFixed(2)}
                      </td>
                      <td className="p-3 text-sm text-muted-foreground max-w-[200px] truncate">
                        {cb.reason || "-"}
                      </td>
                      <td className="p-3">
                        <Badge
                          variant={cb.status === "approved" ? "default" : cb.status === "rejected" ? "secondary" : "outline"}
                          className={
                            cb.status === "approved" ? "bg-green-600" :
                            cb.status === "pending" ? "bg-yellow-500" : ""
                          }
                        >
                          {cb.status}
                        </Badge>
                      </td>
                      <td className="p-3">
                        {cb.status === "pending" && (
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleProcessChargeback(cb.id, "approve")}
                              disabled={processing === cb.id}
                              className="h-7 px-2 text-green-600 hover:text-green-700 hover:bg-green-50"
                            >
                              <CheckCircle className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleProcessChargeback(cb.id, "reject")}
                              disabled={processing === cb.id}
                              className="h-7 px-2 text-red-600 hover:text-red-700 hover:bg-red-50"
                            >
                              <XCircle className="h-3 w-3" />
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Chargeback Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-500" />
                Create Chargeback
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-2 block">Select Conversion</label>
                <select
                  value={selectedConversion || ""}
                  onChange={(e) => setSelectedConversion(e.target.value ? Number(e.target.value) : null)}
                  className="w-full px-3 py-2 border rounded-lg bg-background"
                >
                  <option value="">Select a conversion...</option>
                  {conversions.map((conv) => (
                    <option key={conv.id} value={conv.id}>
                      #{conv.id} - {conv.affiliateName} - {conv.offerName} - ${parseFloat(conv.payout || "0").toFixed(2)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium mb-2 block">Reason</label>
                <Input
                  placeholder="Enter chargeback reason..."
                  value={chargebackReason}
                  onChange={(e) => setChargebackReason(e.target.value)}
                />
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setShowCreateModal(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleCreateChargeback}
                  disabled={!selectedConversion || processing === -1}
                  className="bg-red-600 hover:bg-red-700"
                >
                  Create Chargeback
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
