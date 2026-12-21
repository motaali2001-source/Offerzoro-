import type { ComponentType, CSSProperties, ReactNode } from "react"
import {
  ArrowRight,
  BadgeCheck,
  Check,
  CircleDashed,
  ClipboardList,
  Gamepad2,
  Globe2,
  Landmark,
  Palette,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Users,
  Wallet,
  Webhook,
} from "lucide-react"
import { Reveal, Rise } from "@/components/home/reveal"
import { OfferIcon } from "@/components/home/offer-icon"
import { ArrowLink, CheckList, Container, CtaLink, Eyebrow, SectionHeading } from "@/components/marketing/primitives"
import { SAMPLE_OFFERS } from "@/components/marketing/mockups"
import { ContactForm } from "@/components/marketing/contact-form"
import { SiteFooter, SUPPORT_EMAIL } from "@/components/marketing/site-footer"
import { OfferZoroLogo } from "@/components/shared/offerzoro-logo"
import { CurrencyToken } from "@/components/offerwall/wall-theme"
import { roundDownForDisplay, type LandingData, type LandingOffer } from "@/lib/landing-data"
import { cn } from "@/lib/utils"

export { SiteFooter, SUPPORT_EMAIL }

type Icon = ComponentType<{ className?: string }>

const display = (n: number) => {
  const r = roundDownForDisplay(n)
  return `${r.value}${r.plus ? "+" : ""}`
}

const fmt = (n: number) => n.toLocaleString("en-US")

/* -------------------------------------------------------------------------- */
/*                                    Hero                                    */
/* -------------------------------------------------------------------------- */

function heroStats(total: string | null, countries: string | null) {
  const out: { value: string; label: string }[] = []
  if (total) out.push({ value: total, label: "live offers" })
  if (countries) out.push({ value: countries, label: "countries" })
  out.push({ value: "$50", label: "min. payout" })
  if (out.length < 3) out.push({ value: "0", label: "SDKs to install" })
  if (out.length < 3) out.push({ value: "Free", label: "to join" })
  return out.slice(0, 3)
}

export function Hero({ data }: { data: LandingData }) {
  const s = data.stats
  const live = data.offers.length >= 6 ? data.offers : []
  const total = s && s.liveOffers >= 50 ? display(s.liveOffers) : null
  const countries = s && s.countries >= 10 ? display(s.countries) : null
  // The stat row under the orbit already shows the counts, so the badge says what OfferZoro is.
  const badge = total ? "Rewarded offerwall marketplace · offers updated daily" : "The rewarded offerwall marketplace"
  const stats = heroStats(total, countries)
  return (
    <section className="relative isolate overflow-hidden">
      <div
        aria-hidden="true"
        className="mn-aurora left-1/2 top-[-250px] h-[560px] w-[720px] -translate-x-1/2 bg-[radial-gradient(closest-side,rgba(124,92,255,0.72),transparent)] sm:top-[-320px] sm:h-[680px] sm:w-[1000px]"
      />
      <div
        aria-hidden="true"
        className="mn-aurora left-[-240px] top-[300px] h-[480px] w-[480px] bg-[radial-gradient(closest-side,rgba(47,107,255,0.38),transparent)] sm:left-[-200px] sm:top-[340px] sm:h-[680px] sm:w-[680px]"
      />
      <div
        aria-hidden="true"
        className="mn-aurora right-[-260px] top-[420px] h-[480px] w-[480px] bg-[radial-gradient(closest-side,rgba(236,72,153,0.24),transparent)] sm:right-[-220px] sm:top-[400px] sm:h-[680px] sm:w-[680px]"
      />
      <div aria-hidden="true" className="mn-grain" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-[#05060A]" />

      <Container className="relative pt-7 text-center sm:pt-14">
        <Rise>
          <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 text-[12.5px] text-white/80 backdrop-blur-md sm:text-[13px]">
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#34D399] opacity-60 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#34D399]" />
            </span>
            <span className="truncate">{badge}</span>
          </span>
        </Rise>
        <Rise delay={60}>
          <h1 className="mx-auto mt-6 max-w-[1000px] text-balance text-[40px] leading-[1.02] text-white min-[400px]:text-[44px] sm:mt-7 sm:text-[60px] lg:text-[76px]">
            The rewarded offerwall that drives <span className="mn-text-shine">growth</span> and revenue.
          </h1>
        </Rise>
        <Rise delay={120}>
          <p className="mx-auto mt-5 max-w-[600px] text-pretty text-[17px] leading-[1.6] text-white/[0.62] sm:mt-6 sm:text-[19px]">
            Publishers earn on every offer their users complete, with a wall that looks like their own app. Advertisers pay only for real
            installs, sign-ups and levels.
          </p>
        </Rise>
        <Rise delay={180}>
          <div className="mx-auto mt-8 flex max-w-[360px] flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
            <CtaLink href="/sign-up">
              Monetize your app
              <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
            </CtaLink>
            <CtaLink href="/advertisers" variant="outline">
              Advertise with us
            </CtaLink>
          </div>
          <p className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[13px] text-white/50">
            {["Free for publishers", "No SDK needed", "Payouts from $50"].map((t) => (
              <span key={t} className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[#34D399]" strokeWidth={3} />
                {t}
              </span>
            ))}
          </p>
        </Rise>
      </Container>

      <Rise delay={260} y={30}>
        <Orbit offers={live} />
      </Rise>

      <Container className="relative pt-4 md:pt-0">
        <Rise delay={320}>
          <ul className="mn-edge mx-auto grid max-w-[720px] grid-cols-3 rounded-[22px] bg-white/[0.035] shadow-[0_24px_60px_-30px_rgba(124,92,255,0.55)] backdrop-blur-md">
            {stats.map((st, i) => (
              <li key={st.label} className={cn("px-2 py-4 text-center sm:py-5", i > 0 && "border-l border-white/[0.09]")}>
                <p className="font-display text-[22px] font-semibold tracking-[-0.03em] text-white tabular-nums sm:text-[28px]">{st.value}</p>
                <p className="mt-0.5 text-[12px] text-white/45 sm:text-[13px]">{st.label}</p>
              </li>
            ))}
          </ul>
        </Rise>
      </Container>
    </section>
  )
}

/* ------------------------------ Logo orbit ------------------------------- */

type Ring = { rx: number; ry: number; size: number; angles: number[]; fade?: number }
type Stage = { w: number; h: number; cx: number; cy: number; core: number; rings: Ring[] }

const even = (n: number, offset: number) => Array.from({ length: n }, (_, i) => (i / n) * 360 + offset)

// Computer: three rings, icons spread evenly. Icons behind the core sit lower
// in the stack and are a little smaller and dimmer, which gives the depth.
const DESKTOP_STAGE: Stage = {
  w: 1120,
  h: 560,
  cx: 560,
  cy: 290,
  core: 150,
  rings: [
    { rx: 232, ry: 72, size: 58, angles: even(5, 0) },
    { rx: 392, ry: 120, size: 66, angles: even(7, 34) },
    { rx: 556, ry: 168, size: 72, angles: even(9, 69), fade: 0.72 },
  ],
}

// Phone: six logos evenly spaced on one ring, clear of the core, with a
// quiet inner ring for depth.
const PHONE_STAGE: Stage = {
  w: 390,
  h: 400,
  cx: 195,
  cy: 206,
  core: 112,
  rings: [
    { rx: 118, ry: 44, size: 0, angles: [] },
    { rx: 163, ry: 98, size: 50, angles: even(6, 0) },
  ],
}

type Spot = { x: number; y: number; size: number; z: number; opacity: number }

function spots(stage: Stage): Spot[] {
  const out: Spot[] = []
  for (const ring of stage.rings) {
    for (const deg of ring.angles) {
      const t = (deg * Math.PI) / 180
      const x = stage.cx + ring.rx * Math.cos(t)
      const y = stage.cy + ring.ry * Math.sin(t)
      const depth = (Math.sin(t) + 1) / 2
      if (x < -20 || x > stage.w + 20) continue
      out.push({
        x: Math.round(x),
        y: Math.round(y),
        size: Math.round(ring.size * (0.8 + 0.3 * depth)),
        z: Math.sin(t) < 0 ? 1 : 3,
        opacity: Number(((0.5 + 0.5 * depth) * (ring.fade ?? 1)).toFixed(2)),
      })
    }
  }
  return out
}

function OrbitStage({ stage, offers, className, style }: { stage: Stage; offers: LandingOffer[]; className?: string; style?: CSSProperties }) {
  const list = spots(stage)
  return (
    <div className={cn("absolute top-0", className)} style={{ width: stage.w, height: stage.h, ...style }}>
      <div
        aria-hidden="true"
        className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(124,92,255,0.45),transparent)]"
        style={{ left: stage.cx, top: stage.cy, width: stage.core * 4.2, height: stage.core * 3 }}
      />
      <svg aria-hidden="true" className="absolute inset-0" width={stage.w} height={stage.h} viewBox={`0 0 ${stage.w} ${stage.h}`} fill="none">
        <defs>
          <radialGradient id={`comet-${stage.w}`}>
            <stop offset="0%" stopColor="#E4DCFF" stopOpacity="1" />
            <stop offset="45%" stopColor="#A090FF" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#A090FF" stopOpacity="0" />
          </radialGradient>
        </defs>
        {stage.rings.map((r, i) => (
          <ellipse key={i} cx={stage.cx} cy={stage.cy} rx={r.rx} ry={r.ry} stroke="white" strokeOpacity={[0.13, 0.09, 0.06][i] ?? 0.05} />
        ))}
        {stage.rings.map((r, i) => {
          // A small light travelling along each ring, each at its own pace.
          const path = `M ${stage.cx - r.rx} ${stage.cy} a ${r.rx} ${r.ry} 0 1 0 ${2 * r.rx} 0 a ${r.rx} ${r.ry} 0 1 0 ${-2 * r.rx} 0`
          const dur = 16 + i * 7
          return (
            <circle key={`c${i}`} className="mn-comet" r={i === 0 ? 7 : 9} fill={`url(#comet-${stage.w})`}>
              <animateMotion dur={`${dur}s`} begin={`${-i * 5}s`} repeatCount="indefinite" path={path} />
            </circle>
          )
        })}
      </svg>
      {list.map((sp, i) => {
        const o = offers[i % offers.length]
        return (
          <div
            key={i}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: sp.x, top: sp.y, zIndex: sp.z, opacity: sp.opacity }}
          >
            <div
              className="mn-orbit-icon overflow-hidden bg-white/[0.06] shadow-[0_20px_40px_-14px_rgba(0,0,0,0.9)] ring-1 ring-white/[0.14]"
              style={{ width: sp.size, height: sp.size, borderRadius: Math.round(sp.size * 0.26), animationDelay: `${-(i % 7) * 0.85}s` }}
            >
              <OfferIcon src={o.image} name={o.name} className="h-full w-full text-[18px]" />
            </div>
          </div>
        )
      })}
      <div
        className="mn-core absolute z-[2] flex -translate-x-1/2 -translate-y-1/2 items-center justify-center bg-[linear-gradient(145deg,#8E73FF,#4B2FE0)]"
        style={{ left: stage.cx, top: stage.cy, width: stage.core, height: stage.core, borderRadius: Math.round(stage.core * 0.3) }}
      >
        <OfferZoroLogo className="h-auto w-[52%] text-white" />
      </div>
    </div>
  )
}

function OrbitChip({ icon, title, text, tone, className }: { icon: ReactNode; title: string; text: string; tone: string; className?: string }) {
  return (
    <div className={cn("mn-glass absolute z-[4] flex items-center gap-2.5 rounded-2xl py-2.5 pl-2.5 pr-4 text-left shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)]", className)}>
      <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", tone)}>{icon}</span>
      <span className="min-w-0">
        <span className="block text-[13.5px] font-semibold leading-tight text-white">{title}</span>
        <span className="mt-0.5 block text-[12px] leading-tight text-white/45">{text}</span>
      </span>
    </div>
  )
}

/**
 * Real offer logos circling the OfferZoro symbol. The phone and computer
 * layouts are both in the page; the logos load lazily, so a phone only
 * downloads the ones in the layout it actually shows.
 */
function Orbit({ offers }: { offers: LandingOffer[] }) {
  const icons = offers.length >= 6 ? offers : SAMPLE_OFFERS
  const chips = (
    <>
      <OrbitChip
        icon={<Check className="h-4 w-4" strokeWidth={3} />}
        tone="bg-[#34D399]/15 text-[#34D399]"
        title="Conversion approved"
        text="Postback sent · just now"
        className="left-[3%] top-0 md:left-[5%] md:top-[9%]"
      />
      <OrbitChip
        icon={<CurrencyToken className="h-4 w-4" />}
        tone="bg-[#7C5CFF]/20 text-[#B2A4FF]"
        title="+2,400 Coins"
        text="credited to user_8213"
        className="bottom-0 right-[3%] md:bottom-[8%] md:right-[5%]"
      />
    </>
  )
  return (
    <div aria-hidden="true" className="relative mt-8 w-full overflow-hidden sm:mt-10">
      {/* Phone */}
      <div className="relative mx-auto h-[400px] w-full max-w-[420px] md:hidden">
        <OrbitStage stage={PHONE_STAGE} offers={icons} className="left-1/2 -translate-x-1/2" />
        {chips}
      </div>
      {/* Tablet and computer: the same stage, scaled to fit */}
      <div className="relative mx-auto hidden h-[404px] w-full max-w-[1200px] md:block lg:h-[504px] xl:h-[560px]">
        <OrbitStage
          stage={DESKTOP_STAGE}
          offers={icons}
          className="left-1/2 origin-top -translate-x-1/2 scale-[0.72] lg:scale-[0.9] xl:scale-100"
        />
        {chips}
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*                               Live offer logos                             */
/* -------------------------------------------------------------------------- */

function LogoPill({ offer }: { offer: LandingOffer }) {
  return (
    <li className="px-1.5 sm:px-2">
      <div className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] py-2 pl-2 pr-5">
        <OfferIcon src={offer.image} name={offer.name} className="h-10 w-10 shrink-0 rounded-[11px] text-[14px] ring-1 ring-white/10" />
        <div className="min-w-0">
          <p className="max-w-[180px] truncate text-[14px] font-semibold text-white">{offer.name}</p>
          <p className="text-[12px] text-white/45">{offer.platform}</p>
        </div>
      </div>
    </li>
  )
}

export function LiveOffers({ offers }: { offers: LandingOffer[] }) {
  // Only real offers from the live feed are shown here, never samples.
  if (offers.length < 6) return null
  const items = offers.slice(0, 32)
  const half = Math.ceil(items.length / 2)
  const rows = [items.slice(0, half), items.slice(half).length >= 4 ? items.slice(half) : items.slice(0, half).reverse()]
  return (
    <section aria-labelledby="live-offers-title" className="pt-20 sm:pt-28">
      <Container>
        <SectionHeading
          align="left"
          eyebrow="Live right now"
          title={<span id="live-offers-title">Brands your users already know.</span>}
          text="Real offers from our live feed, refreshed every day and shown to each user in their own country."
        />
      </Container>
      <div className="mt-10 space-y-3 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)] sm:space-y-4">
        {rows.map((row, r) => (
          <ul key={r} className={cn("flex w-max", r === 0 ? "home-marquee" : "home-marquee-rev")}>
            {[...row, ...row].map((offer, i) => (
              <LogoPill key={`${offer.id}-${i}`} offer={offer} />
            ))}
          </ul>
        ))}
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                         What we bring: two products                        */
/* -------------------------------------------------------------------------- */

function ProductCard({
  tag,
  tone,
  title,
  text,
  links,
  children,
}: {
  tag: string
  tone: "violet" | "cyan"
  title: string
  text: string
  links: { href: string; label: string }[]
  children: ReactNode
}) {
  return (
    <Reveal className="mn-edge mn-spot flex h-full flex-col overflow-hidden rounded-[26px] bg-[#0B0C14] p-6 sm:p-9">
      <span
        className={cn(
          "inline-flex w-fit rounded-full px-2.5 py-1 text-[12px] font-semibold",
          tone === "violet" ? "bg-[#7C5CFF]/15 text-[#B2A4FF]" : "bg-[#5FD4FF]/[0.12] text-[#7FDCFF]",
        )}
      >
        {tag}
      </span>
      <h3 className="mt-4 text-balance font-display text-[24px] font-semibold leading-[1.12] tracking-[-0.03em] text-white sm:text-[28px]">{title}</h3>
      <p className="mt-3 max-w-[480px] text-[15.5px] leading-[1.65] text-white/60">{text}</p>
      <div className="mt-7">{children}</div>
      <div className="mt-auto flex flex-wrap gap-x-7 gap-y-2 pt-7">
        {links.map((l) => (
          <ArrowLink key={l.href} href={l.href}>
            {l.label}
          </ArrowLink>
        ))}
      </div>
    </Reveal>
  )
}

function MiniWall({ offers }: { offers: LandingOffer[] }) {
  return (
    <div className="rounded-[18px] border border-white/[0.08] bg-white/[0.025] p-3 sm:p-4">
      <div className="flex items-center justify-between px-1 pb-2">
        <span className="text-[12.5px] font-medium text-white/50">Your wall · paid in Coins</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] py-0.5 pl-1 pr-2 text-[12px] font-semibold tabular-nums text-white">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#7C5CFF]/25 text-[#B2A4FF]">
            <CurrencyToken className="h-3 w-3" />
          </span>
          2,450
        </span>
      </div>
      <ul className="divide-y divide-white/[0.07]">
        {offers.map((o) => (
          <li key={o.id} className="flex items-center gap-3 px-1 py-2.5">
            <OfferIcon src={o.image} name={o.name} className="h-10 w-10 shrink-0 rounded-[11px] text-[14px] ring-1 ring-white/10" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold text-white">{o.name}</p>
              <p className="truncate text-[12px] text-white/45">
                {o.category} · {o.platform}
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#6F52FF] px-2 py-1 text-[12.5px] font-bold tabular-nums text-white shadow-[0_6px_16px_-6px_rgba(111,82,255,0.9)]">
              <CurrencyToken className="h-3.5 w-3.5" />+{fmt(o.points)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

const CAMPAIGN_EVENTS = [
  { label: "Install and open", payout: "$0.40", done: true },
  { label: "Reach level 10", payout: "$1.20", done: true },
  { label: "Reach level 30", payout: "$3.00", done: false },
]

/** A sample advertiser campaign (the sample game, clearly labelled). */
function CampaignCard() {
  return (
    <div className="rounded-[18px] border border-white/[0.08] bg-white/[0.025] p-4">
      <div className="flex items-center gap-3">
        <OfferIcon src={SAMPLE_OFFERS[0].image} name={SAMPLE_OFFERS[0].name} className="h-10 w-10 shrink-0 rounded-[11px] text-[14px]" />
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold text-white">{SAMPLE_OFFERS[0].name}</p>
          <p className="truncate text-[12px] text-white/45">Pay per event · 3 steps</p>
        </div>
        <span className="ml-auto shrink-0 rounded-full border border-white/10 px-2 py-0.5 text-[11px] font-medium text-white/50">Example</span>
      </div>
      <ol className="mt-4 space-y-2.5">
        {CAMPAIGN_EVENTS.map((e) => (
          <li key={e.label} className="flex items-center gap-2.5 text-[13.5px]">
            {e.done ? <BadgeCheck className="h-4 w-4 shrink-0 text-[#34D399]" /> : <CircleDashed className="h-4 w-4 shrink-0 text-white/30" />}
            <span className={e.done ? "text-white/85" : "text-white/50"}>{e.label}</span>
            <span className="ml-auto font-semibold tabular-nums text-white">{e.payout}</span>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex flex-wrap gap-1.5 border-t border-white/[0.07] pt-3.5">
        {["US", "GB", "DE", "CA", "AU"].map((c) => (
          <span key={c} className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[11.5px] font-medium text-white/70">
            {c}
          </span>
        ))}
        {["Android", "iOS"].map((d) => (
          <span key={d} className="rounded-md bg-[#5FD4FF]/[0.12] px-1.5 py-0.5 text-[11.5px] font-medium text-[#7FDCFF]">
            {d}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Three offers with different rewards, so the sample wall doesn't repeat one number. */
function pickVaried(list: LandingOffer[]): LandingOffer[] {
  const out: LandingOffer[] = []
  const seen = new Set<number>()
  for (const o of list) {
    if (o.points > 0 && !seen.has(o.points)) {
      seen.add(o.points)
      out.push(o)
    }
    if (out.length === 3) return out
  }
  for (const o of list) {
    if (out.length === 3) break
    if (!out.includes(o)) out.push(o)
  }
  return out
}

export function Products({ offers }: { offers: LandingOffer[] }) {
  const wall = offers.length >= 6 ? pickVaried(offers.slice(3)) : SAMPLE_OFFERS.slice(0, 3)
  return (
    <section className="pt-20 sm:pt-28">
      <Container>
        <SectionHeading
          align="left"
          eyebrow="One platform, two sides"
          title="Built for growth teams and app builders."
          text="Whether you're buying users or rewarding them, OfferZoro runs both sides of the same marketplace."
        />
        <div className="mt-12 grid gap-5 lg:grid-cols-2 lg:gap-6">
          <ProductCard
            tag="For publishers"
            tone="violet"
            title="A rewarded wall that looks like your app."
            text="Your currency, your colours, your rates. Embed it with one link and earn on every offer your users complete."
            links={[
              { href: "/publishers", label: "Explore the offerwall" },
              { href: "/docs", label: "Read the docs" },
            ]}
          >
            <MiniWall offers={wall} />
          </ProductCard>
          <ProductCard
            tag="For advertisers"
            tone="cyan"
            title="Pay for actions, not impressions."
            text="Reach people who choose to try your app, and pay when they reach the milestone you set: an install, a sign-up, a level or a purchase."
            links={[
              { href: "/advertisers", label: "Advertise with OfferZoro" },
              { href: "/contact?topic=advertising", label: "Talk to our team" },
            ]}
          >
            <CampaignCard />
          </ProductCard>
        </div>
      </Container>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                               Featured offers                              */
/* -------------------------------------------------------------------------- */

export function FeaturedOffers({ data }: { data: LandingData }) {
  const offers = data.offers
  if (offers.length < 8) return null
  const total = data.stats && data.stats.liveOffers >= 50 ? display(data.stats.liveOffers) : null
  return (
    <section aria-labelledby="featured-title" className="relative pt-20 sm:pt-28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-24 h-[520px] w-[1100px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(124,92,255,0.12),transparent)]"
      />
      <Container className="relative">
        <SectionHeading
          align="left"
          eyebrow="Live offers"
          title={<span id="featured-title">Games, apps and sign-ups that pay.</span>}
          text="A few of the offers running on OfferZoro today. Every wall shows the offers available in each user's country, refreshed daily."
          action={<ArrowLink href="/sign-up">{total ? `Join free to see all ${total} offers` : "Join free to see every offer"}</ArrowLink>}
        />
        <ul className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {(offers.length >= 16 ? offers.slice(6, 14) : offers.slice(0, 8)).map((o) => (
            <li
              key={o.id}
              className="group mn-spot mn-lift overflow-hidden rounded-[22px] border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.05]"
            >
              <div className="relative h-[124px] overflow-hidden sm:h-[156px]">
                <OfferIcon src={o.image} name={o.name} className="absolute inset-0 h-full w-full scale-[1.7] opacity-55 blur-2xl" />
                <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-transparent to-[#05060A]/50" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <OfferIcon
                    src={o.image}
                    name={o.name}
                    className="h-[66px] w-[66px] rounded-[18px] text-[22px] shadow-[0_18px_36px_-12px_rgba(0,0,0,0.75)] ring-1 ring-white/25 transition-transform duration-300 group-hover:scale-105 sm:h-[84px] sm:w-[84px] sm:rounded-[22px]"
                  />
                </div>
                <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/45 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                  Live
                </span>
              </div>
              <div className="p-3.5 sm:p-4">
                <p className="truncate text-[14px] font-semibold text-white sm:text-[15px]">{o.name}</p>
                <p className="mt-0.5 truncate text-[12.5px] text-white/50">
                  {o.platform} · {o.type}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                                How it works                                */
/* -------------------------------------------------------------------------- */

const STEPS = [
  { title: "Create your wall", text: "Pick a name, currency and colours. There's no SDK to install." },
  { title: "Add one link", text: "Open the wall in your app or site with each user's ID, and set your postback URL." },
  { title: "Earn on every action", text: "Users complete offers, conversions show up in your dashboard, and you're paid from $50." },
]

export function HowItWorks() {
  return (
    <section className="pt-20 sm:pt-28">
      <Container>
        <SectionHeading
          align="left"
          eyebrow="How it works"
          title="Live in three steps."
          text="From sign-up to your first conversion, without an SDK or a sales call."
          action={<ArrowLink href="/docs">Read the integration guide</ArrowLink>}
        />
        <ol className="mt-12 grid gap-4 md:grid-cols-3 md:gap-5">
          {STEPS.map((s, i) => (
            <Reveal as="li" key={s.title} delay={i * 80} className="h-full">
              <div className="group mn-spot mn-lift relative h-full overflow-hidden rounded-[22px] border border-white/[0.08] bg-white/[0.025] p-6 sm:p-7">
                <div className="flex items-center gap-3">
                  <span className="mn-outline-num font-display text-[44px] font-semibold leading-none">{String(i + 1).padStart(2, "0")}</span>
                  {i < STEPS.length - 1 && (
                    <span aria-hidden="true" className="hidden h-px flex-1 bg-gradient-to-r from-white/20 via-white/[0.08] to-transparent md:block" />
                  )}
                </div>
                <p className="mt-6 text-[18px] font-semibold tracking-[-0.02em] text-white">{s.title}</p>
                <p className="mt-2 text-[15px] leading-relaxed text-white/60">{s.text}</p>
              </div>
            </Reveal>
          ))}
        </ol>
      </Container>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                          Built in, with global reach                       */
/* -------------------------------------------------------------------------- */

const BUILT_IN: { icon: Icon; title: string; text: string }[] = [
  { icon: ShieldCheck, title: "Fraud screening", text: "VPN and proxy checks, IP risk scoring and country matching keep conversions clean." },
  { icon: Webhook, title: "Real-time postbacks", text: "Your server hears about every conversion, with the user ID and the reward to credit." },
  { icon: Wallet, title: "Payouts from $50", text: "Request a payout by PayPal, wire transfer or crypto once your balance reaches $50." },
  { icon: Palette, title: "Your brand", text: "Your currency name, exchange rate and colours on every wall, in light or dark." },
]

function FeatureTile({ icon: TileIcon, title, text, delay }: { icon: Icon; title: string; text: string; delay: number }) {
  return (
    <Reveal delay={delay} className="h-full">
      <div className="mn-spot mn-lift flex h-full items-start gap-4 rounded-[22px] border border-white/[0.08] bg-white/[0.025] p-5 sm:block sm:rounded-[24px] sm:p-7">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7C5CFF]/15 text-[#B2A4FF] ring-1 ring-inset ring-[#7C5CFF]/25">
          <TileIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-[16.5px] font-semibold tracking-[-0.015em] text-white sm:mt-5 sm:text-[17px]">{title}</p>
          <p className="mt-1 text-[14.5px] leading-relaxed text-white/60 sm:mt-2">{text}</p>
        </div>
      </div>
    </Reveal>
  )
}

export function BuiltIn({ data }: { data: LandingData }) {
  const s = data.stats
  const reach = s && s.countries >= 10 && s.topCountries.length >= 6 ? s : null
  const names = new Intl.DisplayNames(["en"], { type: "region" })
  const shown = reach ? reach.topCountries.slice(0, 8) : []
  const more = reach ? Math.max(0, reach.countries - shown.length) : 0
  const [first, ...rest] = BUILT_IN
  return (
    <section className="pt-20 sm:pt-28">
      <Container>
        <SectionHeading align="left" eyebrow="Built in" title="Everything a reward economy needs." />
        {reach ? (
          <div className="mt-10 grid gap-3 sm:mt-12 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Reveal className="mn-edge mn-spot relative overflow-hidden rounded-[24px] bg-[#0B0C14] p-6 sm:p-8 md:col-span-2">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-24 -top-24 h-[340px] w-[340px] rounded-full bg-[radial-gradient(closest-side,rgba(95,212,255,0.16),transparent)]"
              />
              <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-[#5FD4FF]/[0.12] text-[#7FDCFF] ring-1 ring-inset ring-[#5FD4FF]/25">
                <Globe2 className="h-5 w-5" />
              </span>
              <p className="relative mt-5 font-display text-[26px] font-semibold leading-tight tracking-[-0.03em] text-white sm:text-[32px]">
                Offers in {display(reach.countries)} countries
              </p>
              <p className="relative mt-2 max-w-[520px] text-[15px] leading-relaxed text-white/60">
                Users only see offers available where they are. These markets have the most live offers right now.
              </p>
              <div className="relative mt-6 flex flex-wrap gap-2">
                {shown.map((code) => (
                  <span key={code} className="inline-flex items-center gap-2 rounded-full border border-white/[0.09] bg-white/[0.04] py-1 pl-1 pr-3 text-[13.5px] text-white/85">
                    <span className="flex h-6 min-w-8 items-center justify-center rounded-full bg-white/[0.08] px-1.5 text-[11px] font-semibold text-white/70">{code}</span>
                    {names.of(code) || code}
                  </span>
                ))}
                {more > 0 && (
                  <span className="inline-flex items-center rounded-full border border-dashed border-white/15 px-3 py-1 text-[13.5px] text-white/55">
                    +{more.toLocaleString("en-US")} more
                  </span>
                )}
              </div>
            </Reveal>
            <FeatureTile {...first} delay={80} />
            {rest.map((f, i) => (
              <FeatureTile key={f.title} {...f} delay={(i + 1) * 80} />
            ))}
          </div>
        ) : (
          <div className="mt-10 grid gap-3 sm:mt-12 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
            {BUILT_IN.map((f, i) => (
              <FeatureTile key={f.title} {...f} delay={i * 70} />
            ))}
          </div>
        )}
      </Container>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                                  Use cases                                 */
/* -------------------------------------------------------------------------- */

const USE_CASES: { icon: Icon; title: string; text: string; facts: string[] }[] = [
  { icon: Gamepad2, title: "Mobile games", text: "Let players earn gems or coins by trying other games and apps.", facts: ["In-game store", "Gems, coins"] },
  { icon: ClipboardList, title: "Survey & reward apps", text: "Give members more ways to earn between surveys.", facts: ["Earn tab", "Points"] },
  { icon: ShoppingBag, title: "Cashback & loyalty", text: "Add partner offers next to your cashback deals.", facts: ["Rewards page", "Cashback"] },
  { icon: Landmark, title: "Fintech & wallets", text: "Reward users with bonus balance for completing offers.", facts: ["Rewards hub", "Bonus cash"] },
  { icon: Users, title: "Communities", text: "Run an earn page for your Discord or Telegram members.", facts: ["Web link", "Server points"] },
  { icon: Globe2, title: "Websites & content", text: "Unlock premium content or credits through offers.", facts: ["Members area", "Credits"] },
]

export function UseCases() {
  return (
    <section className="pt-20 sm:pt-28">
      <Container>
        <SectionHeading
          align="left"
          eyebrow="Use cases"
          title="Fits any app with a currency."
          text="If your users collect something, a rewarded offerwall fits. Here's how different products put it to work."
        />
        <p className="mt-6 text-[13px] text-white/40 sm:hidden">Swipe to see all six →</p>
        <div className="mn-swipe -mx-5 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 pb-1 sm:mx-0 sm:mt-12 sm:grid sm:snap-none sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
          {USE_CASES.map((u, i) => (
            <Reveal key={u.title} delay={(i % 3) * 70} className="h-full w-[82%] max-w-[340px] shrink-0 snap-start sm:w-auto sm:max-w-none">
              <div className="mn-spot mn-lift flex h-full flex-col rounded-[22px] border border-white/[0.08] bg-white/[0.025] p-6 hover:bg-white/[0.04]">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.06] text-[#C2B6FF] ring-1 ring-inset ring-white/10">
                    <u.icon className="h-5 w-5" />
                  </span>
                  <h3 className="text-[17px] font-semibold tracking-[-0.02em] text-white">{u.title}</h3>
                </div>
                <p className="mt-3 text-[15px] leading-relaxed text-white/60">{u.text}</p>
                <div className="mt-auto flex flex-wrap gap-1.5 pt-5">
                  {u.facts.map((f) => (
                    <span key={f} className="rounded-full bg-white/[0.05] px-2.5 py-1 text-[12px] text-white/60">
                      {f}
                    </span>
                  ))}
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                                     FAQ                                    */
/* -------------------------------------------------------------------------- */

export const FAQ_ITEMS: { q: string; a: string }[] = [
  {
    q: "What is OfferZoro?",
    a: "OfferZoro is a rewarded offerwall for apps and websites. Your users complete offers such as games, app installs and surveys to earn your in-app currency, and you earn on every conversion.",
  },
  {
    q: "How do I add the offerwall to my app or site?",
    a: "Create an offerwall in your publisher dashboard, then load https://offerzoro.com/offerwall/{API_KEY}/{USER_ID} in an iframe, a WebView or a new tab. The docs walk through each option.",
  },
  {
    q: "How are my users rewarded?",
    a: "Add a postback URL to your offerwall. When a user completes an offer, we call it with their user ID and reward so your server can credit them. You can send a test postback from your dashboard.",
  },
  {
    q: "When do I get paid?",
    a: "Once your balance reaches $50 you can request a payout by PayPal, wire transfer or crypto. Payments are processed on a NET-30 basis.",
  },
  {
    q: "Does it cost anything?",
    a: "No. Publisher accounts are free. Our team reviews new accounts, usually within 24 hours.",
  },
  {
    q: "I'm an advertiser. How do I run a campaign?",
    a: `Email us at ${SUPPORT_EMAIL} with your app or offer, target countries and payout, and our team will get back to you.`,
  },
]

export function Faq({ items = FAQ_ITEMS }: { items?: { q: string; a: string }[] }) {
  return (
    <section id="faq" className="scroll-mt-24 py-20 sm:py-28">
      <Container className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <Reveal>
          <Eyebrow>FAQ</Eyebrow>
          <h2 className="mt-4 text-[34px] font-semibold leading-[1.06] text-white sm:text-[46px]">Questions, answered.</h2>
          <p className="mt-4 text-[16px] leading-relaxed text-white/60">
            Can&apos;t find what you need? Read the{" "}
            <a href="/docs" className="font-medium text-[#C2B6FF] hover:underline">
              docs
            </a>{" "}
            or write to{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-[#C2B6FF] hover:underline">
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
        </Reveal>
        <Reveal delay={100} className="border-t border-white/[0.09]">
          {items.map((item) => (
            <details key={item.q} className="mn-faq group border-b border-white/[0.09]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-left text-[16.5px] font-medium text-white [&::-webkit-details-marker]:hidden">
                {item.q}
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/60 transition-[transform,background-color] group-open:rotate-45 group-open:bg-[#7C5CFF]/20 group-open:text-[#C2B6FF]">
                  <Plus className="h-4 w-4" />
                </span>
              </summary>
              <p className="-mt-1 pb-5 pr-12 text-[15.5px] leading-[1.7] text-white/60">{item.a}</p>
            </details>
          ))}
        </Reveal>
      </Container>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                             Contact band + form                            */
/* -------------------------------------------------------------------------- */

export function ContactBand({
  title = "Ready to grow with rewards?",
  text = "Join free in two minutes, or tell us about your app, audience or campaign and our team will reply by email.",
  topic = "advertising",
}: {
  title?: string
  text?: string
  topic?: "advertising" | "publishing" | "partnership" | "support" | "other"
}) {
  return (
    <section id="contact" className="scroll-mt-20 px-3 pb-8 pt-4 sm:px-5 sm:pb-12">
      <div className="mn-edge relative mx-auto max-w-[1240px] overflow-hidden rounded-[30px] bg-[#0B0C14]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(110%_80%_at_50%_0%,rgba(124,92,255,0.3),transparent_62%)]" />
        <div aria-hidden="true" className="mn-grain" />
        <div className="relative grid gap-12 px-5 py-14 sm:px-10 sm:py-16 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-14 lg:px-14 lg:py-20">
          <Reveal>
            <Eyebrow>Get in touch</Eyebrow>
            <h2 className="mt-4 text-balance text-[34px] font-semibold leading-[1.04] text-white sm:text-[50px]">{title}</h2>
            <p className="mt-5 max-w-[480px] text-[17px] leading-relaxed text-white/65">{text}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <CtaLink href="/sign-up">
                Get started free
                <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
              </CtaLink>
              <CtaLink href={`mailto:${SUPPORT_EMAIL}`} variant="outline">
                Email us
              </CtaLink>
            </div>
            <CheckList
              className="mt-9"
              items={[
                "Advertisers: share your goals, markets and the action you want to pay for",
                "Publishers: tell us about your app, site and audience",
                "Partners: networks and integrations are welcome",
              ]}
            />
          </Reveal>
          <Reveal delay={100}>
            <ContactForm defaultTopic={topic} className="border-white/[0.09] bg-white/[0.035] backdrop-blur-md" />
          </Reveal>
        </div>
      </div>
    </section>
  )
}
