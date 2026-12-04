"use client"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { CheckCircle, XCircle, Loader2 } from "lucide-react"
import { useState, useTransition } from "react"
import { approveConversion, rejectConversion } from "@/app/actions/admin-conversions"
import { toast } from "sonner"

interface ConversionActionsProps {
  conversionId: number
  status: string
}

export function ConversionActions({ conversionId, status }: ConversionActionsProps) {
  const [isPending, startTransition] = useTransition()
  const [action, setAction] = useState<'approve' | 'reject' | null>(null)

  if (status !== 'pending') {
    return (
      <Badge variant={status === 'approved' ? 'success' : 'destructive'} className="capitalize">
        {status}
      </Badge>
    )
  }

  const handleApprove = () => {
    setAction('approve')
    startTransition(async () => {
      const result = await approveConversion(conversionId)
      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success("Conversion approved!")
      }
      setAction(null)
    })
  }

  const handleReject = () => {
    setAction('reject')
    startTransition(async () => {
      const result = await rejectConversion(conversionId)
      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success("Conversion rejected")
      }
      setAction(null)
    })
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        variant="outline"
        className="h-7 text-green-600 hover:text-green-700 hover:bg-green-50"
        onClick={handleApprove}
        disabled={isPending}
      >
        {isPending && action === 'approve' ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <CheckCircle className="h-3.5 w-3.5" />
        )}
        <span className="ml-1">Approve</span>
      </Button>
      <Button
        size="sm"
        variant="outline"
        className="h-7 text-red-600 hover:text-red-700 hover:bg-red-50"
        onClick={handleReject}
        disabled={isPending}
      >
        {isPending && action === 'reject' ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <XCircle className="h-3.5 w-3.5" />
        )}
        <span className="ml-1">Reject</span>
      </Button>
    </div>
  )
}
