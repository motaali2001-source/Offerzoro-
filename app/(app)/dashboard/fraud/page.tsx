import Link from "next/link"
import { Ban, Clock, Network, ShieldAlert, Undo2 } from "lucide-react"
import { getRiskDashboard } from "@/app/actions/fraud"
import { getFraudTools } from "@/app/actions/reversals-admin"
import { FraudRiskManager } from "@/components/admin/fraud-risk-manager"
import { BlocksPanel, FraudSignalsView } from "@/components/admin/fraud-tools"
import { PageHeader } from "@/components/layout/page-header"
import { StatGrid, StatTile } from "@/components/shared/ui-kit"
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"

const TABS = [
  { id: "risk", label: "Risk scores" },
  { id: "signals", label: "Signals" },
  { id: "blocks", label: "Blocks" },
] as const

export default async function FraudPage({ searchParams }: { searchParams: Promise<{ tab?: string; days?: string }> }) {
  const sp = await searchParams
  const tab = TABS.some((t) => t.id === sp.tab) ? (sp.tab as (typeof TABS)[number]["id"]) : "risk"
  const days = [7, 30, 90].includes(Number(sp.days)) ? Number(sp.days) : 30
  const [dashboard, tools] = await Promise.all([tab === "risk" ? getRiskDashboard() : Promise.resolve(null), getFraudTools(days)])
  const s = tools.signals
  const multiPubIps = s.sharedIps.filter((x) => x.publishers > 1).length

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Trust & safety"
        icon={ShieldAlert}
        title="Fraud & risk"
        description="Score each publisher's traffic, spot the patterns behind fake conversions, and block the source: an IP, a sub ID, or a publisher on one offer."
      />

      <StatGrid>
        <StatTile icon={Clock} tone="rose" label="Converted within 30s of the click" value={`${s.fastShare}%`} hint={`Last ${s.days} days`} />
        <StatTile icon={Network} tone="amber" label="IPs converting 3+ times" value={s.sharedIps.length.toLocaleString("en-US")} hint={`${multiPubIps} used by more than one publisher`} />
        <StatTile icon={Undo2} tone="ink" label="Sub IDs with reversals" value={s.riskySubs.length.toLocaleString("en-US")} hint="3+ conversions each" />
        <StatTile icon={Ban} tone="violet" label="Active blocks" value={tools.blocks.length.toLocaleString("en-US")} hint={`${tools.blocks.reduce((t, b) => t + b.hits, 0).toLocaleString("en-US")} clicks or conversions stopped`} />
      </StatGrid>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-fit gap-1 rounded-full bg-oz-soft-2 p-1" role="tablist">
          {TABS.map((t) => (
            <Link
              key={t.id}
              href={t.id === "risk" ? "/dashboard/fraud" : `/dashboard/fraud?tab=${t.id}`}
              role="tab"
              aria-selected={tab === t.id}
              className={cn("rounded-full px-4 py-2 text-[13.5px] font-semibold", tab === t.id ? "bg-[#0C0C12] text-oz-ink shadow-[0_1px_2px_rgba(16,24,40,0.08)]" : "text-oz-muted hover:text-oz-ink")}
            >
              {t.label}
            </Link>
          ))}
        </div>
        {tab === "signals" && (
          <div className="flex rounded-full bg-oz-soft-2 p-0.5">
            {[7, 30, 90].map((d) => (
              <Link
                key={d}
                href={`/dashboard/fraud?tab=signals&days=${d}`}
                className={cn("rounded-full px-3 py-1.5 text-[12.5px] font-semibold", days === d ? "bg-[#0C0C12] text-oz-ink shadow-sm" : "text-oz-body hover:text-oz-ink")}
              >
                {d} days
              </Link>
            ))}
          </div>
        )}
      </div>

      {tab === "risk" && dashboard && <FraudRiskManager initialData={dashboard} />}
      {tab === "signals" && <FraudSignalsView data={tools} />}
      {tab === "blocks" && <BlocksPanel data={tools} />}
    </div>
  )
}
