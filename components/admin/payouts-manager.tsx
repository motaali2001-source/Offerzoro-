"use client"

import { LocalTime } from "@/components/shared/local-time"
import { useState, useEffect, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { 
  Search, Filter, Calendar, User, DollarSign, 
  CheckCircle, XCircle, Clock, RefreshCw, Download,
  CreditCard, Wallet, TrendingUp, Send, AlertCircle
} from "lucide-react"

interface Payout {
  id: number
  affiliateId: number
  affiliateName: string
  affiliateEmail: string
  amount: string
  method: string
  status: string
  notes: string | null
  transactionId: string | null
  payoutDetails: Record<string, string> | null
  processedAt: string | null
  createdAt: string
}

interface Affiliate {
  id: number
  name: string
  email: string
  balance: string
  pendingBalance: string
  approvedBalance: string
  totalEarnings: string
  paymentMethod: string | null
  paymentDetails: string | null
}

export function PayoutsManager() {
  const [payouts, setPayouts] = useState<Payout[]>([])
  const [affiliates, setAffiliates] = useState<Affiliate[]>([])
  const [loading, setLoading] = useState(true)
  const [showFilters, setShowFilters] = useState(false)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [selectedAffiliate, setSelectedAffiliate] = useState<number | null>(null)
  const [payoutAmount, setPayoutAmount] = useState("")
  const [payoutMethod, setPayoutMethod] = useState("bank_transfer")
  const [payoutNotes, setPayoutNotes] = useState("")
  const [processing, setProcessing] = useState<number | null>(null)

  // Confirm-payment modal: captures transaction id + payment destination details
  const [confirmPayout, setConfirmPayout] = useState<Payout | null>(null)
  const [confirmTxnId, setConfirmTxnId] = useState("")
  const [confirmDetails, setConfirmDetails] = useState("")

  const [filters, setFilters] = useState({
    search: "",
    status: "",
    method: "",
    dateFrom: "",
    dateTo: "",
  })

  useEffect(() => {
    fetchData()
  }, [])

  async function fetchData() {
    setLoading(true)
    try {
      const [payoutsRes, affiliatesRes] = await Promise.all([
        fetch("/api/admin/payouts"),
        fetch("/api/admin/affiliates"),
      ])
      const payoutsData = await payoutsRes.json()
      const affiliatesData = await affiliatesRes.json()
      setPayouts(payoutsData.payouts || [])
      setAffiliates(affiliatesData.affiliates || [])
    } catch (error) {
      console.error("Failed to fetch data:", error)
    } finally {
      setLoading(false)
    }
  }

  const filteredPayouts = useMemo(() => {
    return payouts.filter(p => {
      const matchesSearch = !filters.search || 
        p.affiliateName.toLowerCase().includes(filters.search.toLowerCase()) ||
        p.affiliateEmail.toLowerCase().includes(filters.search.toLowerCase())
      
      const matchesStatus = !filters.status || p.status === filters.status
      const matchesMethod = !filters.method || p.method === filters.method
      
      const pDate = new Date(p.createdAt)
      const matchesDateFrom = !filters.dateFrom || pDate >= new Date(filters.dateFrom)
      const matchesDateTo = !filters.dateTo || pDate <= new Date(filters.dateTo + "T23:59:59")
      
      return matchesSearch && matchesStatus && matchesMethod && matchesDateFrom && matchesDateTo
    })
  }, [payouts, filters])

  const stats = useMemo(() => {
    const total = payouts.length
    const pending = payouts.filter(p => p.status === "pending").length
    const completed = payouts.filter(p => p.status === "completed").length
    const totalPaid = payouts
      .filter(p => p.status === "completed")
      .reduce((sum, p) => sum + parseFloat(p.amount || "0"), 0)
    const totalPending = payouts
      .filter(p => p.status === "pending")
      .reduce((sum, p) => sum + parseFloat(p.amount || "0"), 0)
    return { total, pending, completed, totalPaid, totalPending }
  }, [payouts])

  const affiliatesWithBalance = useMemo(() => {
    return affiliates.filter(a => parseFloat(a.balance || "0") > 0)
  }, [affiliates])

  async function handleCreatePayout() {
    if (!selectedAffiliate || !payoutAmount) return
    setProcessing(-1)
    try {
      const res = await fetch("/api/admin/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          affiliateId: selectedAffiliate,
          amount: payoutAmount,
          method: payoutMethod,
          notes: payoutNotes,
        }),
      })
      if (res.ok) {
        setShowCreateModal(false)
        setSelectedAffiliate(null)
        setPayoutAmount("")
        setPayoutNotes("")
        fetchData()
      }
    } catch (error) {
      console.error("Failed to create payout:", error)
    } finally {
      setProcessing(null)
    }
  }

  async function handleProcessPayout(
    id: number,
    action: "complete" | "reject",
    extra?: { transactionId?: string; payoutDetails?: Record<string, string> }
  ) {
    setProcessing(id)
    try {
      const res = await fetch(`/api/admin/payouts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      })
      if (res.ok) {
        setConfirmPayout(null)
        setConfirmTxnId("")
        setConfirmDetails("")
        fetchData()
      }
    } catch (error) {
      console.error("Failed to process payout:", error)
    } finally {
      setProcessing(null)
    }
  }

  function openConfirmModal(p: Payout) {
    setConfirmPayout(p)
    setConfirmTxnId(p.transactionId || "")
    // Pre-fill with affiliate's preferred payout details if available
    const aff = affiliates.find(a => a.id === p.affiliateId)
    const existing = p.payoutDetails
      ? Object.entries(p.payoutDetails).map(([k, v]) => `${k}: ${v}`).join("\n")
      : (aff?.paymentDetails || "")
    setConfirmDetails(existing)
  }

  function submitConfirmPayment() {
    if (!confirmPayout) return
    const payoutDetails = confirmDetails.trim()
      ? { destination: confirmDetails.trim(), method: confirmPayout.method }
      : undefined
    handleProcessPayout(confirmPayout.id, "complete", {
      transactionId: confirmTxnId.trim() || undefined,
      payoutDetails,
    })
  }

  const selectedAffiliateData = affiliates.find(a => a.id === selectedAffiliate)

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 bg-muted animate-pulse rounded-xl" />
          ))}
        </div>
        <div className="h-96 bg-muted animate-pulse rounded-xl" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-[#1C1442]/[0.07] bg-white shadow-sm transition-shadow hover:shadow-md">
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <CreditCard className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-[24px] font-semibold tracking-[-0.03em]">{stats.total}</p>
                <p className="text-xs text-muted-foreground">Total Payouts</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-[#1C1442]/[0.07] bg-white shadow-sm transition-shadow hover:shadow-md">
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <Clock className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-[24px] font-semibold tracking-[-0.03em]">${stats.totalPending.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">Pending ({stats.pending})</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-[#1C1442]/[0.07] bg-white shadow-sm transition-shadow hover:shadow-md">
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <CheckCircle className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-[24px] font-semibold tracking-[-0.03em]">${stats.totalPaid.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">Paid ({stats.completed})</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-[#1C1442]/[0.07] bg-white shadow-sm transition-shadow hover:shadow-md">
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-brand-100 rounded-lg">
                <Wallet className="h-5 w-5 text-brand-600" />
              </div>
              <div>
                <p className="text-[24px] font-semibold tracking-[-0.03em]">{affiliatesWithBalance.length}</p>
                <p className="text-xs text-muted-foreground">Publishers with Balance</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-[#1C1442]/[0.07] bg-white shadow-sm"><CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-semibold text-ink">Settlement queue</p><p className="mt-1 text-xs text-[#6B6589]">Review requests against the NET 45 payout policy before releasing funds.</p></div><Badge variant="outline" className="w-fit border-brand-200 bg-brand-50 text-brand-700">{stats.pending} awaiting review</Badge></CardContent></Card>

      {/* Actions Bar */}
      <div className="flex flex-col gap-3 rounded-3xl border border-[#1C1442]/[0.07] bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search publisher..."
              value={filters.search}
              onChange={(e) => setFilters(f => ({ ...f, search: e.target.value }))}
              className="pl-9"
            />
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setShowFilters(!showFilters)}
            className={showFilters ? "bg-primary/10" : ""}
          >
            <Filter className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={fetchData}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
        <Button onClick={() => setShowCreateModal(true)} className="bg-green-600 hover:bg-green-700">
          <Send className="h-4 w-4 mr-2" />
          Create Payout
        </Button>
      </div>

      {/* Filters Panel */}
      {showFilters && (
        <Card className="border-[#1C1442]/[0.07] bg-white shadow-sm transition-shadow hover:shadow-md">
          <CardContent className="p-5">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Status</label>
                <select
                  value={filters.status}
                  onChange={(e) => setFilters(f => ({ ...f, status: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-lg bg-background text-sm"
                >
                  <option value="">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="completed">Completed</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Method</label>
                <select
                  value={filters.method}
                  onChange={(e) => setFilters(f => ({ ...f, method: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-lg bg-background text-sm"
                >
                  <option value="">All Methods</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="paypal">PayPal</option>
                  <option value="crypto">Crypto</option>
                  <option value="wise">Wise</option>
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
                  onClick={() => setFilters({ search: "", status: "", method: "", dateFrom: "", dateTo: "" })}
                  className="w-full"
                >
                  Clear Filters
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Publisher Balances */}
      {affiliatesWithBalance.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-brand-500" />
              Publisher Balances
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {affiliatesWithBalance.slice(0, 6).map((aff) => (
                <div key={aff.id} className="flex items-center justify-between p-3 bg-[#F8F6FF] rounded-lg">
                  <div>
                    <p className="font-medium text-sm">{aff.name}</p>
                    <p className="text-xs text-muted-foreground">{aff.email}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-green-600">${parseFloat(aff.balance || "0").toFixed(2)}</p>
                    <p className="text-xs text-muted-foreground">Available</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Payouts Table */}
      <Card className="overflow-hidden border-[#1C1442]/[0.07] shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Payment History ({filteredPayouts.length})</CardTitle>
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
        </CardHeader>
        <CardContent>
          {filteredPayouts.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <CreditCard className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No payouts found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b bg-[#F8F6FF]">
                  <tr className="text-left text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#1C1442]/45">
                    <th className="p-3">ID</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Publisher</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3">Method</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Notes</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPayouts.map((payout) => (
                    <tr key={payout.id} className="border-b last:border-0 hover:bg-[#F8F6FF]">
                      <td className="p-3 font-mono text-xs">#{payout.id}</td>
                      <td className="p-3 text-sm text-muted-foreground">
                        <LocalTime value={payout.createdAt} />
                      </td>
                      <td className="p-3">
                        <p className="font-medium text-sm">{payout.affiliateName}</p>
                        <p className="text-xs text-muted-foreground">{payout.affiliateEmail}</p>
                      </td>
                      <td className="p-3 font-semibold text-green-600">
                        ${parseFloat(payout.amount || "0").toFixed(2)}
                      </td>
                      <td className="p-3">
                        <Badge variant="outline" className="capitalize">
                          {payout.method?.replace("_", " ") || "N/A"}
                        </Badge>
                      </td>
                      <td className="p-3">
                        <Badge
                          variant={payout.status === "completed" ? "default" : payout.status === "rejected" ? "destructive" : "secondary"}
                          className={payout.status === "completed" ? "bg-green-600" : payout.status === "pending" ? "bg-yellow-500" : ""}
                        >
                          {payout.status}
                        </Badge>
                      </td>
                      <td className="p-3 text-sm text-muted-foreground max-w-[150px] truncate">
                        {payout.notes || "-"}
                      </td>
                      <td className="p-3">
                        {payout.status === "pending" && (
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openConfirmModal(payout)}
                              disabled={processing === payout.id}
                              className="h-7 px-2 text-green-600 hover:text-green-700 hover:bg-green-50"
                            >
                              <CheckCircle className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleProcessPayout(payout.id, "reject")}
                              disabled={processing === payout.id}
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

      {/* Create Payout Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Send className="h-5 w-5 text-green-500" />
                Create Payout
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-2 block">Select Publisher</label>
                <select
                  value={selectedAffiliate || ""}
                  onChange={(e) => {
                    const id = e.target.value ? Number(e.target.value) : null
                    setSelectedAffiliate(id)
                    if (id) {
                      const aff = affiliates.find(a => a.id === id)
                      if (aff) setPayoutAmount(parseFloat(aff.balance || "0").toFixed(2))
                    }
                  }}
                  className="w-full px-3 py-2 border rounded-lg bg-background"
                >
                  <option value="">Select a publisher...</option>
                  {affiliatesWithBalance.map((aff) => (
                    <option key={aff.id} value={aff.id}>
                      {aff.name} - Balance: ${parseFloat(aff.balance || "0").toFixed(2)}
                    </option>
                  ))}
                </select>
              </div>

              {selectedAffiliateData && (
                <div className="p-3 bg-muted rounded-lg space-y-1">
                  <p className="text-sm"><strong>Available Balance:</strong> ${parseFloat(selectedAffiliateData.balance || "0").toFixed(2)}</p>
                  <p className="text-sm"><strong>Total Earnings:</strong> ${parseFloat(selectedAffiliateData.totalEarnings || "0").toFixed(2)}</p>
                  {selectedAffiliateData.paymentMethod && (
                    <p className="text-sm"><strong>Preferred Method:</strong> {selectedAffiliateData.paymentMethod}</p>
                  )}
                </div>
              )}

              <div>
                <label className="text-sm font-medium mb-2 block">Amount</label>
                <Input
                  type="number"
                  placeholder="0.00"
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(e.target.value)}
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Payment Method</label>
                <select
                  value={payoutMethod}
                  onChange={(e) => setPayoutMethod(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg bg-background"
                >
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="paypal">PayPal</option>
                  <option value="crypto">Crypto</option>
                  <option value="wise">Wise</option>
                </select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Notes</label>
                <Input
                  placeholder="Payment notes (optional)..."
                  value={payoutNotes}
                  onChange={(e) => setPayoutNotes(e.target.value)}
                />
              </div>

              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setShowCreateModal(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleCreatePayout}
                  disabled={!selectedAffiliate || !payoutAmount || processing === -1}
                  className="bg-green-600 hover:bg-green-700"
                >
                  Create Payout
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Confirm Payment Modal */}
      {confirmPayout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Send className="h-5 w-5 text-green-600" />
                Confirm Payment
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg bg-muted p-3 text-sm">
                <p><strong>{confirmPayout.affiliateName}</strong></p>
                <p className="text-muted-foreground">{confirmPayout.affiliateEmail}</p>
                <p className="mt-1 font-semibold text-green-600">
                  ${parseFloat(confirmPayout.amount || "0").toFixed(2)}
                  <span className="ml-2 font-normal capitalize text-muted-foreground">
                    via {confirmPayout.method?.replace("_", " ")}
                  </span>
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Payment Destination Details</label>
                <textarea
                  value={confirmDetails}
                  onChange={(e) => setConfirmDetails(e.target.value)}
                  rows={3}
                  placeholder="e.g. PayPal: user@email.com or Bank IBAN / wallet address"
                  className="w-full rounded-md border bg-background p-2 text-sm"
                />
                <p className="text-xs text-muted-foreground">
                  Where the funds were sent. Stored on the payout record.
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Transaction ID / Reference</label>
                <Input
                  value={confirmTxnId}
                  onChange={(e) => setConfirmTxnId(e.target.value)}
                  placeholder="e.g. PAYID-ABC123 or bank reference"
                />
              </div>

              <div className="flex items-start gap-2 rounded-lg bg-blue-50 p-3 text-xs text-blue-700 ">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>A confirmation email will be sent to the affiliate once you mark this payment complete.</span>
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setConfirmPayout(null)}>
                  Cancel
                </Button>
                <Button
                  onClick={submitConfirmPayment}
                  disabled={processing === confirmPayout.id}
                  className="bg-green-600 hover:bg-green-700"
                >
                  {processing === confirmPayout.id ? "Processing..." : "Confirm & Send Email"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
