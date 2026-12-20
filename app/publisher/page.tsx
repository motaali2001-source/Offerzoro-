import { formatMoney } from "@/lib/money"
import { getRequestSession } from "@/lib/session"
import { redirect } from "next/navigation"
import Link from "next/link"
import { OfferZoroLogo } from "@/components/shared/offerzoro-logo"
import { ArrowRight, BarChart3, Check, Gift, MousePointerClick, Target, Wallet, Megaphone } from "lucide-react"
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
import { PerformanceCard, TodayCard } from "@/components/publisher/home-insights"
import { EarningsCalendar, GoalCard } from "@/components/publisher/goal-card"
import { goalOverview } from "@/lib/panel/goals"
import { EmptyNote, Label, MoreLink, Ring, Screen, ScreenHeader, StatusChip, Surface, SurfaceHead } from "@/components/publisher/studio"
import { OfferIcon } from "@/components/home/offer-icon"
import { cn } from "@/lib/utils"
import { CountUp, MetalLight } from "@/components/publisher/motion"
import { loadPublisherWallet } from "@/lib/payouts/publisher"
import { formatRunDate } from "@/lib/payouts/config"
import { liveAnnouncements } from "@/lib/ops/announcements"
import { getChristmasWalls } from "@/app/actions/christmas-boost"
import { ChristmasBoostCard } from "@/components/publisher/christmas-boost"
import { getLevelsConfig, levelStatus } from "@/lib/programs/levels"
import { findReferrer, getReferralConfig, REF_COOKIE, referralCode, referralSnapshot } from "@/lib/programs/referrals"
import { isCountryCode } from "@/lib/countries"
import { cookies, headers } from "next/headers"
import { qualityReport } from "@/lib/programs/quality"
import { siteUrl } from "@/lib/panel/current"
import { ProgramCards } from "@/components/publisher/program-cards"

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

const AMOUNT_TEXT: Record<string, string> = {
  approved: "text-oz-ink",
  pending: "text-oz-muted",
  rejected: "text-oz-faint line-through",
}

export default async function PublisherPage() {
  const [session, profile] = await Promise.all([getRequestSession(), getPublisherProfile().catch(() => null)])
  if (!session?.user) redirect("/sign-in")

  if (!profile) {
    const [hdrs, jar, levels, referral] = await Promise.all([headers(), cookies(), getLevelsConfig().catch(() => null), getReferralConfig().catch(() => null)])
    const geo = (hdrs.get("x-vercel-ip-country") || hdrs.get("cf-ipcountry") || "").toUpperCase()
    const code = jar.get(REF_COOKIE)?.value
    const inviter = code ? await findReferrer(code).catch(() => null) : null
    const topBonus = levels?.enabled ? Math.max(0, ...levels.levels.map((l) => l.bonus)) : 0
    return (
      <RegisterPublisher
        userEmail={session.user.email}
        userName={session.user.name}
        defaultCountry={isCountryCode(geo) ? geo : ""}
        invitedBy={inviter?.name ?? null}
        topBonus={topBonus}
        referralRate={referral?.enabled ? referral.rate : 0}
      />
    )
  }

  if (profile.status === "pending") {
    return (
      <AccountStateCard
        state="pending"
        title="Your application is under review"
        action={
          <>
            <Button asChild variant="bright" className="h-11 rounded-full px-6 font-semibold">
              <Link href="/docs">Read the integration docs</Link>
            </Button>
            <Button asChild variant="frost" className="h-11 rounded-full px-6">
              <Link href="/">Back to home</Link>
            </Button>
          </>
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
            <Button asChild variant="bright" className="h-11 rounded-full px-6 font-semibold">
              <a href="mailto:support@offerzoro.com">Contact support</a>
            </Button>
            <Button asChild variant="frost" className="h-11 rounded-full px-6">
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

  const [stats, recent, topOffers, offerwalls, goals] = await Promise.all([
    getPublisherStats(),
    getPublisherConversions(6),
    getPublisherTopOffersWithImages().catch(() => ({ personal: [], network: [] })),
    getOfferwalls().catch(() => []),
    goalOverview(profile.id).catch((e) => {
      console.error("[publisher home] goals:", e)
      return null
    }),
  ])
  const [wallet, news, level, invite, quality, christmas] = await Promise.all([
    loadPublisherWallet(session.user.id).catch(() => null),
    liveAnnouncements(true).catch(() => []),
    levelStatus(profile.id).catch((e) => {
      console.error("[publisher home] level:", e)
      return null
    }),
    referralSnapshot(profile.id).catch((e) => {
      console.error("[publisher home] referrals:", e)
      return null
    }),
    qualityReport(profile.id).catch((e) => {
      console.error("[publisher home] quality:", e)
      return null
    }),
    getChristmasWalls().catch((e) => {
      console.error("[publisher home] christmas boost:", e)
      return null
    }),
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
  // Payouts are automatic on schedule days; the card shows the next one.
  const minimum = wallet?.minimum ?? PAYOUT_MINIMUM
  const nextAmount = wallet?.estimate.amount ?? 0
  const onTrack = Boolean(wallet?.estimate.ready)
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
      text: "Share your smart link, an offer link or your offerwall",
      href: "/publisher/smart-link",
      cta: "Get my link",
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
  const hasMethod = Boolean(wallet?.method)
  const progress = Math.min(100, minimum > 0 ? (nextAmount / minimum) * 100 : 100)

  return (
    <Screen>
      <LiveStatsUpdater />

      <ScreenHeader note={`Publisher #${affiliateId}`} title={`Hi, ${firstName}`} subtitle="Your traffic, earnings and payouts at a glance. Numbers refresh on their own." />

      {news.map((n) => (
        <div
          key={n.id}
          className={cn(
            "flex items-start gap-3 rounded-2xl border px-4 py-3.5",
            n.tone === "warning" ? "border-oz-warn/25 bg-oz-warn/[0.08]" : n.tone === "success" ? "border-oz-good/25 bg-oz-good/[0.07]" : "border-pz/25 bg-pz/[0.08]",
          )}
        >
          <Megaphone className={cn("mt-0.5 h-5 w-5 shrink-0", n.tone === "warning" ? "text-oz-warn" : n.tone === "success" ? "text-oz-good" : "text-pz-soft")} />
          <div className="min-w-0">
            <p className="text-[15.5px] font-semibold text-oz-ink">{n.title}</p>
            <p className="mt-0.5 whitespace-pre-wrap text-[14.5px] leading-relaxed text-oz-body">{n.body}</p>
          </div>
        </div>
      ))}

      {christmas?.festive && <ChristmasBoostCard walls={christmas.walls} endsAt={christmas.endsAt} />}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
        {/* Wallet */}
        <section aria-label="Wallet" className="z-metal pz-dark rounded-[28px] p-6 text-oz-ink sm:p-8 lg:col-span-7">
          <MetalLight />
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-[17px] font-semibold tracking-[-0.015em]">
              <OfferZoroLogo className="h-[16px] w-[18px] text-pz-text" />
              offerzoro
            </span>
            <span className="z-chip" aria-hidden="true" />
          </div>
          <div className="mt-7 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
            <div>
              <p className="text-[15px] font-medium text-oz-muted">Balance</p>
              <p className="mt-1.5 num text-[64px] leading-none tabular-nums text-pz-soft sm:text-[84px]">
                <CountUp>{money(approvedBalance)}</CountUp>
              </p>
            </div>
            <span className="mb-2 inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-oz-ink/10 bg-oz-ink/[0.05] px-3 py-1.5 text-[14px] font-medium text-oz-body">
              <span aria-hidden="true" className="pz-live h-1.5 w-1.5 rounded-full bg-oz-good text-oz-good" />
              {wallet ? `Next payout ${formatRunDate(wallet.schedule.nextRun)}` : `Min. $${minimum}`}
            </span>
          </div>
          <div className="mt-6">
            <div className="h-2 overflow-hidden rounded-full bg-oz-ink/[0.08]">
              <div className="pz-grow h-full rounded-full bg-[linear-gradient(90deg,#B99766,#F3E6C8)] shadow-[0_0_14px_rgba(243,230,200,0.45)]" style={{ width: `${Math.max(progress, 2)}%` }} />
            </div>
            <p className="mt-3 text-[15px] leading-relaxed text-oz-body">
              {onTrack
                ? `${money(wallet!.estimate.net)} is on its way on ${formatRunDate(wallet!.schedule.nextRun)}. Nothing to request.`
                : wallet?.estimate.reason ?? `Payouts go out automatically once you reach ${money(minimum)}.`}
            </p>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button asChild variant="bright" className="h-11 rounded-full px-5 font-semibold">
              <Link href="/publisher/payments">
                <Wallet />
                {hasMethod ? "Wallet" : "Add payout method"}
              </Link>
            </Button>
            <Button asChild variant="frost" className="h-11 rounded-full px-5">
              <Link href="/publisher/statistics">
                <BarChart3 /> Reports
              </Link>
            </Button>
          </div>
          <dl className="mt-7 grid grid-cols-2 gap-4 border-t border-oz-ink/[0.08] pt-5">
            <div>
              <dt className="text-[14px] text-oz-muted">In review</dt>
              <dd className="num mt-1.5 text-[24px] font-semibold leading-none">
                <CountUp>{money(pendingBalance)}</CountUp>
              </dd>
            </div>
            <div>
              <dt className="text-[14px] text-oz-muted">Earned all time</dt>
              <dd className="num mt-1.5 text-[24px] font-semibold leading-none">
                <CountUp>{money(lifetime)}</CountUp>
              </dd>
              <dd className="mt-1.5 text-[13.5px] text-oz-faint">{totalConversions.toLocaleString("en-US")} conversions</dd>
            </div>
          </dl>
        </section>

        <TodayCard initial={stats.metrics} className="lg:col-span-5" />
      </div>

      <ProgramCards
        level={level}
        quality={quality}
        invite={
          invite
            ? {
                link: `${siteUrl()}/r/${referralCode(profile)}`,
                rate: invite.config.rate,
                months: invite.config.months,
                enabled: invite.config.enabled,
                blocked: invite.blocked,
                earnedThisMonth: invite.earnedThisMonth,
                signups: invite.signups,
              }
            : null
        }
      />

      <PerformanceCard initial={stats.metrics} />

      {goals && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
          <GoalCard initial={goals} className="lg:col-span-5" />
          <EarningsCalendar calendar={goals.calendar} className="lg:col-span-7" />
        </div>
      )}

      {!allQuestsDone && (
        <Surface className="p-5 sm:p-6">
          <div className="flex items-center gap-4">
            <Ring value={questsDone} max={quests.length}>
              {questsDone}/{quests.length}
            </Ring>
            <div className="min-w-0 flex-1">
              <p className="text-[17px] font-semibold tracking-[-0.015em] text-oz-ink">Launch plan</p>
              <p className="truncate text-[14px] text-oz-muted">{nextQuest ? `Next up: ${nextQuest.title}` : "All set"}</p>
            </div>
            {nextQuest && (
              <Button asChild variant="bright" size="sm" className="hidden h-9 rounded-full px-4 font-semibold sm:inline-flex">
                <Link href={nextQuest.href}>
                  {nextQuest.cta} <ArrowRight />
                </Link>
              </Button>
            )}
          </div>
          <ol className="-mx-5 mt-5 flex snap-x gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
            {quests.map((q, i) => {
              const next = q === nextQuest
              return (
                <li
                  key={q.title}
                  className={cn(
                    "flex w-[210px] shrink-0 snap-start flex-col rounded-2xl border p-4 lg:w-auto",
                    q.done
                      ? "border-oz-good/20 bg-oz-good/[0.05]"
                      : next
                        ? "border-pz/45 bg-pz/[0.09] shadow-[0_12px_30px_-18px_rgba(217,194,154,0.8)]"
                        : "border-oz-ink/[0.07] bg-oz-ink/[0.02]",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-full text-[13px] font-semibold",
                      q.done ? "bg-oz-good text-[#04120C]" : next ? "bg-pz text-[#120F0A]" : "bg-oz-ink/[0.07] text-oz-muted",
                    )}
                  >
                    {q.done ? <Check className="h-4 w-4" strokeWidth={3} /> : i + 1}
                  </span>
                  <p className={cn("mt-3 text-[15px] font-semibold leading-snug", q.done ? "text-oz-muted" : "text-oz-ink")}>{q.title}</p>
                  <p className="mt-1 text-[13.5px] leading-snug text-oz-faint">{q.text}</p>
                  {!q.done && (
                    <Link href={q.href} className="mt-auto inline-flex items-center gap-1 pt-3 text-[14px] font-medium text-pz-soft hover:text-oz-ink">
                      {q.cta} <span aria-hidden="true">→</span>
                    </Link>
                  )}
                </li>
              )
            })}
          </ol>
        </Surface>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
        <Surface className="overflow-hidden lg:col-span-7">
          <SurfaceHead label="Latest activity" title="Recent conversions" action={<MoreLink href="/publisher/conversions">All conversions</MoreLink>} className="p-5 pb-3 sm:p-6 sm:pb-3" />
          {recent.length === 0 ? (
            <EmptyNote
              icon={Target}
              title="No conversions yet"
              text="Share a tracking link or launch your offerwall. Conversions show up here as they happen."
              action={
                <Button asChild variant="bright" size="sm" className="h-9 rounded-full px-4 font-semibold">
                  <Link href="/publisher/offers">
                    <Gift /> Find an offer
                  </Link>
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-oz-ink/[0.06] border-t border-oz-ink/[0.06]">
              {recent.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-oz-ink/[0.025] sm:px-6">
                  <OfferIcon src={c.offerImage} name={c.offerName || "Offer"} className="h-10 w-10 shrink-0 rounded-xl text-[14px] ring-1 ring-oz-ink/10" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium text-oz-ink">{c.offerName}</p>
                    <p className="mt-0.5 truncate text-[13.5px] text-oz-faint">
                      {timeAgo(c.createdAt)} · {c.country || "—"}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className={cn("text-[15px] font-semibold tabular-nums", AMOUNT_TEXT[c.status || ""] || "text-oz-ink")}>
                      {money(parseFloat(String(c.payout ?? 0)))}
                    </span>
                    <StatusChip status={c.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Surface>

        <Surface className="p-5 sm:p-6 lg:col-span-5">
          <SurfaceHead label="Trending" title="Offers people click most" action={<MoreLink href="/publisher/offers">All offers</MoreLink>} />
          {offers.length === 0 ? (
            <EmptyNote icon={Gift} title="No offers to show yet" text="Offers appear here once the feed has synced." className="py-8" />
          ) : (
            <ul className="mt-4 grid grid-cols-2 gap-2.5">
              {offers.slice(0, 4).map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/publisher/offers?q=${encodeURIComponent(o.name)}`}
                    className="pz-hover group block overflow-hidden rounded-2xl border border-oz-ink/[0.08] bg-oz-ink/[0.025]"
                  >
                    <div className="relative h-20 overflow-hidden">
                      <OfferIcon src={o.image} name={o.name} className="absolute inset-0 h-full w-full scale-150 opacity-50 blur-xl" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <OfferIcon src={o.image} name={o.name} className="h-11 w-11 rounded-xl text-[16px] shadow-[0_10px_24px_-10px_rgb(var(--pz-shade)/calc(var(--pz-k)*0.8))] ring-1 ring-oz-ink/20 transition-transform group-hover:scale-105" />
                      </div>
                    </div>
                    <div className="px-3 pb-3 pt-2">
                      <p className="truncate text-[14px] font-medium text-oz-ink">{o.name}</p>
                      <p className="mt-0.5 flex items-center justify-between text-[13px] text-oz-faint">
                        <span className="inline-flex items-center gap-1">
                          <MousePointerClick className="h-3 w-3" /> {(o.totalClicks || 0).toLocaleString("en-US")}
                        </span>
                        <span className="font-semibold tabular-nums text-oz-good">{money(Number(o.payoutAmount || 0))}</span>
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Surface>
      </div>
    </Screen>
  )
}
