import { ChargebackTrend } from "@/components/shared/chargeback-trend"
import Link from "next/link"
import { Ban, Coins, Percent, XCircle, Undo2 } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { StatGrid, StatTile } from "@/components/shared/ui-kit"
import { BulkReversal, HistoryPanel, RangeBar, ReversalBreakdown, RulesPanel } from "@/components/admin/reversals-center"
import { Panel } from "@/components/shared/ui-kit"
import { getReversalsOverview } from "@/app/actions/reversals-admin"
import { cleanFilters } from "@/lib/reversals/core"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "bulk", label: "Reverse in bulk" },
  { id: "rules", label: "Rules & alerts" },
  { id: "history", label: "History" },
] as const

type SP = Record<string, string | undefined>
const list = (v?: string) => (v ? v.split(",").map((x) => x.trim()).filter(Boolean) : [])

export default async function ReversalsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams
  const tab = TABS.some((t) => t.id === sp.tab) ? (sp.tab as (typeof TABS)[number]["id"]) : "overview"
  const data = await getReversalsOverview({ dim: sp.dim, from: sp.from, to: sp.to })
  const t = data.report.totals
  const delta = t.rate - data.report.previous.rate
  const openAlerts = data.hits.filter((h) => h.status === "open").length
  const initial = cleanFilters({
    from: sp.tab === "bulk" ? sp.from : undefined,
    to: sp.tab === "bulk" ? sp.to : undefined,
    offerIds: list(sp.offers),
    affiliateIds: list(sp.publishers),
    networks: list(sp.networks),
    countries: list(sp.countries),
    subIds: list(sp.subs),
    ips: list(sp.ips),
    statuses: sp.status ? [sp.status] : undefined,
    maxSeconds: sp.secs,
  })

  return (
    <div className="portal-enter space-y-6">
      <PageHeader
        eyebrow="Money & risk"
        icon={Undo2}
        title="Chargebacks & rejections"
        description="Chargebacks reverse approved conversions. Rejected conversions were never approved."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="oz-switch flex-wrap" role="tablist">
          {TABS.map((x) => (
            <Link
              key={x.id}
              href={x.id === "overview" ? `/dashboard/reversals?from=${data.report.from}&to=${data.report.to}` : `/dashboard/reversals?tab=${x.id}`}
              role="tab"
              aria-selected={tab === x.id}
              className={cn("flex items-center gap-1.5 rounded-full px-4 py-2 text-[13.5px] font-semibold", tab === x.id ? "bg-[#0C0C12] text-oz-ink shadow-[0_1px_2px_rgba(16,24,40,0.08)]" : "text-oz-muted hover:text-oz-ink")}
            >
              {x.label}
              {x.id === "rules" && openAlerts > 0 && <span className="rounded-full bg-oz-bad px-1.5 text-[11px] font-bold leading-[18px] text-white">{openAlerts}</span>}
            </Link>
          ))}
        </div>
        {tab === "overview" && <RangeBar key={data.report.from + data.report.to} from={data.report.from} to={data.report.to} base={`/dashboard/reversals?dim=${data.dim}`} />}
      </div>

      {tab === "overview" && (
        <>
          <StatGrid>
            <StatTile icon={Undo2} tone="rose" label="Chargebacks" value={t.reversed.toLocaleString("en-US")} hint={`${formatMoney(t.chargebackAmount)} in publisher payouts`} />
            <StatTile icon={XCircle} tone="amber" label="Rejections" value={t.rejected.toLocaleString("en-US")} hint={`${formatMoney(t.rejectedAmount)} not earned`} />
            <StatTile icon={Percent} tone="violet" label="Combined rate" value={t.conversions ? `${t.rate}%` : "—"} hint={`${t.reversed + t.rejected} of ${t.conversions.toLocaleString("en-US")} conversions`} />
            <StatTile icon={Coins} tone="sky" label="Affected payout value" value={formatMoney(t.lost)} hint={`${formatMoney(t.revenueLost)} in reversed revenue`} />
          </StatGrid>
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
            <Panel title="Daily outcomes" description={`Conversion date · ${data.report.from} to ${data.report.to} IST`}>
              <ChargebackTrend key={data.report.from + data.report.to} trend={data.report.trend} />
            </Panel>
            <Panel title="Source of decisions" description="Includes chargebacks and rejections">
              <dl className="space-y-5">
                {([["Networks", t.byNetwork], ["Admin team", t.byAdmin], ["Automated rules", t.byRule]] as const).map(([label, count]) => (
                  <div key={label} className="grid grid-cols-[1fr_auto] gap-2 text-sm">
                    <dt>{label}</dt><dd className="font-bold">{count.toLocaleString("en-US")}</dd>
                    <div className="col-span-2 h-2 overflow-hidden rounded-full bg-oz-soft-2" aria-hidden="true">
                      <div className="oz-fill h-full rounded-full bg-oz-brand" style={{ width: `${100 * count / Math.max(1, t.reversed + t.rejected)}%` }} />
                    </div>
                  </div>
                ))}
              </dl>
              {t.conversions > 0 && <p className="mt-6 text-[13px] text-oz-muted">Combined rate {delta > 0 ? "+" : ""}{delta.toFixed(2)} percentage points vs previous period</p>}
            </Panel>
          </div>
          <ReversalBreakdown data={data} />
          <p className="flex items-center gap-2 text-[12.5px] text-oz-muted">
            <Ban className="h-3.5 w-3.5" /> To stop bad traffic before it converts, block IPs and sub IDs under{" "}
            <Link href="/dashboard/fraud?tab=signals" className="font-semibold text-oz-brand-text hover:underline">
              Fraud &amp; risk → Signals
            </Link>
            .
          </p>
        </>
      )}
      {tab === "bulk" && <BulkReversal pickers={data.pickers} initial={initial} canManage={data.canManage} />}
      {tab === "rules" && <RulesPanel data={data} />}
      {tab === "history" && <HistoryPanel data={data} />}
    </div>
  )
}
