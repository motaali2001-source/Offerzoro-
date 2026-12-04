"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { format } from "date-fns"
import { Wallet, CheckCircle, Clock, XCircle, Plus, MoreHorizontal } from "lucide-react"
import { toast } from "sonner"
import type { Payout, Affiliate } from "@/lib/db/schema"
import { createPayout, updatePayoutStatus } from "@/app/actions/tracking"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface PayoutsTableProps {
  payouts: Payout[]
  affiliates: Affiliate[]
}

export function PayoutsTable({ payouts, affiliates }: PayoutsTableProps) {
  const router = useRouter()
  const [isCreating, setIsCreating] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [newPayout, setNewPayout] = useState({
    affiliateId: "",
    amount: "",
    method: "paypal",
    notes: "",
  })

  const getAffiliateName = (id: number) => {
    const affiliate = affiliates.find(a => a.id === id)
    return affiliate?.name || `Affiliate #${id}`
  }

  const affiliatesWithBalance = affiliates.filter(a => Number(a.balance) > 0)

  const handleCreatePayout = async () => {
    if (!newPayout.affiliateId || !newPayout.amount) {
      toast.error("Please fill in all required fields")
      return
    }

    setIsCreating(true)
    try {
      await createPayout({
        affiliateId: parseInt(newPayout.affiliateId),
        amount: parseFloat(newPayout.amount),
        method: newPayout.method,
        notes: newPayout.notes || undefined,
      })
      toast.success("Payout created successfully")
      setDialogOpen(false)
      setNewPayout({ affiliateId: "", amount: "", method: "paypal", notes: "" })
      router.refresh()
    } catch {
      toast.error("Failed to create payout")
    } finally {
      setIsCreating(false)
    }
  }

  const handleStatusChange = async (id: number, status: string) => {
    try {
      await updatePayoutStatus(id, status)
      toast.success(`Payout ${status}`)
      router.refresh()
    } catch {
      toast.error("Failed to update payout status")
    }
  }

  const getStatusBadge = (status: string) => {
    const config: Record<string, { variant: "default" | "secondary" | "destructive" | "outline"; icon: React.ReactNode }> = {
      pending: { variant: "secondary", icon: <Clock className="h-3 w-3 mr-1" /> },
      processing: { variant: "outline", icon: <Clock className="h-3 w-3 mr-1" /> },
      completed: { variant: "default", icon: <CheckCircle className="h-3 w-3 mr-1" /> },
      failed: { variant: "destructive", icon: <XCircle className="h-3 w-3 mr-1" /> },
    }
    const { variant, icon } = config[status] || { variant: "outline", icon: null }
    return (
      <Badge variant={variant} className="flex items-center w-fit">
        {icon}
        {status}
      </Badge>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-3xl border border-[#001F33]/[0.07] bg-ink p-4 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between portal-glow"><div><p className="text-sm font-semibold">Payout ledger</p><p className="mt-1 text-xs text-[#001F33]/40">Track publisher settlements and release status in one view.</p></div><Badge className="w-fit bg-brand-400 text-ink hover:bg-brand-400">NET 45</Badge></div>
      <div className="flex justify-end">
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Create Payout
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Payout</DialogTitle>
              <DialogDescription>
                Create a new payout for an affiliate partner.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Affiliate *</Label>
                <Select
                  value={newPayout.affiliateId}
                  onValueChange={(value) => setNewPayout({ ...newPayout, affiliateId: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select affiliate" />
                  </SelectTrigger>
                  <SelectContent>
                    {affiliatesWithBalance.length === 0 ? (
                      <SelectItem value="none" disabled>
                        No affiliates with balance
                      </SelectItem>
                    ) : (
                      affiliatesWithBalance.map((affiliate) => (
                        <SelectItem key={affiliate.id} value={affiliate.id.toString()}>
                          {affiliate.name} (Balance: ${Number(affiliate.balance).toFixed(2)})
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Amount ($) *</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={newPayout.amount}
                  onChange={(e) => setNewPayout({ ...newPayout, amount: e.target.value })}
                  placeholder="0.00"
                />
              </div>
              <div className="space-y-2">
                <Label>Payment Method</Label>
                <Select
                  value={newPayout.method}
                  onValueChange={(value) => setNewPayout({ ...newPayout, method: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="paypal">PayPal</SelectItem>
                    <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                    <SelectItem value="wise">Wise</SelectItem>
                    <SelectItem value="crypto">Cryptocurrency</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Notes</Label>
                <Input
                  value={newPayout.notes}
                  onChange={(e) => setNewPayout({ ...newPayout, notes: e.target.value })}
                  placeholder="Optional notes..."
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreatePayout} disabled={isCreating}>
                {isCreating ? "Creating..." : "Create Payout"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="overflow-hidden border-[#001F33]/[0.07] shadow-sm">
        {payouts.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <div className="rounded-full bg-muted p-4 mb-4">
              <Wallet className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-[17px] font-semibold tracking-[-0.015em] mb-2">No payouts yet</h3>
            <p className="text-muted-foreground mb-4 max-w-sm">
              Create payouts to compensate your affiliates for their conversions.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto"><Table className="min-w-[760px]">
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Affiliate</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Processed</TableHead>
                <TableHead className="w-[70px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payouts.map((payout) => (
                <TableRow key={payout.id}>
                  <TableCell className="text-muted-foreground">
                    {format(new Date(payout.createdAt), "MMM d, yyyy")}
                  </TableCell>
                  <TableCell className="font-medium">
                    {getAffiliateName(payout.affiliateId)}
                  </TableCell>
                  <TableCell className="font-semibold">
                    ${Number(payout.amount).toFixed(2)}
                  </TableCell>
                  <TableCell className="capitalize">{payout.method.replace("_", " ")}</TableCell>
                  <TableCell>{getStatusBadge(payout.status)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {payout.processedAt
                      ? format(new Date(payout.processedAt), "MMM d, yyyy")
                      : "-"}
                  </TableCell>
                  <TableCell>
                    {payout.status === "pending" && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => handleStatusChange(payout.id, "processing")}
                          >
                            Mark as Processing
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleStatusChange(payout.id, "completed")}
                          >
                            Mark as Completed
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleStatusChange(payout.id, "failed")}
                            className="text-destructive"
                          >
                            Mark as Failed
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table></div>
        )}
      </Card>
    </div>
  )
}
