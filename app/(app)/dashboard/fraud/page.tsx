import { ShieldAlert } from "lucide-react"
import { getRiskDashboard } from "@/app/actions/fraud"
import { FraudRiskManager } from "@/components/admin/fraud-risk-manager"
import { PageHeader } from "@/components/layout/page-header"

export const dynamic = "force-dynamic"

export default async function FraudPage() {
  const dashboard = await getRiskDashboard()

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Trust & safety"
        icon={ShieldAlert}
        title="Fraud & risk"
        description="Each publisher scored on the last 30 days of their own traffic: how many different IPs click, how fast clicks turn into conversions, conversion rate against the network, and how much AdBreak reverses. Nothing is blocked automatically. You decide."
      />
      <FraudRiskManager initialData={dashboard} />
    </div>
  )
}
