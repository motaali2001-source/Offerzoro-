"use client"

import { useParams, useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ArrowLeft, Copy, ExternalLink, TrendingUp, Users, MousePointerClick, DollarSign } from "lucide-react"
import Link from "next/link"
import { getOfferById, getOfferAffiliates, getOfferConversions } from "@/app/actions/tracking"
import { toast } from "sonner"
import { PageHeader } from "@/components/layout/page-header"
import { EmptyState, HeroStat, HeroStats, PageSkeleton } from "@/components/shared/ui-kit"

type Offer = {
  id: number
  name: string
  description: string | null
  url: string
  category: string
  status: string
  payoutType: string
  payoutAmount: string
  publisherCutPercent: string | null
  totalClicks: number
  totalConversions: number
  totalRevenue: string
  createdAt: Date
}

type AffiliateAssignment = {
  id: number
  affiliateId: number
  affiliateName: string
  affiliateEmail: string
  trackingLink: string
  customCommission: string | null
  status: string
  createdAt: Date
}

type Conversion = {
  id: number
  clickId: string
  transactionId: string | null
  status: string
  revenue: string
  payout: string
  createdAt: Date
}

export default function OfferDetailPage() {
  const params = useParams()
  const router = useRouter()
  const [offer, setOffer] = useState<Offer | null>(null)
  const [affiliates, setAffiliates] = useState<AffiliateAssignment[]>([])
  const [conversions, setConversions] = useState<Conversion[]>([])
  const [loading, setLoading] = useState(true)
  const [cutInput, setCutInput] = useState("")
  const [savingCut, setSavingCut] = useState(false)

  async function handleSaveCut() {
    if (!offer) return
    setSavingCut(true)
    try {
      const res = await fetch(`/api/admin/offers/${offer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publisherCutPercent: cutInput.trim() === "" ? null : parseFloat(cutInput),
        }),
      })
      if (!res.ok) throw new Error()
      const data = await res.json()
      setOffer((prev) => (prev ? { ...prev, publisherCutPercent: data.offer.publisherCutPercent } : prev))
      toast.success("Margin for this offer saved")
    } catch {
      toast.error("Failed to save the margin")
    } finally {
      setSavingCut(false)
    }
  }

  useEffect(() => {
    async function loadData() {
      try {
        const offerId = parseInt(params.id as string)
        const [offerData, affiliatesData, conversionsData] = await Promise.all([
          getOfferById(offerId),
          getOfferAffiliates(offerId),
          getOfferConversions(offerId),
        ])
        setOffer(offerData)
        setCutInput(offerData?.publisherCutPercent != null ? String(offerData.publisherCutPercent) : "")
        setAffiliates(affiliatesData)
        setConversions(conversionsData)
      } catch {
        toast.error("Failed to load offer details")
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [params.id])

  if (loading) {
    return <PageSkeleton compact />
  }

  if (!offer) {
    return (
      <EmptyState
        title="Offer not found"
        description="It may have been deleted, or the link is wrong."
        action={<Button onClick={() => router.push("/dashboard/offers")}>All offers</Button>}
      />
    )
  }

  const conversionRate = offer.totalClicks > 0 
    ? ((offer.totalConversions / offer.totalClicks) * 100).toFixed(2) 
    : "0.00"

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        breadcrumbs={[{ label: "Offers", href: "/dashboard/offers" }, { label: `#${offer.id}` }]}
        title={offer.name}
        description={offer.description || "No description"}
        actions={
          <Badge variant={offer.status === "active" ? "success" : "warning"} className="px-3 py-1 text-[13px] capitalize">
            {offer.status}
          </Badge>
        }
      >
        <HeroStats>
          <HeroStat label="Clicks" value={offer.totalClicks.toLocaleString("en-US")} />
          <HeroStat label="Conversions" value={offer.totalConversions.toLocaleString("en-US")} hint={`${conversionRate}% of clicks`} />
          <HeroStat label="Revenue" value={`$${Number(offer.totalRevenue).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} tone="good" />
          <HeroStat label="Payout" value={`$${Number(offer.payoutAmount || 0).toFixed(2)}`} hint={offer.payoutType ? String(offer.payoutType).toUpperCase() : undefined} />
        </HeroStats>
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle>Offer details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Target URL</p>
              <div className="flex items-center gap-2">
                <code className="flex-1 truncate rounded bg-muted px-2 py-1 text-sm">{offer.url}</code>
                <Button variant="ghost" size="icon" asChild>
                  <a href={offer.url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </Button>
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Category</p>
              <p className="font-medium capitalize">{offer.category}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Payout Type</p>
              <p className="font-medium uppercase">{offer.payoutType}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Payout Amount</p>
              <p className="font-medium">${Number(offer.payoutAmount).toFixed(2)}</p>
            </div>
          </div>

          <div className="mt-6 rounded-lg border border-border bg-[#F7F8FA] p-4">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="space-y-2">
                <Label htmlFor="offerCut">Margin for this offer (%)</Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="offerCut"
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={cutInput}
                    onChange={(e) => setCutInput(e.target.value)}
                    placeholder="Default"
                    className="w-40"
                  />
                  <Button onClick={handleSaveCut} disabled={savingCut} size="sm">
                    {savingCut ? "Saving..." : "Save"}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  The share you keep on this offer. Leave blank to use your margin from Settings.
                </p>
              </div>
              <div className="space-y-1 md:text-right">
                <p className="text-sm text-muted-foreground">Publisher sees and earns</p>
                {cutInput.trim() === "" ? (
                  <p className="font-medium text-muted-foreground">Your Settings margin applies</p>
                ) : (
                  <p className="text-[17px] font-semibold tracking-[-0.015em]">
                    ${(Number(offer.payoutAmount) * (1 - Math.min(100, Math.max(0, parseFloat(cutInput) || 0)) / 100)).toFixed(2)}
                  </p>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="affiliates">
        <TabsList>
          <TabsTrigger value="affiliates">Assigned Affiliates ({affiliates.length})</TabsTrigger>
          <TabsTrigger value="conversions">Recent Conversions ({conversions.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="affiliates">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Affiliate</TableHead>
                    <TableHead>Tracking Link</TableHead>
                    <TableHead>Commission</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {affiliates.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                        No affiliates assigned to this offer
                      </TableCell>
                    </TableRow>
                  ) : (
                    affiliates.map((aff) => (
                      <TableRow key={aff.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{aff.affiliateName}</p>
                            <p className="text-sm text-muted-foreground">{aff.affiliateEmail}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <code className="max-w-[200px] truncate rounded bg-muted px-2 py-1 text-xs">
                              {aff.trackingLink}
                            </code>
                            <Button 
                              variant="ghost" 
                              size="icon"
                              onClick={() => {
                                navigator.clipboard.writeText(aff.trackingLink)
                                toast.success("Tracking link copied!")
                              }}
                            >
                              <Copy className="h-3 w-3" />
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell>
                          {aff.customCommission 
                            ? `$${Number(aff.customCommission).toFixed(2)}` 
                            : `$${Number(offer.payoutAmount).toFixed(2)} (default)`}
                        </TableCell>
                        <TableCell>
                          <Badge variant={aff.status === "active" ? "success" : "secondary"}>
                            {aff.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="conversions">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Click ID</TableHead>
                    <TableHead>Transaction ID</TableHead>
                    <TableHead>Revenue</TableHead>
                    <TableHead>Payout</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {conversions.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                        No conversions recorded yet
                      </TableCell>
                    </TableRow>
                  ) : (
                    conversions.map((conv) => (
                      <TableRow key={conv.id}>
                        <TableCell>
                          <code className="text-xs">{conv.clickId}</code>
                        </TableCell>
                        <TableCell>{conv.transactionId || "-"}</TableCell>
                        <TableCell>${Number(conv.revenue).toFixed(2)}</TableCell>
                        <TableCell>${Number(conv.payout).toFixed(2)}</TableCell>
                        <TableCell>
                          <Badge variant={
                            conv.status === "approved" ? "default" : 
                            conv.status === "pending" ? "secondary" : "destructive"
                          }>
                            {conv.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {new Date(conv.createdAt).toLocaleDateString()}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
