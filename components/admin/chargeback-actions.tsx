"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { processChargeback } from "@/app/actions/admin"
import { toast } from "sonner"
import { Check, X } from "lucide-react"

interface ChargebackActionsProps {
  chargebackId: number
}

export function ChargebackActions({ chargebackId }: ChargebackActionsProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const handleProcess = async (action: 'approve' | 'reject') => {
    setLoading(true)
    try {
      await processChargeback(chargebackId, action)
      toast.success(action === 'approve' 
        ? "Chargeback processed. Amount deducted from publisher." 
        : "Chargeback rejected. Conversion restored."
      )
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to process chargeback")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Button size="sm" variant="default" onClick={() => handleProcess('approve')} disabled={loading}>
        <Check className="h-4 w-4" />
      </Button>
      <Button size="sm" variant="outline" onClick={() => handleProcess('reject')} disabled={loading}>
        <X className="h-4 w-4" />
      </Button>
    </div>
  )
}
