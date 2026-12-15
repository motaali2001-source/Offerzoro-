"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { networkName, networkShort } from "@/lib/networks/labels"
import { AddTrafficIconOffer, TrafficIconOfferDialog } from "@/components/admin/trafficicon-offer-dialog"
import Image from "next/image"
import { toast } from "sonner"
import { Search, RefreshCw, Trash2, Pause, Play, ImageIcon, Globe, DollarSign, MoreHorizontal, X, Upload, ListChecks, Info, Pencil, Gift, Network, ArrowUpRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

import { detectSteps } from "@/lib/detect-steps"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { PageHeader } from "@/components/layout/page-header"
import { StatTile, Shimmer } from "@/components/shared/ui-kit"
import { OfferIcon } from "@/components/home/offer-icon"
import { Textarea } from "@/components/ui/textarea"

interface Offer {
  id: number
  externalId: string | null
  externalSource: string | null
  name: string
  description: string | null
  url: string
  image: string | null
  category: string
  status: string
  payoutType: string
  payoutAmount: string
  /** What the publisher sees and earns after your margin. */
  publisherPayout?: string
  publisherCutPercent?: string | null
  countries: string[] | null
  devices: string[] | null
  epc: string | null
  popularity: number
  totalClicks: number
  totalConversions: number
  totalRevenue: string
  createdAt: string
}

interface Stats {
  total: number
  active: number
  paused: number
  external: number
  converting30: number
}

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export default function OffersPage() {
  const router = useRouter()
  const [offers, setOffers] = useState<Offer[]>([])
  const [stats, setStats] = useState<Stats>({ total: 0, active: 0, paused: 0, external: 0, converting30: 0 })
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 50, total: 0, totalPages: 0 })
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [showFilters, setShowFilters] = useState(false)
  const [editOffer, setEditOffer] = useState<Offer | null>(null)
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [selectedOffers, setSelectedOffers] = useState<number[]>([])
  const [currentPage, setCurrentPage] = useState(1)

  const fetchOffers = useCallback(async (page = 1) => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      params.append("page", page.toString())
      params.append("limit", "50")
      if (statusFilter !== "all") params.append("status", statusFilter)
      if (categoryFilter !== "all") params.append("category", categoryFilter)
      if (search) params.append("search", search)
      
      const res = await fetch(`/api/admin/offers?${params}`)
      const data = await res.json()
      setOffers(data.offers || [])
      setStats(data.stats || { total: 0, active: 0, paused: 0, external: 0, converting30: 0 })
      setPagination(data.pagination || { page: 1, limit: 50, total: 0, totalPages: 0 })
    } catch (err) {
      console.error("[v0] Fetch offers error:", err)
      toast.error("Failed to fetch offers")
    } finally {
      setLoading(false)
    }
  }, [statusFilter, categoryFilter, search])

  useEffect(() => {
    fetchOffers(currentPage)
  }, [fetchOffers, currentPage])

  const handleSync = async () => {
    setSyncing(true)
    try {
      const res = await fetch("/api/sync-offers")
      const data = await res.json()
      if (data.success) {
        toast.success(`Synced ${data.synced} new offers, updated ${data.updated}`)
        setCurrentPage(1)
        fetchOffers(1)
      } else {
        toast.error(data.error || "Sync failed")
      }
    } catch {
      toast.error("Failed to sync offers")
    } finally {
      setSyncing(false)
    }
  }

  const handleStatusChange = async (id: number, status: string) => {
    try {
      const res = await fetch(`/api/admin/offers/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      })
      if (res.ok) {
        toast.success(`Offer ${status === "active" ? "activated" : "paused"}`)
        fetchOffers(currentPage)
      } else {
        toast.error("Failed to update offer")
      }
    } catch {
      toast.error("Failed to update offer")
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/admin/offers/${deleteId}`, { method: "DELETE" })
      if (res.ok) {
        toast.success("Offer deleted")
        fetchOffers(currentPage)
      } else {
        toast.error("Failed to delete offer")
      }
    } catch {
      toast.error("Failed to delete offer")
    } finally {
      setDeleting(false)
      setDeleteId(null)
    }
  }

  const handleBulkAction = async (action: "activate" | "pause" | "delete") => {
    if (selectedOffers.length === 0) return
    
    try {
      const res = await fetch("/api/admin/offers/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedOffers, action }),
      })
      if (res.ok) {
        toast.success(`${selectedOffers.length} offers ${action}d`)
        setSelectedOffers([])
        fetchOffers(currentPage)
      }
    } catch {
      toast.error("Bulk action failed")
    }
  }

  const toggleSelectAll = () => {
    if (selectedOffers.length === filteredOffers.length) {
      setSelectedOffers([])
    } else {
      setSelectedOffers(filteredOffers.map(o => o.id))
    }
  }

  const toggleSelect = (id: number) => {
    setSelectedOffers(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  const filteredOffers = offers

  const categories = [...new Set(offers.map(o => o.category))].sort()

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Offers & traffic"
        icon={Gift}
        title="Offers"
        description="Offers from your networks (AdBreak Media, Torox, Traffic Icon, Lootably, GemiAd). Search, pause or edit payouts, or add a Traffic Icon offer by hand."
        actions={
          <>
            <AddTrafficIconOffer onSaved={() => fetchOffers(currentPage)} />
            <Button variant="outline" onClick={handleSync} disabled={syncing}>
              <RefreshCw className={syncing ? "animate-spin" : ""} />
              {syncing ? "Syncing…" : "Sync offers"}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatTile icon={Gift} label="Offers" value={stats.total.toLocaleString("en-US")} />
        <StatTile icon={Play} tone="green" label="Active" value={stats.active.toLocaleString("en-US")} />
        <StatTile icon={Pause} tone="amber" label="Paused" value={stats.paused.toLocaleString("en-US")} />
        <StatTile icon={Network} tone="sky" label="From networks" value={stats.external.toLocaleString("en-US")} />
        <StatTile icon={DollarSign} tone="ink" label="Converting · 30 days" value={stats.converting30.toLocaleString("en-US")} hint="Offers with an approved conversion" className="col-span-2 lg:col-span-1" />
      </div>

      {/* Search & Filters */}
      <Card className="gap-0 p-0">
        <div className="flex flex-col gap-2.5 p-3 sm:p-4 lg:flex-row">
          <div className="flex-1 relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0F1222]/40" />
            <Input
              placeholder="Search by name or ID"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[130px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="paused">Paused</SelectItem>
              </SelectContent>
            </Select>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map(cat => (
                  <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
        </div>
        
        {/* Bulk Actions */}
        {selectedOffers.length > 0 && (
          <div className="mx-3 mb-3 flex flex-wrap items-center gap-3 rounded-2xl bg-[#0F1222] p-2.5 pl-4 text-white sm:mx-4 sm:mb-4">
            <span className="text-[13.5px] font-semibold">{selectedOffers.length} selected</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => handleBulkAction("activate")}>
                <Play className="mr-1 h-3 w-3" /> Activate
              </Button>
              <Button size="sm" variant="outline" onClick={() => handleBulkAction("pause")}>
                <Pause className="mr-1 h-3 w-3" /> Pause
              </Button>
              <Button size="sm" variant="destructive" onClick={() => handleBulkAction("delete")}>
                <Trash2 className="mr-1 h-3 w-3" /> Delete
              </Button>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setSelectedOffers([])}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}
      </Card>

      {/* Offers Table */}
      <Card className="gap-0 overflow-hidden py-0">
        {loading ? (
          <div className="space-y-3 p-5" aria-busy="true">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Shimmer className="h-10 w-10 rounded-xl" />
                <Shimmer className="h-4 flex-1" />
                <Shimmer className="h-6 w-16 rounded-full" />
              </div>
            ))}
          </div>
        ) : filteredOffers.length === 0 ? (
          <div className="p-8 text-center">
            <ImageIcon className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground">No offers found</p>
            <Button className="mt-4" onClick={handleSync}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Sync from your networks
            </Button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-[#0F1222]/[0.06]">
                <tr>
                  <th className="p-3 text-left">
                    <input
                      type="checkbox"
                      checked={selectedOffers.length === filteredOffers.length && filteredOffers.length > 0}
                      onChange={toggleSelectAll}
                      className="rounded"
                    />
                  </th>
                  <th className="px-3 py-3 text-left text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#0F1222]/45">Offer</th>
                  <th className="px-3 py-3 text-left text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#0F1222]/45">Status</th>
                  <th className="px-3 py-3 text-left text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#0F1222]/45">Payout / Pub</th>
                  <th className="px-3 py-3 text-left text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#0F1222]/45">EPC</th>
                  <th className="px-3 py-3 text-left text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#0F1222]/45">Category</th>
                  <th className="px-3 py-3 text-left text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#0F1222]/45">Countries</th>
                  <th className="px-3 py-3 text-left text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#0F1222]/45">Source</th>
                  <th className="px-3 py-3 text-left text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#0F1222]/45">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F1222]/[0.05]">
                {filteredOffers.map((offer) => (
                  <tr
                    key={offer.id}
                    // Tapping anywhere on the row opens the offer's page; the
                    // checkbox, the name link and the ⋯ menu keep their own job.
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest("a, button, input, label, [role=menuitem], [role=menu]")) return
                      router.push(`/dashboard/offers/${offer.id}`)
                    }}
                    className="cursor-pointer transition-colors hover:bg-[#F7F8FA]"
                  >
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        checked={selectedOffers.includes(offer.id)}
                        onChange={() => toggleSelect(offer.id)}
                        className="rounded"
                      />
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-3">
                        <OfferIcon src={offer.image} name={offer.name} className="h-10 w-10 shrink-0 rounded-xl text-sm" />
                        <div className="min-w-0">
                          <Link
                            href={`/dashboard/offers/${offer.id}`}
                            className="block max-w-[240px] truncate text-[14px] font-semibold text-[#0F1222] underline-offset-2 hover:text-[#5B3DF5] hover:underline"
                          >
                            {offer.name}
                          </Link>
                          <p className="text-[12px] text-[#5F6479]">#{offer.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <Badge variant={offer.status === "active" ? "success" : "warning"} className="capitalize">
                        {offer.status}
                      </Badge>
                    </td>
                    <td className="px-3 py-3">
                      <span className="block text-[14px] font-semibold tabular-nums">${Number(offer.payoutAmount || 0).toFixed(2)}</span>
                      {offer.publisherPayout !== undefined && (
                        <span className="block whitespace-nowrap text-[12px] tabular-nums text-[#5F6479]" title="What publishers see and earn after your margin">
                          Pub ${Number(offer.publisherPayout).toFixed(2)}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <span className="text-[13.5px] font-medium tabular-nums text-emerald-700">${Number(offer.epc || 0).toFixed(2)}</span>
                    </td>
                    <td className="px-3 py-3">
                      <Badge variant="secondary" className="capitalize">{offer.category}</Badge>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1">
                        <Globe className="h-3 w-3 text-muted-foreground" />
                        <span className="text-sm">{offer.countries?.length || 0}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      {offer.externalSource ? (
                        <Badge variant="default" className="capitalize">
                          {networkShort(offer.externalSource)}
                        </Badge>
                      ) : (
                        <Badge variant="outline">Manual</Badge>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" aria-label={`Actions for ${offer.name}`}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link href={`/dashboard/offers/${offer.id}`}>
                              <ArrowUpRight className="mr-2 h-4 w-4" />
                              Open offer page
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setEditOffer(offer)}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Edit Offer
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {offer.status === "active" ? (
                            <DropdownMenuItem onClick={() => handleStatusChange(offer.id, "paused")}>
                              <Pause className="mr-2 h-4 w-4" />
                              Pause Offer
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem onClick={() => handleStatusChange(offer.id, "active")}>
                              <Play className="mr-2 h-4 w-4" />
                              Activate Offer
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem 
                            className="text-destructive"
                            onClick={() => setDeleteId(offer.id)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t">
              <div className="text-sm text-muted-foreground">
                Showing {((currentPage - 1) * 50) + 1} to {Math.min(currentPage * 50, pagination.total)} of {pagination.total} offers
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                >
                  Previous
                </Button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                    let pageNum: number
                    if (pagination.totalPages <= 5) {
                      pageNum = i + 1
                    } else if (currentPage <= 3) {
                      pageNum = i + 1
                    } else if (currentPage >= pagination.totalPages - 2) {
                      pageNum = pagination.totalPages - 4 + i
                    } else {
                      pageNum = currentPage - 2 + i
                    }
                    return (
                      <Button
                        key={pageNum}
                        variant={currentPage === pageNum ? "default" : "outline"}
                        size="sm"
                        className="w-8 h-8 p-0"
                        onClick={() => setCurrentPage(pageNum)}
                      >
                        {pageNum}
                      </Button>
                    )
                  })}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(p => Math.min(pagination.totalPages, p + 1))}
                  disabled={currentPage === pagination.totalPages}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
          </>
        )}
      </Card>

      {/* Edit Offer Modal */}
      <EditOfferModal
        offer={editOffer?.externalSource === "trafficicon" ? null : editOffer}
        onOpenChange={(open) => { if (!open) setEditOffer(null) }}
        onSuccess={() => {
          setEditOffer(null)
          fetchOffers(currentPage)
        }}
      />

      {editOffer?.externalSource === "trafficicon" && (
        <TrafficIconOfferDialog
          open
          offerId={editOffer.id}
          onOpenChange={(open) => { if (!open) setEditOffer(null) }}
          onSaved={() => {
            setEditOffer(null)
            fetchOffers(currentPage)
          }}
        />
      )}

      {/* Delete Confirmation */}
      <Dialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Offer</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this offer? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  )
}

function EditOfferModal({
  offer,
  onOpenChange,
  onSuccess,
}: {
  offer: Offer | null
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}) {
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState({
    name: "",
    description: "",
    url: "",
    image: "",
    category: "other",
    payoutAmount: "",
    payoutType: "cpa",
    status: "active",
    countries: "",
    devices: "",
    requiresApproval: false,
  })

  const isAdbreak = ["adbreak", "torox", "trafficicon", "lootably", "gemiad"].includes(offer?.externalSource ?? "")
  const sourceName = networkName(offer?.externalSource)

  useEffect(() => {
    if (!offer) return
    setForm({
      name: offer.name || "",
      description: offer.description || "",
      url: offer.url || "",
      image: offer.image || "",
      category: offer.category || "other",
      payoutAmount: offer.payoutAmount || "",
      payoutType: offer.payoutType || "cpa",
      status: offer.status || "active",
      countries: (offer.countries || []).join(", "),
      devices: (offer.devices || []).join(", "),
      requiresApproval: false,
    })
  }, [offer])

  const detectedSteps = detectSteps(form.description)

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"]
    if (!allowedTypes.includes(file.type)) {
      toast.error("Invalid file type. Use JPEG, PNG, WebP, or GIF.")
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File too large. Maximum size is 5MB.")
      return
    }
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append("file", file)
      const res = await fetch("/api/upload", { method: "POST", body: fd })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Upload failed")
      }
      const data = await res.json()
      setForm((f) => ({ ...f, image: data.url }))
      toast.success("Image uploaded")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to upload image")
    } finally {
      setUploading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!offer) return
    if (!form.name || !form.url || !form.payoutAmount) {
      toast.error("Please fill in required fields")
      return
    }
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/offers/${offer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          description: form.description,
          url: form.url,
          image: form.image || null,
          category: form.category,
          payoutAmount: form.payoutAmount,
          payoutType: form.payoutType,
          status: form.status,
          countries: form.countries.split(",").map((c) => c.trim()).filter(Boolean),
          devices: form.devices.split(",").map((d) => d.trim().toLowerCase()).filter(Boolean),
          conversionEvents: detectedSteps,
        }),
      })
      if (res.ok) {
        toast.success("Offer updated")
        onSuccess()
      } else {
        const data = await res.json()
        toast.error(data.error || "Failed to update offer")
      }
    } catch {
      toast.error("Failed to update offer")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={!!offer} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Offer</DialogTitle>
          <DialogDescription>
            {isAdbreak
              ? `${sourceName} offer: your edits override the synced values until the next sync.`
              : "Update this manual offer"}
          </DialogDescription>
        </DialogHeader>

        {isAdbreak && (
          <div className="flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-700 ">
            <Info className="mt-0.5 h-4 w-4 flex-shrink-0" />
            <span>
              This offer comes from {sourceName}. Re-running &quot;Sync offers&quot; may overwrite
              core fields like name, payout, and URL with the source data.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Offer Name *</Label>
            <Input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Enter offer name"
            />
          </div>

          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={4}
              placeholder={"Describe the offer. List steps so they show on the offerwall."}
            />
          </div>

          {detectedSteps.length > 0 && (
            <div className="rounded-lg border border-border bg-[#F7F8FA] p-3">
              <div className="mb-2 flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-primary" />
                <p className="text-sm font-medium">
                  {detectedSteps.length} step{detectedSteps.length === 1 ? "" : "s"} to earn
                </p>
              </div>
              <ol className="space-y-1.5">
                {detectedSteps.map((step, idx) => (
                  <li key={step.id} className="flex items-center gap-2 text-sm">
                    <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                      {idx + 1}
                    </span>
                    <span className="text-foreground">{step.action}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <div className="space-y-2">
            <Label>Offer URL *</Label>
            <Input
              value={form.url}
              onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
              placeholder="https://example.com/offer"
            />
          </div>

          <div className="space-y-2">
            <Label>Offer Image</Label>
            <div className="flex items-start gap-4">
              {form.image ? (
                <div className="relative">
                  <Image
                    src={form.image}
                    alt="Offer preview"
                    width={96}
                    height={96}
                    className="h-24 w-24 rounded-lg border border-border object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, image: "" }))}
                    className="absolute -right-2 -top-2 rounded-full bg-destructive p-1 text-destructive-foreground shadow-sm hover:bg-destructive/90"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-muted-foreground/25 bg-[#F7F8FA] text-muted-foreground transition-colors hover:border-muted-foreground/50 hover:bg-muted"
                >
                  {uploading ? (
                    <div className="h-5 w-5 animate-spin rounded-full border border-primary border-t-transparent" />
                  ) : (
                    <>
                      <ImageIcon className="h-6 w-6" />
                      <span className="text-[11px]">Upload</span>
                    </>
                  )}
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleImageUpload}
                className="hidden"
              />
              <div className="flex flex-1 flex-col gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="w-fit"
                >
                  <Upload className="mr-2 h-4 w-4" />
                  {uploading ? "Uploading..." : form.image ? "Replace" : "Choose File"}
                </Button>
                <Input
                  value={form.image}
                  onChange={(e) => setForm((f) => ({ ...f, image: e.target.value }))}
                  placeholder="...or paste an image URL"
                  className="text-xs"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={form.category} onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="other">Other</SelectItem>
                  <SelectItem value="gaming">Gaming</SelectItem>
                  <SelectItem value="finance">Finance</SelectItem>
                  <SelectItem value="shopping">Shopping</SelectItem>
                  <SelectItem value="survey">Survey</SelectItem>
                  <SelectItem value="app">App Install</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="paused">Paused</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Payout Type</Label>
              <Select value={form.payoutType} onValueChange={(v) => setForm((f) => ({ ...f, payoutType: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cpa">CPA</SelectItem>
                  <SelectItem value="cpi">CPI</SelectItem>
                  <SelectItem value="cpc">CPC</SelectItem>
                  <SelectItem value="cpl">CPL</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Payout Amount ($) *</Label>
              <Input
                type="number"
                step="0.01"
                value={form.payoutAmount}
                onChange={(e) => setForm((f) => ({ ...f, payoutAmount: e.target.value }))}
                placeholder="0.00"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Countries (comma-separated)</Label>
            <Input
              value={form.countries}
              onChange={(e) => setForm((f) => ({ ...f, countries: e.target.value }))}
              placeholder="US, CA, GB, DE"
            />
          </div>

          <div className="space-y-2">
            <Label>Devices (comma-separated)</Label>
            <Input
              value={form.devices}
              onChange={(e) => setForm((f) => ({ ...f, devices: e.target.value }))}
              placeholder="android, ios, desktop"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading || uploading}>
              {loading ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
