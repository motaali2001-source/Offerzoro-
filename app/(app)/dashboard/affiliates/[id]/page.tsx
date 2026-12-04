"use client"

import { useParams, useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ArrowLeft, Copy, TrendingUp, MousePointerClick, DollarSign, Wallet, Users } from "lucide-react"
import Link from "next/link"
import { getAffiliateById, getAffiliateOffers, getAffiliatePayouts } from "@/app/actions/tracking"
import { AdminAffiliatePostback } from "@/components/affiliates/admin-affiliate-postback"
import { toast } from "sonner"
import { PageHeader } from "@/components/layout/page-header"
import { EmptyState, HeroStat, HeroStats, PageSkeleton } from "@/components/shared/ui-kit"

type Affiliate = {
  id: number
  name: string
  email: string
  company: string | null
  website: string | null
  status: string
  commission: string
  balance: string
  totalEarnings: string
  totalClicks: number
  totalConversions: number
  postbackUrl: string | null
  createdAt: Date
}

type OfferAssignment = {
  id: number
  offerId: number
  offerName: string
  trackingLink: string
  customCommission: string | null
  status: string
}

type Payout = {
  id: number
  amount: string
  method: string
  status: string
  transactionId: string | null
  processedAt: Date | null
  createdAt: Date
}

export default function AffiliateDetailPage() {
  const params = useParams()
  const router = useRouter()
  const [affiliate, setAffiliate] = useState<Affiliate | null>(null)
  const [offers, setOffers] = useState<OfferAssignment[]>([])
  const [payouts, setPayouts] = useState<Payout[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadData() {
      try {
        const affiliateId = parseInt(params.id as string)
        const [affiliateData, offersData, payoutsData] = await Promise.all([
          getAffiliateById(affiliateId),
          getAffiliateOffers(affiliateId),
          getAffiliatePayouts(affiliateId),
        ])
        setAffiliate(affiliateData)
        setOffers(offersData)
        setPayouts(payoutsData)
      } catch {
        toast.error("Failed to load affiliate details")
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [params.id])

  if (loading) {
    return <PageSkeleton compact />
  }

  if (!affiliate) {
    return (
      <EmptyState
        icon={Users}
        title="Publisher not found"
        description="It may have been removed, or the link is wrong."
        action={<Button onClick={() => router.push("/dashboard/affiliates")}>All publishers</Button>}
      />
    )
  }

  const conversionRate = affiliate.totalClicks > 0 
    ? ((affiliate.totalConversions / affiliate.totalClicks) * 100).toFixed(2) 
    : "0.00"

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        breadcrumbs={[{ label: "Publishers", href: "/dashboard/affiliates" }, { label: affiliate.name }]}
        title={affiliate.name}
        description={affiliate.email}
        actions={
          <span
            className={
              affiliate.status === "active"
                ? "inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-3 py-1.5 text-[13px] font-semibold capitalize text-emerald-300 ring-1 ring-inset ring-emerald-400/25"
                : affiliate.status === "pending"
                  ? "inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1.5 text-[13px] font-semibold capitalize text-amber-300 ring-1 ring-inset ring-amber-400/25"
                  : "inline-flex items-center gap-1.5 rounded-full bg-rose-400/15 px-3 py-1.5 text-[13px] font-semibold capitalize text-rose-300 ring-1 ring-inset ring-rose-400/25"
            }
          >
            <span className="h-2 w-2 rounded-full bg-current" />
            {affiliate.status}
          </span>
        }
      >
        <HeroStats>
          <HeroStat label="Clicks" value={affiliate.totalClicks.toLocaleString("en-US")} />
          <HeroStat label="Conversions" value={affiliate.totalConversions.toLocaleString("en-US")} hint={`${conversionRate}% of clicks`} />
          <HeroStat label="Lifetime earnings" value={`$${Number(affiliate.totalEarnings).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} tone="good" />
          <HeroStat label="Available balance" value={`$${Number(affiliate.balance).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} />
        </HeroStats>
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle>Publisher details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Company</p>
              <p className="font-medium">{affiliate.company || "-"}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Website</p>
              <p className="font-medium">{affiliate.website || "-"}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Default Commission</p>
              <p className="font-medium">{Number(affiliate.commission).toFixed(2)}%</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Conversion Rate</p>
              <p className="font-medium">{conversionRate}%</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <AdminAffiliatePostback affiliateId={affiliate.id} currentUrl={affiliate.postbackUrl} />

      <Tabs defaultValue="offers">
        <TabsList>
          <TabsTrigger value="offers">Assigned Offers ({offers.length})</TabsTrigger>
          <TabsTrigger value="payouts">Payout History ({payouts.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="offers">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Offer</TableHead>
                    <TableHead>Tracking Link</TableHead>
                    <TableHead>Commission</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {offers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                        No offers assigned to this affiliate
                      </TableCell>
                    </TableRow>
                  ) : (
                    offers.map((offer) => (
                      <TableRow key={offer.id}>
                        <TableCell>
                          <Link href={`/dashboard/offers/${offer.offerId}`} className="font-medium hover:underline">
                            {offer.offerName}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <code className="max-w-[200px] truncate rounded bg-muted px-2 py-1 text-xs">
                              {offer.trackingLink}
                            </code>
                            <Button 
                              variant="ghost" 
                              size="icon"
                              onClick={() => {
                                navigator.clipboard.writeText(offer.trackingLink)
                                toast.success("Tracking link copied!")
                              }}
                            >
                              <Copy className="h-3 w-3" />
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell>
                          {offer.customCommission 
                            ? `$${Number(offer.customCommission).toFixed(2)} (custom)` 
                            : "Default"}
                        </TableCell>
                        <TableCell>
                          <Badge className="capitalize" variant={offer.status === "active" ? "success" : "secondary"}>
                            {offer.status}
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
        <TabsContent value="payouts">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Amount</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Transaction ID</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payouts.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                        No payouts recorded yet
                      </TableCell>
                    </TableRow>
                  ) : (
                    payouts.map((payout) => (
                      <TableRow key={payout.id}>
                        <TableCell className="font-medium">${Number(payout.amount).toFixed(2)}</TableCell>
                        <TableCell className="capitalize">{payout.method}</TableCell>
                        <TableCell>
                          {payout.transactionId ? (
                            <code className="text-xs">{payout.transactionId}</code>
                          ) : "-"}
                        </TableCell>
                        <TableCell>
                          <Badge className="capitalize" variant={
                            payout.status === "completed" ? "success" :
                            payout.status === "pending" ? "warning" : "destructive"
                          }>
                            {payout.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {new Date(payout.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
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
