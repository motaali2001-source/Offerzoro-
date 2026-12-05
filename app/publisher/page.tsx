import { formatMoney } from "@/lib/money"
import { getRequestSession } from "@/lib/session"
import { redirect } from "next/navigation"
import Link from "next/link"
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Coins,
  Flame,
  Gift,
  LayoutGrid,
  Link2,
  MousePointerClick,
  PartyPopper,
  Rocket,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Wallet,
  Webhook,
} from "lucide-react"
import {
  getPublisherConversions,
  getPublisherPayouts,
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
import { Coin, CoinPill } from "@/components/fun/coin"
import { IconTile, Medal, QuestRow, XpBar, type Tone } from "@/components/fun/kit"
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
  approved: "bg-[#E3FBF1] text-[#067A55]",
  pending: "bg-[#FFF3C4] text-[#8A5A00]",
  rejected: "bg-[#FFE4EC] text-[#BE123C]",
}

const AMOUNT_TEXT: Record<string, string> = {
  approved: "text-[#0E9F72]",
  pending: "text-[#B7791F]",
  rejected: "text-[#1C1442]/35 line-through",
}

const QUICK_ACTIONS: { href: string; icon: typeof Link2; tone: Tone; title: string; text: string }[] = [
  { href: "/publisher/offers", icon: Link2, tone: "sun", title: "Get a link", text: "Copy a tracking link" },
  { href: "/publisher/offerwall", icon: LayoutGrid, tone: "candy", title: "Offerwall", text: "Your branded wall" },
  { href: "/publisher/postbacks", icon: Webhook, tone: "violet", title: "Postbacks", text: "Ping your server" },
  { href: "/docs", icon: BookOpen, tone: "sky", title: "Docs", text: "Guides and macros" },
]

type DailyPoint = { day: string; clicks: number; conversions: number; earnings: number }

/**
 * Consecutive active days (any click or conversion), counted back from today.
 * A streak stays alive until today is over, so an inactive today counts from
 * yesterday. Days are UTC, like the rest of the platform's numbers.
 */
function activityStreak(daily: DailyPoint[]) {
  const active = daily.map((d) => d.clicks > 0 || d.conversions > 0)
  const todayActive = active.length > 0 && active[active.length - 1]
  let i = active.length - 1
  if (!todayActive) i -= 1
  let streak = 0
  while (i >= 0 && active[i]) {
    streak += 1
    i -= 1
  }
  const lastWeek = daily.slice(-7).map((d, idx, arr) => ({
    day: d.day,
    active: d.clicks > 0 || d.conversions > 0,
    isToday: idx === arr.length - 1,
    label: new Date(`${d.day}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "narrow", timeZone: "UTC" }),
  }))
  // The query only covers 10 days, so a streak that fills the window may be longer.
  return { streak, todayActive, capped: streak > 0 && i < 0, lastWeek }
}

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

  const [stats, recent, topOffers, offerwalls, payouts] = await Promise.all([
    getPublisherStats(),
    getPublisherConversions(6),
    getPublisherTopOffersWithImages().catch(() => ({ personal: [], network: [] })),
    getOfferwalls().catch(() => []),
    getPublisherPayouts().catch(() => []),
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

  const { streak, todayActive, capped, lastWeek } = activityStreak(stats.metrics?.daily ?? [])
  const streakLabel = `${streak}${capped ? "+" : ""}`

  const quests = [
    {
      done: offerwalls.length > 0,
      title: "Create your offerwall",
      text: "A branded wall where your users earn rewards",
      href: "/publisher/offerwall",
      cta: "Create",
    },
    {
      done: Boolean(profile.postbackUrl?.trim()) || offerwalls.some((w) => Boolean(w.postbackUrl?.trim())),
      title: "Connect a postback",
      text: "Every conversion is sent to your server instantly",
      href: "/publisher/postbacks",
      cta: "Set up",
    },
    {
      done: totalClicks > 0,
      title: "Get your first click",
      text: "Share a tracking link or open your offerwall",
      href: "/publisher/offers",
      cta: "Get a link",
    },
    {
      done: totalConversions > 0,
      title: "Earn your first conversion",
      text: "Someone completes an offer and you get paid",
      href: "/publisher/offers",
      cta: "Find offers",
    },
    {
      done: Boolean(profile.payoutDetails?.trim()),
      title: "Add a payout method",
      text: "Tell us where to send your money",
      href: "/publisher/payments",
      cta: "Add",
    },
    {
      done: canWithdraw || payouts.length > 0,
      title: `Reach the $${PAYOUT_MINIMUM} payout`,
      text: `Payouts unlock at $${PAYOUT_MINIMUM} in approved earnings`,
      href: "/publisher/payments",
      cta: "Track",
    },
  ]
  const questsDone = quests.filter((q) => q.done).length
  const allQuestsDone = questsDone === quests.length
  const nextQuest = quests.find((q) => !q.done)

  const medals: { icon: typeof Trophy; tone: Tone; title: string; earned: boolean; got: string; need: string }[] = [
    { icon: MousePointerClick, tone: "sky", title: "First click", earned: totalClicks > 0, got: "Traffic is flowing", need: "Get 1 click" },
    { icon: Target, tone: "mint", title: "First conversion", earned: totalConversions > 0, got: "Offer completed", need: "Get 1 conversion" },
    { icon: LayoutGrid, tone: "candy", title: "Wall builder", earned: offerwalls.length > 0, got: "Offerwall created", need: "Create an offerwall" },
    { icon: Coins, tone: "coin", title: "$10 earned", earned: lifetime >= 10, got: "Lifetime earnings", need: "Earn $10 in total" },
    { icon: Trophy, tone: "sun", title: "$50 club", earned: lifetime >= 50, got: "Lifetime earnings", need: "Earn $50 in total" },
    { icon: Flame, tone: "candy", title: "Hot streak", earned: streak >= 3, got: "3 days in a row", need: "3 active days in a row" },
  ]
  const medalsEarned = medals.filter((m) => m.earned).length

  const heroLine = canWithdraw
    ? "You've unlocked a payout. Request it whenever you're ready."
    : approvedBalance > 0
      ? `Just ${money(PAYOUT_MINIMUM - approvedBalance)} more in approved earnings and you can cash out.`
      : nextQuest
        ? `Your next quest: ${nextQuest.title.toLowerCase()}. Numbers refresh automatically.`
        : "Here's how your traffic is earning. Numbers refresh automatically."

  const medalsPanel = (wide: boolean) => (
    <Panel
      title="Medals"
      description="Unlock them as your account grows"
      action={
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF3C4] px-3 py-1 text-[13px] font-extrabold text-[#7A4B00] shadow-[0_2px_0_#F5D98A]">
          <Trophy className="h-3.5 w-3.5" /> {medalsEarned}/{medals.length}
        </span>
      }
    >
      <div className={cn("grid grid-cols-3 gap-x-2 gap-y-5", wide && "sm:grid-cols-6")}>
        {medals.map((m) => (
          <Medal key={m.title} icon={m.icon} tone={m.tone} title={m.title} caption={m.earned ? m.got : m.need} earned={m.earned} />
        ))}
      </div>
    </Panel>
  )

  return (
    <div className="portal-enter space-y-5 sm:space-y-6">
      <LiveStatsUpdater />

      <PageHero
        eyebrow={`Publisher ID ${affiliateId}`}
        icon={Sparkles}
        title={`Welcome back, ${firstName}!`}
        description={heroLine}
        actions={
          <>
            <Button asChild>
              <Link href="/publisher/offers">
                <Gift /> Find offers
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/publisher/payments">
                <Wallet /> Payments
              </Link>
            </Button>
          </>
        }
      >
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-stretch">
          <div className="min-w-0 rounded-[24px] bg-white p-4 text-[#1C1442] shadow-[0_5px_0_rgba(58,32,181,0.45)] sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12px] font-extrabold uppercase tracking-[0.06em] text-[#1C1442]/50">Earned today</p>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-extrabold",
                  change === null ? "bg-[#F3EFFF] text-[#6B6589]" : change >= 0 ? "bg-[#E3FBF1] text-[#067A55]" : "bg-[#FFE4EC] text-[#BE123C]",
                )}
              >
                {change === null ? (
                  "Nothing yesterday to compare"
                ) : (
                  <>
                    <TrendingUp className={cn("h-3.5 w-3.5", change < 0 && "rotate-180")} />
                    {change >= 0 ? "+" : ""}
                    {change.toFixed(1)}% vs yesterday
                  </>
                )}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <Coin spin className="h-11 w-11 shrink-0 sm:h-12 sm:w-12" />
              <p className="truncate font-display text-[40px] font-semibold leading-none tabular-nums sm:text-[48px]">{money(todayEarnings)}</p>
            </div>
            <XpBar
              className="mt-5"
              value={Math.min(approvedBalance, PAYOUT_MINIMUM)}
              max={PAYOUT_MINIMUM}
              ticks={[10, 25]}
              label={canWithdraw ? "Payout unlocked!" : `Road to your $${PAYOUT_MINIMUM} payout`}
              right={`${money(Math.min(approvedBalance, PAYOUT_MINIMUM))} / ${money(PAYOUT_MINIMUM)}`}
            />
            {canWithdraw ? (
              <Button asChild variant="coin" size="sm" className="mt-4">
                <Link href="/publisher/payments">
                  <Wallet /> Request payout
                </Link>
              </Button>
            ) : (
              <p className="mt-2 text-[12.5px] font-semibold text-[#6B6589]">Approved earnings fill the bar. Paid on NET 45.</p>
            )}
          </div>
          <HeroStats className="lg:grid-cols-2">
            <HeroStat label="Available" value={money(approvedBalance)} hint="Ready to withdraw" />
            <HeroStat label="Pending" value={money(pendingBalance)} hint="Being reviewed" />
            <HeroStat label="Lifetime" value={money(lifetime)} hint="Earned all time" />
            <HeroStat label="Conversions" value={totalConversions.toLocaleString("en-US")} hint={`${totalClicks.toLocaleString("en-US")} clicks`} />
          </HeroStats>
        </div>
      </PageHero>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-6">
        {allQuestsDone ? (
          medalsPanel(true)
        ) : (
          <Panel title="Quick-start quests" description="Finish these to set up your account and start earning" icon={Rocket}>
            <XpBar
              value={questsDone}
              max={quests.length}
              label={`${questsDone} of ${quests.length} done`}
              right={`${Math.round((questsDone / quests.length) * 100)}%`}
              fill="mint"
            />
            <div className="mt-4 space-y-2.5">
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

        <div className="space-y-5 lg:space-y-6">
          <section
            aria-label="Activity streak"
            className="relative overflow-hidden rounded-[26px] border-2 border-[#FFE1C4] bg-[linear-gradient(160deg,#FFF6EA_0%,#FFFFFF_65%)] p-5 shadow-[0_4px_0_#FFE1C4] sm:p-6"
          >
            <div className="flex items-center gap-4">
              <span className="sun-gradient flex h-16 w-16 shrink-0 items-center justify-center rounded-[22px] text-white shadow-[0_4px_0_#C2510F,inset_0_2px_0_rgba(255,255,255,0.35)]">
                <Flame className={cn("h-8 w-8", streak > 0 && "fun-wiggle")} />
              </span>
              <div className="min-w-0">
                <p className="text-[12px] font-extrabold uppercase tracking-[0.06em] text-[#B44A0B]/80">Activity streak</p>
                <p className="font-display text-[32px] font-semibold leading-none tabular-nums text-[#1C1442]">
                  {streakLabel} <span className="text-[17px]">{streak === 1 ? "day" : "days"}</span>
                </p>
                <p className="mt-1 text-[13px] font-bold text-[#6B6589]">
                  {streak === 0
                    ? "Get a click today to start a streak"
                    : todayActive
                      ? "Active today. Keep it going!"
                      : "Get a click today to keep it alive"}
                </p>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-7 gap-1.5">
              {lastWeek.map((d) => (
                <div key={d.day} className="flex flex-col items-center gap-1.5">
                  <span
                    className={cn(
                      "flex h-9 w-full max-w-[40px] items-center justify-center rounded-xl",
                      d.active ? "sun-gradient text-white shadow-[0_3px_0_#C2510F]" : "bg-[#F3EFFF] text-[#1C1442]/20",
                      d.isToday && !d.active && "border-2 border-dashed border-[#FFB067] bg-white",
                    )}
                  >
                    {d.active ? <Flame className="h-4 w-4" /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
                  </span>
                  <span className={cn("text-[11px] font-extrabold", d.isToday ? "text-[#B44A0B]" : "text-[#1C1442]/40")}>
                    {d.isToday ? "Today" : d.label}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {allQuestsDone ? (
            <div className="flex items-center gap-3 rounded-[26px] border-2 border-[#C9F2E1] bg-[#F1FCF7] p-4 shadow-[0_4px_0_#C9F2E1] sm:p-5">
              <IconTile icon={PartyPopper} tone="mint" />
              <div className="min-w-0">
                <p className="font-display text-[17px] font-semibold text-[#067A55]">All quick-start quests done</p>
                <p className="text-[13px] font-semibold text-[#6B6589]">Your account is fully set up. Now grow that streak.</p>
              </div>
            </div>
          ) : (
            medalsPanel(false)
          )}
        </div>
      </div>

      <section aria-label="Performance">
        <div className="mb-3 flex items-end justify-between px-1">
          <h2 className="font-display text-[21px] font-semibold text-[#1C1442]">Performance</h2>
          <Link href="/publisher/statistics" className="inline-flex items-center gap-1 text-[13.5px] font-extrabold text-[#5537EE] hover:text-[#4527D6]">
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
          description="The most recent offers your users completed"
          action={
            <Button asChild variant="secondary" size="sm">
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
              description="Share a tracking link or launch your offerwall, and conversions will pop up here as they happen."
              action={
                <Button asChild size="sm">
                  <Link href="/publisher/offers">
                    <Gift /> Browse offers
                  </Link>
                </Button>
              }
            />
          ) : (
            <ul className="space-y-1">
              {recent.map((c) => (
                <li key={c.id} className="flex items-center gap-3 rounded-2xl px-2.5 py-2.5 transition-colors hover:bg-[#F8F5FF]">
                  <OfferIcon src={c.offerImage} name={c.offerName || "Offer"} className="h-11 w-11 shrink-0 rounded-[14px] text-[15px]" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-extrabold text-[#1C1442]">{c.offerName}</p>
                    <p className="mt-0.5 truncate text-[12.5px] font-semibold text-[#6B6589]">
                      {timeAgo(c.createdAt)} · {c.country || "—"}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className={cn("font-display text-[16px] font-semibold tabular-nums", AMOUNT_TEXT[c.status || ""] || "text-[#1C1442]")}>
                      +{money(parseFloat(String(c.payout ?? 0)))}
                    </span>
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-extrabold capitalize", STATUS_PILL[c.status || ""] || "bg-[#F3EFFF] text-[#1C1442]/60")}>
                      {c.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Shortcuts" description="Jump straight to the tools you use most">
          <div className="grid grid-cols-2 gap-2.5">
            {QUICK_ACTIONS.map(({ href, icon, tone, title, text }) => (
              <Link
                key={href}
                href={href}
                className="group flex min-w-0 flex-col gap-3 rounded-[20px] border-2 border-[#EEE9FD] bg-white p-3.5 shadow-[0_3px_0_#EEE9FD] transition-transform hover:-translate-y-0.5 hover:border-[#DCD2FD] active:translate-y-0"
              >
                <IconTile icon={icon} tone={tone} size="sm" />
                <span className="min-w-0">
                  <span className="flex items-center gap-1 text-[14px] font-extrabold text-[#1C1442]">
                    <span className="truncate">{title}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#1C1442]/30 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#5537EE]" />
                  </span>
                  <span className="block truncate text-[12.5px] font-semibold text-[#6B6589]">{text}</span>
                </span>
              </Link>
            ))}
          </div>
        </Panel>
      </div>

      {offers.length > 0 && (
        <section aria-label="Popular offers">
          <div className="mb-3 flex items-end justify-between gap-3 px-1">
            <div>
              <h2 className="font-display text-[21px] font-semibold text-[#1C1442]">Popular right now</h2>
              <p className="text-[13px] font-semibold text-[#6B6589]">Offers getting the most clicks across OfferZoro</p>
            </div>
            <Link href="/publisher/offers" className="inline-flex shrink-0 items-center gap-1 text-[13.5px] font-extrabold text-[#5537EE] hover:text-[#4527D6]">
              All offers <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="-mx-3.5 flex snap-x gap-3 overflow-x-auto px-3.5 pb-3 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-5 [&::-webkit-scrollbar]:hidden">
            {offers.map((o) => (
              <Link
                key={o.id}
                href={`/publisher/offers?q=${encodeURIComponent(o.name)}`}
                className="w-[46%] shrink-0 snap-start rounded-[24px] border-2 border-[#EEE9FD] bg-white p-3 shadow-[0_4px_0_#EEE9FD] transition-transform hover:-translate-y-1 hover:border-[#DCD2FD] sm:w-auto"
              >
                <div className="relative aspect-[1/0.8] overflow-hidden rounded-[18px] bg-[#F5F2FF]">
                  <OfferIcon src={o.image} name={o.name} className="absolute inset-0 h-full w-full text-[28px]" />
                  <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#5537EE] shadow-[0_2px_0_rgba(28,20,66,0.12)]">
                    {o.payoutType || "CPA"}
                  </span>
                </div>
                <p className="mt-2.5 truncate text-[13.5px] font-extrabold text-[#1C1442]">{o.name}</p>
                <p className="mt-0.5 flex items-center gap-1 text-[12px] font-semibold text-[#6B6589]">
                  <MousePointerClick className="h-3 w-3" /> {(o.totalClicks || 0).toLocaleString("en-US")} clicks
                </p>
                <CoinPill amount={money(Number(o.payoutAmount || 0))} className="mt-2.5" />
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
