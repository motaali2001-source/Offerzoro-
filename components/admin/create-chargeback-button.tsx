"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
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
import { createChargeback } from "@/app/actions/admin"
import { toast } from "sonner"
import { AlertTriangle } from "lucide-react"

interface Conversion {
  id: number
  clickId: string
  transactionId: string | null
  status: string
  revenue: string | null
  payout: string | null
  affiliateName: string
  offerName: string
  createdAt: Date
}

interface CreateChargebackButtonProps {
  conversions: Conversion[]
}

export function CreateChargebackButton({ conversions }: CreateChargebackButtonProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [selectedConversion, setSelectedConversion] = useState("")
  const [reason, setReason] = useState("")

  const handleCreate = async () => {
    if (!selectedConversion) {
      toast.error("Please select a conversion")
      return
    }

    setLoading(true)
    try {
      await createChargeback({
        conversionId: parseInt(selectedConversion),
        reason: reason || undefined,
      })
      toast.success("Chargeback created successfully")
      setOpen(false)
      setSelectedConversion("")
      setReason("")
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create chargeback")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive">
          <AlertTriangle className="h-4 w-4 mr-2" />
          Create Chargeback
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Chargeback</DialogTitle>
          <DialogDescription>
            Create a chargeback for a conversion. This will deduct the payout from the publisher&apos;s balance once approved.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Select Conversion</Label>
            <Select value={selectedConversion} onValueChange={setSelectedConversion}>
              <SelectTrigger>
                <SelectValue placeholder="Select a conversion" />
              </SelectTrigger>
              <SelectContent>
                {conversions.length === 0 ? (
                  <SelectItem value="none" disabled>No eligible conversions</SelectItem>
                ) : (
                  conversions.map((conv) => (
                    <SelectItem key={conv.id} value={conv.id.toString()}>
                      {conv.offerName} - {conv.affiliateName} (${parseFloat(conv.payout?.toString() || '0').toFixed(2)})
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Reason</Label>
            <Textarea
              placeholder="Why is this being charged back?"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="destructive" onClick={handleCreate} disabled={loading || !selectedConversion}>
            {loading ? "Creating..." : "Create Chargeback"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
