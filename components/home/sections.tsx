import Link from "next/link"
import type { ComponentType, ReactNode } from "react"
import {
  AppWindow,
  ArrowRight,
  Banknote,
  ChartColumn,
  CheckCheck,
  Globe,
  Layers,
  Megaphone,
  Plus,
  Rocket,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Wallet,
  Webhook,
} from "lucide-react"
import { BrandLockup, BrandMark } from "@/components/home/brand"
import { OfferIcon } from "@/components/home/offer-icon"
import { Reveal, Rise } from "@/components/home/reveal"
import { CountUp } from "@/components/home/count-up"
import { FeatureBento } from "@/components/home/feature-bento"
import { CoinIcon, PhoneMockup, SAMPLE_OFFERS, formatPoints } from "@/components/home/phone-mockup"
import { roundDownForDisplay, type LandingData, type LandingOffer, type LandingStats } from "@/lib/landing-data"
import { cn } from "@/lib/utils"

type Icon = ComponentType<{ className?: string }>

const SUPPORT_EMAIL = "support@offerzoro.com"
const ADVERTISE_HREF = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Advertising on OfferZoro")}`

/* -------------------------------------------------------------------------- */
/*                                   Shared                                   */
/* -------------------------------------------------------------------------- */

function SectionPill({ children, tone = "dark" }: { children: ReactNode; tone?: "dark" | "light" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2.5 rounded-full py-1.5 pl-1.5 pr-5 text-[16px] font-medium sm:text-[17px]",
        tone === "dark"
          ? "bg-[#0B0A1F] text-white"
          : "bg-white/[0.06] text-white ring-1 ring-inset ring-white/10",
      )}
    >
      <BrandMark className="h-8 w-8" />
      {children}
    </span>
  )
}

function FloatChip({
  icon: IconComponent,
  title,
  detail,
  className,
  delayed,
}: {
  icon: Icon
  title: string
  detail?: string
  className?: string
  delayed?: boolean
}) {
  return (
    <div className={cn("pointer-events-none absolute z-20", className)}>
      <div
        className={cn(
          "home-float flex items-center gap-3 rounded-full bg-white py-2 pl-2 pr-5 text-[#0B0A1F] shadow-[0_24px_60px_-18px_rgba(0,0,0,0.75)]",
          delayed && "home-float-delay",
        )}
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#8B7CFF] to-[#5B4BF0] text-white">
          <IconComponent className="h-5 w-5" />
        </span>
        <span className="whitespace-nowrap leading-tight">
          <span className="block text-[15px] font-semibold tracking-[-0.01em]">{title}</span>
          {detail && <span className="block text-[12px] text-[#6B6A80]">{detail}</span>}
        </span>
      </div>
    </div>
  )
}

function Bubble({ offer, className }: { offer: LandingOffer; className?: string }) {
  return (
    <div className={cn("pointer-events-none absolute z-0", className)}>
      <div className="home-float rounded-full bg-white/10 p-1 ring-1 ring-white/20 backdrop-blur">
        <OfferIcon
          src={offer.image}
          name={offer.name}
          className="h-full w-full rounded-full text-lg shadow-[0_12px_30px_-10px_rgba(0,0,0,0.8)]"
        />
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*                                    Hero                                    */
/* -------------------------------------------------------------------------- */

function HeroBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      <div className="home-breathe absolute inset-0 bg-[radial-gradient(70%_55%_at_50%_100%,rgba(108,92,255,0.55),transparent_70%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(40%_30%_at_15%_10%,rgba(56,189,248,0.10),transparent_70%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(60%_50%_at_50%_30%,black,transparent)]" />
      <svg
        className="absolute bottom-[-140px] left-1/2 w-[1100px] -translate-x-1/2 sm:bottom-[-220px] sm:w-[1500px]"
        viewBox="0 0 1500 800"
        fill="none"
      >
        <defs>
          <linearGradient id="home-arc" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#6C5CFF" stopOpacity="0" />
            <stop offset="0.3" stopColor="#7C6CFF" stopOpacity="0.9" />
            <stop offset="0.5" stopColor="#A99FFF" stopOpacity="0.5" />
            <stop offset="0.7" stopColor="#7C6CFF" stopOpacity="0.9" />
            <stop offset="1" stopColor="#6C5CFF" stopOpacity="0" />
          </linearGradient>
        </defs>
        <ellipse cx="750" cy="800" rx="330" ry="420" stroke="url(#home-arc)" strokeWidth="70" opacity="0.5" />
        <ellipse cx="750" cy="800" rx="500" ry="560" stroke="url(#home-arc)" strokeWidth="70" opacity="0.3" />
        <ellipse cx="750" cy="800" rx="690" ry="700" stroke="url(#home-arc)" strokeWidth="70" opacity="0.16" />
      </svg>
    </div>
  )
}

export function Hero({ data }: { data: LandingData }) {
  const liveOffers = data.stats && data.stats.liveOffers >= 50 ? roundDownForDisplay(data.stats.liveOffers) : null
  const bubbles =
    data.offers.length >= 12
      ? data.offers.slice(6, 12)
      : data.offers.length >= 6
        ? data.offers.slice(0, 6)
        : SAMPLE_OFFERS

  return (
    <section className="relative isolate overflow-hidden rounded-b-[36px] bg-[#0B0A1F] text-white sm:rounded-b-[56px]">
      <HeroBackdrop />

      <div className="mx-auto max-w-7xl px-5 pt-8 sm:px-6 sm:pt-14 lg:pt-20">
        <div className="mx-auto max-w-[920px] text-center">
          <Rise>
          <span className="inline-flex items-center gap-2.5 rounded-full bg-white/[0.06] px-4 py-2 text-[14px] font-medium text-white/75 ring-1 ring-inset ring-white/10 sm:text-[15px]">
            {liveOffers ? (
              <>
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                {liveOffers.value}
                {liveOffers.plus ? "+" : ""} offers live right now
              </>
            ) : (
              <>
                <Rocket className="h-4 w-4 text-white/60" />
                Free for publishers
              </>
            )}
          </span>
          </Rise>

          <Rise delay={80}>
          <h1 className="mt-6 text-balance text-[42px] font-semibold leading-[1.02] tracking-[-0.045em] sm:text-[66px] lg:text-[84px]">
            Your users get rewarded.{" "}
            <span className="bg-gradient-to-r from-[#C9C2FF] via-[#A99FFF] to-[#7C6CFF] bg-clip-text text-transparent">
              You get paid.
            </span>
          </h1>
          </Rise>

          <Rise delay={160}>
          <p className="mx-auto mt-5 max-w-[600px] text-pretty text-[17px] leading-[1.6] text-white/60 sm:mt-6 sm:text-[19px]">
            OfferZoro is a rewarded offerwall for apps and websites. Your users complete games, apps and surveys to earn
            your in-app currency, and you earn on every conversion.
          </p>
          </Rise>

          <Rise delay={240}>
          <div className="mt-8 flex flex-col items-center justify-center gap-2 sm:flex-row sm:gap-3">
            <Link
              href="/sign-up"
              className="group inline-flex items-center gap-2 rounded-full bg-[#6C5CFF] px-8 py-4 text-[17px] font-semibold text-white shadow-[0_14px_40px_-10px_rgba(108,92,255,0.95)] transition hover:bg-[#7B6CFF]"
            >
              Start earning
              <ArrowRight className="h-[18px] w-[18px] transition group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="#how-it-works"
              className="inline-flex items-center gap-2 rounded-full px-6 py-4 text-[16px] font-medium text-white/70 transition hover:text-white"
            >
              See how it works
            </Link>
          </div>
          </Rise>
        </div>

        <Rise delay={320} y={48}>
        <div className="relative mx-auto mt-10 h-[500px] max-w-[1120px] sm:mt-14 sm:h-[600px]">
          <Bubble offer={bubbles[0]} className="left-[-14px] top-[150px] h-16 w-16 sm:left-[16%] sm:top-[110px] sm:h-[76px] sm:w-[76px]" />
          <Bubble offer={bubbles[1]} className="left-[-22px] top-[330px] h-[72px] w-[72px] sm:left-[7%] sm:top-[300px] sm:h-[88px] sm:w-[88px]" />
          <Bubble offer={bubbles[2]} className="hidden sm:left-[24%] sm:top-[430px] sm:block sm:h-16 sm:w-16" />
          <Bubble offer={bubbles[3]} className="right-[-18px] top-[230px] h-[68px] w-[68px] sm:right-[15%] sm:top-[150px] sm:h-[80px] sm:w-[80px]" />
          <Bubble offer={bubbles[4]} className="right-[-10px] top-[400px] h-14 w-14 sm:right-[7%] sm:top-[290px] sm:h-[72px] sm:w-[72px]" />
          <Bubble offer={bubbles[5]} className="hidden sm:right-[26%] sm:top-[500px] sm:block sm:h-14 sm:w-14" />

          <div className="absolute left-1/2 top-0 z-10 -translate-x-1/2">
            <div className="relative">
              <PhoneMockup offers={data.offers} />
              <FloatChip
                icon={CheckCheck}
                title="Conversion approved"
                detail="Reward sent to user"
                className="-right-8 top-[118px] sm:-right-40 sm:top-[96px]"
              />
            </div>
          </div>

          <FloatChip
            icon={Send}
            title="Postback delivered"
            detail="200 OK"
            delayed
            className="hidden lg:left-[2%] lg:top-[200px] lg:block xl:left-[6%]"
          />
          <FloatChip
            icon={Globe}
            title="Geo-targeted offers"
            detail="Matched to each user's country"
            delayed
            className="hidden lg:right-[1%] lg:top-[440px] lg:block xl:right-[3%]"
          />
        </div>
        </Rise>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                               Live offer strip                             */
/* -------------------------------------------------------------------------- */

export function OfferMarquee({ offers }: { offers: LandingOffer[] }) {
  if (offers.length < 6) return null
  const items = offers.slice(0, 14)

  return (
    <section aria-label="Offers live on OfferZoro" className="pt-12 sm:pt-16">
      <Reveal>
      <p className="text-center text-[18px] font-medium tracking-[-0.01em] text-[#8A889E] sm:text-[21px]">
        Live on OfferZoro right now
      </p>
      </Reveal>
      <Reveal delay={120}>
      <div className="relative mt-7 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
        <ul className="home-marquee flex w-max">
          {[...items, ...items].map((offer, i) => (
            <li key={`${offer.id}-${i}`} aria-hidden={i >= items.length} className="pr-3">
              <div className="flex items-center gap-3 rounded-full bg-white py-2 pl-2 pr-5 ring-1 ring-[#0B0A1F]/[0.06]">
                <OfferIcon src={offer.image} name={offer.name} className="h-10 w-10 rounded-full text-sm" />
                <span className="whitespace-nowrap text-[16px] font-semibold tracking-[-0.01em] text-[#0B0A1F]">
                  {offer.name}
                </span>
                <span className="whitespace-nowrap text-[13px] text-[#8A889E]">{offer.category}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
      </Reveal>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                                   Mission                                  */
/* -------------------------------------------------------------------------- */

export function Mission() {
  return (
    <section className="px-5 pt-16 sm:px-6 sm:pt-24">
      <div className="mx-auto max-w-[1000px] text-center">
        <Reveal>
        <SectionPill>Our mission</SectionPill>
        </Reveal>
        <Reveal delay={90}>
        <h2 className="mt-7 text-balance text-[36px] font-semibold leading-[1.05] tracking-[-0.045em] text-[#0B0A1F] sm:text-[56px] lg:text-[66px]">
          OfferZoro is the rewarded offerwall that pays you for every offer your users complete.
        </h2>
        </Reveal>
        <Reveal delay={180}>
        <p className="mx-auto mt-7 max-w-[780px] text-pretty text-[18px] leading-[1.6] text-[#76748C] sm:text-[21px]">
          We bring <strong className="font-semibold text-[#0B0A1F]">offers from our partner networks</strong> into{" "}
          <strong className="font-semibold text-[#0B0A1F]">one offerwall you control</strong>, with your currency, your
          exchange rate and your colors. We track every click and conversion, so{" "}
          <strong className="font-semibold text-[#0B0A1F]">your users are rewarded automatically</strong> and{" "}
          <strong className="font-semibold text-[#0B0A1F]">you get paid</strong>.
        </p>
        </Reveal>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                                 Integration                                */
/* -------------------------------------------------------------------------- */

type Token = [text: string, kind?: "c" | "t" | "a" | "s" | "p" | "k" | "m"]

const TOKEN_CLASS: Record<NonNullable<Token[1]>, string> = {
  c: "text-white/35",
  t: "text-[#F9A8D4]",
  a: "text-[#C4B5FD]",
  s: "text-[#86EFAC]",
  p: "text-white/85",
  k: "text-[#FCD34D]",
  m: "text-[#7DD3FC]",
}

const CODE: Token[][] = [
  [["// Show the offerwall in your app or site", "c"]],
  [["const ", "k"], ["wall", "p"], [" = ", "p"], ['"https://offerzoro.com/offerwall"', "s"]],
  [["<iframe", "t"], [" src", "a"], ["={`${", "p"], ["wall", "p"], ["}/${", "p"], ["API_KEY", "m"], ["}/${", "p"], ["userId", "m"], ["}`}", "p"]],
  [["        width", "a"], ["=", "p"], ['"100%"', "s"], [" height", "a"], ["=", "p"], ['"720"', "s"], [" />", "t"]],
  [[" "]],
  [["// We call your server on every completion", "c"]],
  [["GET ", "k"], ["yourapp.com/postback?user=", "p"], ["{user_id}", "m"]],
  [["    &reward=", "p"], ["{user_reward}", "m"], ["&offer=", "p"], ["{offer_id}", "m"]],
]

function CodeCard() {
  return (
    <div className="relative col-span-2 min-w-0 rounded-[26px] bg-[#0B0A1F]/85 p-3.5 ring-1 ring-white/10 backdrop-blur sm:p-5 lg:order-2 lg:col-span-1">
      <div className="flex items-center gap-1.5 border-b border-white/10 pb-3">
        <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        <span className="ml-2 font-[family-name:var(--font-geist-mono)] text-[12px] text-white/45">integration</span>
      </div>
      <pre className="mt-3 overflow-x-auto font-[family-name:var(--font-geist-mono)] text-[11px] leading-[1.75] sm:text-[13px]">
        <code>
          {CODE.map((line, i) => (
            <span key={i} className="block whitespace-pre">
              {line.map(([text, kind = "p"], j) => (
                <span key={j} className={TOKEN_CLASS[kind]}>
                  {text}
                </span>
              ))}
            </span>
          ))}
        </code>
      </pre>
    </div>
  )
}

function SideCard({
  icon: IconComponent,
  title,
  detail,
  className,
  children,
}: {
  icon: Icon
  title: string
  detail: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn("flex flex-col rounded-[24px] bg-white/[0.07] p-3.5 ring-1 ring-white/10 sm:p-5", className)}>
      <div className="flex-1 rounded-[16px] bg-[#0B0A1F]/60 p-3 ring-1 ring-white/[0.06]">{children}</div>
      <div className="mt-3.5 flex items-start gap-2.5">
        <span className="mt-0.5 hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#6C5CFF]/30 text-[#C9C2FF] sm:flex">
          <IconComponent className="h-4 w-4" />
        </span>
        <div>
          <p className="text-[15px] font-semibold leading-tight sm:text-[16px]">{title}</p>
          <p className="mt-1 text-[12.5px] leading-snug text-white/55 sm:text-[13px]">{detail}</p>
        </div>
      </div>
    </div>
  )
}

function WallThumb({ offers }: { offers: LandingOffer[] }) {
  const rows = (offers.length >= 3 ? offers : SAMPLE_OFFERS).slice(0, 3)
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="h-2 w-14 rounded-full bg-white/25" />
        <span className="flex items-center gap-1 rounded-full bg-white/10 px-1.5 py-0.5">
          <CoinIcon className="h-2.5 w-2.5" />
          <span className="h-1.5 w-5 rounded-full bg-white/40" />
        </span>
      </div>
      {rows.map((offer) => (
        <div key={offer.id} className="flex items-center gap-2 rounded-lg bg-white/[0.05] p-1.5">
          <OfferIcon src={offer.image} name={offer.name} className="h-6 w-6 shrink-0 rounded-md text-[10px]" />
          <span className="h-1.5 flex-1 rounded-full bg-white/20" />
          <span className="rounded-full bg-[#6C5CFF] px-1.5 py-0.5 text-[8px] font-bold text-white">
            {formatPoints(offer.points)}
          </span>
        </div>
      ))}
    </div>
  )
}

function PostbackLog() {
  return (
    <div className="space-y-2 font-[family-name:var(--font-geist-mono)] text-[10px] sm:text-[11px]">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-1.5 py-1.5 sm:gap-2 sm:px-2">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
          <span className="hidden text-[#FCD34D] sm:inline">GET</span>
          <span className="min-w-0 flex-1 truncate text-white/60">postback</span>
          <span className="hidden text-emerald-300 sm:inline">200</span>
          <CheckCheck className="h-3 w-3 shrink-0 text-emerald-300 sm:hidden" />
        </div>
      ))}
    </div>
  )
}

export function Integration({ stats, offers }: { stats: LandingStats | null; offers: LandingOffer[] }) {
  const liveOffers = stats && stats.liveOffers >= 50 ? roundDownForDisplay(stats.liveOffers) : null
  const networks = stats && stats.networks >= 3 ? stats.networks : null

  const label = [
    liveOffers ? `${liveOffers.value}${liveOffers.plus ? "+" : ""} live offers` : null,
    networks ? `${networks} partner networks` : null,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <section id="integration" className="scroll-mt-20 px-3 pt-14 sm:px-6 sm:pt-20">
      <Reveal y={48}>
      <div className="relative isolate mx-auto max-w-6xl overflow-hidden rounded-[36px] bg-[#16123A] px-4 pb-4 pt-9 text-white sm:rounded-[48px] sm:px-10 sm:pb-10 sm:pt-14">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-[radial-gradient(90%_70%_at_0%_0%,#0B0A1F_10%,transparent_70%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(80%_80%_at_100%_100%,rgba(108,92,255,0.85),transparent_65%)]" />
          <div className="absolute left-1/2 top-[38%] h-72 w-72 -translate-x-1/2 rounded-full bg-[#6C5CFF]/40 blur-[90px]" />
        </div>

        <div className="flex flex-col items-center px-2 text-center">
          <span className="relative flex h-16 w-16 items-center justify-center">
            <span className="absolute inset-0 rounded-full bg-[#6C5CFF]/40 blur-xl" />
            <BrandMark className="relative h-16 w-16 rounded-full" />
          </span>
          {label && (
            <span className="mt-5 rounded-full bg-white/10 px-4 py-1.5 text-[13px] font-medium text-white/80 ring-1 ring-inset ring-white/15">
              {label}
            </span>
          )}
          <h2 className="mt-4 text-balance text-[30px] font-semibold leading-[1.08] tracking-[-0.035em] sm:text-[44px]">
            One integration. Every offer.
          </h2>
          <p className="mt-3 max-w-[560px] text-pretty text-[16px] leading-relaxed text-white/65 sm:text-[17px]">
            Offers from our partner networks sync into OfferZoro automatically. You add one offerwall, and we handle the
            tracking, postbacks and payouts.
          </p>
        </div>

        <div className="mt-9 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-[1fr_1.45fr_1fr] lg:items-stretch">
          <SideCard icon={AppWindow} title="Web offerwall" detail="iframe, WebView or a link" className="lg:order-1">
            <WallThumb offers={offers} />
          </SideCard>
          <SideCard icon={Webhook} title="Postbacks & API" detail="Reward users server-to-server" className="lg:order-3">
            <PostbackLog />
          </SideCard>
          <CodeCard />
        </div>
      </div>
      </Reveal>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                                 Why OfferZoro                                 */
/* -------------------------------------------------------------------------- */


function OffersVisual({ offers }: { offers: LandingOffer[] }) {
  const tiles = (offers.length >= 10 ? offers : [...SAMPLE_OFFERS, ...SAMPLE_OFFERS]).slice(0, 10)
  return (
    <div className="grid grid-cols-5 gap-2.5 p-5 opacity-60">
      {tiles.map((offer, i) => (
        <OfferIcon key={`${offer.id}-${i}`} src={offer.image} name={offer.name} className="aspect-square w-full rounded-2xl text-lg" />
      ))}
    </div>
  )
}

function UsersVisual() {
  const letters = "AMKRSJLNTDEPGBOV".split("")
  const gradients = [
    "from-[#8B7CFF] to-[#4C3BD9]",
    "from-[#38BDF8] to-[#1D4ED8]",
    "from-[#F472B6] to-[#BE185D]",
    "from-[#FBBF24] to-[#C2410C]",
    "from-[#34D399] to-[#047857]",
  ]
  return (
    <div className="grid grid-cols-6 gap-3 p-5 opacity-50">
      {letters.slice(0, 12).map((letter, i) => (
        <span
          key={letter}
          className={cn(
            "flex aspect-square items-center justify-center rounded-full bg-gradient-to-br text-lg font-semibold text-white",
            gradients[i % gradients.length],
          )}
        >
          {letter}
        </span>
      ))}
    </div>
  )
}

function GlobeVisual() {
  const pins = [
    ["18%", "30%"],
    ["32%", "48%"],
    ["47%", "26%"],
    ["58%", "55%"],
    ["71%", "34%"],
    ["84%", "50%"],
  ]
  return (
    <div className="relative h-full w-full">
      <div className="absolute inset-0 bg-[radial-gradient(circle,rgba(169,159,255,0.55)_1.4px,transparent_1.6px)] bg-[size:14px_14px] opacity-60" />
      {pins.map(([left, top]) => (
        <span key={`${left}-${top}`} className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2" style={{ left, top }}>
          <span className="absolute inset-0 animate-ping rounded-full bg-[#8B7CFF]/60" />
          <span className="absolute inset-[2px] rounded-full bg-[#A99FFF] shadow-[0_0_16px_4px_rgba(139,124,255,0.6)]" />
        </span>
      ))}
    </div>
  )
}

export function WhyOfferZoro({ data }: { data: LandingData }) {
  const s = data.stats
  const cards: { key: string; value: string; plus: boolean; label: string; visual: ReactNode }[] = []
  if (s && s.liveOffers >= 50) {
    cards.push({ key: "offers", ...roundDownForDisplay(s.liveOffers), label: "Live offers", visual: <OffersVisual offers={data.offers} /> })
  }
  if (s && s.users >= 1000) {
    cards.push({ key: "users", ...roundDownForDisplay(s.users), label: "Offerwall users reached", visual: <UsersVisual /> })
  }
  if (s && s.countries >= 20) {
    cards.push({ key: "countries", ...roundDownForDisplay(s.countries), label: "Countries with live offers", visual: <GlobeVisual /> })
  }

  return (
    <section className="px-0 pt-14 sm:px-3 sm:pt-20">
      <div className="relative isolate overflow-hidden rounded-[36px] bg-[#0B0A1F] px-4 py-14 text-white sm:rounded-[56px] sm:px-6 sm:py-24">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-[radial-gradient(60%_40%_at_50%_0%,rgba(108,92,255,0.35),transparent_70%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(70%_40%_at_50%_100%,rgba(108,92,255,0.45),transparent_70%)]" />
        </div>

        <div className="mx-auto max-w-6xl">
          <Reveal>
          <div className="flex flex-col items-center text-center">
            <SectionPill tone="light">Why OfferZoro?</SectionPill>
            <h2 className="mt-6 max-w-[760px] text-balance text-[34px] font-semibold leading-[1.06] tracking-[-0.04em] sm:text-[52px]">
              Everything you need to monetize your users
            </h2>
          </div>
          </Reveal>

          {cards.length > 0 && (
            <div
              className={cn(
                "mt-10 grid grid-cols-1 gap-4 sm:mt-14",
                cards.length === 2 && "md:grid-cols-2",
                cards.length >= 3 && "md:grid-cols-2 lg:grid-cols-3",
              )}
            >
              {cards.map((card, i) => (
                <Reveal key={card.key} delay={i * 120} className="h-full">
                <div
                  className="relative flex h-full min-h-[290px] flex-col justify-end overflow-hidden rounded-[32px] bg-[#14122C] p-7 ring-1 ring-white/10 sm:min-h-[330px]"
                >
                  <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[64%] [mask-image:linear-gradient(to_bottom,black_20%,transparent)]">
                    {card.visual}
                  </div>
                  <p className="relative text-[64px] font-medium leading-none tracking-[-0.05em] sm:text-[76px]">
                    <CountUp value={Number(card.value.replace(/,/g, ""))} />
                    {card.plus && <span className="text-[#8B7CFF]">+</span>}
                  </p>
                  <p className="relative mt-3 text-[19px] text-white/60">{card.label}</p>
                </div>
                </Reveal>
              ))}
            </div>
          )}

          <div className={cards.length > 0 ? "mt-4" : "mt-12 sm:mt-14"}>
            <FeatureBento offers={data.offers} />
          </div>
        </div>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                         Advertise / Monetize cards                         */
/* -------------------------------------------------------------------------- */

function AudienceIcon({ icon: IconComponent }: { icon: Icon }) {
  return (
    <span className="absolute left-1/2 top-0 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-gradient-to-br from-[#8B7CFF] to-[#5B4BF0] text-white ring-[10px] ring-[#F2F1F8]">
      <IconComponent className="h-8 w-8" />
    </span>
  )
}

function CampaignScreen() {
  const steps = [
    { label: "Install and open", points: 200 },
    { label: "Reach level 10", points: 800 },
    { label: "Reach level 25", points: 1700 },
  ]
  return (
    <div className="mx-auto w-full max-w-[340px] rounded-t-[34px] bg-[#F7F6FC] px-4 pt-5 text-left text-[#0B0A1F] shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.6)]">
      <div className="flex items-center gap-3">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F472B6] to-[#8B5CF6] text-xl font-bold text-white">
          Y
        </span>
        <div className="min-w-0">
          <p className="truncate text-[17px] font-semibold tracking-[-0.01em]">Your app</p>
          <p className="text-[12px] text-[#76748C]">Gaming · Multi-step offer</p>
        </div>
      </div>
      <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[13px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
        <CoinIcon className="h-4 w-4" />
        Earn up to +2,700 Coins
      </div>
      <div className="mt-4 flex gap-1.5 text-[12px] font-semibold">
        <span className="rounded-full bg-[#0B0A1F] px-3.5 py-1.5 text-white">Rewards</span>
        <span className="rounded-full bg-white px-3.5 py-1.5 text-[#76748C] ring-1 ring-inset ring-[#0B0A1F]/10">Details</span>
      </div>
      <div className="mt-3 space-y-2 pb-6">
        {steps.map((step) => (
          <div key={step.label} className="flex items-center justify-between rounded-2xl bg-white px-3.5 py-3 ring-1 ring-[#0B0A1F]/[0.06]">
            <span className="text-[13px] font-medium">{step.label}</span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[12px] font-semibold text-emerald-700">
              +{step.points.toLocaleString("en-US")}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

function SettingsScreen() {
  return (
    <div className="mx-auto w-full max-w-[360px] rounded-t-[30px] bg-white px-5 pt-5 text-left text-[#0B0A1F] ring-1 ring-[#0B0A1F]/[0.07] shadow-[0_-20px_60px_-30px_rgba(11,10,31,0.35)]">
      <div className="flex items-center justify-between">
        <p className="text-[15px] font-semibold">My offerwall</p>
        <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Live
        </span>
      </div>
      <dl className="mt-4 space-y-3 pb-6 text-[13px]">
        <div className="flex items-center justify-between rounded-xl bg-[#F4F3FA] px-3.5 py-2.5">
          <dt className="text-[#76748C]">Currency name</dt>
          <dd className="flex items-center gap-1.5 font-semibold">
            <CoinIcon className="h-4 w-4" />
            Coins
          </dd>
        </div>
        <div className="flex items-center justify-between rounded-xl bg-[#F4F3FA] px-3.5 py-2.5">
          <dt className="text-[#76748C]">Exchange rate</dt>
          <dd className="font-semibold">100 Coins = $1</dd>
        </div>
        <div className="rounded-xl bg-[#F4F3FA] px-3.5 py-2.5">
          <div className="flex items-center justify-between">
            <dt className="text-[#76748C]">User share</dt>
            <dd className="font-semibold">80%</dd>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-[#0B0A1F]/10">
            <div className="relative h-full w-4/5 rounded-full bg-[#6C5CFF]">
              <span className="absolute -right-1.5 -top-1 h-3.5 w-3.5 rounded-full border-2 border-white bg-[#6C5CFF] shadow" />
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between rounded-xl bg-[#F4F3FA] px-3.5 py-2.5">
          <dt className="text-[#76748C]">Theme</dt>
          <dd className="flex items-center gap-1.5">
            <span className="h-5 w-5 rounded-full bg-[#6C5CFF] ring-2 ring-[#6C5CFF] ring-offset-2" />
            <span className="h-5 w-5 rounded-full bg-[#0EA5E9]" />
            <span className="h-5 w-5 rounded-full bg-[#10B981]" />
            <span className="h-5 w-5 rounded-full bg-[#F43F5E]" />
          </dd>
        </div>
        <div className="rounded-xl bg-[#F4F3FA] px-3.5 py-2.5">
          <dt className="text-[#76748C]">Postback URL</dt>
          <dd className="mt-1 truncate font-[family-name:var(--font-geist-mono)] text-[11.5px] text-[#0B0A1F]">
            https://yourapp.com/postback?user={"{user_id}"}&reward={"{user_reward}"}
          </dd>
        </div>
      </dl>
    </div>
  )
}

export function Audiences() {
  return (
    <section className="px-3 pt-24 sm:px-6 sm:pt-32">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-16 lg:grid-cols-2 lg:gap-6">
        <Reveal className="h-full">
        <div
          id="advertisers"
          className="relative isolate h-full scroll-mt-28 overflow-visible rounded-[36px] bg-[#16123A] text-center text-white sm:rounded-[44px]"
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
            <div className="absolute inset-0 bg-[radial-gradient(100%_70%_at_0%_0%,#0B0A1F_10%,transparent_70%)]" />
            <div className="absolute inset-0 bg-[radial-gradient(90%_80%_at_100%_100%,rgba(108,92,255,0.9),transparent_65%)]" />
          </div>
          <AudienceIcon icon={Megaphone} />
          <div className="px-6 pt-16 sm:px-10">
            <h2 className="text-[38px] font-semibold leading-[1.05] tracking-[-0.045em] sm:text-[48px]">Advertise with us</h2>
            <p className="mx-auto mt-4 max-w-[460px] text-pretty text-[17px] leading-[1.6] text-white/65">
              Put your app, game or service in front of users who are motivated to act. Run CPI, CPA, CPL and CPS
              campaigns and pay for completed actions.
            </p>
            <a
              href={ADVERTISE_HREF}
              className="mt-7 inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-[16px] font-semibold text-[#0B0A1F] transition hover:bg-white/90"
            >
              Talk to us
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
          <div className="mt-10 overflow-hidden rounded-b-[inherit] px-6">
            <CampaignScreen />
          </div>
        </div>
        </Reveal>

        <Reveal delay={140} className="h-full">
        <div
          id="publishers"
          className="relative h-full scroll-mt-28 rounded-[36px] bg-white text-center ring-1 ring-[#0B0A1F]/[0.05] sm:rounded-[44px]"
        >
          <AudienceIcon icon={Wallet} />
          <div className="px-6 pt-16 sm:px-10">
            <h2 className="text-[38px] font-semibold leading-[1.05] tracking-[-0.045em] text-[#0B0A1F] sm:text-[48px]">
              Monetize with us
            </h2>
            <p className="mx-auto mt-4 max-w-[460px] text-pretty text-[17px] leading-[1.6] text-[#76748C]">
              Add the OfferZoro offerwall to your app or website with one iframe or WebView. Set your own currency and
              earn on every completed offer.
            </p>
            <Link
              href="/sign-up"
              className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#0B0A1F] px-7 py-3.5 text-[16px] font-semibold text-white transition hover:bg-[#1E1C3A]"
            >
              Start earning
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-10 overflow-hidden rounded-b-[inherit] px-6">
            <SettingsScreen />
          </div>
        </div>
        </Reveal>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                                How it works                                */
/* -------------------------------------------------------------------------- */

const STEPS = [
  {
    title: "Create your account",
    text: "Sign up for free. Our team reviews new publisher accounts, usually within 24 hours.",
  },
  {
    title: "Set up your offerwall",
    text: "Name your currency, set the exchange rate and colors, and add your postback URL.",
  },
  {
    title: "Embed it and earn",
    text: "Load the offerwall in an iframe or WebView. Your users earn rewards, and you earn on every conversion.",
  },
]

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 px-4 pt-24 sm:px-6 sm:pt-32">
      <div className="mx-auto max-w-6xl">
        <Reveal>
        <div className="mx-auto max-w-[720px] text-center">
          <SectionPill>How it works</SectionPill>
          <h2 className="mt-7 text-balance text-[36px] font-semibold leading-[1.05] tracking-[-0.045em] text-[#0B0A1F] sm:text-[56px]">
            Go live in three steps
          </h2>
          <p className="mx-auto mt-4 max-w-[520px] text-pretty text-[18px] leading-[1.6] text-[#76748C]">
            No SDK to install. If your app can open a web page, it can run OfferZoro.
          </p>
        </div>
        </Reveal>

        <ol className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <Reveal as="li" key={step.title} delay={i * 120} className="rounded-[30px] bg-white p-7 ring-1 ring-[#0B0A1F]/[0.05] sm:p-8">
              <span className="font-[family-name:var(--font-geist-mono)] text-[15px] font-medium text-[#6C5CFF]">
                0{i + 1}
              </span>
              <h3 className="mt-10 text-[24px] font-semibold tracking-[-0.03em] text-[#0B0A1F]">{step.title}</h3>
              <p className="mt-2 text-[16px] leading-relaxed text-[#76748C]">{step.text}</p>
            </Reveal>
          ))}
        </ol>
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
    <section id="faq" className="scroll-mt-20 px-4 pt-24 sm:px-6 sm:pt-32">
      <div className="mx-auto max-w-3xl">
        <Reveal>
        <h2 className="text-center text-[36px] font-semibold leading-[1.05] tracking-[-0.045em] text-[#0B0A1F] sm:text-[52px]">
          Questions, answered
        </h2>
        </Reveal>
        <Reveal delay={100}>
        <div className="mt-10 rounded-[30px] bg-white px-5 ring-1 ring-[#0B0A1F]/[0.05] sm:px-8">
          {FAQ_ITEMS.map((item, i) => (
            <details key={item.q} className={cn("group py-5 sm:py-6", i > 0 && "border-t border-[#0B0A1F]/[0.07]")}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-[17px] font-semibold tracking-[-0.01em] text-[#0B0A1F] sm:text-[19px] [&::-webkit-details-marker]:hidden">
                {item.q}
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F2F1F8] text-[#0B0A1F] transition group-open:rotate-45 group-open:bg-[#6C5CFF] group-open:text-white">
                  <Plus className="h-4 w-4" />
                </span>
              </summary>
              <p className="mt-3 pr-10 text-[16px] leading-[1.65] text-[#76748C]">{item.a}</p>
            </details>
          ))}
        </div>
        </Reveal>
        <p className="mt-6 text-center text-[15px] text-[#76748C]">
          More in the{" "}
          <Link href="/docs" className="font-semibold text-[#0B0A1F] underline decoration-[#6C5CFF]/40 underline-offset-4">
            publisher docs
          </Link>{" "}
          or at{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-[#0B0A1F] underline decoration-[#6C5CFF]/40 underline-offset-4">
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                               CTA and footer                               */
/* -------------------------------------------------------------------------- */

export function FinalCta() {
  return (
    <section className="px-3 pb-3 pt-24 sm:px-6 sm:pb-6 sm:pt-32">
      <Reveal y={48}>
      <div className="relative isolate mx-auto max-w-6xl overflow-hidden rounded-[36px] bg-[#16123A] px-6 py-16 text-center text-white sm:rounded-[48px] sm:py-24">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-[radial-gradient(70%_90%_at_50%_120%,rgba(108,92,255,0.95),transparent_70%)]" />
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(60%_60%_at_50%_50%,black,transparent)]" />
        </div>
        <h2 className="mx-auto max-w-[760px] text-balance text-[38px] font-semibold leading-[1.04] tracking-[-0.045em] sm:text-[60px]">
          Start earning from your traffic
        </h2>
        <p className="mx-auto mt-5 max-w-[500px] text-pretty text-[17px] leading-[1.6] text-white/65 sm:text-[19px]">
          Create a free publisher account. Our team reviews new accounts, usually within 24 hours.
        </p>
        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/sign-up"
            className="inline-flex items-center gap-2 rounded-full bg-white px-8 py-4 text-[17px] font-semibold text-[#0B0A1F] transition hover:bg-white/90"
          >
            Create free account
            <ArrowRight className="h-[18px] w-[18px]" />
          </Link>
          <Link
            href="/docs"
            className="inline-flex items-center gap-2 rounded-full px-7 py-4 text-[16px] font-semibold text-white/80 ring-1 ring-inset ring-white/20 transition hover:bg-white/10 hover:text-white"
          >
            Read the docs
          </Link>
        </div>
      </div>
      </Reveal>
    </section>
  )
}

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
      { label: "How it works", href: "#how-it-works" },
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
    <footer className="mt-3 bg-[#0B0A1F] text-white sm:mt-6">
      <div className="mx-auto max-w-6xl px-5 pb-10 pt-14 sm:px-6 sm:pt-16">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="col-span-2 md:col-span-1">
            <BrandLockup />
            <p className="mt-4 max-w-[260px] text-[15px] leading-relaxed text-white/55">
              The rewarded offerwall for apps and websites.
            </p>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="mt-4 inline-block text-[15px] font-medium text-white/80 hover:text-white">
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
                      <Link href={link.href} className="text-[15px] text-white/55 transition hover:text-white">
                        {link.label}
                      </Link>
                    ) : (
                      <a href={link.href} className="text-[15px] text-white/55 transition hover:text-white">
                        {link.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-14 border-t border-white/10 pt-6 text-[13px] text-white/45">
          © {new Date().getFullYear()} OfferZoro Technology Private Limited. All rights reserved.
        </div>
      </div>
    </footer>
  )
}
