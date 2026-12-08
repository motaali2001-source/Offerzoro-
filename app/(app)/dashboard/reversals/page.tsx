import Link from "next/link"
import { Ban, Coins, Percent, ShieldAlert, Undo2 } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { StatGrid, StatTile } from "@/components/shared/ui-kit"
import { BulkReversal, HistoryPanel, RangeBar, ReversalBreakdown, RulesPanel, TrendChart } from "@/components/admin/reversals-center"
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
        title="Reversals"
        description="Everything taken back: by the networks, by your team, or by rules. Find where it comes from, reverse bad traffic in bulk, and let rules act before the money goes out."
      />

      <StatGrid>
        <StatTile icon={Percent} tone="rose" label="Reversal rate" value={`${t.rate}%`} hint={`${delta === 0 ? "Same as" : `${delta > 0 ? "+" : ""}${delta.toFixed(1)} pts vs`} the previous period`} />
        <StatTile icon={Coins} tone="amber" label="Publisher earnings taken back" value={formatMoney(t.lost)} hint={`${formatMoney(t.revenueLost)} of your revenue reversed`} />
        <StatTile icon={Undo2} tone="ink" label="Reversed · rejected" value={`${t.reversed.toLocaleString("en-US")} · ${t.rejected.toLocaleString("en-US")}`} hint={`of ${t.conversions.toLocaleString("en-US")} conversions`} />
        <StatTile icon={ShieldAlert} tone="violet" label="Who reversed" value={`${t.byNetwork} · ${t.byAdmin} · ${t.byRule}`} hint="Networks · your team · rules" />
      </StatGrid>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-fit flex-wrap gap-1 rounded-full bg-oz-soft-2 p-1" role="tablist">
          {TABS.map((x) => (
            <Link
              key={x.id}
              href={x.id === "overview" ? `/dashboard/reversals?from=${data.report.from}&to=${data.report.to}` : `/dashboard/reversals?tab=${x.id}`}
              role="tab"
              aria-selected={tab === x.id}
              className={cn("flex items-center gap-1.5 rounded-full px-4 py-2 text-[13.5px] font-semibold", tab === x.id ? "bg-white text-oz-ink shadow-[0_1px_2px_rgba(16,24,40,0.08)]" : "text-oz-muted hover:text-oz-ink")}
            >
              {x.label}
              {x.id === "rules" && openAlerts > 0 && <span className="rounded-full bg-oz-bad px-1.5 text-[11px] font-bold leading-[18px] text-white">{openAlerts}</span>}
            </Link>
          ))}
        </div>
        {tab === "overview" && <RangeBar from={data.report.from} to={data.report.to} base={`/dashboard/reversals?dim=${data.dim}`} />}
      </div>

      {tab === "overview" && (
        <>
          <Panel title="Reversals over time" description={`${data.report.from} to ${data.report.to}`}>
            <TrendChart trend={data.report.trend} />
          </Panel>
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
