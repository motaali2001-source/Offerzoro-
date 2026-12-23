import { redirect } from "next/navigation"
import { Ban, Gift, Link2, UserPlus, Users, Wallet } from "lucide-react"
import { getPublisherProfile } from "@/app/actions/publisher"
import { referralOverview, settleReferrals } from "@/lib/programs/referrals"
import { getPayoutSettings } from "@/lib/payouts/store"
import { siteUrl } from "@/lib/panel/current"
import { formatMoney } from "@/lib/money"
import { RewardsHeader } from "@/components/publisher/rewards-header"
import { InviteLink } from "@/components/publisher/invite-link"
import { EmptyNote, Label, MetricStrip, Screen, Surface, SurfaceHead } from "@/components/publisher/studio"
import { cn } from "@/lib/utils"
import { background } from "@/lib/ops/background"

export const dynamic = "force-dynamic"

const money = (n: number) => formatMoney(n)
const date = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })

export default async function InvitePage() {
  const profile = await getPublisherProfile().catch(() => null)
  if (!profile || profile.status !== "active") redirect("/publisher")
  // Credit anything that came due since the daily run. It runs after the page
  // is sent (it takes a write transaction), so new credits show on the next view.
  background(() => settleReferrals(profile.id).catch((e) => console.error("[referrals] settle on page:", e)))
  const [o, payout] = await Promise.all([referralOverview(profile), getPayoutSettings()])
  const link = `${siteUrl()}/r/${o.code}`
  const length = o.config.months ? `for ${o.config.months} months` : "for as long as you both stay active"

  return (
    <Screen>
      <RewardsHeader active="/publisher/rewards/invite" />

      <section className="mn-edge relative overflow-hidden rounded-[26px] bg-[#0C0D15] p-6 sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-28 -top-36 h-[420px] w-[520px] rounded-full bg-[radial-gradient(closest-side,rgba(61,220,151,0.25),transparent)]" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 -left-24 h-[360px] w-[420px] rounded-full bg-[radial-gradient(closest-side,rgba(124,92,255,0.25),transparent)]" />
        <div aria-hidden="true" className="mn-grain" />
        <div className="relative grid gap-7 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <Label>Invite &amp; earn</Label>
            <p className="mt-2 font-display text-[30px] font-semibold leading-[1.08] tracking-[-0.04em] text-white sm:text-[38px]">
              Earn <span className="text-[#3DDC97]">{o.config.rate}%</span> of what every publisher you invite makes
            </p>
            <p className="mt-3 text-[14.5px] leading-relaxed text-white/60">
              {length[0].toUpperCase() + length.slice(1)}, paid by OfferZoro on top of your own earnings. They lose nothing.
            </p>
          </div>
          <div className="lg:col-span-6">
            {o.blocked ? (
              <p className="flex items-start gap-2.5 rounded-2xl border border-[#FF8080]/25 bg-[#EF4444]/[0.07] p-4 text-[14px] text-white/75">
                <Ban className="mt-0.5 h-4 w-4 shrink-0 text-[#FF8080]" /> Your invite link is turned off. Contact Support if you think that&apos;s a mistake.
              </p>
            ) : !o.config.enabled ? (
              <p className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 text-[14px] text-white/70">
                Invites are paused right now. Publishers you already invited keep earning for you.
              </p>
            ) : (
              <InviteLink link={link} rate={o.config.rate} />
            )}
          </div>
        </div>
      </section>

      <MetricStrip
        items={[
          { label: "Link visits", value: o.visits30.toLocaleString("en-US"), note: "last 30 days" },
          { label: "Sign-ups", value: o.signups.toLocaleString("en-US"), note: `${o.active} active` },
          { label: "Earned this month", value: money(o.earnedThisMonth), tone: o.earnedThisMonth > 0 ? "good" : undefined },
          { label: "Earned all time", value: money(o.earnedTotal), note: o.pending > 0 ? `${money(o.pending)} on the way` : undefined },
        ]}
      />

      <Surface className="p-5 sm:p-6">
        <Label>How it works</Label>
        <ol className="mt-4 grid gap-4 sm:grid-cols-3">
          {[
            { icon: Link2, title: "Share your link", text: "Send it to site owners, app developers, Telegram and Discord admins, YouTubers: anyone with an audience." },
            { icon: UserPlus, title: "They join and earn", text: "They sign up within 30 days of clicking your link and start running offers and offerwalls." },
            {
              icon: Wallet,
              title: `You get ${o.config.rate}%`,
              text: `Of their approved earnings, ${length}. It reaches your balance once their conversions pass the ${payout.holdDays}-day hold, and goes out with your payouts.`,
            },
          ].map((x, i) => (
            <li key={x.title} className="flex gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#3DDC97]/12 font-display text-[15px] font-semibold text-[#3DDC97]">{i + 1}</span>
              <div>
                <p className="flex items-center gap-1.5 text-[14px] font-semibold text-white">
                  <x.icon className="h-4 w-4 text-white/50" /> {x.title}
                </p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-white/55">{x.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Surface>

      <Surface className="overflow-hidden">
        <SurfaceHead label="Your referrals" title={o.signups ? `${o.signups} publisher${o.signups === 1 ? "" : "s"}` : "No one yet"} className="p-5 pb-3 sm:p-6 sm:pb-3" />
        {o.referred.length === 0 ? (
          <EmptyNote icon={Users} title="Your first referral shows up here" text="As soon as someone signs up with your link, you'll see them and what they've earned for you." />
        ) : (
          <ul className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
            {o.referred.map((r) => {
              const live = r.referralStatus === "active" && r.status === "active"
              return (
                <li key={r.id} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-[14px] font-semibold text-white/80">
                    {r.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium text-white">{r.name}</p>
                    <p className="truncate text-[12.5px] text-white/45">
                      Joined {date(r.joinedAt)}
                      {r.endsAt && live ? ` · earns for you until ${date(r.endsAt)}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-[15px] font-semibold tabular-nums text-white">{money(r.earnedForYou)}</p>
                    <p className={cn("text-[12px]", live ? "text-white/40" : "text-white/35")}>
                      {!live ? (r.status !== "active" ? "Account inactive" : "Ended") : r.pendingForYou > 0 ? `+${money(r.pendingForYou)} on the way` : "for you"}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Surface>

      <p className="flex items-start gap-2 px-1 text-[12.5px] leading-relaxed text-white/40">
        <Gift className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Inviting yourself or making accounts for the bonus isn&apos;t allowed, and earnings from conversions that get reversed are taken back. We may stop referrals that look abusive.
      </p>
    </Screen>
  )
}
