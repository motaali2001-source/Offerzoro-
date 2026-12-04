import { ShieldAlert } from "lucide-react"
import { getRiskDashboard } from "@/app/actions/fraud"
import { FraudRiskManager } from "@/components/admin/fraud-risk-manager"
import { PageHeader } from "@/components/layout/page-header"

export default async function FraudPage() {
  const dashboard = await getRiskDashboard()

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Trust & safety"
        icon={ShieldAlert}
        title="Fraud & risk"
        description="Risk scores for every publisher, with the signals behind them. Nothing is blocked automatically — you decide."
      />
      <FraudRiskManager initialData={dashboard} />
    </div>
  )
}
