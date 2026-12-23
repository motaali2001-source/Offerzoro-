import Link from "next/link"
import { networkShort } from "@/lib/networks/labels"
import { ArrowRight, ExternalLink, Gift } from "lucide-react"
import { getOfferAdmin } from "@/app/actions/offer-admin"
import { OfferMarginEditor, OfferStatusButton } from "@/components/admin/offer-controls"
import { OfferIcon } from "@/components/home/offer-icon"
import { PageHeader } from "@/components/layout/page-header"
import { EmptyState, HeroStat, HeroStats, Panel } from "@/components/shared/ui-kit"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"

const CONV: Record<string, { label: string; tone: string }> = {
  approved: { label: "Approved", tone: "bg-[#4BE3B0]/[0.12] text-[#4BE3B0]" },
  pending: { label: "Pending", tone: "bg-[#FFC857]/[0.12] text-[#FFC857]" },
  rejected: { label: "Rejected", tone: "bg-white/[0.04] text-[#A3A1B5]" },
  chargeback: { label: "Reversed", tone: "bg-[#FF8A80]/[0.12] text-[#FF8A80]" },
}

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" })
const pct = (a: number, b: number) => (b > 0 ? `${((a / b) * 100).toFixed(a / b >= 0.1 ? 1 : 2)}%` : "—")

export default async function OfferPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const data = await getOfferAdmin(/^\d+$/.test(id) ? Number(id) : NaN)
  if (!data) {
    return (
      <EmptyState
        icon={Gift}
        title="Offer not found"
        description="It may have been removed from AdBreak, or the link is wrong."
        action={
          <Button asChild>
            <Link href="/dashboard/offers">All offers</Link>
          </Button>
        }
      />
    )
  }
  const { offer: o, last30: m } = data
  const regions = new Intl.DisplayNames(["en"], { type: "region" })
  const countryNames = o.countries.length
    ? o.countries.slice(0, 12).map((c) => {
        try {
          return regions.of(c.toUpperCase()) ?? c
        } catch {
          return c
        }
      })
    : []

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        breadcrumbs={[{ label: "Offers", href: "/dashboard/offers" }, { label: o.name }]}
        title={
          <span className="flex items-center gap-3">
            <OfferIcon src={o.image} name={o.name} className="h-10 w-10 shrink-0 rounded-xl text-[15px]" />
            {o.name}
          </span>
        }
        description={`#${o.id} · ${o.category} · ${o.payoutType.toUpperCase()}${o.source ? ` · from ${networkShort(o.source)}` : ""} · ${o.status === "active" ? "Live" : "Paused"}`}
        actions={
          <>
            {o.previewUrl && (
              <Button asChild variant="outline">
                <a href={o.previewUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink /> Preview
                </a>
              </Button>
            )}
            <OfferStatusButton id={o.id} status={o.status} />
          </>
        }
      >
        <HeroStats>
          <HeroStat label={o.source && networkShort(o.source) !== "Direct" ? `${networkShort(o.source)} pays` : "Offer pays"} value={formatMoney(o.gross)} hint={`Publishers earn ${formatMoney(o.publisherNet)}`} />
          <HeroStat label="Revenue · 30 days" value={formatMoney(m.revenue)} hint={`Your margin ${formatMoney(m.margin)}`} tone="good" />
          <HeroStat
            label="Approved · 30 days"
            value={m.approved.toLocaleString("en-US")}
            hint={[m.pending ? `${m.pending} pending` : null, m.reversed ? `${m.reversed} reversed` : null].filter(Boolean).join(" · ") || `${data.lifetime.approved} all time`}
          />
          <HeroStat label="Clicks · 30 days" value={m.clicks.toLocaleString("en-US")} hint={`${pct(m.approved, m.clicks)} convert · EPC ${m.clicks ? formatMoney(m.revenue / m.clicks) : "—"}`} />
        </HeroStats>
      </PageHeader>

      <Panel title="Margin" description="What you keep on each conversion of this offer.">
        <OfferMarginEditor id={o.id} gross={o.gross} cutPercent={o.cutPercent} defaultCut={o.defaultCut} />
      </Panel>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <Panel title="Publishers on this offer · 30 days" bodyClassName="px-0 pb-1">
          {data.publishers.length === 0 ? (
            <p className="mx-5 mb-4 rounded-lg bg-white/[0.03] px-4 py-4 text-center text-[13px] text-[#A3A1B5]">No publisher sent traffic to it in the last 30 days.</p>
          ) : (
            <ul className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
              {data.publishers.map((p) => (
                <li key={p.affiliateId}>
                  <Link href={`/dashboard/affiliates/${p.affiliateId}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-white/[0.025]">
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-[#ECEBF5]">{p.name}</span>
                    <span className="text-[12px] text-[#A3A1B5]">
                      {p.clicks} clicks · {p.conversions} conv.
                    </span>
                    <span className="w-20 text-right text-[13.5px] font-semibold tabular-nums">{formatMoney(p.earnings)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Latest conversions"
          action={
            <Button asChild variant="outline" size="sm">
              <Link href={`/dashboard/conversions?offer=${o.id}`}>
                All <ArrowRight />
              </Link>
            </Button>
          }
          bodyClassName="px-0 pb-1"
        >
          {data.recent.length === 0 ? (
            <p className="mx-5 mb-4 rounded-lg bg-white/[0.03] px-4 py-4 text-center text-[13px] text-[#A3A1B5]">No conversions yet.</p>
          ) : (
            <ul className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
              {data.recent.map((c) => {
                const st = CONV[c.status] ?? CONV.pending
                return (
                  <li key={c.id}>
                    <Link href={`/dashboard/conversions?open=${c.id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-white/[0.025]">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-medium text-[#ECEBF5]">{c.publisher}</span>
                        <span className="block text-[12px] text-[#8A889C]">
                          #{c.id} · {day(c.createdAt)}
                        </span>
                      </span>
                      <span className={cn("rounded-full px-2 py-0.5 text-[11.5px] font-medium", st.tone)}>{st.label}</span>
                      <span className="w-20 text-right text-[13.5px] font-semibold tabular-nums">{formatMoney(c.revenue)}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Targeting">
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-[13.5px] sm:grid-cols-3">
          <div>
            <dt className="text-[12px] text-[#A3A1B5]">Countries</dt>
            <dd className="font-medium text-[#ECEBF5]">
              {countryNames.length ? `${countryNames.join(", ")}${o.countries.length > 12 ? ` +${o.countries.length - 12} more` : ""}` : "Worldwide"}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] text-[#A3A1B5]">Devices</dt>
            <dd className={cn("font-medium text-[#ECEBF5]", o.devices.length > 0 && "capitalize")}>{o.devices.length ? o.devices.join(", ") : "All devices"}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[12px] text-[#A3A1B5]">Offer link</dt>
            <dd className="truncate font-mono text-[12px] text-[#ECEBF5]" title={o.url}>
              {o.url}
            </dd>
          </div>
        </dl>
      </Panel>
    </div>
  )
}
