import { AlertTriangle } from "lucide-react"
import { Suspense } from "react"
import { PageHeader } from "@/components/layout/page-header"
import { ChargebacksManager } from "@/components/admin/chargebacks-manager"
import { Skeleton } from "@/components/ui/skeleton"

export default function ChargebacksPage() {
  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Money & risk"
        icon={AlertTriangle}
        title="Chargebacks"
        description="Reverse conversions that networks took back. The amount comes off the publisher's balance."
      />

      <Suspense fallback={<Skeleton className="h-[600px] rounded-[24px]" />}>
        <ChargebacksManager />
      </Suspense>
    </div>
  )
}
