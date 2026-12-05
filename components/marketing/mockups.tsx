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
  { id: -1, name: "Galaxy Merge", image: "/images/samples/galaxy-merge.svg", category: "Gaming", type: "CPE", platform: "iOS & Android", points: 2400 },
  { id: -2, name: "Quick Survey", image: "/images/samples/quick-survey.svg", category: "Surveys", type: "CPA", platform: "Web", points: 150 },
  { id: -3, name: "Budget Buddy", image: "/images/samples/budget-buddy.svg", category: "Finance", type: "CPA", platform: "iOS & Android", points: 900 },
  { id: -4, name: "Word Garden", image: "/images/samples/word-garden.svg", category: "Gaming", type: "CPI", platform: "Android", points: 320 },
  { id: -5, name: "Shop & Save", image: "/images/samples/shop-save.svg", category: "Shopping", type: "CPS", platform: "Web", points: 600 },
  { id: -6, name: "Fit Tracker", image: "/images/samples/fit-tracker.svg", category: "Apps", type: "CPI", platform: "iOS", points: 450 },
]

const SAMPLE_ART: Record<string, string> = Object.fromEntries(SAMPLE_OFFERS.map((o) => [o.name, o.image]))

const fmt = (n: number) => n.toLocaleString("en-US")

const CARD = "rounded-2xl border border-[#E8EAF0] bg-white shadow-[0_24px_60px_-28px_rgba(15,18,34,0.28),0_1px_2px_rgba(15,18,34,0.04)]"

/* ------------------------------------------------------------------ */
/* Phone with an OfferZoro offerwall                                  */
/* ------------------------------------------------------------------ */

export function PhoneOfferwall({
  offers,
  accent = "#5B3DF5",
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
  const ink = accentInk(accent, false)
  return (
    <div className={cn("relative w-[288px] sm:w-[300px]", className)}>
      <div className="rounded-[46px] bg-[#0F1222] p-[8px] shadow-[0_60px_100px_-40px_rgba(15,18,34,0.55),0_0_0_1px_rgba(15,18,34,0.08)]">
        <div className="relative h-[592px] overflow-hidden rounded-[38px] bg-[#F6F7F9]">
          <div className="absolute left-1/2 top-[10px] z-10 h-[24px] w-[86px] -translate-x-1/2 rounded-full bg-[#0F1222]" />
          <div className="border-b border-[#E7E9EF] bg-white">
            <div className="flex items-center justify-between px-6 pt-[13px] text-[11.5px] font-semibold text-[#0F1222]">
              <span>9:41</span>
              <span className="flex items-center gap-1" aria-hidden="true">
                <span className="flex items-end gap-[2px]">
                  {[4, 6, 8, 10].map((h) => (
                    <span key={h} className="w-[3px] rounded-[1px] bg-[#0F1222]" style={{ height: h }} />
                  ))}
                </span>
                <span className="ml-1 h-[10px] w-[21px] rounded-[3px] border border-[#0F1222]/60 p-[1.5px]">
                  <span className="block h-full w-[72%] rounded-[1px] bg-[#0F1222]" />
                </span>
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 px-4 pt-4">
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={{ background: accent, color: onAccent }}>
                  <Gift className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold leading-tight text-[#0F1222]">{wallName}</p>
                  <p className="truncate text-[10px] leading-tight text-[#5F6479]">Complete offers, earn {currency}</p>
                </div>
              </div>
              <span className="flex shrink-0 items-center gap-1 rounded-full border border-[#E7E9EF] bg-white py-0.5 pl-0.5 pr-2 text-[11.5px] font-semibold tabular-nums text-[#0F1222]">
                <span className="flex h-5 w-5 items-center justify-center rounded-full" style={{ background: tint(accent, 11), color: ink }}>
                  <CurrencyToken className="h-3 w-3" />
                </span>
                2,450
              </span>
            </div>
            <div className="mt-2 flex gap-4 px-4 text-[11.5px]">
              <span className="relative pb-2 font-medium text-[#0F1222]">
                Earn
                <span className="absolute inset-x-0 -bottom-px h-[2px] rounded-full" style={{ background: accent }} />
              </span>
              <span className="pb-2 text-[#5F6479]">My rewards</span>
            </div>
          </div>

          <div className="px-3.5 pt-3">
            <div className="flex h-8 items-center gap-2 rounded-lg border border-[#E7E9EF] bg-white px-2.5 text-[11.5px] text-[#8A8FA3]">
              <Search className="h-3.5 w-3.5" />
              Search offers
            </div>
            <div className="mt-2.5 flex gap-1.5 text-[10.5px] font-medium">
              {["All", "Games", "Apps", "Surveys"].map((c, i) => (
                <span
                  key={c}
                  className={cn("rounded-full border px-2.5 py-[3px]", i === 0 ? "border-transparent bg-[#0F1222] text-white" : "border-[#E7E9EF] bg-white text-[#5F6479]")}
                >
                  {c}
                </span>
              ))}
            </div>

            <p className="mt-3.5 text-[12px] font-semibold text-[#0F1222]">Featured</p>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {featured.map((o) => (
                <div key={o.id} className="min-w-0 rounded-xl border border-[#E7E9EF] bg-white p-2.5">
                  <OfferIcon src={o.image} name={o.name} className="h-9 w-9 rounded-[10px] text-[13px]" />
                  <p className="mt-2 truncate text-[11.5px] font-semibold text-[#0F1222]">{o.name}</p>
                  <p className="truncate text-[10px] text-[#5F6479]">{o.category}</p>
                  <span
                    className="mt-2 inline-flex items-center gap-1 rounded-md px-1.5 py-[3px] text-[10.5px] font-semibold tabular-nums"
                    style={{ background: accent, color: onAccent }}
                  >
                    <CurrencyToken className="h-3 w-3" />+{fmt(o.points)}
                  </span>
                </div>
              ))}
            </div>

            <p className="mt-3.5 text-[12px] font-semibold text-[#0F1222]">All offers</p>
            <div className="mt-1.5 divide-y divide-[#F0F1F5] rounded-xl border border-[#E7E9EF] bg-white px-2.5">
              {rows.map((o) => (
                <div key={o.id} className="flex items-center gap-2.5 py-2">
                  <OfferIcon src={o.image} name={o.name} className="h-8 w-8 shrink-0 rounded-[9px] text-[12px]" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11.5px] font-semibold text-[#0F1222]">{o.name}</p>
                    <p className="truncate text-[10px] text-[#5F6479]">{o.category}</p>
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
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#F6F7F9] to-transparent" />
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
  accent = "#5B3DF5",
}: {
  offer?: LandingOffer | null
  className?: string
  accent?: string
}) {
  const o = offer ?? SAMPLE_OFFERS[0]
  const keyArt = offer ? null : "/images/samples/galaxy-merge-art.svg"
  return (
    <div className={cn(CARD, "w-[290px] overflow-hidden", className)}>
      <div className="relative aspect-[16/9] overflow-hidden bg-[#1B1450]">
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
          <p className="truncate text-[13.5px] font-semibold text-[#0F1222]">{o.name}</p>
          <p className="truncate text-[11.5px] text-[#5F6479]">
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
        <p className="text-[12.5px] font-medium text-[#5F6479]">Earnings · last 7 days</p>
        <span className="rounded-md bg-[#E7F8F1] px-1.5 py-0.5 text-[11px] font-semibold text-[#047857]">+12.4%</span>
      </div>
      <p className="mt-1 text-[24px] font-semibold tracking-[-0.02em] tabular-nums text-[#0F1222]">$1,284.60</p>
      <div className="mt-3 flex h-16 items-end gap-1.5">
        {bars.map((h, i) => (
          <span key={i} className={cn("flex-1 rounded-[3px]", i === bars.length - 1 ? "bg-[#5B3DF5]" : "bg-[#5B3DF5]/15")} style={{ height: `${h}%` }} />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] text-[#8A8FA3]">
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
      <p className="text-[12.5px] font-medium text-[#5F6479]">Latest conversions</p>
      <div className="mt-2.5 space-y-2.5">
        {rows.map((r) => (
          <div key={r.name} className="flex items-center gap-2.5">
            <OfferIcon src={SAMPLE_ART[r.name]} name={r.name} className="h-8 w-8 shrink-0 rounded-lg text-[12px]" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-semibold text-[#0F1222]">{r.name}</p>
              <p className="truncate text-[11px] text-[#8A8FA3]">{r.detail}</p>
            </div>
            <div className="text-right">
              <p className="text-[12.5px] font-semibold tabular-nums text-[#0F1222]">{r.amount}</p>
              <p className={cn("text-[10.5px] font-medium", r.status === "Approved" ? "text-[#047857]" : "text-[#B45309]")}>{r.status}</p>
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
          <p className="truncate text-[13px] font-semibold text-[#0F1222]">Galaxy Merge</p>
          <p className="text-[11px] text-[#8A8FA3]">Multi-step offer · 3 events</p>
        </div>
      </div>
      <div className="mt-3 space-y-2">
        {steps.map((s) => (
          <div key={s.label} className="flex items-center gap-2 text-[12px]">
            {s.done ? <BadgeCheck className="h-4 w-4 shrink-0 text-[#10B981]" /> : <CircleDashed className="h-4 w-4 shrink-0 text-[#B4B8C5]" />}
            <span className={cn("flex-1 truncate", s.done ? "text-[#0F1222]" : "text-[#5F6479]")}>{s.label}</span>
            <span className="font-semibold tabular-nums text-[#0F1222]">{s.reward}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function RewardToast({ className, currency = "Coins" }: { className?: string; currency?: string }) {
  return (
    <div className={cn("flex w-[248px] items-center gap-3 rounded-xl border border-[#E8EAF0] bg-white p-3 shadow-[0_20px_44px_-20px_rgba(15,18,34,0.35)]", className)}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E7F8F1] text-[#047857]">
        <Check className="h-4 w-4" strokeWidth={3} />
      </span>
      <div className="min-w-0">
        <p className="text-[12.5px] font-semibold text-[#0F1222]">Reward credited</p>
        <p className="truncate text-[11.5px] text-[#5F6479]">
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
        <p className="text-[12.5px] font-medium text-[#5F6479]">{title} · 30 days</p>
        <span className="rounded-md bg-[#E7F8F1] px-1.5 py-0.5 text-[11px] font-semibold text-[#047857]">{delta}</span>
      </div>
      <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] tabular-nums text-[#0F1222]">{value}</p>
      <svg viewBox={`0 0 ${w} ${h}`} className="mt-2 h-[70px] w-full" preserveAspectRatio="none" aria-hidden="true">
        {[0.25, 0.5, 0.75].map((g) => (
          <line key={g} x1="0" x2={w} y1={h * g} y2={h * g} stroke="#EEF0F4" strokeWidth="1" />
        ))}
        <path d={`${line} L${w},${h} L0,${h} Z`} fill="#5B3DF5" opacity="0.08" />
        <path d={line} fill="none" stroke="#5B3DF5" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    </div>
  )
}

export function CodeCard({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-2xl bg-[#0F1222] p-5 font-mono text-[12.5px] leading-[1.75] text-white/80 shadow-[0_30px_60px_-30px_rgba(15,18,34,0.6)]", className)}>
      <div className="mb-3 flex gap-1.5" aria-hidden="true">
        <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
      </div>
      <p>
        <span className="text-[#F9A8D4]">&lt;iframe</span>
      </p>
      <p className="pl-4">
        <span className="text-[#C4B5FD]">src</span>=<span className="text-[#86EFAC]">&quot;https://offerzoro.com/offerwall/</span>
        <span className="text-[#FCD34D]">{"{API_KEY}"}</span>
        <span className="text-[#86EFAC]">/</span>
        <span className="text-[#FCD34D]">{"{USER_ID}"}</span>
        <span className="text-[#86EFAC]">&quot;</span>
      </p>
      <p className="pl-4">
        <span className="text-[#C4B5FD]">width</span>=<span className="text-[#86EFAC]">&quot;100%&quot;</span> <span className="text-[#C4B5FD]">height</span>=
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
      <p className="text-[12.5px] font-medium text-[#5F6479]">Postbacks sent to your server</p>
      <div className="mt-2.5 divide-y divide-[#F1F2F5]">
        {rows.map(([user, reward]) => (
          <div key={user} className="flex items-center justify-between gap-2 py-2 text-[12.5px]">
            <span className="flex min-w-0 items-center gap-2">
              <span className="rounded-md bg-[#E7F8F1] px-1.5 py-0.5 text-[11px] font-semibold text-[#047857]">200 OK</span>
              <span className="truncate font-mono text-[#3D4152]">{user}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1 font-semibold tabular-nums text-[#0F1222]">
              <CurrencyToken className="h-3.5 w-3.5 text-[#5B3DF5]" />
              {reward} {currency}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
