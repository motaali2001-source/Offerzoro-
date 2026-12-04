"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  MoreHorizontal,
  Pencil,
  Trash2,
  Eye,
  Users,
  CheckCircle,
  XCircle,
} from "lucide-react"
import { toast } from "sonner"
import type { Affiliate } from "@/lib/db/schema"
import { deleteAffiliate, updateAffiliate } from "@/app/actions/tracking"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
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

interface AffiliatesTableProps {
  affiliates: Affiliate[]
}

export function AffiliatesTable({ affiliates }: AffiliatesTableProps) {
  const router = useRouter()
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const handleStatusChange = async (id: number, status: string) => {
    try {
      await updateAffiliate(id, { status })
      toast.success(`Affiliate ${status === "active" ? "approved" : status}`)
      router.refresh()
    } catch {
      toast.error("Failed to update affiliate status")
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setIsDeleting(true)
    try {
      await deleteAffiliate(deleteId)
      toast.success("Affiliate deleted successfully")
      router.refresh()
    } catch {
      toast.error("Failed to delete affiliate")
    } finally {
      setIsDeleting(false)
      setDeleteId(null)
    }
  }

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      active: "default",
      pending: "secondary",
      suspended: "destructive",
      rejected: "outline",
    }
    return <Badge variant={variants[status] || "outline"}>{status}</Badge>
  }

  if (affiliates.length === 0) {
    return (
      <Card className="flex flex-col items-center justify-center p-12 text-center">
        <div className="rounded-full bg-muted p-4 mb-4">
          <Users className="h-8 w-8 text-muted-foreground" />
        </div>
        <h3 className="text-[17px] font-semibold tracking-[-0.015em] mb-2">No affiliates yet</h3>
        <p className="text-muted-foreground mb-4 max-w-sm">
          Add your first affiliate partner to start tracking their performance.
        </p>
        <Button asChild>
          <Link href="/dashboard/affiliates/new">Add Your First Affiliate</Link>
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
              <TableHead>Affiliate</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Commission</TableHead>
              <TableHead>Clicks</TableHead>
              <TableHead>Conversions</TableHead>
              <TableHead>Earnings</TableHead>
              <TableHead>Balance</TableHead>
              <TableHead className="w-[70px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {affiliates.map((affiliate) => (
              <TableRow key={affiliate.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar className="h-9 w-9">
                      <AvatarFallback className="bg-primary/10 text-primary text-xs">
                        {affiliate.name.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <Link
                        href={`/dashboard/affiliates/${affiliate.id}`}
                        className="font-medium hover:underline"
                      >
                        {affiliate.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">{affiliate.email}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>{getStatusBadge(affiliate.status)}</TableCell>
                <TableCell>{Number(affiliate.commission)}%</TableCell>
                <TableCell>{affiliate.totalClicks.toLocaleString("en-US")}</TableCell>
                <TableCell>{affiliate.totalConversions.toLocaleString("en-US")}</TableCell>
                <TableCell>${Number(affiliate.totalEarnings).toLocaleString("en-US")}</TableCell>
                <TableCell className="font-medium">
                  ${Number(affiliate.balance).toLocaleString("en-US")}
                </TableCell>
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
                        <Link href={`/dashboard/affiliates/${affiliate.id}`}>
                          <Eye className="mr-2 h-4 w-4" />
                          View Details
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href={`/dashboard/affiliates/${affiliate.id}/edit`}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Edit
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {affiliate.status === "pending" && (
                        <>
                          <DropdownMenuItem
                            onClick={() => handleStatusChange(affiliate.id, "active")}
                          >
                            <CheckCircle className="mr-2 h-4 w-4" />
                            Approve
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleStatusChange(affiliate.id, "rejected")}
                          >
                            <XCircle className="mr-2 h-4 w-4" />
                            Reject
                          </DropdownMenuItem>
                        </>
                      )}
                      {affiliate.status === "active" && (
                        <DropdownMenuItem
                          onClick={() => handleStatusChange(affiliate.id, "suspended")}
                        >
                          Suspend
                        </DropdownMenuItem>
                      )}
                      {affiliate.status === "suspended" && (
                        <DropdownMenuItem
                          onClick={() => handleStatusChange(affiliate.id, "active")}
                        >
                          Reactivate
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-destructive"
                        onClick={() => setDeleteId(affiliate.id)}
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
            <AlertDialogTitle>Delete Affiliate</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this affiliate? This action cannot be undone.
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
