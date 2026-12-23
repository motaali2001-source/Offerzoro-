import Link from "next/link"
import { notFound } from "next/navigation"
import { AlertTriangle, ArrowRight, Coins, ExternalLink, MousePointerClick, Smartphone, Target, Users, Wallet, Zap } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { Panel, StatTile } from "@/components/shared/ui-kit"
import { LocalTime } from "@/components/shared/local-time"
import { OfferIcon } from "@/components/home/offer-icon"
import { Button } from "@/components/ui/button"
import { WallMiniChart } from "@/components/offerwall-admin/wall-chart"
import { WallSettingsForm } from "@/components/offerwall-admin/wall-settings-form"
import { UsersPanel } from "@/components/offerwall-admin/users-panel"
import { OfferControlPanel } from "@/components/offerwall-admin/offer-control-panel"
import { RewardPostbacksPanel } from "@/components/offerwall-admin/reward-postbacks-panel"
import {
  getOfferControl,
  getOfferwallDetail,
  getOfferwallUsers,
  getRewardPostbacks,
} from "@/app/actions/offerwall-console"
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "users", label: "Users" },
  { key: "offers", label: "Offers & boosts" },
  { key: "postbacks", label: "Reward postbacks" },
  { key: "settings", label: "Settings" },
] as const
type Tab = (typeof TABS)[number]["key"]

const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export default async function OfferwallDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ tab?: string }>
}) {
  const { id: raw } = await params
  const { tab: rawTab } = await searchParams
  const id = Number.parseInt(raw, 10)
  if (!Number.isFinite(id)) notFound()
  const tab: Tab = TABS.some((t) => t.key === rawTab) ? (rawTab as Tab) : "overview"

  const detail = await getOfferwallDetail(id)
  if (!detail) notFound()
  const { wall, totals: t } = detail

  const [users, control, postbacks] = await Promise.all([
    tab === "users" ? getOfferwallUsers({ wallId: id }) : null,
    tab === "offers" ? getOfferControl({ wallId: id }) : null,
    tab === "postbacks" ? getRewardPostbacks({ wallId: id }) : null,
  ])

  const cr = t.clicks30 ? (t.conversions30 / t.clicks30) * 100 : 0
  const epc = t.clicks30 ? t.payout30 / t.clicks30 : 0
  const maxCountry = Math.max(1, ...detail.countries.map((c) => c.clicks))
  const deviceTotal = detail.devices.reduce((s, d) => s + d.clicks, 0) || 1

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        breadcrumbs={[{ label: "Offerwalls", href: "/dashboard/offerwalls" }, { label: wall.name }]}
        title={wall.name}
        description={
          <>
            {wall.publisherName ?? "Unknown publisher"}
            {wall.publisherAffId ? ` · ${wall.publisherAffId}` : ""} · API key {wall.apiKeyHint} · created <LocalTime value={wall.createdAt} mode="date" />
          </>
        }
        actions={
          <>
            <Button asChild variant="white">
              <a href={wall.previewPath} target="_blank" rel="noopener noreferrer">
                <ExternalLink /> Preview wall
              </a>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/dashboard/affiliates/${wall.affiliateId}`}>Publisher</Link>
            </Button>
          </>
        }
      />

      <nav aria-label="Wall sections" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {TABS.map((x) => (
          <Link
            key={x.key}
            href={`/dashboard/offerwalls/${id}${x.key === "overview" ? "" : `?tab=${x.key}`}`}
            aria-current={tab === x.key ? "page" : undefined}
            className={cn(
              "pressable shrink-0 rounded-full px-4 py-2 text-[13.5px] font-semibold ring-1 ring-inset",
              tab === x.key ? "bg-[#8B6CFF] text-white ring-white/30" : "bg-[#0C0C12] text-[#ECEBF5] ring-white/10 hover:bg-white/[0.03]",
            )}
          >
            {x.label}
          </Link>
        ))}
      </nav>

      {tab === "overview" && (
        <>
          {(!wall.isActive || !wall.postbackUrl || detail.postbacks.failed7d > 0 || detail.boost) && (
            <div className="flex flex-wrap gap-2">
              {!wall.isActive && <Notice tone="muted">This wall is paused. Its users see no offers.</Notice>}
              {!wall.postbackUrl && (
                <Notice tone="warn" href={`/dashboard/offerwalls/${id}?tab=settings`}>
                  No reward postback URL, so users are never credited automatically.
                </Notice>
              )}
              {detail.postbacks.failed7d > 0 && (
                <Notice tone="bad" href={`/dashboard/offerwalls/${id}?tab=postbacks`}>
                  {detail.postbacks.failed7d} reward postback{detail.postbacks.failed7d === 1 ? "" : "s"} failed this week
                </Notice>
              )}
              {detail.boost && (
                <Notice tone="boost" href={`/dashboard/offerwalls/${id}?tab=offers`}>
                  {detail.boost.label || `${detail.boost.multiplier}x points`} running until <LocalTime value={detail.boost.endsAt} mode="short" />
                </Notice>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile icon={Wallet} label="Publisher earned, 30d" value={money(t.payout30)} hint={`${money(t.revenue30)} gross`} highlight />
            <StatTile icon={Target} tone="green" label="Conversions, 30d" value={t.conversions30.toLocaleString("en-US")} hint={`${cr.toFixed(1)}% of clicks · ${t.pending} pending`} />
            <StatTile icon={MousePointerClick} tone="sky" label="Clicks, 30d" value={t.clicks30.toLocaleString("en-US")} hint={`${money(epc)} per click`} />
            <StatTile icon={Users} tone="violet" label="Users, 30d" value={t.users30.toLocaleString("en-US")} hint={`${wall.impressions.toLocaleString("en-US")} wall opens all time`} />
          </div>

          <div className="grid gap-3 lg:grid-cols-3">
            <WallMiniChart id="wc-clicks" data={detail.daily} dataKey="clicks" title="Clicks per day" color="#0EA5E9" />
            <WallMiniChart id="wc-conv" data={detail.daily} dataKey="conversions" title="Conversions per day" color="#10B981" />
            <WallMiniChart id="wc-pts" data={detail.daily} dataKey="points" title={`${wall.currencyName} given per day`} color="#5B3DF5" />
          </div>

          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <Panel
              title="Top offers on this wall"
              description="Last 30 days, by conversions."
              action={
                <Link href={`/dashboard/offerwalls/${id}?tab=offers`} className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#B9A9FF]">
                  Manage <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            >
              {detail.topOffers.length === 0 ? (
                <p className="text-[13.5px] text-[#A3A1B5]">No clicks in the last 30 days.</p>
              ) : (
                <ul className="space-y-2.5">
                  {detail.topOffers.map((o) => (
                    <li key={o.id} className="flex items-center gap-3">
                      <OfferIcon src={o.image} name={o.name} className="h-10 w-10 shrink-0 rounded-xl" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-semibold text-[#ECEBF5]">{o.name}</p>
                        <p className="text-[12.5px] text-[#A3A1B5]">
                          {o.conversions} of {o.clicks} clicks · {o.clicks ? ((o.conversions / o.clicks) * 100).toFixed(1) : "0.0"}%
                        </p>
                      </div>
                      <p className="shrink-0 text-[14px] font-semibold tabular-nums text-[#ECEBF5]">{money(o.payout)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <div className="space-y-5">
              <Panel title="Where users are" description="Clicks by country, last 30 days.">
                {detail.countries.length === 0 ? (
                  <p className="text-[13.5px] text-[#A3A1B5]">No clicks yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {detail.countries.map((c) => (
                      <li key={c.country} className="text-[13px]">
                        <div className="flex justify-between gap-2">
                          <span className="font-semibold text-[#ECEBF5]">{c.country}</span>
                          <span className="tabular-nums text-[#A3A1B5]">
                            {c.clicks} clicks · {c.conversions} conv.
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#8B6CFF]/[0.12]">
                          <div className="h-full rounded-full bg-[#8B6CFF]" style={{ width: `${(c.clicks / maxCountry) * 100}%` }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
              <Panel title="Devices" icon={Smartphone}>
                {detail.devices.length === 0 ? (
                  <p className="text-[13.5px] text-[#A3A1B5]">No clicks yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {detail.devices.map((d) => (
                      <span key={d.device} className="rounded-full bg-white/[0.03] px-3 py-1.5 text-[13px] font-semibold capitalize text-[#ECEBF5]">
                        {d.device} · {Math.round((d.clicks / deviceTotal) * 100)}%
                      </span>
                    ))}
                  </div>
                )}
              </Panel>
              <Panel title="Rewards" icon={Coins}>
                <dl className="grid grid-cols-2 gap-3 text-[13px]">
                  <div>
                    <dt className="text-[#A3A1B5]">Users get</dt>
                    <dd className="font-semibold text-[#ECEBF5]">
                      {wall.userPayoutPercent}% · {wall.pointsPerDollar.toLocaleString("en-US")} {wall.currencyName}/$1
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#A3A1B5]">Given, 30 days</dt>
                    <dd className="font-semibold text-[#ECEBF5]">
                      {t.points30.toLocaleString("en-US")} {wall.currencyName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#A3A1B5]">Postbacks, 7 days</dt>
                    <dd className="font-semibold text-[#ECEBF5]">
                      {detail.postbacks.sent7d} sent · {detail.postbacks.failed7d} failed
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#A3A1B5]">All time</dt>
                    <dd className="font-semibold text-[#ECEBF5]">
                      {t.conversionsAll.toLocaleString("en-US")} conv. · {t.clicksAll.toLocaleString("en-US")} clicks
                    </dd>
                  </div>
                </dl>
              </Panel>
            </div>
          </div>
        </>
      )}

      {tab === "users" && users && <UsersPanel wallId={id} initial={users} />}
      {tab === "offers" && control && <OfferControlPanel wallId={id} walls={[]} initial={control} />}
      {tab === "postbacks" && postbacks && <RewardPostbacksPanel wallId={id} initial={postbacks} />}
      {tab === "settings" && <WallSettingsForm wall={wall} />}
    </div>
  )
}

function Notice({ tone, href, children }: { tone: "warn" | "bad" | "muted" | "boost"; href?: string; children: React.ReactNode }) {
  const cls =
    tone === "bad"
      ? "bg-[#FF8A80]/[0.12] text-[#FF8A80] ring-[#FF8A80]/30"
      : tone === "warn"
        ? "bg-[#FFC857]/[0.12] text-[#FFC857] ring-[#FFC857]/30"
        : tone === "boost"
          ? "bg-[#FFC857]/[0.12] text-[#FFC857] ring-[#FFC857]/30"
          : "bg-[#8B6CFF]/[0.12] text-[#CBC0FF] ring-white/10"
  const Icon = tone === "boost" ? Zap : AlertTriangle
  const inner = (
    <>
      <Icon className="h-4 w-4 shrink-0" />
      <span>{children}</span>
    </>
  )
  const base = `inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-semibold ring-1 ring-inset ${cls}`
  return href ? (
    <Link href={href} className={`pressable ${base}`}>
      {inner}
    </Link>
  ) : (
    <span className={base}>{inner}</span>
  )
}
