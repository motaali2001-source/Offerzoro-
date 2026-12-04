import { CheckCircle } from "lucide-react"
import { getAllConversions } from "@/app/actions/admin"
import { ConversionApprovalTable } from "@/components/admin/conversion-approval-table"
import { PageHeader } from "@/components/layout/page-header"

export default async function ConversionsPage({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const [conversions, { open }] = await Promise.all([getAllConversions(100), searchParams])
  const openId = open && /^\d+$/.test(open) ? Number(open) : null
  const pending = conversions.filter((c) => c.status === "pending").length

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Conversions"
        icon={CheckCircle}
        title={pending ? `${pending} conversion${pending === 1 ? "" : "s"} to review` : "Conversions are all reviewed"}
        description="Approve or reject what networks report. Approved money becomes available for the publisher to withdraw."
      />
      <ConversionApprovalTable conversions={conversions} initialOpenId={openId} />
    </div>
  )
}
