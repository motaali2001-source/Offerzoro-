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

const BY_LABEL = { network: "Advertiser", admin: "OfferZoro", rule: "Automatic check" } as const

export default async function PublisherReversalsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const profile = await getPublisherProfile()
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
              className={cn("rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors", r.days === days ? "bg-white text-[#15181E]" : "text-white/60 hover:text-white")}
            >
              {r.label}
            </Link>
          ))}
        </nav>
        <Link href="/publisher/quality" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#B5ABFF] hover:text-white">
          <ShieldCheck className="h-4 w-4" /> How to keep conversions approved
        </Link>
      </div>

      <MetricStrip
        items={[
          { label: "Reversal rate", value: `${t.rate}%`, tone: t.rate >= 30 ? "bad" : t.rate >= 15 ? "warn" : t.rate > 0 ? undefined : "good", note: prevDelta === 0 ? "Same as before" : `${prevDelta > 0 ? "+" : ""}${prevDelta.toFixed(1)} pts vs previous ${days} days` },
          { label: "Taken back", value: formatMoney(t.lost), tone: t.lost > 0 ? "bad" : undefined, note: `${bad} conversion${bad === 1 ? "" : "s"}` },
          { label: "Reversed after approval", value: t.reversed.toLocaleString("en-US"), note: "Removed from your balance" },
          { label: "Rejected while pending", value: t.rejected.toLocaleString("en-US"), note: `of ${t.conversions.toLocaleString("en-US")} conversions` },
        ]}
      />

      {bad === 0 ? (
        <Surface className="p-8">
          <EmptyNote icon={Undo2} title="Nothing reversed in this period" text="Every conversion you sent stayed approved or is still pending. Keep it that way: real users, honest promotion." />
        </Surface>
      ) : (
        <>
          <Surface className="overflow-hidden">
            <div className="px-5 pt-5">
              <Label>Offers with reversals</Label>
            </div>
            <ul className="mt-3 divide-y divide-white/[0.06]">
              {byOffer.rows.map((r) => (
                <li key={r.key} className="flex items-center gap-4 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium text-white">{r.label}</p>
                    <p className="text-[12.5px] text-white/45">
                      {r.reversed + r.rejected} of {r.conversions} reversed or rejected
                    </p>
                  </div>
                  <span className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-white/[0.08] sm:block" aria-hidden="true">
                    <span className={cn("block h-full rounded-full", r.rate >= 30 ? "bg-[#EF7E7E]" : r.rate >= 15 ? "bg-[#E6B25E]" : "bg-white/40")} style={{ width: `${Math.min(r.rate, 100)}%` }} />
                  </span>
                  <span className={cn("w-14 text-right text-[13.5px] font-semibold tabular-nums", r.rate >= 30 ? "text-[#EF7E7E]" : r.rate >= 15 ? "text-[#E6B25E]" : "text-white")}>{r.rate}%</span>
                  <span className="w-20 text-right text-[13.5px] font-semibold tabular-nums text-white">{formatMoney(r.lost)}</span>
                </li>
              ))}
            </ul>
          </Surface>

          <Surface className="overflow-hidden">
            <div className="flex items-center justify-between px-5 pt-5">
              <Label>Every reversal</Label>
              <span className="text-[12.5px] text-white/40">{list.length >= 200 ? "Latest 200" : `${list.length} in total`}</span>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[720px] text-[13.5px]">
                <thead>
                  <tr className="border-b border-white/[0.06] text-left text-[12px] text-white/45">
                    <th className="px-5 py-2.5 font-medium">Date</th>
                    <th className="px-3 py-2.5 font-medium">Offer</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-3 py-2.5 font-medium">Reason</th>
                    <th className="px-3 py-2.5 font-medium">Sub ID</th>
                    <th className="px-5 py-2.5 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id} className="border-b border-white/[0.05] last:border-0">
                      <td className="whitespace-nowrap px-5 py-3 text-white/55">{new Date(r.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</td>
                      <td className="max-w-[220px] truncate px-3 py-3 text-white">{r.offer}</td>
                      <td className="px-3 py-3">
                        <span className={cn("rounded-full px-2 py-0.5 text-[11.5px] font-semibold", r.status === "chargeback" ? "bg-[#EF7E7E]/12 text-[#FF9C9C]" : "bg-white/[0.07] text-white/70")}>
                          {r.status === "chargeback" ? "Reversed" : "Rejected"}
                        </span>
                      </td>
                      <td className="max-w-[300px] px-3 py-3">
                        <span className="line-clamp-2 text-white/80">{r.reason}</span>
                        <span className="text-[11.5px] text-white/40">by {BY_LABEL[r.by]}</span>
                      </td>
                      <td className="max-w-[140px] truncate px-3 py-3 font-mono text-[12px] text-white/50">{r.subId ?? "—"}</td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums text-white">−{formatMoney(r.payout)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Surface>

          <p className="text-[12.5px] leading-relaxed text-white/45">
            Advertisers reverse conversions they find invalid: bots, incentivised or misleading promotion, or users who didn&apos;t really complete the offer. Think one is
            wrong? Ask us in Support with the date and offer.
          </p>
        </>
      )}
    </Screen>
  )
}
