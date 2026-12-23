import { formatMoney } from "@/lib/money"
import { getRequestSession } from "@/lib/session"
import { redirect } from "next/navigation"
import Link from "next/link"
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
import { loadPublisherWallet } from "@/lib/payouts/publisher"
import { formatRunDate } from "@/lib/payouts/config"
import { liveAnnouncements } from "@/lib/ops/announcements"
import { getChristmasWalls } from "@/app/actions/christmas-boost"
import { ChristmasBoostCard } from "@/components/publisher/christmas-boost"
import { getLevelsConfig, levelStatus } from "@/lib/programs/levels"
import { findReferrer, getReferralConfig, REF_COOKIE, referralCode, referralSnapshot } from "@/lib/programs/referrals"
import { isCountryCode } from "@/lib/countries"
import { cookies, headers } from "next/headers"
import { cachedQualityReport } from "@/lib/programs/quality"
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
  approved: "text-white",
  pending: "text-white/60",
  rejected: "text-white/30 line-through",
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

  // Everything on this page is independent, so it all loads at once.
  const [stats, recent, topOffers, offerwalls, goals, wallet, news, level, invite, quality, christmas] = await Promise.all([
    getPublisherStats(),
    getPublisherConversions(6),
    getPublisherTopOffersWithImages().catch(() => ({ personal: [], network: [] })),
    getOfferwalls().catch(() => []),
    goalOverview(profile.id).catch((e) => {
      console.error("[publisher home] goals:", e)
      return null
    }),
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
    cachedQualityReport(profile.id).catch((e) => {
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
  const progress = Math.max(0, Math.min(100, minimum > 0 ? (nextAmount / minimum) * 100 : 100))

  return (
    <Screen>
      <LiveStatsUpdater />

      <ScreenHeader
        note={`Publisher #${affiliateId}`}
        title={`Welcome, ${firstName}`}
        subtitle="Today’s performance compared with yesterday"
        actions={
          <>
            <Button asChild variant="frost"><Link href="/publisher/statistics"><BarChart3 /> Reports</Link></Button>
            <Button asChild variant="bright"><Link href="/publisher/offers"><Gift /> Browse offers</Link></Button>
          </>
        }
      />

      {news.map((n) => (
        <div
          key={n.id}
          className={cn(
            "flex items-start gap-3 rounded-2xl border px-4 py-3.5",
            n.tone === "warning" ? "border-[#F6C454]/25 bg-[#F6C454]/[0.08]" : n.tone === "success" ? "border-[#3DDC97]/25 bg-[#3DDC97]/[0.07]" : "border-[#8C70FF]/25 bg-[#8C70FF]/[0.08]",
          )}
        >
          <Megaphone className={cn("mt-0.5 h-5 w-5 shrink-0", n.tone === "warning" ? "text-[#F6C454]" : n.tone === "success" ? "text-[#3DDC97]" : "text-[#C2B6FF]")} />
          <div className="min-w-0">
            <p className="text-[14.5px] font-semibold text-white">{n.title}</p>
            <p className="mt-0.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-white/65">{n.body}</p>
          </div>
        </div>
      ))}

      <TodayCard initial={stats.metrics} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.86fr)_minmax(0,1.4fr)]">
        <section aria-label="Wallet" className="oz-wallet relative flex min-w-0 flex-col overflow-hidden p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <Label className="text-white/80">Approved balance</Label>
            <Wallet className="size-5 text-[#ded6ff]" />
          </div>
          <p className="mt-4 text-[clamp(1.65rem,3vw,2.6rem)] font-bold leading-tight tracking-[-0.04em] tabular-nums text-white [overflow-wrap:anywhere]">
            {money(approvedBalance)}
          </p>
          <dl className="my-5 grid grid-cols-2 gap-3 border-y border-white/15 py-4">
            <div>
              <dt className="text-[13px] text-white/75">In review</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums [overflow-wrap:anywhere]">{money(pendingBalance)}</dd>
            </div>
            <div>
              <dt className="text-[13px] text-white/75">All-time earnings</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums [overflow-wrap:anywhere]">{money(lifetime)}</dd>
              <dd className="text-xs text-white/70">{totalConversions.toLocaleString("en-US")} conversions</dd>
            </div>
          </dl>
          <div className="mt-auto">
            <div className="mb-2 flex flex-wrap justify-between gap-1 text-xs font-medium text-white/85">
              <span>{wallet ? `Next payout · ${formatRunDate(wallet.schedule.nextRun)}` : "Payout progress"}</span>
              <span>{money(minimum)} minimum</span>
            </div>
            <div role="progressbar" aria-label="Progress toward payout minimum" aria-valuenow={Math.round(progress)}
              className="h-1.5 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-[#67edc0]" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-white/80">
              {onTrack
                ? `${money(wallet!.estimate.net)} estimated for the next payout.`
                : wallet?.estimate.reason ?? `Automatic payouts start at ${money(minimum)}.`}
            </p>
            <Button asChild variant="white" className="mt-5 h-11 w-full rounded-xl font-semibold">
              <Link href="/publisher/payments">{hasMethod ? "Open wallet" : "Add payout method"} <ArrowRight /></Link>
            </Button>
          </div>
        </section>
        <PerformanceCard initial={stats.metrics} />
      </div>

      {christmas?.festive && <ChristmasBoostCard walls={christmas.walls} endsAt={christmas.endsAt} />}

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
              <p className="text-[16px] font-semibold tracking-[-0.015em] text-white">Launch plan</p>
              <p className="truncate text-[13px] text-white/50">{nextQuest ? `Next up: ${nextQuest.title}` : "All set"}</p>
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
                      ? "border-[#10B981]/20 bg-[#10B981]/[0.05]"
                      : next
                        ? "border-[#7C5CFF]/45 bg-[#7C5CFF]/[0.09] shadow-[0_12px_30px_-18px_rgba(124,92,255,0.8)]"
                        : "border-white/[0.07] bg-white/[0.02]",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-semibold",
                      q.done ? "bg-[#10B981] text-[#04120C]" : next ? "bg-[#7C5CFF] text-white" : "bg-white/[0.07] text-white/55",
                    )}
                  >
                    {q.done ? <Check className="h-4 w-4" strokeWidth={3} /> : i + 1}
                  </span>
                  <p className={cn("mt-3 text-[14px] font-semibold leading-snug", q.done ? "text-white/60" : "text-white")}>{q.title}</p>
                  <p className="mt-1 text-[12.5px] leading-snug text-white/45">{q.text}</p>
                  {!q.done && (
                    <Link href={q.href} className="mt-auto inline-flex items-center gap-1 pt-3 text-[13px] font-medium text-[#C2B6FF] hover:text-white">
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
            <ul className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
              {recent.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
                  <OfferIcon src={c.offerImage} name={c.offerName || "Offer"} className="h-10 w-10 shrink-0 rounded-xl text-[13px] ring-1 ring-white/10" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium text-white">{c.offerName}</p>
                    <p className="mt-0.5 truncate text-[12.5px] text-white/45">
                      {timeAgo(c.createdAt)} · {c.country || "—"}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className={cn("text-[14px] font-semibold tabular-nums", AMOUNT_TEXT[c.status || ""] || "text-white")}>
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
                    className="group block overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.025] transition-colors hover:border-white/[0.14]"
                  >
                    <div className="relative h-20 overflow-hidden">
                      <OfferIcon src={o.image} name={o.name} className="absolute inset-0 h-full w-full scale-150 opacity-50 blur-xl" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <OfferIcon src={o.image} name={o.name} className="h-11 w-11 rounded-xl text-[15px] shadow-[0_10px_24px_-10px_rgba(0,0,0,0.8)] ring-1 ring-white/20 transition-transform group-hover:scale-105" />
                      </div>
                    </div>
                    <div className="px-3 pb-3 pt-2">
                      <p className="truncate text-[13px] font-medium text-white">{o.name}</p>
                      <p className="mt-0.5 flex items-center justify-between text-[12px] text-white/45">
                        <span className="inline-flex items-center gap-1">
                          <MousePointerClick className="h-3 w-3" /> {(o.totalClicks || 0).toLocaleString("en-US")}
                        </span>
                        <span className="font-semibold tabular-nums text-[#3DDC97]">{money(Number(o.payoutAmount || 0))}</span>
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
