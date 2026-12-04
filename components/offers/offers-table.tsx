"use client"

import { formatMoney } from "@/lib/money"
import { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { useRouter } from "next/navigation"
import {
  MoreHorizontal,
  Pencil,
  Trash2,
  ExternalLink,
  Copy,
  Eye,
  ImageIcon,
  Plus,
} from "lucide-react"
import { toast } from "sonner"
import type { Offer } from "@/lib/db/schema"
import { deleteOffer, updateOffer } from "@/app/actions/tracking"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Card } from "@/components/ui/card"

interface OffersTableProps {
  offers: Offer[]
}

export function OffersTable({ offers }: OffersTableProps) {
  const router = useRouter()
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const handleStatusChange = async (id: number, status: string) => {
    try {
      await updateOffer(id, { status })
      toast.success(`Offer ${status === "active" ? "activated" : "paused"}`)
      router.refresh()
    } catch {
      toast.error("Failed to update offer status")
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setIsDeleting(true)
    try {
      await deleteOffer(deleteId)
      toast.success("Offer deleted successfully")
      router.refresh()
    } catch {
      toast.error("Failed to delete offer")
    } finally {
      setIsDeleting(false)
      setDeleteId(null)
    }
  }

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      active: "default",
      paused: "secondary",
      draft: "outline",
      expired: "destructive",
    }
    return <Badge variant={variants[status] || "outline"}>{status}</Badge>
  }

  if (offers.length === 0) {
    return (
      <Card className="flex flex-col items-center justify-center p-12 text-center">
        <div className="rounded-full bg-muted p-4 mb-4">
          <ImageIcon className="h-8 w-8 text-muted-foreground" />
        </div>
        <h3 className="text-[17px] font-semibold tracking-[-0.015em] mb-2">No offers yet</h3>
        <p className="text-muted-foreground mb-4 max-w-sm">
          Sync AdBreak Media on the Networks page to load offers.
        </p>
        <Button asChild>
          <Link href="/dashboard/networks">Go to Networks</Link>
        </Button>
      </Card>
    )
  }

  return (
    <>
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Offer</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Payout</TableHead>
              <TableHead>Clicks</TableHead>
              <TableHead>Conversions</TableHead>
              <TableHead>Revenue</TableHead>
              <TableHead className="w-[70px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {offers.map((offer) => (
              <TableRow key={offer.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    {offer.image ? (
                      <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-border">
                        <Image
                          src={offer.image}
                          alt={offer.name}
                          fill
                          className="object-cover"
                        />
                      </div>
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted">
                        <ImageIcon className="h-4 w-4 text-muted-foreground" />
                      </div>
                    )}
                    <div>
                      <Link
                        href={`/dashboard/offers/${offer.id}`}
                        className="font-medium hover:underline"
                      >
                        {offer.name}
                      </Link>
                      <p className="text-xs text-muted-foreground truncate max-w-[200px]">
                        {offer.url}
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>{getStatusBadge(offer.status)}</TableCell>
                <TableCell>
                  {formatMoney(offer.payoutAmount)} {offer.payoutType.toUpperCase()}
                </TableCell>
                <TableCell>{offer.totalClicks.toLocaleString("en-US")}</TableCell>
                <TableCell>{offer.totalConversions.toLocaleString("en-US")}</TableCell>
                <TableCell>${Number(offer.totalRevenue).toLocaleString("en-US")}</TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon">
                        <MoreHorizontal className="h-4 w-4" />
                        <span className="sr-only">Actions</span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <Link href={`/dashboard/offers/${offer.id}`}>
                          <Eye className="mr-2 h-4 w-4" />
                          View Details
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href={`/dashboard/offers/${offer.id}/edit`}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Edit
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          navigator.clipboard.writeText(offer.url)
                          toast.success("URL copied to clipboard")
                        }}
                      >
                        <Copy className="mr-2 h-4 w-4" />
                        Copy URL
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {offer.status === "active" ? (
                        <DropdownMenuItem
                          onClick={() => handleStatusChange(offer.id, "paused")}
                        >
                          Pause Offer
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem
                          onClick={() => handleStatusChange(offer.id, "active")}
                        >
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
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Offer</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this offer? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
