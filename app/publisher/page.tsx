import { formatMoney } from "@/lib/money"
import { getRequestSession } from '@/lib/session'
import { redirect } from "next/navigation"
import Link from "next/link"
import { headers } from "next/headers"
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  DollarSign,
  Gift,
  LayoutGrid,
  Link2,
  MousePointerClick,
  Target,
  TrendingUp,
  Wallet,
  Webhook,
} from "lucide-react"
import { auth } from "@/lib/auth"
import {
  getPublisherConversions,
  getPublisherProfile,
  getPublisherStats,
  getPublisherTopOffersWithImages,
} from "@/app/actions/publisher"
import { Button } from "@/components/ui/button"
import { RegisterPublisher } from "@/components/publisher/register-publisher"
import { AccountStateCard } from "@/components/publisher/account-state"
import { LiveStatsUpdater } from "@/components/publisher/live-stats-updater"
import { DashboardMetrics } from "@/components/publisher/dashboard-metrics"
import { OfferIcon } from "@/components/home/offer-icon"
import { EmptyState, HeroStat, HeroStats, PageHero, Panel } from "@/components/shared/ui-kit"
import { cn } from "@/lib/utils"

const PAYOUT_MINIMUM = 50

const money = (n: number) => formatMoney(n)

function timeAgo(date: Date | string | null) {
  if (!date) return ""
  const diff = Math.max(0, Date.now() - new Date(date).getTime())
  const m = Math.floor(diff / 60000)
  if (m < 1) return "just now"
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  if (d < 30) return `${d}d ago`
  return new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

const STATUS_PILL: Record<string, string> = {
  approved: "bg-emerald-50 text-emerald-700",
  pending: "bg-amber-50 text-amber-700",
  rejected: "bg-rose-50 text-rose-700",
}

const QUICK_ACTIONS = [
  { href: "/publisher/offers", icon: Link2, title: "Get a tracking link", text: "Pick an offer and copy your link" },
  { href: "/publisher/offerwall", icon: LayoutGrid, title: "Launch your offerwall", text: "A branded wall for your users" },
  { href: "/publisher/postbacks", icon: Webhook, title: "Set up postbacks", text: "Send conversions to your server" },
  { href: "/docs", icon: BookOpen, title: "Read the docs", text: "Integration guides and macros" },
]

export default async function PublisherPage() {
  const [session, profile] = await Promise.all([getRequestSession(), getPublisherProfile().catch(() => null)])
  if (!session?.user) redirect("/sign-in")

  if (!profile) {
    return <RegisterPublisher userEmail={session.user.email} userName={session.user.name} />
  }

  if (profile.status === "pending") {
    return (
      <AccountStateCard
        state="pending"
        title="Your application is under review"
        action={
          <Button asChild variant="outline">
            <Link href="/">Back to home</Link>
          </Button>
        }
      >
        Thanks for applying. Our team is reviewing your account, and you&apos;ll get full access as soon as it&apos;s
        approved.
      </AccountStateCard>
    )
  }

  if (profile.status === "rejected" || profile.status === "suspended") {
    const suspended = profile.status === "suspended"
    return (
      <AccountStateCard
        state={suspended ? "suspended" : "rejected"}
        title={suspended ? "Your account is suspended" : "Your application wasn't approved"}
        action={
          <>
            <Button asChild>
              <a href="mailto:support@offerzoro.com">Contact support</a>
            </Button>
            <Button asChild variant="outline">
              <Link href="/">Back to home</Link>
            </Button>
          </>
        }
      >
        {suspended
          ? "Offers and payouts are paused for now. Contact support@offerzoro.com and we'll help you sort it out."
          : "Unfortunately your application wasn't approved this time. Contact support if you'd like more details."}
      </AccountStateCard>
    )
  }

  const [stats, recent, topOffers] = await Promise.all([
    getPublisherStats(),
    getPublisherConversions(6),
    getPublisherTopOffersWithImages().catch(() => ({ personal: [], network: [] })),
  ])

  // balance = approved money still available to withdraw (payout requests take it out);
  // pendingBalance = earnings still in review.
  const pendingBalance = parseFloat(profile.pendingBalance?.toString() || "0")
  const approvedBalance = parseFloat(profile.balance?.toString() || "0")
  const affiliateId = String(profile.id)
  const firstName = (profile.name || session.user.name || "there").split(" ")[0]

  const todayEarnings = stats.todayEarnings ?? 0
  const yesterdayEarnings = stats.yesterdayEarnings ?? 0
  const change = yesterdayEarnings > 0 ? ((todayEarnings - yesterdayEarnings) / yesterdayEarnings) * 100 : null
  const progress = Math.max(3, Math.min(100, (approvedBalance / PAYOUT_MINIMUM) * 100))
  const canWithdraw = approvedBalance >= PAYOUT_MINIMUM
  const offers = (topOffers.network.length ? topOffers.network : topOffers.personal).slice(0, 5)

  return (
    <div className="portal-enter space-y-5 sm:space-y-6">
      <LiveStatsUpdater />

      <PageHero
        eyebrow={`Publisher ID ${affiliateId}`}
        icon={Activity}
        title={`Welcome back, ${firstName}`}
        description="Here's how your traffic is earning. Numbers refresh automatically."
        actions={
          <>
            <Button asChild>
              <Link href="/publisher/offers">
                <Gift /> Find offers
              </Link>
            </Button>
            <Button asChild variant="glass">
              <Link href="/publisher/payments">
                <Wallet /> Payments
              </Link>
            </Button>
          </>
        }
      >
        <div className="grid gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.65fr)] lg:items-end">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-white/55">Earned today</p>
            <p className="mt-1 text-[46px] font-semibold leading-none tracking-[-0.05em] tabular-nums sm:text-[58px]">
              {money(todayEarnings)}
            </p>
            <span
              className={cn(
                "mt-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12.5px] font-semibold",
                change === null ? "bg-white/10 text-white/60" : change >= 0 ? "bg-emerald-400/15 text-emerald-300" : "bg-rose-400/15 text-rose-300",
              )}
            >
              {change === null ? (
                "No earnings yesterday to compare"
              ) : (
                <>
                  <TrendingUp className={cn("h-3.5 w-3.5", change < 0 && "rotate-180")} />
                  {change >= 0 ? "+" : ""}
                  {change.toFixed(1)}% vs yesterday
                </>
              )}
            </span>
          </div>
          <HeroStats>
            <HeroStat label="Available" value={money(approvedBalance)} hint="Ready to withdraw" />
            <HeroStat label="Pending" value={money(pendingBalance)} hint="Being reviewed" />
            <HeroStat label="Lifetime" value={money(stats.totalEarnings || 0)} hint="All approved" />
            <HeroStat label="Conversions" value={(stats.totalConversions || 0).toLocaleString("en-US")} hint={`${(stats.totalClicks || 0).toLocaleString("en-US")} clicks`} />
          </HeroStats>
        </div>
      </PageHero>

      <section aria-label="Performance">
        <div className="mb-3 flex items-end justify-between px-1">
          <h2 className="text-[19px] font-semibold tracking-[-0.025em]">Performance</h2>
          <Link href="/publisher/statistics" className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-[#5B4BF0] hover:text-[#4A3BC9]">
            Full statistics <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <DashboardMetrics
          initialStats={{
            totalClicks: stats.totalClicks,
            totalConversions: stats.totalConversions,
            totalEarnings: stats.totalEarnings,
            metrics: stats.metrics,
          }}
        />
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-6">
        <Panel
          title="Latest conversions"
          description="The most recent actions your traffic completed"
          action={
            <Button asChild variant="ghost" size="sm">
              <Link href="/publisher/conversions">
                View all <ArrowRight />
              </Link>
            </Button>
          }
          bodyClassName="px-2.5 sm:px-3"
        >
          {recent.length === 0 ? (
            <EmptyState
              icon={Target}
              title="No conversions yet"
              description="Share a tracking link or launch your offerwall, and conversions will show up here as they happen."
              action={
                <Button asChild size="sm">
                  <Link href="/publisher/offers">Browse offers</Link>
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-[#0B0A1F]/[0.05]">
              {recent.map((c) => (
                <li key={c.id} className="flex items-center gap-3 rounded-2xl px-2.5 py-3 transition-colors hover:bg-[#F7F6FC]">
                  <OfferIcon src={c.offerImage} name={c.offerName || "Offer"} className="h-11 w-11 shrink-0 rounded-[14px] text-[15px]" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-semibold tracking-[-0.01em]">{c.offerName}</p>
                    <p className="mt-0.5 truncate text-[12.5px] text-[#6B6A80]">
                      {timeAgo(c.createdAt)} · {c.country || "—"}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-[15px] font-semibold tabular-nums">{money(parseFloat(String(c.payout ?? 0)))}</span>
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize", STATUS_PILL[c.status || ""] || "bg-[#0B0A1F]/[0.06] text-[#0B0A1F]/60")}>
                      {c.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-5 lg:space-y-6">
          <Panel title="Next payout" icon={DollarSign} description="Paid out on NET 45 once you pass the minimum">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[12.5px] font-medium text-[#6B6A80]">Available to withdraw</p>
                <p className="mt-1 text-[30px] font-semibold leading-none tracking-[-0.04em] tabular-nums">{money(approvedBalance)}</p>
              </div>
              <span
                className={cn(
                  "rounded-full px-2.5 py-1 text-[12px] font-semibold",
                  canWithdraw ? "bg-emerald-50 text-emerald-700" : "bg-[#F4F2FF] text-[#5B4BF0]",
                )}
              >
                {canWithdraw ? "Ready" : `${money(PAYOUT_MINIMUM - approvedBalance)} to go`}
              </span>
            </div>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[#0B0A1F]/[0.06]">
              <div className="h-full rounded-full bg-gradient-to-r from-[#8B7CFF] to-[#5B4BF0]" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-2 text-[12.5px] text-[#6B6A80]">
              {canWithdraw ? "You've passed the $50 minimum." : "Payouts unlock at $50 in approved earnings."}
            </p>
            <Button asChild variant={canWithdraw ? "default" : "outline"} className="mt-4 w-full">
              <Link href="/publisher/payments">
                {canWithdraw ? "Request payout" : "Open payments"} <ArrowUpRight />
              </Link>
            </Button>
          </Panel>

          <Panel title="Quick actions">
            <div className="grid gap-2">
              {QUICK_ACTIONS.map(({ href, icon: Icon, title, text }) => (
                <Link
                  key={href}
                  href={href}
                  className="pressable group flex items-center gap-3 rounded-2xl p-2.5 ring-1 ring-inset ring-[#0B0A1F]/[0.06] hover:bg-[#F7F6FC]"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B0A1F] text-[#C9C2FF]">
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold">{title}</span>
                    <span className="block truncate text-[12.5px] text-[#6B6A80]">{text}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#0B0A1F]/30 transition-transform group-hover:translate-x-0.5 group-hover:text-[#5B4BF0]" />
                </Link>
              ))}
            </div>
          </Panel>
        </div>
      </div>

      {offers.length > 0 && (
        <section aria-label="Popular offers">
          <div className="mb-3 flex items-end justify-between px-1">
            <div>
              <h2 className="text-[19px] font-semibold tracking-[-0.025em]">Popular right now</h2>
              <p className="text-[13px] text-[#6B6A80]">Offers getting the most clicks across OfferZoro</p>
            </div>
            <Link href="/publisher/offers" className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-[#5B4BF0] hover:text-[#4A3BC9]">
              All offers <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="-mx-3.5 flex snap-x gap-3 overflow-x-auto px-3.5 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-5 [&::-webkit-scrollbar]:hidden">
            {offers.map((o) => (
              <Link
                key={o.id}
                href={`/publisher/offers?q=${encodeURIComponent(o.name)}`}
                className="pressable w-[46%] shrink-0 snap-start rounded-[22px] bg-white p-3 ring-1 ring-[#0B0A1F]/[0.06] shadow-[0_14px_34px_-30px_rgba(11,10,31,0.35)] hover:ring-[#6C5CFF]/30 sm:w-auto"
              >
                <div className="relative aspect-[1/0.8] overflow-hidden rounded-[16px] bg-[#F2F1F8]">
                  <OfferIcon src={o.image} name={o.name} className="absolute inset-0 h-full w-full text-[28px]" />
                  <span className="absolute left-2 top-2 rounded-full bg-[#0B0A1F]/70 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                    {o.payoutType || "CPA"}
                  </span>
                </div>
                <p className="mt-2.5 truncate text-[13.5px] font-semibold">{o.name}</p>
                <p className="mt-0.5 flex items-center gap-1 text-[12.5px] text-[#6B6A80]">
                  <MousePointerClick className="h-3 w-3" /> {(o.totalClicks || 0).toLocaleString("en-US")} clicks
                </p>
                <p className="mt-2 text-[15px] font-semibold tabular-nums text-[#5B4BF0]">{money(Number(o.payoutAmount || 0))}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
