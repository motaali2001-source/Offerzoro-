import { BadgeCheck, Check, CircleDashed, Gift, Search } from "lucide-react"
import { OfferIcon } from "@/components/home/offer-icon"
import { CurrencyToken, accentInk, textOn, tint } from "@/components/offerwall/wall-theme"
import type { LandingOffer } from "@/lib/landing-data"
import { cn } from "@/lib/utils"

/*
 * Product mockups for the marketing pages. They are drawn in HTML from the
 * same design as the real product screens (offerwall, publisher dashboard,
 * postbacks), with clearly sample data.
 */

// Sample offers for the mockups. Their names and artwork are original
// illustrations (public/images/samples), not real advertisers. Wherever enough
// live offers exist, the real ones from the offer feed are shown instead.
export const SAMPLE_OFFERS: LandingOffer[] = [
  { id: -1, name: "Galaxy Merge", image: "/images/samples/galaxy-merge.svg", category: "Gaming", type: "CPE", platform: "iOS & Android", points: 2400, payout: 30.00 },
  { id: -2, name: "Quick Survey", image: "/images/samples/quick-survey.svg", category: "Surveys", type: "CPA", platform: "Web", points: 150, payout: 1.88 },
  { id: -3, name: "Budget Buddy", image: "/images/samples/budget-buddy.svg", category: "Finance", type: "CPA", platform: "iOS & Android", points: 900, payout: 11.25 },
  { id: -4, name: "Word Garden", image: "/images/samples/word-garden.svg", category: "Gaming", type: "CPI", platform: "Android", points: 320, payout: 4.00 },
  { id: -5, name: "Shop & Save", image: "/images/samples/shop-save.svg", category: "Shopping", type: "CPS", platform: "Web", points: 600, payout: 7.50 },
  { id: -6, name: "Fit Tracker", image: "/images/samples/fit-tracker.svg", category: "Apps", type: "CPI", platform: "iOS", points: 450, payout: 5.62 },
]

const SAMPLE_ART: Record<string, string> = Object.fromEntries(SAMPLE_OFFERS.map((o) => [o.name, o.image]))

const fmt = (n: number) => n.toLocaleString("en-US")

const CARD =
  "rounded-2xl border border-white/[0.09] bg-[#0D1E16]/90 shadow-[0_30px_60px_-24px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.04)] backdrop-blur-xl"

/* ------------------------------------------------------------------ */
/* Phone with an OfferZoro offerwall (the dark wall theme)            */
/* ------------------------------------------------------------------ */

export function PhoneOfferwall({
  offers,
  accent = "#D9C29A",
  wallName = "Rewards",
  currency = "Coins",
  className,
}: {
  offers: LandingOffer[]
  accent?: string
  wallName?: string
  currency?: string
  className?: string
}) {
  const list = offers.length >= 6 ? offers : SAMPLE_OFFERS
  const featured = list.slice(0, 2)
  const rows = list.slice(2, 6)
  const onAccent = textOn(accent)
  const ink = accentInk(accent, true)
  return (
    <div className={cn("relative w-[288px] sm:w-[300px]", className)}>
      <div className="rounded-[46px] bg-gradient-to-b from-[#2A2C38] to-[#10221A] p-[7px] shadow-[0_60px_100px_-40px_rgba(0,0,0,0.95),0_0_0_1px_rgba(255,255,255,0.1),inset_0_1px_0_rgba(255,255,255,0.12)]">
        <div className="relative h-[592px] overflow-hidden rounded-[39px] bg-[#07080D]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-56 w-[420px] -translate-x-1/2 rounded-full opacity-40"
            style={{ background: `radial-gradient(closest-side, ${accent}, transparent)` }}
          />
          <div className="absolute left-1/2 top-[10px] z-10 h-[24px] w-[86px] -translate-x-1/2 rounded-full bg-black" />
          <div className="relative border-b border-white/[0.07]">
            <div className="flex items-center justify-between px-6 pt-[13px] text-[11.5px] font-semibold text-white">
              <span>9:41</span>
              <span className="flex items-center gap-1" aria-hidden="true">
                <span className="flex items-end gap-[2px]">
                  {[4, 6, 8, 10].map((h) => (
                    <span key={h} className="w-[3px] rounded-[1px] bg-white" style={{ height: h }} />
                  ))}
                </span>
                <span className="ml-1 h-[10px] w-[21px] rounded-[3px] border border-white/60 p-[1.5px]">
                  <span className="block h-full w-[72%] rounded-[1px] bg-white" />
                </span>
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 px-4 pt-4">
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={{ background: accent, color: onAccent }}>
                  <Gift className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold leading-tight text-white">{wallName}</p>
                  <p className="truncate text-[10px] leading-tight text-white/50">Complete offers, earn {currency}</p>
                </div>
              </div>
              <span className="flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] py-0.5 pl-0.5 pr-2 text-[11.5px] font-semibold tabular-nums text-white">
                <span className="flex h-5 w-5 items-center justify-center rounded-full" style={{ background: tint(accent, 22), color: ink }}>
                  <CurrencyToken className="h-3 w-3" />
                </span>
                2,450
              </span>
            </div>
            <div className="mt-2 flex gap-4 px-4 text-[11.5px]">
              <span className="relative pb-2 font-medium text-white">
                Earn
                <span className="absolute inset-x-0 -bottom-px h-[2px] rounded-full" style={{ background: accent }} />
              </span>
              <span className="pb-2 text-white/50">My rewards</span>
            </div>
          </div>

          <div className="relative px-3.5 pt-3">
            <div className="flex h-8 items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.05] px-2.5 text-[11.5px] text-white/40">
              <Search className="h-3.5 w-3.5" />
              Search offers
            </div>
            <div className="mt-2.5 flex gap-1.5 text-[10.5px] font-medium">
              {["All", "Games", "Apps", "Surveys"].map((c, i) => (
                <span
                  key={c}
                  className={cn("rounded-full border px-2.5 py-[3px]", i === 0 ? "border-transparent bg-white text-[#07080D]" : "border-white/[0.08] bg-white/[0.04] text-white/60")}
                >
                  {c}
                </span>
              ))}
            </div>

            <p className="mt-3.5 text-[12px] font-semibold text-white">Featured</p>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {featured.map((o) => (
                <div key={o.id} className="relative min-w-0 overflow-hidden rounded-xl border border-white/[0.07] bg-[#11131B] p-2.5">
                  <OfferIcon src={o.image} name={o.name} className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 opacity-25 blur-xl" />
                  <OfferIcon src={o.image} name={o.name} className="relative h-9 w-9 rounded-[10px] text-[13px] ring-1 ring-white/10" />
                  <p className="relative mt-2 truncate text-[11.5px] font-semibold text-white">{o.name}</p>
                  <p className="relative truncate text-[10px] text-white/50">{o.category}</p>
                  <span
                    className="relative mt-2 inline-flex items-center gap-1 rounded-md px-1.5 py-[3px] text-[10.5px] font-semibold tabular-nums"
                    style={{ background: accent, color: onAccent }}
                  >
                    <CurrencyToken className="h-3 w-3" />+{fmt(o.points)}
                  </span>
                </div>
              ))}
            </div>

            <p className="mt-3.5 text-[12px] font-semibold text-white">All offers</p>
            <div className="mt-1.5 divide-y divide-white/[0.06] rounded-xl border border-white/[0.07] bg-[#11131B] px-2.5">
              {rows.map((o) => (
                <div key={o.id} className="flex items-center gap-2.5 py-2">
                  <OfferIcon src={o.image} name={o.name} className="h-8 w-8 shrink-0 rounded-[9px] text-[12px] ring-1 ring-white/10" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11.5px] font-semibold text-white">{o.name}</p>
                    <p className="truncate text-[10px] text-white/50">{o.category}</p>
                  </div>
                  <span
                    className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-[3px] text-[10.5px] font-semibold tabular-nums"
                    style={{ background: accent, color: onAccent }}
                  >
                    <CurrencyToken className="h-3 w-3" />+{fmt(o.points)}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#07080D] to-transparent" />
        </div>
      </div>
      <span className="sr-only">Example of an OfferZoro offerwall with {currency}</span>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Featured game card                                                  */
/* ------------------------------------------------------------------ */

/**
 * A featured game the way users meet it on the wall: artwork, name and
 * reward. Shows the top live offer when there is one, otherwise the sample
 * game with its original key art.
 */
export function GameCard({
  offer,
  className,
  accent = "#D9C29A",
}: {
  offer?: LandingOffer | null
  className?: string
  accent?: string
}) {
  const o = offer ?? SAMPLE_OFFERS[0]
  const keyArt = offer ? null : "/images/samples/galaxy-merge-art.svg"
  return (
    <div className={cn(CARD, "w-[290px] overflow-hidden", className)}>
      <div className="relative aspect-[16/9] overflow-hidden bg-[#19191E]">
        {keyArt ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={keyArt} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <>
            <OfferIcon src={o.image} name={o.name} className="absolute inset-0 h-full w-full scale-150 opacity-80 blur-2xl" />
            <div className="absolute inset-0 bg-black/15" />
            <div className="absolute inset-0 flex items-center justify-center">
              <OfferIcon
                src={o.image}
                name={o.name}
                className="h-[88px] w-[88px] rounded-[24px] text-[30px] shadow-[0_18px_36px_-14px_rgba(0,0,0,0.6)] ring-1 ring-white/25"
              />
            </div>
          </>
        )}
        <span className="absolute left-3 top-3 rounded-md bg-black/45 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
          Featured
        </span>
      </div>
      <div className="flex items-center gap-2.5 p-3.5">
        <OfferIcon src={o.image} name={o.name} className="h-10 w-10 shrink-0 rounded-[11px] text-[14px]" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-semibold text-oz-ink">{o.name}</p>
          <p className="truncate text-[11.5px] text-oz-muted">
            {o.category} · {o.type}
          </p>
        </div>
        <span
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-semibold tabular-nums"
          style={{ background: accent, color: textOn(accent) }}
        >
          <CurrencyToken className="h-3.5 w-3.5" />+{fmt(o.points)}
        </span>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Dashboard cards                                                    */
/* ------------------------------------------------------------------ */

export function EarningsCard({ className }: { className?: string }) {
  const bars = [38, 52, 44, 61, 57, 72, 90]
  return (
    <div className={cn(CARD, "w-[250px] p-4", className)}>
      <div className="flex items-center justify-between">
        <p className="text-[12.5px] font-medium text-oz-muted">Earnings · last 7 days</p>
        <span className="rounded-md bg-oz-good-soft px-1.5 py-0.5 text-[11px] font-semibold text-oz-good">+12.4%</span>
      </div>
      <p className="mt-1 text-[24px] font-semibold tracking-[-0.02em] tabular-nums text-oz-ink">$1,284.60</p>
      <div className="mt-3 flex h-16 items-end gap-1.5">
        {bars.map((h, i) => (
          <span key={i} className={cn("flex-1 rounded-[3px]", i === bars.length - 1 ? "bg-oz-brand" : "bg-oz-brand/15")} style={{ height: `${h}%` }} />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] text-oz-faint">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <span key={i} className="flex-1 text-center">
            {d}
          </span>
        ))}
      </div>
    </div>
  )
}

export function ConversionsCard({ className }: { className?: string }) {
  const rows = [
    { name: "Galaxy Merge", detail: "Reach level 10", amount: "$1.20", status: "Approved" },
    { name: "Quick Survey", detail: "Complete survey", amount: "$0.45", status: "Approved" },
    { name: "Budget Buddy", detail: "Sign up", amount: "$2.10", status: "Pending" },
  ]
  return (
    <div className={cn(CARD, "w-[280px] p-4", className)}>
      <p className="text-[12.5px] font-medium text-oz-muted">Latest conversions</p>
      <div className="mt-2.5 space-y-2.5">
        {rows.map((r) => (
          <div key={r.name} className="flex items-center gap-2.5">
            <OfferIcon src={SAMPLE_ART[r.name]} name={r.name} className="h-8 w-8 shrink-0 rounded-lg text-[12px]" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-semibold text-oz-ink">{r.name}</p>
              <p className="truncate text-[11px] text-oz-faint">{r.detail}</p>
            </div>
            <div className="text-right">
              <p className="text-[12.5px] font-semibold tabular-nums text-oz-ink">{r.amount}</p>
              <p className={cn("text-[10.5px] font-medium", r.status === "Approved" ? "text-oz-good" : "text-oz-warn")}>{r.status}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function OfferStepsCard({ className }: { className?: string }) {
  const steps = [
    { label: "Install and open", reward: "$0.40", done: true },
    { label: "Reach level 10", reward: "$1.20", done: true },
    { label: "Reach level 30", reward: "$3.00", done: false },
  ]
  return (
    <div className={cn(CARD, "w-[270px] p-4", className)}>
      <div className="flex items-center gap-2.5">
        <OfferIcon src={SAMPLE_ART["Galaxy Merge"]} name="Galaxy Merge" className="h-9 w-9 shrink-0 rounded-lg text-[13px]" />
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-oz-ink">Galaxy Merge</p>
          <p className="text-[11px] text-oz-faint">Multi-step offer · 3 events</p>
        </div>
      </div>
      <div className="mt-3 space-y-2">
        {steps.map((s) => (
          <div key={s.label} className="flex items-center gap-2 text-[12px]">
            {s.done ? <BadgeCheck className="h-4 w-4 shrink-0 text-[#10B981]" /> : <CircleDashed className="h-4 w-4 shrink-0 text-oz-ghost" />}
            <span className={cn("flex-1 truncate", s.done ? "text-oz-ink" : "text-oz-muted")}>{s.label}</span>
            <span className="font-semibold tabular-nums text-oz-ink">{s.reward}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function RewardToast({ className, currency = "Coins" }: { className?: string; currency?: string }) {
  return (
    <div className={cn("flex w-[248px] items-center gap-3 rounded-xl border border-oz-line bg-oz-surface p-3 shadow-[0_20px_44px_-20px_rgba(15,18,34,0.35)]", className)}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-oz-good-soft text-oz-good">
        <Check className="h-4 w-4" strokeWidth={3} />
      </span>
      <div className="min-w-0">
        <p className="text-[12.5px] font-semibold text-oz-ink">Reward credited</p>
        <p className="truncate text-[11.5px] text-oz-muted">
          +250 {currency} sent to user_8213
        </p>
      </div>
    </div>
  )
}

export function ChartCard({ className, title = "Conversions", value = "2,841", delta = "+18%" }: { className?: string; title?: string; value?: string; delta?: string }) {
  const pts = [12, 18, 15, 24, 22, 30, 28, 36, 34, 44, 41, 52]
  const w = 240
  const h = 70
  const max = Math.max(...pts)
  const step = w / (pts.length - 1)
  const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${(i * step).toFixed(1)},${(h - (p / max) * h * 0.9).toFixed(1)}`).join(" ")
  return (
    <div className={cn(CARD, "w-[280px] p-4", className)}>
      <div className="flex items-center justify-between">
        <p className="text-[12.5px] font-medium text-oz-muted">{title} · 30 days</p>
        <span className="rounded-md bg-oz-good-soft px-1.5 py-0.5 text-[11px] font-semibold text-oz-good">{delta}</span>
      </div>
      <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] tabular-nums text-oz-ink">{value}</p>
      <svg viewBox={`0 0 ${w} ${h}`} className="mt-2 h-[70px] w-full" preserveAspectRatio="none" aria-hidden="true">
        {[0.25, 0.5, 0.75].map((g) => (
          <line key={g} x1="0" x2={w} y1={h * g} y2={h * g} stroke="white" strokeOpacity="0.07" strokeWidth="1" />
        ))}
        <path d={`${line} L${w},${h} L0,${h} Z`} fill="#D9C29A" opacity="0.16" />
        <path d={line} fill="none" stroke="#D9C29A" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    </div>
  )
}

export function CodeCard({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-2xl bg-[#0B1A13] p-5 font-mono text-[12.5px] leading-[1.75] text-white/80 [overflow-wrap:anywhere] shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)] ring-1 ring-white/[0.08]", className)}>
      <div className="mb-3 flex gap-1.5" aria-hidden="true">
        <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
      </div>
      <p>
        <span className="text-[#F9A8D4]">&lt;iframe</span>
      </p>
      <p className="pl-4">
        <span className="text-[#F3E6C8]">src</span>=<span className="text-[#86EFAC]">&quot;https://offerzoro.com/offerwall/</span>
        <span className="text-[#FCD34D]">{"{API_KEY}"}</span>
        <span className="text-[#86EFAC]">/</span>
        <span className="text-[#FCD34D]">{"{USER_ID}"}</span>
        <span className="text-[#86EFAC]">&quot;</span>
      </p>
      <p className="pl-4">
        <span className="text-[#F3E6C8]">width</span>=<span className="text-[#86EFAC]">&quot;100%&quot;</span> <span className="text-[#F3E6C8]">height</span>=
        <span className="text-[#86EFAC]">&quot;100%&quot;</span>
      </p>
      <p>
        <span className="text-[#F9A8D4]">/&gt;</span>
      </p>
    </div>
  )
}

export function PostbackCard({ className, currency = "Coins" }: { className?: string; currency?: string }) {
  const rows = [
    ["user_8213", "+250"],
    ["user_1907", "+600"],
    ["user_4410", "+60"],
  ]
  return (
    <div className={cn(CARD, "w-full p-4", className)}>
      <p className="text-[12.5px] font-medium text-oz-muted">Postbacks sent to your server</p>
      <div className="mt-2.5 divide-y divide-oz-line-soft">
        {rows.map(([user, reward]) => (
          <div key={user} className="flex items-center justify-between gap-2 py-2 text-[12.5px]">
            <span className="flex min-w-0 items-center gap-2">
              <span className="rounded-md bg-oz-good-soft px-1.5 py-0.5 text-[11px] font-semibold text-oz-good">200 OK</span>
              <span className="truncate font-mono text-oz-body">{user}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1 font-semibold tabular-nums text-oz-ink">
              <CurrencyToken className="h-3.5 w-3.5 text-oz-brand-text" />
              {reward} {currency}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
