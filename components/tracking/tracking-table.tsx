"use client"

import { useState } from "react"
import { formatDistanceToNow } from "date-fns"
import {
  MousePointerClick,
  ArrowRightLeft,
  Monitor,
  Smartphone,
  Tablet,
  Globe,
  Info,
} from "lucide-react"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { StatusBadge } from "@/components/shared/status-badge"
import { trackingEvents, formatCurrency, affiliates, offers } from "@/lib/mock-data"
import type { TrackingEvent } from "@/lib/types"
import { cn } from "@/lib/utils"

const deviceIcons = {
  Desktop: Monitor,
  Mobile: Smartphone,
  Tablet: Tablet,
}

export function TrackingTable() {
  const [search, setSearch] = useState("")
  const [typeFilter, setTypeFilter] = useState<string>("all")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [affiliateFilter, setAffiliateFilter] = useState<string>("all")

  const filteredEvents = trackingEvents.filter((event) => {
    const matchesSearch =
      event.affiliateName.toLowerCase().includes(search.toLowerCase()) ||
      event.offerName.toLowerCase().includes(search.toLowerCase()) ||
      event.id.toLowerCase().includes(search.toLowerCase())
    const matchesType = typeFilter === "all" || event.type === typeFilter
    const matchesStatus = statusFilter === "all" || event.status === statusFilter
    const matchesAffiliate = affiliateFilter === "all" || event.affiliateId === affiliateFilter
    return matchesSearch && matchesType && matchesStatus && matchesAffiliate
  })

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <Input
          placeholder="Search by affiliate, offer, or event ID..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />
        <div className="flex flex-wrap gap-2">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[130px]">
              <SelectValue placeholder="Event Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Events</SelectItem>
              <SelectItem value="click">Clicks</SelectItem>
              <SelectItem value="conversion">Conversions</SelectItem>
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[130px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
            </SelectContent>
          </Select>
          <Select value={affiliateFilter} onValueChange={setAffiliateFilter}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="Affiliate" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Affiliates</SelectItem>
              {affiliates.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Event</TableHead>
              <TableHead>Affiliate</TableHead>
              <TableHead>Offer</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Device</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Payout</TableHead>
              <TableHead>Time</TableHead>
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredEvents.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="h-24 text-center text-muted-foreground">
                  No tracking events found.
                </TableCell>
              </TableRow>
            ) : (
              filteredEvents.map((event) => (
                <EventRow key={event.id} event={event} />
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

function EventRow({ event }: { event: TrackingEvent }) {
  const DeviceIcon = deviceIcons[event.device as keyof typeof deviceIcons] || Monitor

  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-2">
          <div
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-full",
              event.type === "conversion"
                ? "bg-emerald-500/10 text-emerald-500"
                : "bg-blue-500/10 text-blue-500"
            )}
          >
            {event.type === "conversion" ? (
              <ArrowRightLeft className="h-4 w-4" />
            ) : (
              <MousePointerClick className="h-4 w-4" />
            )}
          </div>
          <div>
            <p className="font-medium capitalize">{event.type}</p>
            <p className="text-xs text-muted-foreground font-mono">{event.id}</p>
          </div>
        </div>
      </TableCell>
      <TableCell>
        <p className="font-medium">{event.affiliateName}</p>
      </TableCell>
      <TableCell>
        <p className="text-sm">{event.offerName}</p>
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-1">
          <Globe className="h-3 w-3 text-muted-foreground" />
          <span className="text-sm">{event.countryCode}</span>
        </div>
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-1">
          <DeviceIcon className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">{event.browser}</span>
        </div>
      </TableCell>
      <TableCell>
        <StatusBadge status={event.status} />
      </TableCell>
      <TableCell className="text-right font-medium">
        {event.payout > 0 ? formatCurrency(event.payout) : "-"}
      </TableCell>
      <TableCell>
        <span className="text-sm text-muted-foreground">
          {formatDistanceToNow(event.timestamp, { addSuffix: true })}
        </span>
      </TableCell>
      <TableCell>
        <EventDetailsDialog event={event} />
      </TableCell>
    </TableRow>
  )
}

function EventDetailsDialog({ event }: { event: TrackingEvent }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8">
          <Info className="h-4 w-4" />
          <span className="sr-only">View details</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Event Details
            <Badge variant="outline" className="capitalize">
              {event.type}
            </Badge>
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">Event ID</p>
              <p className="font-mono">{event.id}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Status</p>
              <StatusBadge status={event.status} />
            </div>
            <div>
              <p className="text-muted-foreground">Affiliate</p>
              <p className="font-medium">{event.affiliateName}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Offer</p>
              <p className="font-medium">{event.offerName}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Timestamp</p>
              <p>{event.timestamp.toLocaleString("en-US")}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Payout</p>
              <p className="font-medium">
                {event.payout > 0 ? formatCurrency(event.payout) : "-"}
              </p>
            </div>
          </div>

          <div className="border-t pt-4">
            <h4 className="text-sm font-medium mb-3">Technical Details</h4>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">IP Address</p>
                <p className="font-mono">{event.ip}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Country</p>
                <p>{event.country}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Device</p>
                <p>{event.device}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Browser</p>
                <p>{event.browser}</p>
              </div>
              {event.subId && (
                <div>
                  <p className="text-muted-foreground">Sub ID</p>
                  <p className="font-mono">{event.subId}</p>
                </div>
              )}
              {event.referrer && (
                <div>
                  <p className="text-muted-foreground">Referrer</p>
                  <p>{event.referrer}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
