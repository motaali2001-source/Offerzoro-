"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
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
import { applyForOffer } from "@/app/actions/publisher"
import { toast } from "sonner"
import { Lock, Unlock } from "lucide-react"

interface ApplyOfferButtonProps {
  offerId: number
  offerName: string
  requiresApproval: boolean
  variant?: "default" | "table"
}

export function ApplyOfferButton({ offerId, offerName, requiresApproval, variant = "default" }: ApplyOfferButtonProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState("")

  const handleApply = async () => {
    setLoading(true)
    try {
      const result = await applyForOffer(offerId, message)
      if (result.autoApproved) {
        toast.success("You have been approved! Check My Offers for your tracking link.")
      } else {
        toast.success("Application submitted successfully! Waiting for admin approval.")
      }
      setOpen(false)
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to apply")
    } finally {
      setLoading(false)
    }
  }

  // Table variant - compact green button
  if (variant === "table") {
    if (!requiresApproval) {
      return (
        <Button 
          size="sm"
          className="h-9 px-4 bg-brand-600 hover:bg-brand-500 text-white border-0" 
          onClick={handleApply}
          disabled={loading}
        >
          {loading ? "..." : "Get Link"}
        </Button>
      )
    }
    
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button size="sm" className="h-9 px-4 bg-brand-600 hover:bg-brand-500 text-white border-0">
            Get Link
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Apply for {offerName}</DialogTitle>
            <DialogDescription>
              This offer requires admin approval. Submit your application and the admin will review it.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <Textarea
              placeholder="Tell us about yourself and how you plan to promote this offer (optional but recommended)"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleApply} disabled={loading} className="bg-brand-600 hover:bg-brand-500">
              {loading ? "Submitting..." : "Submit Application"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  // For public offers, show instant access button
  if (!requiresApproval) {
    return (
      <Button 
        className="w-full gap-2 bg-green-600 hover:bg-green-700" 
        onClick={handleApply}
        disabled={loading}
      >
        <Unlock className="h-4 w-4" />
        {loading ? "Activating..." : "Get Instant Access"}
      </Button>
    )
  }

  // For approval-required offers, show dialog
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="w-full gap-2">
          <Lock className="h-4 w-4" />
          Apply to Promote
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Apply for {offerName}</DialogTitle>
          <DialogDescription>
            This offer requires admin approval. Submit your application and the admin will review it.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <Textarea
            placeholder="Tell us about yourself and how you plan to promote this offer (optional but recommended)"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={4}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleApply} disabled={loading}>
            {loading ? "Submitting..." : "Submit Application"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
