import { formatMoney } from "@/lib/money"
import { getRequestSession } from "@/lib/session"
import { redirect } from "next/navigation"
import Link from "next/link"
import { ArrowRight, BarChart3, Check, Gift, Target, Megaphone } from "lucide-react"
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
import { KpiStrip, LiveTape, PerformanceCard, TodayVsYesterday } from "@/components/publisher/home-insights"
import { EarningsCalendar, GoalCard } from "@/components/publisher/goal-card"
import { goalOverview } from "@/lib/panel/goals"
import { EmptyNote, MoreLink, Ring, Screen, ScreenHeader, StatusChip, Surface, SurfaceHead } from "@/components/publisher/studio"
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
import { offerPerformance, type OfferPerformance } from "@/lib/panel/offer-performance"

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
  pending: "text-[#CFCDE0]",
  rejected: "text-[#8A889C] line-through",
}

const pct = (part: number, whole: number) => (whole > 0 ? `${((part / whole) * 100).toFixed(1)}%` : "\u2014")
const epc = (earned: number, clicks: number) => (clicks > 0 ? `$${(earned / clicks).toFixed(3)}` : "\u2014")
const CELL = "border-t border-white/[0.06] px-3 py-2.5"

/** The publisher's best offers over 30 days, as one dense table. */
function OffersTable({ rows }: { rows: OfferPerformance[] }) {
  return (
    <section aria-labelledby="home-offers" className="min-w-0 overflow-hidden rounded-[14px] border border-white/[0.09] bg-[#0C0C12]">
      <div className="flex items-center justify-between gap-3 px-4 pb-2.5 pt-3.5 sm:px-5">
        <h2 id="home-offers" className="text-[15px] font-semibold text-white">Your offers, last 30 days</h2>
        <MoreLink href="/publisher/statistics">Full report</MoreLink>
      </div>
      {rows.length === 0 ? (
        <EmptyNote
          icon={Gift}
          title="No conversions in the last 30 days"
          text="Once your traffic converts, each offer's clicks, conversions and earnings show up here."
          className="border-t border-white/[0.06] py-8"
          action={
            <Button asChild variant="bright" size="sm" className="h-9 px-4">
              <Link href="/publisher/offers">Browse offers</Link>
            </Button>
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[660px] border-collapse text-[13.5px] tabular-nums">
            <thead>
              <tr className="text-right text-[#A3A1B5]">
                <th scope="col" className="w-[36%] border-t border-white/[0.08] px-4 py-2 text-left font-medium sm:px-5">Offer</th>
                <th scope="col" className="border-t border-white/[0.08] px-3 py-2 font-medium">Clicks</th>
                <th scope="col" className="border-t border-white/[0.08] px-3 py-2 font-medium">Conversions</th>
                <th scope="col" className="border-t border-white/[0.08] px-3 py-2 font-medium">Conv. rate</th>
                <th scope="col" className="border-t border-white/[0.08] px-3 py-2 font-medium">Per click</th>
                <th scope="col" className="border-t border-white/[0.08] px-4 py-2 font-medium sm:px-5">Earned</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.offerId ?? "x"}-${r.name}`} className="text-right text-[#CFCDE0]">
                  <th scope="row" className="border-t border-white/[0.06] px-4 py-2 text-left font-medium text-white sm:px-5">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <OfferIcon src={r.image} name={r.name} className="h-8 w-8 shrink-0 rounded-[9px] text-[12px] ring-1 ring-white/10" />
                      <span className="truncate">{r.name}</span>
                    </span>
                  </th>
                  <td className={CELL}>{r.clicks.toLocaleString("en-US")}</td>
                  <td className={CELL}>{r.conversions.toLocaleString("en-US")}</td>
                  <td className={CELL}>{pct(r.conversions, r.clicks)}</td>
                  <td className={CELL}>{epc(r.earned, r.clicks)}</td>
                  <td className="border-t border-white/[0.06] px-4 py-2.5 font-semibold text-white sm:px-5">{money(r.earned)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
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
  const [stats, recent, topOffers, offerwalls, goals, wallet, news, level, invite, quality, christmas, mine] = await Promise.all([
    getPublisherStats(),
    getPublisherConversions(10),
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
    offerPerformance(profile.id).catch((e) => {
      console.error("[publisher home] offers table:", e)
      return [] as OfferPerformance[]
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
  // The live tape shows money coming in: approved and in-review conversions only.
  const tape = recent
    .filter((c) => c.status === "approved" || c.status === "pending")
    .map((c) => ({
      id: c.id,
      offerName: c.offerName || "Offer",
      payout: parseFloat(String(c.payout ?? 0)),
      country: c.country || "",
      createdAt: new Date(c.createdAt ?? Date.now()).toISOString(),
      status: c.status || "approved",
    }))
  const nowHour = new Date().getUTCHours()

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
        title="Overview"
        subtitle={`Welcome back, ${firstName}. Publisher #${affiliateId}.`}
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
            "flex items-start gap-3 rounded-[14px] border px-4 py-3.5",
            n.tone === "warning" ? "border-[#FFC857]/25 bg-[#FFC857]/[0.06]" : n.tone === "success" ? "border-[#4BE3B0]/25 bg-[#4BE3B0]/[0.06]" : "border-[#8B6CFF]/30 bg-[#8B6CFF]/[0.07]",
          )}
        >
          <Megaphone className={cn("mt-0.5 h-5 w-5 shrink-0", n.tone === "warning" ? "text-[#FFC857]" : n.tone === "success" ? "text-[#4BE3B0]" : "text-[#B9A9FF]")} />
          <div className="min-w-0">
            <p className="text-[14.5px] font-semibold text-white">{n.title}</p>
            <p className="mt-0.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#CFCDE0]">{n.body}</p>
          </div>
        </div>
      ))}

      <LiveTape items={tape} />

      <KpiStrip initial={stats.metrics} />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        <TodayVsYesterday initial={stats.metrics} nowHour={nowHour} />

        <section aria-labelledby="home-wallet" className="flex min-w-0 flex-col rounded-[14px] border border-white/[0.09] bg-[#0C0C12] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 id="home-wallet" className="text-[15px] font-semibold text-white">Wallet</h2>
            <MoreLink href="/publisher/payments">Statement</MoreLink>
          </div>
          <p className="mt-3 text-[34px] font-semibold leading-none tracking-[-0.025em] tabular-nums text-white [overflow-wrap:anywhere]">{money(approvedBalance)}</p>
          <p className="mt-1.5 text-[13px] text-[#A3A1B5]">Approved balance</p>
          <dl className="mt-4 grid gap-2.5 text-[13.5px] tabular-nums">
            <div className="flex justify-between gap-3">
              <dt className="text-[#A3A1B5]">In review</dt>
              <dd className={pendingBalance > 0 ? "text-[#FFC857]" : "text-[#CFCDE0]"}>{money(pendingBalance)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#A3A1B5]">Next payout</dt>
              <dd className="text-[#ECEBF5]">{wallet ? formatRunDate(wallet.schedule.nextRun) : "Not scheduled"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#A3A1B5]">All-time earnings</dt>
              <dd className="text-[#ECEBF5]">{money(lifetime)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#A3A1B5]">Conversions</dt>
              <dd className="text-[#ECEBF5]">{totalConversions.toLocaleString("en-US")}</dd>
            </div>
          </dl>
          <div className="mt-4 border-t border-white/[0.07] pt-4">
            <div className="mb-2 flex flex-wrap justify-between gap-1 text-[12.5px] text-[#A3A1B5]">
              <span>Toward the next payout</span>
              <span className="tabular-nums">{money(minimum)} minimum</span>
            </div>
            <div role="progressbar" aria-label="Progress toward payout minimum" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}
              className="h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
              <div className="h-full rounded-full bg-[#8B6CFF]" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-2.5 text-[13px] leading-relaxed text-[#CFCDE0]">
              {onTrack
                ? `${money(wallet!.estimate.net)} estimated for the next payout.`
                : wallet?.estimate.reason ?? `Automatic payouts start at ${money(minimum)}.`}
            </p>
          </div>
          <div className="mt-auto pt-4">
            <Button asChild variant="bright" className="h-11 w-full">
              <Link href="/publisher/payments">{hasMethod ? "Open wallet" : "Add payout method"} <ArrowRight /></Link>
            </Button>
          </div>
        </section>
      </div>

      {christmas?.festive && <ChristmasBoostCard walls={christmas.walls} endsAt={christmas.endsAt} />}

      {!allQuestsDone && (
        <Surface className="p-4 sm:p-5">
          <div className="flex items-center gap-4">
            <Ring value={questsDone} max={quests.length}>
              {questsDone}/{quests.length}
            </Ring>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold text-white">Launch plan</p>
              <p className="truncate text-[13px] text-[#A3A1B5]">{nextQuest ? `Next up: ${nextQuest.title}` : "All set"}</p>
            </div>
            {nextQuest && (
              <Button asChild variant="bright" size="sm" className="hidden h-9 px-4 sm:inline-flex">
                <Link href={nextQuest.href}>
                  {nextQuest.cta} <ArrowRight />
                </Link>
              </Button>
            )}
          </div>
          <ol className="-mx-4 mt-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-5 sm:px-5 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
            {quests.map((q, i) => {
              const next = q === nextQuest
              return (
                <li
                  key={q.title}
                  className={cn(
                    "flex w-[210px] shrink-0 snap-start flex-col rounded-[12px] border p-4 lg:w-auto",
                    q.done
                      ? "border-[#4BE3B0]/20 bg-[#4BE3B0]/[0.04]"
                      : next
                        ? "border-[#8B6CFF]/45 bg-[#8B6CFF]/[0.08]"
                        : "border-white/[0.08] bg-white/[0.02]",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-[8px] text-[12px] font-semibold tabular-nums",
                      q.done ? "bg-[#4BE3B0] text-[#04120C]" : next ? "bg-[#8B6CFF] text-white" : "bg-white/[0.07] text-[#A3A1B5]",
                    )}
                  >
                    {q.done ? <Check className="h-4 w-4" strokeWidth={3} /> : i + 1}
                  </span>
                  <p className={cn("mt-3 text-[14px] font-semibold leading-snug", q.done ? "text-[#A3A1B5]" : "text-white")}>{q.title}</p>
                  <p className="mt-1 text-[12.5px] leading-snug text-[#A3A1B5]">{q.text}</p>
                  {!q.done && (
                    <Link href={q.href} className="mt-auto inline-flex items-center gap-1 pt-3 text-[13px] font-medium text-[#B9A9FF] hover:text-white">
                      {q.cta} <ArrowRight aria-hidden="true" className="size-3.5" />
                    </Link>
                  )}
                </li>
              )
            })}
          </ol>
        </Surface>
      )}

      <OffersTable rows={mine} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Surface className="overflow-hidden lg:col-span-7">
          <SurfaceHead title="Recent conversions" action={<MoreLink href="/publisher/conversions">All conversions</MoreLink>} className="px-4 pb-2.5 pt-3.5 sm:px-5" />
          {recent.length === 0 ? (
            <EmptyNote
              icon={Target}
              title="No conversions yet"
              text="Share a tracking link or launch your offerwall. Conversions show up here as they happen."
              action={
                <Button asChild variant="bright" size="sm" className="h-9 px-4">
                  <Link href="/publisher/offers">
                    <Gift /> Find an offer
                  </Link>
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
              {recent.slice(0, 6).map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                  <OfferIcon src={c.offerImage} name={c.offerName || "Offer"} className="h-9 w-9 shrink-0 rounded-[10px] text-[13px] ring-1 ring-white/10" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium text-white">{c.offerName}</p>
                    <p className="mt-0.5 truncate text-[12.5px] text-[#A3A1B5]">
                      {timeAgo(c.createdAt)}, {c.country || "unknown country"}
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

        <Surface className="overflow-hidden lg:col-span-5">
          <SurfaceHead title="Trending offers" action={<MoreLink href="/publisher/offers">All offers</MoreLink>} className="px-4 pb-2.5 pt-3.5 sm:px-5" />
          {offers.length === 0 ? (
            <EmptyNote icon={Gift} title="No offers to show yet" text="Offers appear here once the feed has synced." className="py-8" />
          ) : (
            <ul className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
              {offers.map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/publisher/offers?q=${encodeURIComponent(o.name)}`}
                    className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-[#8B6CFF]/[0.06] sm:px-5"
                  >
                    <OfferIcon src={o.image} name={o.name} className="h-9 w-9 shrink-0 rounded-[10px] text-[13px] ring-1 ring-white/10" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium text-white">{o.name}</span>
                      <span className="block truncate text-[12.5px] tabular-nums text-[#A3A1B5]">{(o.totalClicks || 0).toLocaleString("en-US")} clicks across OfferZoro</span>
                    </span>
                    <span className="text-[14px] font-semibold tabular-nums text-[#4BE3B0]">{money(Number(o.payoutAmount || 0))}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Surface>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <PerformanceCard initial={stats.metrics} className={goals ? "lg:col-span-7" : "lg:col-span-12"} />
        {goals && <GoalCard initial={goals} className="lg:col-span-5" />}
      </div>

      {goals && <EarningsCalendar calendar={goals.calendar} />}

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
    </Screen>
  )
}
