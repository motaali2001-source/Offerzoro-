import { formatMoney } from "@/lib/money"
import { getRequestSession } from "@/lib/session"
import { redirect } from "next/navigation"
import Link from "next/link"
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Gift,
  LayoutGrid,
  Link2,
  MousePointerClick,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
  Webhook,
} from "lucide-react"
import {
  getPublisherConversions,
  getPublisherProfile,
  getPublisherStats,
  getPublisherTopOffersWithImages,
} from "@/app/actions/publisher"
import { getOfferwalls } from "@/app/actions/offerwall"
import { Button } from "@/components/ui/button"
import { RegisterPublisher } from "@/components/publisher/register-publisher"
import { AccountStateCard } from "@/components/publisher/account-state"
import { LiveStatsUpdater } from "@/components/publisher/live-stats-updater"
import { DashboardMetrics } from "@/components/publisher/dashboard-metrics"
import { OfferIcon } from "@/components/home/offer-icon"
import { QuestRow, XpBar } from "@/components/fun/kit"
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
  approved: "bg-oz-good-soft text-oz-good",
  pending: "bg-oz-warn-soft text-oz-warn",
  rejected: "bg-oz-bad-soft text-oz-bad",
}

const AMOUNT_TEXT: Record<string, string> = {
  approved: "text-oz-ink",
  pending: "text-oz-muted",
  rejected: "text-oz-ghost line-through",
}

const QUICK_ACTIONS: { href: string; icon: typeof Link2; title: string; text: string }[] = [
  { href: "/publisher/offers", icon: Link2, title: "Get a tracking link", text: "Pick an offer and copy your link" },
  { href: "/publisher/offerwall", icon: LayoutGrid, title: "Offerwall settings", text: "Currency, colors and embed code" },
  { href: "/publisher/postbacks", icon: Webhook, title: "Postbacks", text: "Send conversions to your server" },
  { href: "/docs", icon: BookOpen, title: "Documentation", text: "Integration guides and macros" },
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

  const [stats, recent, topOffers, offerwalls] = await Promise.all([
    getPublisherStats(),
    getPublisherConversions(6),
    getPublisherTopOffersWithImages().catch(() => ({ personal: [], network: [] })),
    getOfferwalls().catch(() => []),
  ])

  // balance = approved money still available to withdraw (payout requests take it out);
  // pendingBalance = earnings still in review.
  const pendingBalance = parseFloat(profile.pendingBalance?.toString() || "0")
  const approvedBalance = parseFloat(profile.balance?.toString() || "0")
  const affiliateId = String(profile.visibleAffId || profile.id)
  const firstName = (profile.name || session.user.name || "there").split(" ")[0]

  const totalClicks = stats.totalClicks || 0
  const totalConversions = stats.totalConversions || 0
  const lifetime = stats.totalEarnings || 0
  const todayEarnings = stats.todayEarnings ?? 0
  const yesterdayEarnings = stats.yesterdayEarnings ?? 0
  const change = yesterdayEarnings > 0 ? ((todayEarnings - yesterdayEarnings) / yesterdayEarnings) * 100 : null
  const canWithdraw = approvedBalance >= PAYOUT_MINIMUM
  const offers = (topOffers.network.length ? topOffers.network : topOffers.personal).slice(0, 5)

  const quests = [
    {
      done: offerwalls.length > 0,
      title: "Create your offerwall",
      text: "Set your currency, exchange rate and colors",
      href: "/publisher/offerwall",
      cta: "Create",
    },
    {
      done: Boolean(profile.postbackUrl?.trim()) || offerwalls.some((w) => Boolean(w.postbackUrl?.trim())),
      title: "Add a postback URL",
      text: "So your server can credit users automatically",
      href: "/publisher/postbacks",
      cta: "Set up",
    },
    {
      done: totalClicks > 0,
      title: "Send your first click",
      text: "Share a tracking link or open your offerwall",
      href: "/publisher/offers",
      cta: "Get a link",
    },
    {
      done: totalConversions > 0,
      title: "Get your first conversion",
      text: "A user completes an offer and you earn",
      href: "/publisher/offers",
      cta: "Browse offers",
    },
    {
      done: Boolean(profile.payoutDetails?.trim()),
      title: "Add a payout method",
      text: "PayPal, wire transfer or crypto",
      href: "/publisher/payments",
      cta: "Add",
    },
  ]
  const questsDone = quests.filter((q) => q.done).length
  const allQuestsDone = questsDone === quests.length
  const nextQuest = quests.find((q) => !q.done)

  return (
    <div className="portal-enter space-y-6">
      <LiveStatsUpdater />

      <PageHero
        eyebrow={`Publisher ID ${affiliateId}`}
        title={`Welcome back, ${firstName}`}
        description="Here's how your traffic and earnings are doing. Numbers refresh automatically."
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/publisher/offers">
                <Gift /> Browse offers
              </Link>
            </Button>
            {canWithdraw ? (
              <Button asChild>
                <Link href="/publisher/payments">
                  <Wallet /> Request payout
                </Link>
              </Button>
            ) : (
              <Button asChild>
                <Link href="/publisher/offerwall">
                  <LayoutGrid /> Offerwall
                </Link>
              </Button>
            )}
          </>
        }
      >
        <HeroStats>
          <HeroStat
            label="Earned today"
            value={money(todayEarnings)}
            hint={
              change === null ? (
                "No earnings yesterday"
              ) : (
                <span className={cn("inline-flex items-center gap-1", change >= 0 ? "text-oz-good" : "text-oz-bad")}>
                  {change >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                  {change >= 0 ? "+" : ""}
                  {change.toFixed(1)}% vs yesterday
                </span>
              )
            }
          />
          <HeroStat label="Available balance" value={money(approvedBalance)} hint="Approved and ready to withdraw" />
          <HeroStat label="Pending" value={money(pendingBalance)} hint="Being reviewed" />
          <HeroStat label="Lifetime earnings" value={money(lifetime)} hint={`${totalConversions.toLocaleString("en-US")} conversions`} />
        </HeroStats>
      </PageHero>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section aria-label="Performance" className="min-w-0">
          <div className="mb-3 flex items-end justify-between">
            <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-oz-ink">Performance</h2>
            <Link href="/publisher/statistics" className="inline-flex items-center gap-1 text-[13.5px] font-medium text-oz-brand-ink hover:underline">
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

        <div className="space-y-6">
          <Panel title="Next payout" description={`Payouts unlock at ${money(PAYOUT_MINIMUM)} in approved earnings`}>
            <XpBar
              value={Math.min(approvedBalance, PAYOUT_MINIMUM)}
              max={PAYOUT_MINIMUM}
              label={canWithdraw ? "Ready to withdraw" : `${money(Math.max(0, PAYOUT_MINIMUM - approvedBalance))} to go`}
              right={`${money(Math.min(approvedBalance, PAYOUT_MINIMUM))} / ${money(PAYOUT_MINIMUM)}`}
            />
            <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-oz-soft px-3 py-2.5 text-[13px]">
              <span className="text-oz-muted">Payout method</span>
              {profile.payoutDetails?.trim() ? (
                <span className="font-medium capitalize text-oz-ink">{profile.payoutMethod || "Added"}</span>
              ) : (
                <Link href="/publisher/payments" className="font-medium text-oz-brand-ink hover:underline">
                  Add method
                </Link>
              )}
            </div>
          </Panel>

          {!allQuestsDone && (
            <Panel title="Get set up" description={`${questsDone} of ${quests.length} steps done`} bodyClassName="pt-2">
              <XpBar value={questsDone} max={quests.length} fill="mint" className="mb-1" />
              <div className="divide-y divide-oz-line-soft">
                {quests.map((q, i) => (
                  <QuestRow
                    key={q.title}
                    index={i + 1}
                    done={q.done}
                    title={q.title}
                    text={q.text}
                    action={
                      <Button asChild size="sm" variant={q === nextQuest ? "default" : "outline"}>
                        <Link href={q.href}>{q.cta}</Link>
                      </Button>
                    }
                  />
                ))}
              </div>
            </Panel>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel
          title="Latest conversions"
          description="The most recent offers your users completed"
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/publisher/conversions">
                View all <ArrowRight />
              </Link>
            </Button>
          }
          bodyClassName="px-0 pb-1"
        >
          {recent.length === 0 ? (
            <EmptyState
              icon={Target}
              title="No conversions yet"
              description="Share a tracking link or launch your offerwall, and conversions will appear here as they happen."
              action={
                <Button asChild size="sm">
                  <Link href="/publisher/offers">
                    <Gift /> Browse offers
                  </Link>
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-oz-line-soft border-t border-oz-line-soft">
              {recent.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-5 py-3">
                  <OfferIcon src={c.offerImage} name={c.offerName || "Offer"} className="h-9 w-9 shrink-0 rounded-lg text-[13px]" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium text-oz-ink">{c.offerName}</p>
                    <p className="mt-0.5 truncate text-[12.5px] text-oz-muted">
                      {timeAgo(c.createdAt)} · {c.country || "—"}
                    </p>
                  </div>
                  <span className={cn("rounded-full px-2 py-0.5 text-[11.5px] font-medium capitalize", STATUS_PILL[c.status || ""] || "bg-oz-soft-2 text-oz-muted")}>
                    {c.status}
                  </span>
                  <span className={cn("w-20 text-right text-[14px] font-semibold tabular-nums", AMOUNT_TEXT[c.status || ""] || "text-oz-ink")}>
                    {money(parseFloat(String(c.payout ?? 0)))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Shortcuts" bodyClassName="px-2 pb-2 pt-2">
          <ul>
            {QUICK_ACTIONS.map(({ href, icon: Icon, title, text }) => (
              <li key={href}>
                <Link href={href} className="group flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-oz-soft">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-oz-line bg-oz-surface text-oz-brand-text">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium text-oz-ink">{title}</span>
                    <span className="block truncate text-[12.5px] text-oz-muted">{text}</span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-oz-ghost transition-colors group-hover:text-oz-brand-text" />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      {offers.length > 0 && (
        <section aria-label="Popular offers">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-oz-ink">Popular right now</h2>
              <p className="text-[13px] text-oz-muted">Offers getting the most clicks across OfferZoro</p>
            </div>
            <Link href="/publisher/offers" className="inline-flex shrink-0 items-center gap-1 text-[13.5px] font-medium text-oz-brand-ink hover:underline">
              All offers <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-5 [&::-webkit-scrollbar]:hidden">
            {offers.map((o) => (
              <Link
                key={o.id}
                href={`/publisher/offers?q=${encodeURIComponent(o.name)}`}
                className="w-[46%] shrink-0 snap-start rounded-xl border border-oz-line bg-oz-surface p-3 transition-shadow hover:shadow-[0_12px_32px_-20px_rgba(15,18,34,0.35)] sm:w-auto"
              >
                <div className="relative aspect-[1/0.75] overflow-hidden rounded-lg bg-oz-soft-2">
                  <OfferIcon src={o.image} name={o.name} className="absolute inset-0 h-full w-full text-[24px]" />
                  <span className="absolute left-2 top-2 rounded-md bg-oz-surface/90 px-1.5 py-0.5 text-[10.5px] font-semibold uppercase text-oz-body">
                    {o.payoutType || "CPA"}
                  </span>
                </div>
                <p className="mt-2.5 truncate text-[13.5px] font-medium text-oz-ink">{o.name}</p>
                <div className="mt-1 flex items-center justify-between text-[12.5px]">
                  <span className="flex items-center gap-1 text-oz-muted">
                    <MousePointerClick className="h-3 w-3" /> {(o.totalClicks || 0).toLocaleString("en-US")}
                  </span>
                  <span className="font-semibold tabular-nums text-oz-ink">{money(Number(o.payoutAmount || 0))}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
