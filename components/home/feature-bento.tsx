import type { ReactNode } from "react"
import { Banknote, Bitcoin, Building2, ChartColumn, Check, Layers, ShieldCheck, SlidersHorizontal, Wallet, Webhook } from "lucide-react"
import { OfferIcon } from "@/components/home/offer-icon"
import { CoinIcon } from "@/components/home/phone-parts"
import { SAMPLE_OFFERS } from "@/components/home/phone-mockup"
import { Reveal } from "@/components/home/reveal"
import type { LandingOffer } from "@/lib/landing-data"
import { cn } from "@/lib/utils"

/* Every visual below is an illustration of the product UI, not live data. */

function Tile({
  icon: Icon,
  title,
  text,
  visual,
  className,
  visualClassName,
  delay = 0,
}: {
  icon: typeof Webhook
  title: string
  text: string
  visual: ReactNode
  className?: string
  visualClassName?: string
  delay?: number
}) {
  return (
    <Reveal delay={delay} className={cn("h-full", className)}>
      <article className="group relative flex h-full flex-col overflow-hidden rounded-[30px] bg-[#14122C] ring-1 ring-white/10 transition-colors duration-300 hover:ring-white/20">
        <div aria-hidden="true" className={cn("relative flex-1 overflow-hidden", visualClassName)}>
          {visual}
        </div>
        <div className="relative px-6 pb-6 pt-1 sm:px-7 sm:pb-7">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#6C5CFF]/25 text-[#C9C2FF] ring-1 ring-inset ring-[#8B7CFF]/30">
            <Icon className="h-[18px] w-[18px]" />
          </span>
          <h3 className="mt-4 text-[19px] font-semibold tracking-[-0.02em] sm:text-[21px]">{title}</h3>
          <p className="mt-1.5 max-w-[440px] text-[15px] leading-relaxed text-white/55">{text}</p>
        </div>
      </article>
    </Reveal>
  )
}

function CurrencyVisual() {
  return (
    <div className="relative flex h-full min-h-[280px] items-center justify-center px-6 pb-2 pt-8 sm:min-h-[340px]">
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#6C5CFF]/30 blur-3xl" />
      <div className="relative w-full max-w-[360px] rounded-[26px] bg-[#1C1A38]/90 p-5 ring-1 ring-white/10 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.8)] transition-transform duration-500 group-hover:-translate-y-1.5">
        <div className="flex items-center justify-between">
          <p className="text-[14px] font-semibold text-white">Reward settings</p>
          <span className="flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Live
          </span>
        </div>
        <div className="mt-4 space-y-2.5 text-[13px]">
          <div className="flex items-center justify-between rounded-2xl bg-white/[0.06] px-3.5 py-3">
            <span className="text-white/55">Currency</span>
            <span className="flex items-center gap-1.5 font-semibold text-white">
              <CoinIcon className="h-4 w-4" /> Coins
            </span>
          </div>
          <div className="flex items-center justify-between rounded-2xl bg-white/[0.06] px-3.5 py-3">
            <span className="text-white/55">Exchange rate</span>
            <span className="font-semibold text-white">100 = $1</span>
          </div>
          <div className="rounded-2xl bg-white/[0.06] px-3.5 py-3">
            <div className="flex items-center justify-between">
              <span className="text-white/55">User share</span>
              <span className="font-semibold text-white">80%</span>
            </div>
            <div className="mt-2.5 h-1.5 rounded-full bg-white/10">
              <div className="relative h-full w-4/5 rounded-full bg-gradient-to-r from-[#8B7CFF] to-[#6C5CFF]">
                <span className="absolute -right-1.5 -top-[5px] h-4 w-4 rounded-full border-2 border-[#14122C] bg-white shadow" />
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between rounded-2xl bg-white/[0.06] px-3.5 py-3">
            <span className="text-white/55">Theme</span>
            <span className="flex gap-1.5">
              {["#6C5CFF", "#0EA5E9", "#10B981", "#F43F5E", "#F59E0B"].map((c, i) => (
                <span key={c} className={cn("h-5 w-5 rounded-full", i === 0 && "ring-2 ring-white/80 ring-offset-2 ring-offset-[#1C1A38]")} style={{ background: c }} />
              ))}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

function PostbackVisual() {
  const lines = [
    { k: "GET", v: "yourapp.com/postback", tone: "text-[#C9C2FF]" },
    { k: "user_id", v: "player_204", tone: "text-white/80" },
    { k: "reward", v: "320", tone: "text-white/80" },
    { k: "status", v: "approved", tone: "text-white/80" },
  ]
  return (
    <div className="flex h-full min-h-[200px] items-center justify-center px-6 pt-7">
      <div className="w-full max-w-[380px] rounded-[22px] bg-[#0B0A1F] p-4 font-[family-name:var(--font-geist-mono)] text-[12.5px] ring-1 ring-white/10">
        <div className="mb-3 flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        </div>
        {lines.map((l) => (
          <p key={l.k} className="truncate leading-6">
            <span className="text-white/35">{l.k} </span>
            <span className={l.tone}>{l.v}</span>
          </p>
        ))}
        <p className="mt-2 flex items-center gap-2 leading-6 text-emerald-300">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          200 OK · delivered
        </p>
      </div>
    </div>
  )
}

function ReportingVisual() {
  const bars = [38, 52, 44, 66, 58, 74, 62, 88, 80, 96]
  return (
    <div className="flex h-full min-h-[200px] items-end justify-center px-6 pt-7">
      <div className="w-full max-w-[380px] rounded-t-[22px] bg-white/[0.06] px-4 pt-4 ring-1 ring-white/10">
        <div className="flex gap-1.5 text-[11.5px] font-semibold">
          <span className="rounded-full bg-white px-2.5 py-1 text-[#0B0A1F]">Today</span>
          <span className="rounded-full px-2.5 py-1 text-white/50">Yesterday</span>
          <span className="rounded-full px-2.5 py-1 text-white/50">30 days</span>
        </div>
        <div className="mt-4 flex h-[104px] items-end gap-1.5">
          {bars.map((h, i) => (
            <div
              key={i}
              className="flex-1 origin-bottom rounded-t-md bg-gradient-to-t from-[#5B4BF0] to-[#A99FFF] transition-transform duration-500 group-hover:scale-y-[1.04]"
              style={{ height: `${h}%`, opacity: 0.45 + (i / bars.length) * 0.55 }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

function NetworksVisual({ offers }: { offers: LandingOffer[] }) {
  const tiles = (offers.length >= 8 ? offers : [...SAMPLE_OFFERS, ...SAMPLE_OFFERS]).slice(0, 8)
  return (
    <div className="h-full min-h-[190px] px-6 pt-7">
      <div className="grid grid-cols-4 gap-2.5 transition-transform duration-500 group-hover:-translate-y-1">
        {tiles.map((offer, i) => (
          <OfferIcon key={`${offer.id}-${i}`} src={offer.image} name={offer.name} className="aspect-square w-full rounded-[18px] text-lg ring-1 ring-white/10" />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5 text-[11.5px] font-semibold text-white/70">
        {["Games", "Apps", "Surveys", "Sign-ups"].map((c) => (
          <span key={c} className="rounded-full bg-white/[0.07] px-2.5 py-1 ring-1 ring-inset ring-white/10">
            {c}
          </span>
        ))}
      </div>
    </div>
  )
}

function FraudVisual() {
  return (
    <div className="flex h-full min-h-[190px] flex-col items-center justify-center px-6 pt-7">
      <div className="relative flex h-20 w-20 items-center justify-center rounded-[26px] bg-emerald-400/10 ring-1 ring-emerald-400/30">
        <ShieldCheck className="h-9 w-9 text-emerald-300" />
        <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-400 text-[#0B0A1F]">
          <Check className="h-3.5 w-3.5" strokeWidth={3} />
        </span>
      </div>
      <div className="mt-5 w-full max-w-[260px]">
        <div className="flex h-2 overflow-hidden rounded-full">
          <div className="w-1/2 bg-emerald-400" />
          <div className="w-1/3 bg-amber-400/70" />
          <div className="flex-1 bg-rose-500/70" />
        </div>
        <div className="mt-2 flex justify-between text-[11px] font-semibold text-white/45">
          <span className="text-emerald-300">Low risk</span>
          <span>Medium</span>
          <span>High</span>
        </div>
      </div>
    </div>
  )
}

function PayoutsVisual() {
  const methods = [
    { icon: Wallet, label: "PayPal", tint: "bg-sky-400/15 text-sky-300" },
    { icon: Building2, label: "Bank", tint: "bg-emerald-400/15 text-emerald-300" },
    { icon: Bitcoin, label: "Crypto", tint: "bg-amber-400/15 text-amber-300" },
  ]
  return (
    <div className="flex h-full min-h-[190px] flex-col justify-center px-6 pt-7">
      <div className="grid grid-cols-3 gap-2">
        {methods.map((m) => (
          <div key={m.label} className="flex flex-col items-center gap-2 rounded-2xl bg-white/[0.06] py-3.5 ring-1 ring-white/10 transition-transform duration-500 group-hover:-translate-y-1">
            <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", m.tint)}>
              <m.icon className="h-[18px] w-[18px]" />
            </span>
            <span className="text-[12px] font-semibold text-white/80">{m.label}</span>
          </div>
        ))}
      </div>
      <div className="mt-4 rounded-2xl bg-white/[0.06] px-3.5 py-3 ring-1 ring-white/10">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-white/55">Payout minimum</span>
          <span className="font-semibold text-white">$50</span>
        </div>
        <div className="mt-2 h-1.5 rounded-full bg-white/10">
          <div className="h-full w-full rounded-full bg-gradient-to-r from-[#8B7CFF] to-[#5B4BF0]" />
        </div>
      </div>
    </div>
  )
}

export function FeatureBento({ offers }: { offers: LandingOffer[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-6 lg:grid-rows-[auto_auto_auto]">
      <Tile
        className="md:col-span-2 lg:col-span-3 lg:row-span-2"
        icon={SlidersHorizontal}
        title="Your currency, your rules"
        text="Name your currency, set the exchange rate, pick your colours and choose how much of each payout goes to your users."
        visual={<CurrencyVisual />}
      />
      <Tile
        className="lg:col-span-3"
        delay={80}
        icon={Webhook}
        title="Instant server-to-server postbacks"
        text="We call your URL with the user ID and reward the moment an offer is completed. Send a test any time."
        visual={<PostbackVisual />}
      />
      <Tile
        className="lg:col-span-3"
        delay={160}
        icon={ChartColumn}
        title="Real-time reporting"
        text="Clicks, conversions and earnings for today, yesterday and the last 30 days."
        visual={<ReportingVisual />}
      />
      <Tile
        className="lg:col-span-2"
        icon={Layers}
        title="Offers from many networks"
        text="Games, apps and surveys, synced automatically and matched to each user's country."
        visual={<NetworksVisual offers={offers} />}
      />
      <Tile
        className="lg:col-span-2"
        delay={80}
        icon={ShieldCheck}
        title="Fraud review"
        text="Risk scoring flags unusual traffic so it's checked before anything is paid out."
        visual={<FraudVisual />}
      />
      <Tile
        className="md:col-span-2 lg:col-span-2"
        delay={160}
        icon={Banknote}
        title="Flexible payouts"
        text="Withdraw by PayPal, bank transfer or crypto once your balance reaches $50."
        visual={<PayoutsVisual />}
      />
    </div>
  )
}
