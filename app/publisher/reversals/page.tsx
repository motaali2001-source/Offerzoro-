import { ChargebackTrend } from "@/components/shared/chargeback-trend"
import { getRequestSession } from "@/lib/session"
import { ChargebackList } from "@/components/publisher/chargeback-list"
import Link from "next/link"
import { redirect } from "next/navigation"
import { ShieldCheck, Undo2 } from "lucide-react"
import { getPublisherProfile } from "@/app/actions/publisher"
import { publisherReversals, reversalReport, defaultRange } from "@/lib/reversals/report"
import { ReportsHeader } from "@/components/publisher/reports-header"
import { EmptyNote, Label, MetricStrip, Screen, Surface } from "@/components/publisher/studio"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"

const RANGES = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
]

export default async function PublisherReversalsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  // Signed-out visitors go to sign-in instead of hitting an error.
  const [signedIn, profile] = await Promise.all([getRequestSession(), getPublisherProfile().catch(() => null)])
  if (!signedIn?.user) redirect("/sign-in")
  if (!profile) redirect("/publisher")
  const { days: raw } = await searchParams
  const days = RANGES.some((r) => r.days === Number(raw)) ? Number(raw) : 30
  const end = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
  const start = new Date(end.getTime() - (days - 1) * 86400000)
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
  const range = defaultRange(iso(start), iso(end))

  const [byOffer, list] = await Promise.all([reversalReport("offer", range, { affiliateId: profile.id, limit: 8 }), publisherReversals(profile.id, range, 200)])
  const t = byOffer.totals
  const bad = t.reversed + t.rejected
  const prevDelta = t.rate - byOffer.previous.rate

  return (
    <Screen>
      <ReportsHeader active="/publisher/reversals" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Period" className="inline-flex rounded-full border border-white/[0.08] bg-white/[0.03] p-1">
          {RANGES.map((r) => (
            <Link
              key={r.days}
              href={r.days === 30 ? "/publisher/reversals" : `/publisher/reversals?days=${r.days}`}
              aria-current={r.days === days ? "page" : undefined}
              className={cn("rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors", r.days === days ? "bg-[#8B6CFF]/25 text-white" : "text-white/60 hover:text-white")}
            >
              {r.label}
            </Link>
          ))}
        </nav>
        <Link href="/publisher/quality" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#C2B6FF] hover:text-white">
          <ShieldCheck className="h-4 w-4" /> How to keep conversions approved
        </Link>
      </div>

      <MetricStrip
        items={[
          { label: "Chargebacks", value: t.reversed.toLocaleString("en-US"), tone: t.reversed ? "bad" : undefined, note: `${formatMoney(t.chargebackAmount)} reversed` },
          { label: "Rejected", value: t.rejected.toLocaleString("en-US"), tone: t.rejected ? "warn" : undefined, note: `${formatMoney(t.rejectedAmount)} not earned` },
          { label: "Combined rate", value: t.conversions ? `${t.rate}%` : "—", note: `${bad} of ${t.conversions.toLocaleString("en-US")} conversions` },
          { label: "Affected payout value", value: formatMoney(t.lost), note: "Chargebacks + rejections" },
        ]}
      />
      <Surface className="p-5 sm:p-6">
        <h2 className="text-lg font-bold">Daily outcomes</h2>
        <p className="mb-5 mt-1 text-[13px] text-oz-muted">Conversion date · {range.from} to {range.to} IST
          {t.conversions > 0 && ` · Combined rate ${prevDelta > 0 ? "+" : ""}${prevDelta.toFixed(2)} percentage points vs previous ${days} days`}</p>
        <ChargebackTrend key={range.from + range.to} trend={byOffer.trend} />
      </Surface>

      {bad === 0 ? (
        <Surface className="p-8">
          <EmptyNote icon={Undo2} title={t.conversions ? "No chargebacks or rejections" : "No conversions in this period"} text="Select another period to compare activity." />
        </Surface>
      ) : (
        <>
          <Surface className="overflow-hidden">
            <div className="px-5 pt-5">
              <Label>Offers by affected payout value</Label>
            </div>
            <ul className="mt-3 divide-y divide-white/[0.06]">
              {byOffer.rows.map((r) => (
                <li key={r.key} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <div className="min-w-[120px] flex-1">
                    <p className="truncate text-[14px] font-medium text-white">{r.label}</p>
                    <p className="text-[12.5px] text-oz-muted">
                      {r.reversed} chargebacks · {r.rejected} rejected · {r.conversions} total
                    </p>
                  </div>
                  <span className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-white/[0.08] sm:block" aria-hidden="true">
                    <span className={cn("block h-full rounded-full", r.rate >= 30 ? "bg-[#FF8080]" : r.rate >= 15 ? "bg-[#F6C454]" : "bg-white/40")} style={{ width: `${Math.min(r.rate, 100)}%` }} />
                  </span>
                  <span className={cn("w-14 text-right text-[13.5px] font-semibold tabular-nums", r.rate >= 30 ? "text-[#FF8080]" : r.rate >= 15 ? "text-[#F6C454]" : "text-white")}>{r.rate}%</span>
                  <span className="text-right text-[13.5px] font-semibold tabular-nums text-white">{formatMoney(r.lost)}</span>
                </li>
              ))}
            </ul>
          </Surface>

          <ChargebackList key={range.from + range.to} rows={list} total={bad} />
          <p className="text-[13px] text-oz-muted">
            Chargebacks reverse previously approved conversions. Rejections are unpaid conversions.
            For a review, send the conversion ID to <Link href="/publisher/support" className="text-oz-brand-text underline">support</Link>.
          </p>
        </>
      )}
    </Screen>
  )
}
