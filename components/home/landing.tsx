import Link from "next/link"
import type { ComponentType, ReactNode } from "react"
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Coins,
  Crosshair,
  Globe2,
  Plus,
  Rocket,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Trophy,
  Wallet,
  Webhook,
} from "lucide-react"
import { BrandLockup } from "@/components/home/brand"
import { HEADER_OFFSET } from "@/components/home/header-offset"
import { OfferIcon } from "@/components/home/offer-icon"
import { CoinIcon, PhoneMockup } from "@/components/home/phone-mockup"
import { TaskChip } from "@/components/home/task-chip"
import { Reveal, Rise } from "@/components/home/reveal"
import { roundDownForDisplay, type LandingData, type LandingOffer } from "@/lib/landing-data"
import { cn } from "@/lib/utils"

type Icon = ComponentType<{ className?: string }>

export const SUPPORT_EMAIL = "support@offerzoro.com"
const ADVERTISE_HREF = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Advertising on OfferZoro")}`

/* -------------------------------------------------------------------------- */
/*                                   Shared                                   */
/* -------------------------------------------------------------------------- */

/** Soft halftone dots that fade out toward the edges. */
function Dots({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute bg-[radial-gradient(circle,rgba(10,159,220,0.42)_1.4px,transparent_1.8px)] bg-[size:15px_15px] [mask-image:radial-gradient(closest-side,black,transparent)]",
        className,
      )}
    />
  )
}

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-[#E3F5FD] px-4 py-1.5 text-[14px] font-semibold text-[#0279B0]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#0A9FDC]" />
      {children}
    </span>
  )
}

function PrimaryLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  const classes = cn(
    "group inline-flex items-center justify-center gap-2 rounded-full bg-[#001F33] px-7 py-4 text-[16px] font-semibold text-white shadow-[0_14px_34px_-16px_rgba(0,31,51,0.9)] transition hover:bg-[#0B3350]",
    className,
  )
  const inner = (
    <>
      {children}
      <ArrowRight className="h-[18px] w-[18px] transition group-hover:translate-x-0.5" />
    </>
  )
  return href.startsWith("/") ? (
    <Link href={href} className={classes}>
      {inner}
    </Link>
  ) : (
    <a href={href} className={classes}>
      {inner}
    </a>
  )
}

function SecondaryLink({ href, children }: { href: string; children: ReactNode }) {
  const classes =
    "inline-flex items-center justify-center gap-2 rounded-full bg-white px-7 py-4 text-[16px] font-semibold text-[#001F33] ring-1 ring-inset ring-[#001F33]/10 transition hover:bg-[#F4F9FC]"
  return href.startsWith("/") || href.startsWith("#") ? (
    <Link href={href} className={classes}>
      {children}
    </Link>
  ) : (
    <a href={href} className={classes}>
      {children}
    </a>
  )
}

/* -------------------------------------------------------------------------- */
/*                                    Hero                                    */
/* -------------------------------------------------------------------------- */

const TASKS = [
  { label: "Install & open", points: 20 },
  { label: "Play tutorial", points: 60 },
  { label: "Reach level 10", points: 180 },
  { label: "Take a survey", points: 250 },
  { label: "Reach level 25", points: 600 },
  { label: "Unlock VIP", points: 1500 },
]

function heroFacts(data: LandingData): { icon: Icon; tint: string; text: string }[] {
  const live = data.stats && data.stats.liveOffers >= 50 ? roundDownForDisplay(data.stats.liveOffers) : null
  const countries = data.stats && data.stats.countries >= 10 ? roundDownForDisplay(data.stats.countries) : null
  return [
    { icon: Rocket, tint: "text-[#0A9FDC]", text: "Free for publishers" },
    live
      ? { icon: Star, tint: "text-[#F5B70A]", text: `${live.value}${live.plus ? "+" : ""} live offers` }
      : { icon: Star, tint: "text-[#F5B70A]", text: "Games, apps & surveys" },
    countries
      ? { icon: Globe2, tint: "text-[#D9409C]", text: `${countries.value}${countries.plus ? "+" : ""} countries` }
      : { icon: Webhook, tint: "text-[#D9409C]", text: "Real-time postbacks" },
  ]
}

export function Hero({ data }: { data: LandingData }) {
  return (
    <section className={cn("relative isolate overflow-hidden", HEADER_OFFSET)}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,#B8F1FF_0%,#CDF3FF_38%,#E9F8FD_74%,#FFFFFF_100%)]"
      />

      <div className="mx-auto max-w-[1180px] px-5 pt-8 sm:px-6 sm:pt-12">
        <div className="mx-auto max-w-[940px] text-center">
          <Rise>
            <h1 className="text-balance text-[44px] font-bold leading-[1.02] tracking-[-0.035em] text-[#001F33] sm:text-[64px] lg:text-[78px]">
              Your users get rewarded. You get paid.
            </h1>
          </Rise>
          <Rise delay={80}>
            <p className="mx-auto mt-5 max-w-[680px] text-pretty text-[18px] font-medium leading-[1.5] text-[#001F33]/80 sm:text-[22px]">
              A rewarded offerwall for apps and websites. Users earn your in-app currency, and you earn on every completed offer.
            </p>
          </Rise>
          <Rise delay={160}>
            <ul className="mt-7 flex flex-wrap items-center justify-center gap-x-7 gap-y-3">
              {heroFacts(data).map(({ icon: FactIcon, tint, text }) => (
                <li key={text} className="flex items-center gap-2.5 text-[16px] text-[#001F33] sm:text-[19px]">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-[0_6px_16px_-8px_rgba(0,31,51,0.35)]">
                    <FactIcon className={cn("h-4 w-4", tint)} />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          </Rise>
          <Rise delay={240}>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <PrimaryLink href="/sign-up">Start earning</PrimaryLink>
              <SecondaryLink href={ADVERTISE_HREF}>Advertise with us</SecondaryLink>
            </div>
          </Rise>
        </div>

        <Rise delay={320} y={48}>
          <div className="relative mx-auto mt-12 h-[690px] max-w-[1080px] sm:mt-14 sm:h-[760px]">
            <Dots className="left-1/2 top-[-40px] h-[720px] w-[1100px] -translate-x-1/2" />

            {/* Left column of tasks */}
            <TaskChip n={1} {...TASKS[0]} className="left-[2%] top-[70px] hidden rotate-[9deg] lg:block" />
            <TaskChip n={2} {...TASKS[1]} delayed className="left-[0%] top-[215px] hidden -rotate-[2deg] lg:block" />
            <TaskChip n={3} {...TASKS[2]} className="left-[3%] top-[360px] hidden -rotate-[10deg] lg:block" />
            {/* Right column */}
            <TaskChip n={4} {...TASKS[3]} delayed className="right-[2%] top-[70px] hidden -rotate-[4deg] lg:block" />
            <TaskChip n={5} {...TASKS[4]} className="right-[0%] top-[215px] hidden rotate-[3deg] lg:block" />
            <TaskChip n={6} {...TASKS[5]} delayed className="right-[3%] top-[360px] hidden rotate-[10deg] lg:block" />
            {/* Tablets: two chips beside the phone (phones show the phone alone) */}
            <TaskChip n={1} {...TASKS[0]} className="left-0 top-[110px] hidden origin-left -rotate-[6deg] scale-[0.82] md:block lg:hidden" />
            <TaskChip n={3} {...TASKS[2]} delayed className="right-0 top-[360px] hidden origin-right rotate-[6deg] scale-[0.82] md:block lg:hidden" />

            <div className="absolute left-1/2 top-0 z-10 -translate-x-1/2">
              <PhoneMockup offers={data.offers} />
            </div>
          </div>
        </Rise>
      </div>
      <div aria-hidden="true" className="h-10 bg-gradient-to-b from-transparent to-white sm:h-16" />
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                               Live offer strip                             */
/* -------------------------------------------------------------------------- */

export function LiveOffers({ offers }: { offers: LandingOffer[] }) {
  if (offers.length < 6) return null
  const items = offers.slice(0, 14)

  return (
    <section aria-label="Offers live on OfferZoro" className="bg-white pt-6 sm:pt-10">
      <p className="text-center text-[15px] font-semibold uppercase tracking-[0.14em] text-[#7C909F]">
        Live on OfferZoro right now
      </p>
      <div className="relative mt-6 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
        <ul className="home-marquee flex w-max">
          {[...items, ...items].map((offer, i) => (
            <li key={`${offer.id}-${i}`} aria-hidden={i >= items.length} className="pr-3">
              <div className="flex items-center gap-3 rounded-full bg-[#F4F9FC] py-2 pl-2 pr-5 ring-1 ring-[#001F33]/[0.05]">
                <OfferIcon src={offer.image} name={offer.name} className="h-10 w-10 rounded-full text-sm" />
                <span className="whitespace-nowrap text-[16px] font-semibold tracking-[-0.01em] text-[#001F33]">{offer.name}</span>
                <span className="whitespace-nowrap text-[13px] text-[#7C909F]">{offer.category}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                                 Statement                                  */
/* -------------------------------------------------------------------------- */

export function Statement() {
  return (
    <section className="bg-white px-5 pt-20 sm:px-6 sm:pt-28">
      <Reveal className="mx-auto max-w-[860px] text-center">
        <h2 className="text-balance text-[34px] font-semibold leading-[1.12] tracking-[-0.035em] text-[#001F33] sm:text-[48px]">
          Rewarded advertising that is fair to everyone
        </h2>
        <p className="mx-auto mt-6 max-w-[760px] text-pretty text-[18px] leading-[1.65] text-[#001F33]/80 sm:text-[20px]">
          OfferZoro connects advertisers with apps and websites that reward their users. Advertisers pay for completed
          actions, publishers earn on every conversion, and users get paid for their time in the currency they already
          use.
        </p>
      </Reveal>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                                 Feature cards                              */
/* -------------------------------------------------------------------------- */

function CurrencyVisual() {
  return (
    <div className="flex flex-col items-start gap-3">
      <div className="flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[15px] font-semibold text-[#001F33] shadow-[0_12px_30px_-16px_rgba(0,31,51,0.45)]">
        <span className="text-[#7C909F]">1 USD</span>
        <span className="text-[#7C909F]">=</span>
        <CoinIcon className="h-5 w-5" />
        100 Coins
      </div>
      <div className="flex items-center gap-2 rounded-full bg-white/70 px-3 py-2 text-[13px] font-medium text-[#001F33]">
        Theme
        {["#0A9FDC", "#5F2FC6", "#10B981", "#F59E0B"].map((c) => (
          <span key={c} className="h-5 w-5 rounded-full ring-2 ring-white" style={{ backgroundColor: c }} />
        ))}
      </div>
    </div>
  )
}

function PostbackVisual() {
  const rows = [
    ["user_8213", "+250"],
    ["user_1907", "+600"],
    ["user_4410", "+60"],
  ]
  return (
    <div className="w-full space-y-2 font-mono text-[12.5px]">
      <p className="px-1 text-[11px] uppercase tracking-[0.12em] text-white/45">Postback log</p>
      {rows.map(([user, reward]) => (
        <div key={user} className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.07] px-3 py-2.5 ring-1 ring-white/10">
          <span className="flex min-w-0 items-center gap-2">
            <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 text-emerald-300">200</span>
            <span className="truncate text-[#7DD3FC]">{user}</span>
          </span>
          <span className="shrink-0 text-white">{reward}</span>
        </div>
      ))}
    </div>
  )
}

function FraudVisual() {
  return (
    <div className="w-full space-y-2">
      {[
        { label: "VPN or proxy", value: "Blocked", tone: "bg-rose-100 text-rose-700" },
        { label: "IP risk score", value: "Low", tone: "bg-emerald-100 text-emerald-700" },
        { label: "Country match", value: "Passed", tone: "bg-emerald-100 text-emerald-700" },
      ].map((row) => (
        <div key={row.label} className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 text-[14px] text-[#001F33] shadow-[0_10px_24px_-18px_rgba(0,31,51,0.5)]">
          <span className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#5F2FC6]" />
            {row.label}
          </span>
          <span className={cn("rounded-full px-2.5 py-0.5 text-[12px] font-semibold", row.tone)}>{row.value}</span>
        </div>
      ))}
    </div>
  )
}

function EmbedVisual() {
  return (
    <div className="w-full rounded-2xl bg-[#001F33] p-4 font-mono text-[12.5px] leading-relaxed text-white/80 shadow-[0_18px_40px_-20px_rgba(0,31,51,0.8)]">
      <p className="text-[#F9A8D4]">&lt;iframe</p>
      <p className="break-all pl-3">
        <span className="text-[#A6E1F8]">src</span>=<span className="text-[#86EFAC]">&quot;offerzoro.com/offerwall/</span>
        <span className="text-[#FCD34D]">{"{key}"}</span>
        <span className="text-[#86EFAC]">/</span>
        <span className="text-[#FCD34D]">{"{user}"}</span>
        <span className="text-[#86EFAC]">&quot;</span>
      </p>
      <p className="text-[#F9A8D4]">/&gt;</p>
    </div>
  )
}

const FEATURES: { title: string; text: string; card: string; textTone: string; visual: ReactNode }[] = [
  {
    title: "Your currency, your rules",
    text: "Name your coins, set the exchange rate and match the offerwall to your brand colors.",
    card: "bg-[linear-gradient(160deg,#C9F1FF,#EAF8FE)]",
    textTone: "text-[#001F33]",
    visual: <CurrencyVisual />,
  },
  {
    title: "Real-time postbacks",
    text: "Your server hears about every completed offer at once, with the user ID and reward to credit.",
    card: "bg-[linear-gradient(160deg,#0A2B47,#001F33)]",
    textTone: "text-white",
    visual: <PostbackVisual />,
  },
  {
    title: "Fraud screening built in",
    text: "VPN and proxy checks, IP risk scoring and country matching keep conversions clean.",
    card: "bg-[linear-gradient(160deg,#E6DEFF,#F5F2FF)]",
    textTone: "text-[#001F33]",
    visual: <FraudVisual />,
  },
  {
    title: "No SDK to install",
    text: "If your app can open a web page, it can run OfferZoro: an iframe, a WebView or a new tab.",
    card: "bg-[linear-gradient(160deg,#CFF7EE,#ECFBF7)]",
    textTone: "text-[#001F33]",
    visual: <EmbedVisual />,
  },
]

export function Features() {
  return (
    <section className="bg-white px-4 pt-20 sm:px-6 sm:pt-28">
      <div className="mx-auto max-w-[1180px]">
        <Reveal className="mx-auto max-w-[720px] text-center">
          <Eyebrow>Built to perform</Eyebrow>
          <h2 className="mt-5 text-balance text-[34px] font-semibold leading-[1.1] tracking-[-0.035em] text-[#001F33] sm:text-[48px]">
            Everything you need to monetize with rewards
          </h2>
        </Reveal>
        <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={i * 90} className={cn("flex min-h-[380px] flex-col rounded-[28px] p-6", f.card)}>
              <div className="flex flex-1 items-center">{f.visual}</div>
              <h3 className={cn("mt-6 text-[22px] font-semibold tracking-[-0.025em]", f.textTone)}>{f.title}</h3>
              <p className={cn("mt-2 text-[15px] leading-relaxed", f.textTone === "text-white" ? "text-white/70" : "text-[#001F33]/70")}>
                {f.text}
              </p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                                How it works                                */
/* -------------------------------------------------------------------------- */

function MiniScreen({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[250px] rounded-[30px] bg-[#001F33] p-[6px] shadow-[0_30px_60px_-30px_rgba(0,31,51,0.9)]">
      <div className="h-[262px] rounded-[25px] bg-[#0A2943] p-4">{children}</div>
    </div>
  )
}

function SignUpScreen() {
  return (
    <MiniScreen>
      <p className="text-[13px] font-semibold text-white">Create your account</p>
      <div className="mt-4 space-y-2.5">
        {["Your name", "you@studio.com", "••••••••••"].map((v) => (
          <div key={v} className="rounded-xl bg-white/[0.08] px-3 py-2.5 text-[12px] text-white/60 ring-1 ring-white/10">
            {v}
          </div>
        ))}
      </div>
      <div className="mt-4 rounded-full bg-[#0A9FDC] py-2.5 text-center text-[12px] font-semibold text-white">Create account</div>
    </MiniScreen>
  )
}

function SetupScreen() {
  return (
    <MiniScreen>
      <p className="text-[13px] font-semibold text-white">Offerwall settings</p>
      <div className="mt-4 space-y-2.5 text-[12px]">
        <div className="flex items-center justify-between rounded-xl bg-white/[0.08] px-3 py-2.5 text-white/60 ring-1 ring-white/10">
          Currency <span className="font-semibold text-white">Coins</span>
        </div>
        <div className="flex items-center justify-between rounded-xl bg-white/[0.08] px-3 py-2.5 text-white/60 ring-1 ring-white/10">
          Per $1 <span className="font-semibold text-white">100</span>
        </div>
        <div className="flex items-center justify-between rounded-xl bg-white/[0.08] px-3 py-2.5 text-white/60 ring-1 ring-white/10">
          Color
          <span className="flex gap-1">
            <span className="h-4 w-4 rounded-full bg-[#0A9FDC]" />
            <span className="h-4 w-4 rounded-full bg-[#5F2FC6]" />
          </span>
        </div>
      </div>
      <div className="mt-4 flex items-center gap-2 text-[11px] text-white/50">
        <SlidersHorizontal className="h-3.5 w-3.5" /> Postback URL added
      </div>
    </MiniScreen>
  )
}

function EarnScreen() {
  return (
    <MiniScreen>
      <p className="text-[13px] font-semibold text-white">Activity</p>
      <div className="mt-4 space-y-2.5">
        {[
          ["Reach level 10", "+180"],
          ["Complete a survey", "+250"],
          ["Install & open", "+20"],
        ].map(([label, pts]) => (
          <div key={label} className="flex items-center justify-between rounded-xl bg-white/[0.08] px-3 py-2.5 ring-1 ring-white/10">
            <span className="flex items-center gap-2 text-[12px] text-white/80">
              <BadgeCheck className="h-4 w-4 text-emerald-400" />
              {label}
            </span>
            <span className="rounded-full bg-[#5F2FC6] px-2 py-0.5 text-[11px] font-semibold text-white">{pts}</span>
          </div>
        ))}
      </div>
      <p className="mt-4 text-[11px] text-white/50">Credited to your users automatically</p>
    </MiniScreen>
  )
}

const STEPS: { title: string; text: string; screen: ReactNode }[] = [
  {
    title: "Create your account",
    text: "Sign up for free. Our team reviews new publisher accounts, usually within 24 hours.",
    screen: <SignUpScreen />,
  },
  {
    title: "Set up your offerwall",
    text: "Name your currency, set the exchange rate and colors, and add your postback URL.",
    screen: <SetupScreen />,
  },
  {
    title: "Embed it and earn",
    text: "Load the offerwall in your app or site. Users earn rewards and you earn on every conversion.",
    screen: <EarnScreen />,
  },
]

export function HowItWorks() {
  return (
    <section id="how-it-works" className="relative isolate mt-20 scroll-mt-24 overflow-hidden px-4 pb-20 pt-20 sm:mt-28 sm:px-6 sm:pb-28 sm:pt-28">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#FFFFFF_0%,#E7F7FE_30%,#E7F7FE_70%,#FFFFFF_100%)]" />
      <Dots className="left-1/2 top-10 -z-10 h-[520px] w-[1200px] -translate-x-1/2 opacity-60" />
      <div className="mx-auto max-w-[1180px]">
        <Reveal className="mx-auto max-w-[720px] text-center">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="mt-5 text-balance text-[34px] font-semibold leading-[1.1] tracking-[-0.035em] text-[#001F33] sm:text-[48px]">
            Go live in three steps
          </h2>
          <p className="mx-auto mt-4 max-w-[520px] text-pretty text-[18px] leading-[1.6] text-[#001F33]/70">
            No SDK to install. If your app can open a web page, it can run OfferZoro.
          </p>
        </Reveal>
        <ol className="mt-14 grid grid-cols-1 gap-5 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <Reveal as="li" key={step.title} delay={i * 120} className="rounded-[28px] bg-white p-6 shadow-[0_24px_60px_-40px_rgba(0,31,51,0.45)] ring-1 ring-[#001F33]/[0.05] sm:p-7">
              {step.screen}
              <div className="mt-7 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#2BC7B4] to-[#1E78C8] text-[15px] font-bold text-white">
                  0{i + 1}
                </span>
                <h3 className="text-[21px] font-semibold tracking-[-0.025em] text-[#001F33]">{step.title}</h3>
              </div>
              <p className="mt-3 text-[16px] leading-relaxed text-[#001F33]/70">{step.text}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                        Publishers and advertisers                          */
/* -------------------------------------------------------------------------- */

function IconStack({ icons, from, to }: { icons: [Icon, Icon]; from: string; to: string }) {
  const [Big, Small] = icons
  return (
    <div className="relative h-[92px] w-[110px]">
      <span
        className="absolute left-0 top-0 flex h-[84px] w-[84px] items-center justify-center rounded-[26px] text-white shadow-[0_22px_40px_-18px_rgba(0,31,51,0.7),inset_0_2px_0_rgba(255,255,255,0.35)]"
        style={{ backgroundImage: `linear-gradient(145deg, ${from}, ${to})` }}
      >
        <Big className="h-10 w-10" />
      </span>
      <span className="absolute bottom-0 right-0 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#001F33] shadow-[0_16px_30px_-14px_rgba(0,31,51,0.6)]">
        <Small className="h-6 w-6" />
      </span>
    </div>
  )
}

function AudienceCard({
  id,
  label,
  title,
  points,
  cta,
  href,
  icons,
  from,
  to,
  tint,
}: {
  id: string
  label: string
  title: string
  points: string[]
  cta: string
  href: string
  icons: [Icon, Icon]
  from: string
  to: string
  tint: string
}) {
  return (
    <div id={id} className={cn("flex h-full scroll-mt-28 flex-col rounded-[32px] p-7 sm:p-10", tint)}>
      <IconStack icons={icons} from={from} to={to} />
      <p className="mt-8 text-[15px] font-semibold uppercase tracking-[0.12em] text-[#0279B0]">{label}</p>
      <h3 className="mt-2 text-balance text-[30px] font-semibold leading-[1.1] tracking-[-0.035em] text-[#001F33] sm:text-[38px]">{title}</h3>
      <ul className="mt-6 flex-1 space-y-3">
        {points.map((p) => (
          <li key={p} className="flex items-start gap-3 text-[16px] leading-snug text-[#001F33]/80">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#001F33] text-white">
              <Check className="h-3 w-3" />
            </span>
            {p}
          </li>
        ))}
      </ul>
      <div className="mt-8">
        <PrimaryLink href={href}>{cta}</PrimaryLink>
      </div>
    </div>
  )
}

export function Audiences() {
  return (
    <section className="bg-white px-4 sm:px-6">
      <div className="mx-auto grid max-w-[1180px] grid-cols-1 gap-4 lg:grid-cols-2">
        <Reveal className="h-full">
          <AudienceCard
            id="publishers"
            label="For publishers"
            title="Turn your traffic into revenue"
            points={[
              "Free account, reviewed within 24 hours",
              "Your own currency, exchange rate and colors",
              "Payouts by PayPal, wire transfer or crypto",
            ]}
            cta="Start monetizing"
            href="/sign-up"
            icons={[Wallet, Coins]}
            from="#22B8F0"
            to="#0279B0"
            tint="bg-[linear-gradient(160deg,#D2F4FF,#F1FBFF)]"
          />
        </Reveal>
        <Reveal delay={120} className="h-full">
          <AudienceCard
            id="advertisers"
            label="For advertisers"
            title="Reach users who want to engage"
            points={[
              "Pay for completed actions: installs, levels, sign-ups",
              "Target by country and device",
              "Fraud checks on every conversion",
            ]}
            cta="Launch a campaign"
            href={ADVERTISE_HREF}
            icons={[Crosshair, Trophy]}
            from="#8B5CF6"
            to="#5F2FC6"
            tint="bg-[linear-gradient(160deg,#ECE6FF,#F8F6FF)]"
          />
        </Reveal>
      </div>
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

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-24 bg-white px-4 pt-20 sm:px-6 sm:pt-28">
      <div className="mx-auto max-w-3xl">
        <Reveal className="text-center">
          <Eyebrow>FAQ</Eyebrow>
          <h2 className="mt-5 text-[34px] font-semibold leading-[1.1] tracking-[-0.035em] text-[#001F33] sm:text-[48px]">
            Questions, answered
          </h2>
        </Reveal>
        <Reveal delay={100}>
          <div className="mt-10 rounded-[28px] bg-[#F4F9FC] px-5 ring-1 ring-[#001F33]/[0.05] sm:px-8">
            {FAQ_ITEMS.map((item, i) => (
              <details key={item.q} className={cn("group py-5 sm:py-6", i > 0 && "border-t border-[#001F33]/[0.07]")}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-[17px] font-semibold tracking-[-0.01em] text-[#001F33] sm:text-[19px] [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#001F33] ring-1 ring-[#001F33]/10 transition group-open:rotate-45 group-open:bg-[#001F33] group-open:text-white">
                    <Plus className="h-4 w-4" />
                  </span>
                </summary>
                <p className="mt-3 pr-10 text-[16px] leading-[1.65] text-[#001F33]/70">{item.a}</p>
              </details>
            ))}
          </div>
        </Reveal>
        <p className="mt-6 text-center text-[15px] text-[#001F33]/70">
          More in the{" "}
          <Link href="/docs" className="font-semibold text-[#0279B0] underline-offset-4 hover:underline">
            publisher docs
          </Link>{" "}
          or at{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-[#0279B0] underline-offset-4 hover:underline">
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                               Closing call                                 */
/* -------------------------------------------------------------------------- */

export function ClosingCta() {
  return (
    <section className="bg-white px-3 pb-3 pt-20 sm:px-6 sm:pb-6 sm:pt-28">
      <Reveal y={40}>
        <div className="relative isolate mx-auto max-w-[1180px] overflow-hidden rounded-[36px] px-6 py-16 text-center sm:rounded-[44px] sm:py-24">
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#B8F1FF,#E5F8FE)]" />
          <Dots className="left-1/2 top-1/2 -z-10 h-[600px] w-[1100px] -translate-x-1/2 -translate-y-1/2 opacity-70" />
          <h2 className="mx-auto max-w-[760px] text-balance text-[36px] font-bold leading-[1.05] tracking-[-0.04em] text-[#001F33] sm:text-[58px]">
            Ready to reward your users?
          </h2>
          <p className="mx-auto mt-5 max-w-[520px] text-pretty text-[17px] leading-[1.6] text-[#001F33]/75 sm:text-[19px]">
            Create a free publisher account and add the offerwall to your app or site in minutes.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <PrimaryLink href="/sign-up">Create free account</PrimaryLink>
            <SecondaryLink href="/docs">Read the docs</SecondaryLink>
          </div>
        </div>
      </Reveal>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                                   Footer                                   */
/* -------------------------------------------------------------------------- */

const FOOTER_COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: "Publishers",
    links: [
      { label: "Create account", href: "/sign-up" },
      { label: "Log in", href: "/sign-in" },
      { label: "Documentation", href: "/docs" },
    ],
  },
  {
    title: "Advertisers",
    links: [
      { label: "Advertise with us", href: ADVERTISE_HREF },
      { label: "How it works", href: "/#how-it-works" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Privacy policy", href: "/privacy" },
      { label: "Terms of service", href: "/terms" },
      { label: "Contact", href: `mailto:${SUPPORT_EMAIL}` },
    ],
  },
]

export function SiteFooter() {
  return (
    <footer className="mt-3 bg-[#001F33] text-white sm:mt-6">
      <div className="mx-auto max-w-[1180px] px-5 pb-10 pt-14 sm:px-6 sm:pt-16">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="col-span-2 md:col-span-1">
            <BrandLockup />
            <p className="mt-4 max-w-[260px] text-[15px] leading-relaxed text-white/60">The rewarded offerwall for apps and websites.</p>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="mt-4 inline-flex items-center gap-2 text-[15px] font-medium text-white/85 hover:text-white">
              {SUPPORT_EMAIL}
            </a>
          </div>
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title}>
              <h3 className="text-[14px] font-semibold text-white">{column.title}</h3>
              <ul className="mt-4 space-y-3">
                {column.links.map((link) => (
                  <li key={link.label}>
                    {link.href.startsWith("/") ? (
                      <Link href={link.href} className="text-[15px] text-white/60 transition hover:text-white">
                        {link.label}
                      </Link>
                    ) : (
                      <a href={link.href} className="text-[15px] text-white/60 transition hover:text-white">
                        {link.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-14 border-t border-white/10 pt-6 text-[13px] text-white/50">
          © {new Date().getFullYear()} OfferZoro. All rights reserved.
        </div>
      </div>
    </footer>
  )
}
