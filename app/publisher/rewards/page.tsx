import type { CSSProperties } from "react"
import { redirect } from "next/navigation"
import { Check, Lock, Sparkles, TrendingUp, Wallet } from "lucide-react"
import { getPublisherProfile } from "@/app/actions/publisher"
import { levelStatus } from "@/lib/programs/levels"
import { formatMoney } from "@/lib/money"
import { RewardsHeader } from "@/components/publisher/rewards-header"
import { LevelBadge, levelTheme } from "@/components/publisher/level-badge"
import { Label, MetricStrip, Screen, Surface } from "@/components/publisher/studio"
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"

const money = (n: number) => formatMoney(n)
const monthName = (offset: number) => {
  const d = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
  d.setDate(1)
  d.setMonth(d.getMonth() + offset)
  return d.toLocaleDateString("en-US", { month: "long" })
}

export default async function RewardsPage() {
  const profile = await getPublisherProfile().catch(() => null)
  if (!profile || profile.status !== "active") redirect("/publisher")
  const s = await levelStatus(profile.id)
  const idx = s.levels.findIndex((l) => l.key === s.current.key)
  const theme = levelTheme(idx)

  return (
    <Screen>
      <RewardsHeader active="/publisher/rewards" />

      {!s.enabled && (
        <Surface className="p-5 text-[15px] text-oz-body sm:p-6">Levels are paused right now. Your earnings are not affected; bonuses start again when levels are back.</Surface>
      )}

      <section className="mn-edge relative overflow-hidden rounded-[26px] bg-oz-surface p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-32 h-[420px] w-[520px] rounded-full"
          style={{ background: `radial-gradient(closest-side, ${theme.glow}, transparent)` }}
        />
        <div aria-hidden="true" className="mn-grain" />
        <div className="relative grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="flex items-center gap-5 lg:col-span-7">
            <LevelBadge index={idx} size={96} />
            <div className="min-w-0">
              <Label>Your level</Label>
              <p className="mt-1 font-display text-[46px] leading-none text-oz-ink sm:text-[56px]">{s.current.name}</p>
              <p className="pz-tone mt-2 text-[16px] font-medium" style={{ "--tone": theme.text } as CSSProperties}>
                {s.current.bonus > 0 ? `+${s.current.bonus}% on every conversion you earn` : "Reach the next level to start earning a bonus"}
              </p>
              <p className="mt-1 text-[14px] text-oz-faint">
                {s.basis === "pinned"
                  ? "Set for you by our team."
                  : s.basis === "last-month"
                    ? `From your ${monthName(-1)} earnings (${money(s.lastMonth)}).`
                    : s.thisMonth > 0
                      ? `Reached with ${money(s.thisMonth)} this month.`
                      : "Levels go by what you earn each month."}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-oz-ink/[0.08] bg-oz-ink/[0.03] p-5 lg:col-span-5">
            {s.next ? (
              <>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-[15px] font-semibold text-oz-ink">Next: {s.next.name}</p>
                  <p className="text-[14px] text-oz-muted">+{s.next.bonus}% bonus</p>
                </div>
                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-oz-ink/[0.08]">
                  <div
                    className="pz-grow h-full rounded-full"
                    style={{ width: `${Math.max(3, s.progress * 100)}%`, background: `linear-gradient(90deg, ${levelTheme(idx + 1).to}, ${levelTheme(idx + 1).from})` }}
                  />
                </div>
                <p className="mt-2.5 text-[14.5px] text-oz-body">
                  <b className="font-semibold text-oz-ink">{money(s.toNext)}</b> more in {monthName(0)} and you&apos;re {s.next.name} right away, and through {monthName(1)}.
                </p>
              </>
            ) : (
              <p className="flex items-center gap-2 text-[15px] text-oz-body">
                <Sparkles className="h-4 w-4 text-oz-warn" /> You&apos;re at the top level. Thank you for being one of our best publishers.
              </p>
            )}
            {s.keepTarget !== null && s.keepTarget > 0 && (
              <p className="mt-3 border-t border-oz-ink/[0.07] pt-3 text-[13.5px] text-oz-muted">
                To keep {s.current.name} in {monthName(1)}, earn {money(s.keepTarget)} more this month.
              </p>
            )}
          </div>
        </div>
      </section>

      <MetricStrip
        items={[
          { label: `Earned in ${monthName(0)}`, value: money(s.thisMonth), note: "approved so far" },
          { label: `Earned in ${monthName(-1)}`, value: money(s.lastMonth) },
          { label: "Bonus this month", value: money(s.bonusThisMonth), tone: s.bonusThisMonth > 0 ? "good" : undefined, note: s.current.bonus ? `+${s.current.bonus}% level bonus` : "no bonus at this level" },
          { label: "Next level bonus", value: s.next ? `+${s.next.bonus}%` : "Top level", note: s.next ? `at ${money(s.next.min)}/month` : undefined },
        ]}
      />

      <Surface className="p-5 sm:p-6">
        <Label>All levels</Label>
        <ol className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {s.levels.map((l, i) => {
            const reached = i <= idx
            const current = i === idx
            return (
              <li
                key={l.key}
                className={cn(
                  "relative flex flex-col items-center rounded-2xl border p-5 text-center transition-colors",
                  current ? "border-oz-ink/25 bg-oz-ink/[0.06]" : reached ? "border-oz-ink/[0.08] bg-oz-ink/[0.025]" : "border-oz-ink/[0.06] bg-transparent",
                )}
                style={current ? { boxShadow: `0 18px 40px -24px ${levelTheme(i).glow}` } : undefined}
              >
                {current && <span className="absolute -top-2.5 rounded-full bg-oz-ink px-2.5 py-0.5 text-[12px] font-semibold text-oz-on-ink">You are here</span>}
                <LevelBadge index={i} size={52} dim={!reached} />
                <p className={cn("mt-3 text-[16px] font-semibold", reached ? "text-oz-ink" : "text-oz-muted")}>{l.name}</p>
                <p className="mt-0.5 text-[13.5px] text-oz-faint">{l.min > 0 ? `${money(l.min)}+ a month` : "Everyone starts here"}</p>
                <p className={cn("mt-3 rounded-full px-2.5 py-1 text-[13.5px] font-semibold", l.bonus > 0 ? "bg-oz-good/12 text-oz-good" : "bg-oz-ink/[0.06] text-oz-faint")}>
                  {l.bonus > 0 ? `+${l.bonus}% bonus` : "No bonus"}
                </p>
                <span className="mt-3 text-oz-faint">{reached ? <Check className="h-4 w-4 text-oz-good" /> : <Lock className="h-4 w-4" />}</span>
              </li>
            )
          })}
        </ol>
      </Surface>

      <Surface className="p-5 sm:p-6">
        <Label>How levels work</Label>
        <ul className="mt-4 grid gap-4 sm:grid-cols-3">
          {[
            { icon: TrendingUp, title: "Earn to level up", text: "Your level comes from approved earnings this month, or last month if that was higher. Hit a level and it counts at once." },
            { icon: Sparkles, title: "A bonus on every conversion", text: "Each level adds a % on top of what you earn, paid by OfferZoro. Your users' rewards don't change." },
            { icon: Wallet, title: "Paid with your earnings", text: "The bonus is part of each conversion, so it shows in your reports and goes out with your normal payouts." },
          ].map((x) => (
            <li key={x.title} className="flex gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pz/15 text-pz-soft">
                <x.icon className="h-[18px] w-[18px]" />
              </span>
              <div>
                <p className="text-[15px] font-semibold text-oz-ink">{x.title}</p>
                <p className="mt-0.5 text-[14px] leading-relaxed text-oz-muted">{x.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </Surface>
    </Screen>
  )
}
