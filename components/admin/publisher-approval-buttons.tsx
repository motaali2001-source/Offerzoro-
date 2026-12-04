"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { approvePublisher, rejectPublisher } from "@/app/actions/admin"
import { toast } from "sonner"
import { Check, X } from "lucide-react"

interface PublisherApprovalButtonsProps {
  affiliateId: number
}

export function PublisherApprovalButtons({ affiliateId }: PublisherApprovalButtonsProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const handleApprove = async () => {
    setLoading(true)
    try {
      await approvePublisher(affiliateId)
      toast.success("Publisher approved!")
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to approve")
    } finally {
      setLoading(false)
    }
  }

  const handleReject = async () => {
    setLoading(true)
    try {
      await rejectPublisher(affiliateId)
      toast.success("Publisher rejected")
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to reject")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Button size="sm" variant="default" onClick={handleApprove} disabled={loading}>
        <Check className="h-4 w-4 mr-1" /> Approve
      </Button>
      <Button size="sm" variant="destructive" onClick={handleReject} disabled={loading}>
        <X className="h-4 w-4 mr-1" /> Reject
      </Button>
    </div>
  )
}
