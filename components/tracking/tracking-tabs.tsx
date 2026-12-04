"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { format } from "date-fns"
import { CheckCircle, XCircle, Clock, MousePointerClick, ArrowRightLeft, Globe, Monitor, Smartphone } from "lucide-react"
import { toast } from "sonner"
import type { Click, Conversion, Affiliate, Offer } from "@/lib/db/schema"
import { updateConversionStatus } from "@/app/actions/tracking"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface TrackingTabsProps {
  clicks: Click[]
  conversions: Conversion[]
  affiliates: Affiliate[]
  offers: Offer[]
}

export function TrackingTabs({ clicks, conversions, affiliates, offers }: TrackingTabsProps) {
  const router = useRouter()
  const [updatingId, setUpdatingId] = useState<number | null>(null)

  const getAffiliateName = (id: number) => {
    const affiliate = affiliates.find(a => a.id === id)
    return affiliate?.name || `Affiliate #${id}`
  }

  const getOfferName = (id: number) => {
    const offer = offers.find(o => o.id === id)
    return offer?.name || `Offer #${id}`
  }

  const getOfferPayout = (id: number) => {
    const offer = offers.find(o => o.id === id)
    return offer?.payoutAmount ? `$${parseFloat(offer.payoutAmount.toString()).toFixed(2)}` : "-"
  }

  const handleStatusChange = async (id: number, status: string) => {
    setUpdatingId(id)
    try {
      await updateConversionStatus(id, status)
      toast.success(`Conversion ${status}`)
      router.refresh()
    } catch {
      toast.error("Failed to update status")
    } finally {
      setUpdatingId(null)
    }
  }

  const getStatusBadge = (status: string) => {
    const config: Record<string, { variant: "success" | "warning" | "destructive" | "outline"; icon: React.ReactNode; className?: string }> = {
      pending: { variant: "warning", icon: <Clock className="h-3 w-3 mr-1" /> },
      approved: { variant: "success", icon: <CheckCircle className="h-3 w-3 mr-1" /> },
      rejected: { variant: "destructive", icon: <XCircle className="h-3 w-3 mr-1" /> },
    }
    const { variant, icon, className } = config[status] || { variant: "outline", icon: null }
    return (
      <Badge variant={variant} className={`flex w-fit items-center capitalize ${className || ''}`}>
        {icon}
        {status}
      </Badge>
    )
  }

  const getDeviceIcon = (device: string | null) => {
    if (!device) return <Monitor className="h-3.5 w-3.5 text-muted-foreground" />
    const d = device.toLowerCase()
    if (d.includes('mobile') || d.includes('phone')) return <Smartphone className="h-3.5 w-3.5 text-muted-foreground" />
    return <Monitor className="h-3.5 w-3.5 text-muted-foreground" />
  }

  return (
    <Tabs defaultValue="conversions" className="space-y-4">
      <TabsList>
        <TabsTrigger value="conversions" className="flex items-center gap-2">
          <ArrowRightLeft className="h-4 w-4" />
          Conversions ({conversions.length})
        </TabsTrigger>
        <TabsTrigger value="clicks" className="flex items-center gap-2">
          <MousePointerClick className="h-4 w-4" />
          Clicks ({clicks.length})
        </TabsTrigger>
      </TabsList>

      <TabsContent value="conversions">
        <Card>
          {conversions.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center">
              <div className="rounded-full bg-muted p-4 mb-4">
                <ArrowRightLeft className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="text-[17px] font-semibold tracking-[-0.015em] mb-2">No conversions yet</h3>
              <p className="text-muted-foreground max-w-sm">
                Conversions will appear here when affiliates drive successful actions.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Click ID</TableHead>
                    <TableHead>Publisher</TableHead>
                    <TableHead>Offer</TableHead>
                    <TableHead>IP Address</TableHead>
                    <TableHead>Country</TableHead>
                    <TableHead>Revenue</TableHead>
                    <TableHead>Payout</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-[100px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {conversions.map((conversion) => (
                    <TableRow key={conversion.id}>
                      <TableCell className="text-muted-foreground text-xs">
                        {format(new Date(conversion.createdAt), "MMM d, yyyy HH:mm")}
                      </TableCell>
                      <TableCell>
                        <code className="text-xs bg-muted px-2 py-1 rounded font-mono">
                          {conversion.clickId.slice(0, 12)}...
                        </code>
                      </TableCell>
                      <TableCell className="font-medium">
                        {getAffiliateName(conversion.affiliateId)}
                      </TableCell>
                      <TableCell>{getOfferName(conversion.offerId)}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {(conversion as unknown as { ipAddress?: string }).ipAddress || "-"}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                          <span>{conversion.country || "-"}</span>
                        </div>
                      </TableCell>
                      <TableCell className="font-medium">${Number(conversion.revenue).toFixed(2)}</TableCell>
                      <TableCell className="text-green-600 font-medium">${Number(conversion.payout).toFixed(2)}</TableCell>
                      <TableCell>{getStatusBadge(conversion.status)}</TableCell>
                      <TableCell>
                        {conversion.status === "pending" && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button 
                                variant="outline" 
                                size="sm"
                                disabled={updatingId === conversion.id}
                              >
                                {updatingId === conversion.id ? "..." : "Review"}
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={() => handleStatusChange(conversion.id, "approved")}
                              >
                                <CheckCircle className="mr-2 h-4 w-4 text-green-500" />
                                Approve
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => handleStatusChange(conversion.id, "rejected")}
                              >
                                <XCircle className="mr-2 h-4 w-4 text-red-500" />
                                Reject
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      </TabsContent>

      <TabsContent value="clicks">
        <Card>
          {clicks.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center">
              <div className="rounded-full bg-muted p-4 mb-4">
                <MousePointerClick className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="text-[17px] font-semibold tracking-[-0.015em] mb-2">No clicks yet</h3>
              <p className="text-muted-foreground max-w-sm">
                Clicks will appear here when affiliates start promoting your offers.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Click ID</TableHead>
                    <TableHead>Publisher</TableHead>
                    <TableHead>Offer</TableHead>
                    <TableHead>IP Address</TableHead>
                    <TableHead>Country</TableHead>
                    <TableHead>Device</TableHead>
                    <TableHead>Browser</TableHead>
                    <TableHead>Payout</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {clicks.map((click) => (
                    <TableRow key={click.id}>
                      <TableCell className="text-muted-foreground text-xs">
                        {format(new Date(click.createdAt), "MMM d, yyyy HH:mm")}
                      </TableCell>
                      <TableCell>
                        <code className="text-xs bg-muted px-2 py-1 rounded font-mono">
                          {click.clickId.slice(0, 12)}...
                        </code>
                      </TableCell>
                      <TableCell className="font-medium">
                        {getAffiliateName(click.affiliateId)}
                      </TableCell>
                      <TableCell>{getOfferName(click.offerId)}</TableCell>
                      <TableCell className="font-mono text-xs">{click.ipAddress || "-"}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                          <span>{click.country || "-"}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          {getDeviceIcon(click.device)}
                          <span>{click.device || "-"}</span>
                        </div>
                      </TableCell>
                      <TableCell>{click.browser || "-"}</TableCell>
                      <TableCell className="text-green-600 font-medium">
                        {getOfferPayout(click.offerId)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      </TabsContent>
    </Tabs>
  )
}
