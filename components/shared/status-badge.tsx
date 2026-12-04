import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"

type StatusVariant = "active" | "paused" | "expired" | "pending" | "blocked" | "processing" | "paid" | "rejected" | "approved"

interface StatusBadgeProps {
  status: StatusVariant
  className?: string
}

const statusConfig: Record<StatusVariant, { label: string; className: string }> = {
  active: {
    label: "Active",
    className: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20 hover:bg-emerald-500/20",
  },
  paused: {
    label: "Paused",
    className: "bg-amber-500/10 text-amber-500 border-amber-500/20 hover:bg-amber-500/20",
  },
  expired: {
    label: "Expired",
    className: "bg-muted text-muted-foreground border-border hover:bg-muted",
  },
  pending: {
    label: "Pending",
    className: "bg-blue-500/10 text-blue-500 border-blue-500/20 hover:bg-blue-500/20",
  },
  blocked: {
    label: "Blocked",
    className: "bg-red-500/10 text-red-500 border-red-500/20 hover:bg-red-500/20",
  },
  processing: {
    label: "Processing",
    className: "bg-purple-500/10 text-purple-500 border-purple-500/20 hover:bg-purple-500/20",
  },
  paid: {
    label: "Paid",
    className: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20 hover:bg-emerald-500/20",
  },
  rejected: {
    label: "Rejected",
    className: "bg-red-500/10 text-red-500 border-red-500/20 hover:bg-red-500/20",
  },
  approved: {
    label: "Approved",
    className: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20 hover:bg-emerald-500/20",
  },
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = statusConfig[status]

  return (
    <Badge variant="outline" className={cn(config.className, className)}>
      {config.label}
    </Badge>
  )
}
