import Link from "next/link"
import type { ComponentType, ReactNode } from "react"
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Code2,
  Coins,
  Crosshair,
  Gift,
  Globe2,
  Heart,
  HelpCircle,
  Palette,
  Plus,
  Rocket,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Trophy,
  Wallet,
  Webhook,
  Zap,
} from "lucide-react"
import { BrandLockup } from "@/components/home/brand"
import { HEADER_OFFSET } from "@/components/home/header-offset"
import { OfferIcon } from "@/components/home/offer-icon"
import { CoinIcon, PhoneMockup, formatPoints } from "@/components/home/phone-mockup"
import { TaskChip } from "@/components/home/task-chip"
import { Reveal, Rise } from "@/components/home/reveal"
import { Coin } from "@/components/fun/coin"
import { IconTile, TONES, type Tone } from "@/components/fun/kit"
import { Button } from "@/components/ui/button"
import { roundDownForDisplay, type LandingData, type LandingOffer } from "@/lib/landing-data"
import { cn } from "@/lib/utils"

type Icon = ComponentType<{ className?: string }>

export const SUPPORT_EMAIL = "support@offerzoro.com"
const ADVERTISE_HREF = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Advertising on OfferZoro")}`

/* -------------------------------------------------------------------------- */
/*                                   Shared                                   */
/* -------------------------------------------------------------------------- */

const EYEBROW_TONES = {
  violet: "text-[#5537EE]",
  candy: "text-[#C21C6E]",
  mint: "text-[#067A55]",
  sun: "text-[#B44A0B]",
} as const

function Eyebrow({ icon: EyebrowIcon, tone = "violet", children }: { icon: Icon; tone?: keyof typeof EYEBROW_TONES; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border-2 border-[#EEE9FD] bg-white px-4 py-1.5 text-[14px] font-extrabold shadow-[0_3px_0_#EEE9FD]",
        EYEBROW_TONES[tone],
      )}
    >
      <EyebrowIcon className="h-4 w-4" />
      {children}
    </span>
  )
}

function SectionHeading({
  eyebrow,
  icon,
  tone,
  title,
  text,
}: {
  eyebrow: string
  icon: Icon
  tone?: keyof typeof EYEBROW_TONES
  title: string
  text?: string
}) {
  return (
    <Reveal className="mx-auto max-w-[760px] text-center">
      <Eyebrow icon={icon} tone={tone}>
        {eyebrow}
      </Eyebrow>
      <h2 className="mt-5 text-balance font-display text-[36px] font-semibold leading-[1.05] text-[#1C1442] sm:text-[52px]">{title}</h2>
      {text && <p className="mx-auto mt-4 max-w-[600px] text-pretty text-[17px] font-semibold leading-[1.6] text-[#6B6589] sm:text-[19px]">{text}</p>}
    </Reveal>
  )
}

/** Big, chunky call-to-action link that uses the shared 3D button styles. */
function CtaLink({
  href,
  children,
  variant = "coin",
  className,
}: {
  href: string
  children: ReactNode
  variant?: "coin" | "fun" | "white" | "default"
  className?: string
}) {
  const internal = href.startsWith("/") || href.startsWith("#")
  return (
    <Button
      asChild
      variant={variant}
      className={cn("group h-[58px] w-full rounded-[20px] px-8 text-[17px] has-[>svg]:px-7 sm:w-auto [&_svg:not([class*='size-'])]:size-[18px]", className)}
    >
      {internal ? <Link href={href}>{children}</Link> : <a href={href}>{children}</a>}
    </Button>
  )
}

/* Fixed positions so the server and the browser draw the same confetti. */
const CONFETTI: { left: string; top: string; size: number; color: string; rotate: number; round: boolean }[] = [
  { left: "5%", top: "16%", size: 11, color: "#FFE680", rotate: 20, round: false },
  { left: "12%", top: "58%", size: 8, color: "#7DF2C7", rotate: 0, round: true },
  { left: "21%", top: "28%", size: 6, color: "#FFFFFF", rotate: 0, round: true },
  { left: "79%", top: "20%", size: 12, color: "#FFB3D9", rotate: 35, round: false },
  { left: "90%", top: "52%", size: 8, color: "#FFE680", rotate: 0, round: true },
  { left: "72%", top: "70%", size: 10, color: "#9EE7FF", rotate: 15, round: false },
  { left: "94%", top: "10%", size: 6, color: "#FFFFFF", rotate: 0, round: true },
  { left: "38%", top: "8%", size: 9, color: "#7DF2C7", rotate: 45, round: false },
  { left: "57%", top: "88%", size: 7, color: "#FFFFFF", rotate: 0, round: true },
  { left: "3%", top: "86%", size: 9, color: "#FFB3D9", rotate: 10, round: false },
]

function Confetti({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0", className)}>
      {CONFETTI.map((piece, i) => (
        <span
          key={i}
          className={cn("absolute opacity-80", piece.round ? "rounded-full" : "rounded-[3px]")}
          style={{
            left: piece.left,
            top: piece.top,
            width: piece.size,
            height: piece.size,
            background: piece.color,
            transform: `rotate(${piece.rotate}deg)`,
          }}
        />
      ))}
    </div>
  )
}

function FloatingCoin({ className, size = "h-12 w-12", delay }: { className?: string; size?: string; delay?: string }) {
  return (
    <span aria-hidden="true" className={cn("pointer-events-none absolute fun-float", className)} style={delay ? { animationDelay: delay } : undefined}>
      <Coin className={size} />
    </span>
  )
}

/** Curved edge where a gradient section meets the lavender page. */
function Wave({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 120"
      preserveAspectRatio="none"
      className={cn("absolute inset-x-0 bottom-[-1px] z-20 h-[56px] w-full text-[#F7F4FF] sm:h-[100px]", className)}
    >
      <path fill="currentColor" d="M0,70 C200,124 380,118 560,86 C760,50 920,6 1100,18 C1260,28 1360,62 1440,78 L1440,120 L0,120 Z" />
    </svg>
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
    { icon: Rocket, tint: "text-[#7C5CFF]", text: "Free for publishers" },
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
      <div aria-hidden="true" className="absolute inset-0 -z-20 bg-[linear-gradient(165deg,#5B3DF5_0%,#8B3DF0_42%,#D93A9B_82%,#F0569A_100%)]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <span className="absolute -left-40 top-40 h-[460px] w-[460px] rounded-full bg-[#23B5F2]/30 blur-[90px]" />
        <span className="absolute -right-32 top-16 h-[420px] w-[420px] rounded-full bg-[#FFC024]/25 blur-[90px]" />
        <span className="absolute bottom-[-140px] left-1/2 h-[380px] w-[760px] -translate-x-1/2 rounded-full bg-[#FF4D9D]/35 blur-[100px]" />
        <span className="absolute left-1/2 top-[64%] h-[660px] w-[660px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[44px] border-white/[0.06]" />
      </div>
      <Confetti className="-z-10 hidden sm:block" />

      <div className="mx-auto max-w-[1180px] px-5 pt-8 sm:px-6 sm:pt-14">
        <div className="mx-auto max-w-[980px] text-center">
          <Rise>
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-[13.5px] font-extrabold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] sm:text-[14.5px]">
              <Sparkles className="h-4 w-4 text-[#FFE680]" />
              Rewarded offerwall for apps &amp; websites
            </span>
          </Rise>
          <Rise delay={60}>
            <h1 className="mt-5 text-balance font-display text-[46px] font-semibold leading-[0.98] text-white drop-shadow-[0_4px_0_rgba(58,32,181,0.35)] sm:text-[68px] lg:text-[84px]">
              Your users get rewarded. <span className="gold-text">You get paid.</span>
            </h1>
          </Rise>
          <Rise delay={120}>
            <p className="mx-auto mt-5 max-w-[640px] text-pretty text-[18px] font-semibold leading-[1.5] text-white/85 sm:text-[21px]">
              Add a game-like offerwall to your app or site. Users complete offers to earn your in-app currency, and you earn on every
              conversion.
            </p>
          </Rise>
          <Rise delay={180}>
            <div className="mx-auto mt-8 flex max-w-[420px] flex-col items-center justify-center gap-3 sm:max-w-none sm:flex-row">
              <CtaLink href="/sign-up" variant="coin">
                Start earning, it&apos;s free
                <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
              </CtaLink>
              <CtaLink href={ADVERTISE_HREF} variant="white">
                Advertise with us
              </CtaLink>
            </div>
          </Rise>
          <Rise delay={240}>
            <ul className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
              {heroFacts(data).map(({ icon: FactIcon, tint, text }) => (
                <li
                  key={text}
                  className="flex items-center gap-2 rounded-full bg-white/[0.14] py-1.5 pl-1.5 pr-4 text-[14.5px] font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-[0_2px_0_rgba(58,32,181,0.35)]">
                    <FactIcon className={cn("h-4 w-4", tint)} />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          </Rise>
        </div>

        <Rise delay={300} y={48}>
          <div className="relative mx-auto mt-12 h-[600px] max-w-[1080px] sm:mt-14 sm:h-[640px]">
            {/* Left column of tasks */}
            <TaskChip n={1} {...TASKS[0]} className="left-[2%] top-[60px] hidden rotate-[7deg] lg:block" />
            <TaskChip n={2} {...TASKS[1]} delayed className="left-[0%] top-[200px] hidden -rotate-[2deg] lg:block" />
            <TaskChip n={3} {...TASKS[2]} className="left-[3%] top-[340px] hidden -rotate-[8deg] lg:block" />
            {/* Right column */}
            <TaskChip n={4} {...TASKS[3]} delayed className="right-[2%] top-[60px] hidden -rotate-[4deg] lg:block" />
            <TaskChip n={5} {...TASKS[4]} className="right-[0%] top-[200px] hidden rotate-[3deg] lg:block" />
            <TaskChip n={6} {...TASKS[5]} delayed className="right-[3%] top-[340px] hidden rotate-[8deg] lg:block" />
            {/* Tablets: two chips beside the phone (phones show the phone alone) */}
            <TaskChip n={1} {...TASKS[0]} className="left-0 top-[100px] hidden origin-left -rotate-[6deg] scale-[0.82] md:block lg:hidden" />
            <TaskChip n={3} {...TASKS[2]} delayed className="right-0 top-[330px] hidden origin-right rotate-[6deg] scale-[0.82] md:block lg:hidden" />

            <FloatingCoin className="left-[29%] top-[10px] z-20 hidden [--fun-rot:-14deg] lg:block" size="h-14 w-14" />
            <FloatingCoin className="right-[28%] top-[250px] z-20 hidden [--fun-rot:12deg] lg:block" size="h-10 w-10" delay="-2.5s" />
            <FloatingCoin className="left-[33%] top-[430px] z-20 hidden [--fun-rot:8deg] lg:block" size="h-8 w-8" delay="-4s" />

            <div className="absolute left-1/2 top-0 z-10 -translate-x-1/2">
              <PhoneMockup offers={data.offers} />
            </div>
          </div>
        </Rise>
      </div>
      <Wave />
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
    <section aria-label="Offers live on OfferZoro" className="pt-8 sm:pt-12">
      <p className="flex items-center justify-center gap-2.5 text-center text-[14px] font-extrabold uppercase tracking-[0.12em] text-[#6B6589]">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#12B886] opacity-60 motion-reduce:animate-none" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#12B886]" />
        </span>
        Live on OfferZoro right now
      </p>
      <div className="relative mt-6 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
        <ul className="home-marquee flex w-max pb-1.5">
          {[...items, ...items].map((offer, i) => (
            <li key={`${offer.id}-${i}`} aria-hidden={i >= items.length} className="pr-3">
              <div className="flex items-center gap-2.5 rounded-full border-2 border-[#EEE9FD] bg-white py-1.5 pl-1.5 pr-2 shadow-[0_3px_0_#EEE9FD]">
                <OfferIcon src={offer.image} name={offer.name} className="h-10 w-10 rounded-full text-sm" />
                <span className="whitespace-nowrap text-[15.5px] font-extrabold text-[#1C1442]">{offer.name}</span>
                <span className="whitespace-nowrap rounded-full bg-[#EFEAFE] px-2.5 py-1 text-[12px] font-extrabold text-[#5537EE]">{offer.category}</span>
                {offer.points > 0 && (
                  <span className="flex items-center gap-1 whitespace-nowrap rounded-full bg-[#FFF3C4] py-1 pl-1 pr-2.5 text-[12.5px] font-extrabold text-[#7A4B00]">
                    <CoinIcon className="h-4 w-4" />
                    {formatPoints(offer.points)}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                               Everyone wins                                */
/* -------------------------------------------------------------------------- */

const WINNERS: { icon: Icon; tone: Tone; who: string; title: string; text: string }[] = [
  {
    icon: Gift,
    tone: "candy",
    who: "Users",
    title: "Users get rewarded",
    text: "Games, apps and surveys pay out in the coins your users already collect in your app.",
  },
  {
    icon: Wallet,
    tone: "violet",
    who: "Publishers",
    title: "Publishers get paid",
    text: "You earn on every completed offer and watch the numbers update in your dashboard.",
  },
  {
    icon: Target,
    tone: "mint",
    who: "Advertisers",
    title: "Advertisers get results",
    text: "You pay for completed actions such as installs, sign-ups and levels reached.",
  },
]

export function Statement() {
  return (
    <section className="px-4 pt-20 sm:px-6 sm:pt-28">
      <div className="mx-auto max-w-[1180px]">
        <SectionHeading
          eyebrow="Why OfferZoro"
          icon={Heart}
          tone="candy"
          title="Rewarded advertising where everyone wins"
          text="OfferZoro connects advertisers with apps and websites that reward their users for their time."
        />
        <div className="mt-12 grid gap-4 md:grid-cols-3 md:gap-5">
          {WINNERS.map((w, i) => (
            <Reveal key={w.who} delay={i * 100} className="h-full">
              <div className="flex h-full flex-col rounded-[30px] border-2 border-[#EEE9FD] bg-white p-6 shadow-[0_5px_0_#EEE9FD] transition-transform duration-200 hover:-translate-y-1 sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <IconTile icon={w.icon} tone={w.tone} size="lg" />
                  <span className={cn("rounded-full px-3 py-1 text-[12.5px] font-extrabold", TONES[w.tone].soft, TONES[w.tone].text)}>{w.who}</span>
                </div>
                <h3 className="mt-6 font-display text-[25px] font-semibold leading-tight text-[#1C1442]">{w.title}</h3>
                <p className="mt-2 text-[16px] font-semibold leading-relaxed text-[#6B6589]">{w.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                                 Feature cards                              */
/* -------------------------------------------------------------------------- */

function CurrencyVisual() {
  return (
    <div className="flex flex-col items-start gap-3">
      <div className="flex items-center gap-2 rounded-2xl border-2 border-[#FFE9A8] bg-white px-4 py-3 text-[16px] font-extrabold text-[#1C1442] shadow-[0_4px_0_#FFE29A]">
        <span className="text-[#6B6589]">$1</span>
        <ArrowRight className="h-4 w-4 text-[#6B6589]" />
        <CoinIcon className="h-6 w-6" />
        100 Coins
      </div>
      <div className="flex items-center gap-1.5 whitespace-nowrap rounded-2xl border-2 border-[#FFE9A8] bg-white px-3 py-2.5 text-[13px] font-extrabold text-[#1C1442] shadow-[0_4px_0_#FFE29A]">
        <Palette className="h-4 w-4 shrink-0 text-[#C21C6E]" />
        <span className="mr-0.5">Colors</span>
        {["#6A4CFF", "#FF4D9D", "#12B886", "#FFB020"].map((c) => (
          <span key={c} className="h-[18px] w-[18px] shrink-0 rounded-full ring-2 ring-white" style={{ backgroundColor: c }} />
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
    <div className="w-full space-y-2">
      <p className="px-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#0B6FA8]/70">Postback log</p>
      {rows.map(([user, reward]) => (
        <div
          key={user}
          className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#D3EEFB] bg-white px-2.5 py-2 shadow-[0_3px_0_#C6E8F8]"
        >
          <span className="flex min-w-0 items-center gap-2">
            <span className="rounded-full bg-[#DCFBEF] px-2 py-0.5 text-[11px] font-extrabold text-[#067A55]">200</span>
            <span className="truncate font-mono text-[12.5px] text-[#5537EE]">{user}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-[12.5px] font-extrabold text-[#7A4B00]">
            <CoinIcon className="h-4 w-4" />
            {reward}
          </span>
        </div>
      ))}
    </div>
  )
}

function FraudVisual() {
  return (
    <div className="w-full space-y-2">
      {[
        { label: "VPN or proxy", value: "Blocked", tone: "bg-[#FFE4EC] text-[#BE123C]" },
        { label: "IP risk score", value: "Low", tone: "bg-[#DCFBEF] text-[#067A55]" },
        { label: "Country match", value: "Passed", tone: "bg-[#DCFBEF] text-[#067A55]" },
      ].map((row) => (
        <div
          key={row.label}
          className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#E4DCFF] bg-white px-3 py-2 text-[13.5px] font-extrabold text-[#1C1442] shadow-[0_3px_0_#DCD2FD]"
        >
          <span className="flex min-w-0 items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#6A4CFF]" />
            <span className="truncate">{row.label}</span>
          </span>
          <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-extrabold", row.tone)}>{row.value}</span>
        </div>
      ))}
    </div>
  )
}

function EmbedVisual() {
  return (
    <div className="w-full rounded-2xl bg-[#1C1442] p-4 font-mono text-[12.5px] leading-relaxed text-white/80 shadow-[0_5px_0_#0B0726]">
      <p className="text-[#F9A8D4]">&lt;iframe</p>
      <p className="break-all pl-3">
        <span className="text-[#D2C6FF]">src</span>=<span className="text-[#86EFAC]">&quot;offerzoro.com/offerwall/</span>
        <span className="text-[#FCD34D]">{"{key}"}</span>
        <span className="text-[#86EFAC]">/</span>
        <span className="text-[#FCD34D]">{"{user}"}</span>
        <span className="text-[#86EFAC]">&quot;</span>
      </p>
      <p className="text-[#F9A8D4]">/&gt;</p>
    </div>
  )
}

const FEATURES: { title: string; text: string; icon: Icon; tone: Tone; panel: string; visual: ReactNode }[] = [
  {
    title: "Your currency, your rules",
    text: "Name your coins, set the exchange rate and match the offerwall to your brand colors.",
    icon: Coins,
    tone: "coin",
    panel: "bg-[linear-gradient(160deg,#FFF4CC,#FFFBEB)]",
    visual: <CurrencyVisual />,
  },
  {
    title: "Real-time postbacks",
    text: "Your server hears about every completed offer at once, with the user ID and reward to credit.",
    icon: Zap,
    tone: "sky",
    panel: "bg-[linear-gradient(160deg,#DDF3FF,#F2FBFF)]",
    visual: <PostbackVisual />,
  },
  {
    title: "Fraud screening built in",
    text: "VPN and proxy checks, IP risk scoring and country matching keep conversions clean.",
    icon: ShieldCheck,
    tone: "violet",
    panel: "bg-[linear-gradient(160deg,#EAE3FF,#F8F5FF)]",
    visual: <FraudVisual />,
  },
  {
    title: "No SDK to install",
    text: "If your app can open a web page, it can run OfferZoro: an iframe, a WebView or a new tab.",
    icon: Code2,
    tone: "mint",
    panel: "bg-[linear-gradient(160deg,#D6FAEC,#F1FCF7)]",
    visual: <EmbedVisual />,
  },
]

export function Features() {
  return (
    <section className="px-4 pt-20 sm:px-6 sm:pt-28">
      <div className="mx-auto max-w-[1180px]">
        <SectionHeading eyebrow="Built to perform" icon={Zap} title="Power-ups for your offerwall" text="Everything you need to monetize with rewards." />
        <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={i * 90} className="h-full">
              <div className="flex h-full flex-col rounded-[30px] border-2 border-[#EEE9FD] bg-white p-2.5 shadow-[0_5px_0_#EEE9FD] transition-transform duration-200 hover:-translate-y-1">
                <div className={cn("flex min-h-[210px] items-center rounded-[24px] p-5", f.panel)}>{f.visual}</div>
                <div className="px-3 pb-4 pt-5">
                  <div className="flex items-center gap-2.5">
                    <IconTile icon={f.icon} tone={f.tone} size="sm" />
                    <h3 className="font-display text-[20px] font-semibold leading-tight text-[#1C1442]">{f.title}</h3>
                  </div>
                  <p className="mt-3 text-[15px] font-semibold leading-relaxed text-[#6B6589]">{f.text}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                         How it works: a quest path                         */
/* -------------------------------------------------------------------------- */

function MiniScreen({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[236px] rounded-[30px] bg-[#1C1442] p-[6px] shadow-[0_6px_0_#0B0726]">
      <div className="h-[244px] overflow-hidden rounded-[25px] bg-[#F7F4FF] p-4">{children}</div>
    </div>
  )
}

function SignUpScreen() {
  return (
    <MiniScreen>
      <p className="font-display text-[15px] font-semibold text-[#1C1442]">Create your account</p>
      <div className="mt-3.5 space-y-2">
        {["Your name", "you@studio.com", "••••••••••"].map((v) => (
          <div key={v} className="rounded-xl border-2 border-[#E7E1FB] bg-white px-3 py-2 text-[12px] font-semibold text-[#6B6589]">
            {v}
          </div>
        ))}
      </div>
      <div className="mt-3.5 rounded-xl bg-[#6A4CFF] py-2.5 text-center text-[12px] font-extrabold text-white shadow-[0_3px_0_#4527D6]">Create account</div>
    </MiniScreen>
  )
}

function SetupScreen() {
  return (
    <MiniScreen>
      <p className="font-display text-[15px] font-semibold text-[#1C1442]">Offerwall settings</p>
      <div className="mt-3.5 space-y-2 text-[12px] font-semibold">
        <div className="flex items-center justify-between rounded-xl border-2 border-[#E7E1FB] bg-white px-3 py-2 text-[#6B6589]">
          Currency
          <span className="flex items-center gap-1 font-extrabold text-[#1C1442]">
            <CoinIcon className="h-3.5 w-3.5" /> Coins
          </span>
        </div>
        <div className="flex items-center justify-between rounded-xl border-2 border-[#E7E1FB] bg-white px-3 py-2 text-[#6B6589]">
          Per $1 <span className="font-extrabold text-[#1C1442]">100</span>
        </div>
        <div className="flex items-center justify-between rounded-xl border-2 border-[#E7E1FB] bg-white px-3 py-2 text-[#6B6589]">
          Color
          <span className="flex gap-1">
            <span className="h-4 w-4 rounded-full bg-[#6A4CFF]" />
            <span className="h-4 w-4 rounded-full bg-[#FF4D9D]" />
          </span>
        </div>
      </div>
      <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#DCFBEF] px-2.5 py-1 text-[11px] font-extrabold text-[#067A55]">
        <Check className="h-3.5 w-3.5" /> Postback URL added
      </div>
    </MiniScreen>
  )
}

function EarnScreen() {
  return (
    <MiniScreen>
      <p className="font-display text-[15px] font-semibold text-[#1C1442]">Activity</p>
      <div className="mt-3.5 space-y-2">
        {[
          ["Reach level 10", "+180"],
          ["Complete a survey", "+250"],
          ["Install & open", "+20"],
        ].map(([label, pts]) => (
          <div key={label} className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#E7E1FB] bg-white px-2.5 py-2">
            <span className="flex min-w-0 items-center gap-1.5 text-[11.5px] font-extrabold text-[#1C1442]">
              <BadgeCheck className="h-4 w-4 shrink-0 text-[#12B886]" />
              <span className="truncate">{label}</span>
            </span>
            <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-[#FFC024] px-2 py-0.5 text-[10.5px] font-extrabold text-[#4A2E00] shadow-[0_2px_0_#D98E00]">
              <CoinIcon className="h-3 w-3" />
              {pts}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[11px] font-semibold text-[#6B6589]">Credited to your users automatically</p>
    </MiniScreen>
  )
}

const STEPS: { title: string; text: string; tone: Tone; screen: ReactNode }[] = [
  {
    title: "Create your account",
    text: "Sign up for free. Our team reviews new publisher accounts, usually within 24 hours.",
    tone: "violet",
    screen: <SignUpScreen />,
  },
  {
    title: "Set up your offerwall",
    text: "Name your currency, set the exchange rate and colors, and add your postback URL.",
    tone: "candy",
    screen: <SetupScreen />,
  },
  {
    title: "Embed it and earn",
    text: "Load the offerwall in your app or site. Users earn rewards and you earn on every conversion.",
    tone: "mint",
    screen: <EarnScreen />,
  },
]

export function HowItWorks() {
  return (
    <section id="how-it-works" className="relative isolate mt-8 scroll-mt-24 overflow-hidden px-4 pb-20 pt-20 sm:mt-10 sm:px-6 sm:pb-24 sm:pt-24">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#F7F4FF_0%,#ECE5FF_35%,#ECE5FF_70%,#F7F4FF_100%)]" />
      <div className="mx-auto max-w-[1180px]">
        <SectionHeading
          eyebrow="How it works"
          icon={Rocket}
          tone="sun"
          title="Go live in three quests"
          text="No SDK to install. If your app can open a web page, it can run OfferZoro."
        />
        <ol className="relative mt-16 grid grid-cols-1 gap-14 md:grid-cols-3 md:gap-5">
          <li aria-hidden="true" className="pointer-events-none absolute left-[16.6%] right-[16.6%] top-0 hidden -translate-y-1/2 border-t-[4px] border-dashed border-[#C9BAFF] md:block" />
          {STEPS.map((step, i) => (
            <Reveal as="li" key={step.title} delay={i * 120} className="relative h-full">
              <div className="relative h-full rounded-[30px] border-2 border-[#E4DCFF] bg-white px-6 pb-7 pt-11 shadow-[0_5px_0_#DCD2FD] sm:px-7">
                <span
                  className={cn(
                    "absolute left-1/2 top-0 z-10 flex h-[60px] w-[60px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 border-white font-display text-[24px] font-semibold text-white",
                    TONES[step.tone].tile,
                  )}
                  style={{ boxShadow: `0 4px 0 ${TONES[step.tone].ledge}` }}
                >
                  {i + 1}
                </span>
                <p className="text-center text-[12px] font-extrabold uppercase tracking-[0.14em] text-[#6B6589]">Quest {i + 1}</p>
                <div className="mt-4">{step.screen}</div>
                <h3 className="mt-6 text-center font-display text-[22px] font-semibold text-[#1C1442]">{step.title}</h3>
                <p className="mt-2 text-center text-[15.5px] font-semibold leading-relaxed text-[#6B6589]">{step.text}</p>
              </div>
            </Reveal>
          ))}
        </ol>
        <Reveal className="mt-10 flex justify-center">
          <div className="inline-flex items-center gap-3 rounded-full border-2 border-[#FFE29A] bg-[#FFFBEB] py-2 pl-2 pr-5 shadow-[0_4px_0_#FFE29A]">
            <span className="sun-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white shadow-[0_3px_0_#C2510F]">
              <Trophy className="h-5 w-5" />
            </span>
            <span className="text-[15px] font-extrabold text-[#7A4B00]">Reward unlocked: you earn on every conversion</span>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                        Publishers and advertisers                          */
/* -------------------------------------------------------------------------- */

function IconStack({ icons, color }: { icons: [Icon, Icon]; color: string }) {
  const [Big, Small] = icons
  return (
    <div className="relative h-[92px] w-[110px]">
      <span className="absolute left-0 top-0 flex h-[84px] w-[84px] items-center justify-center rounded-[26px] bg-white/20 text-white shadow-[inset_0_2px_0_rgba(255,255,255,0.35)]">
        <Big className="h-10 w-10" />
      </span>
      <span className="absolute bottom-0 right-0 flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-[0_4px_0_rgba(0,0,0,0.15)]" style={{ color }}>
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
  ctaVariant,
  href,
  icons,
  accent,
  background,
  ledge,
}: {
  id: string
  label: string
  title: string
  points: string[]
  cta: string
  ctaVariant: "coin" | "white"
  href: string
  icons: [Icon, Icon]
  accent: string
  background: string
  ledge: string
}) {
  return (
    <div
      id={id}
      className={cn("relative isolate flex h-full scroll-mt-28 flex-col overflow-hidden rounded-[34px] p-7 text-white sm:p-10", background)}
      style={{ boxShadow: `0 6px 0 ${ledge}` }}
    >
      <Confetti className="-z-10 opacity-60" />
      <span aria-hidden="true" className="absolute -right-16 -top-16 -z-10 h-60 w-60 rounded-full bg-white/10" />
      <IconStack icons={icons} color={accent} />
      <p className="mt-8 text-[14px] font-extrabold uppercase tracking-[0.12em] text-white/75">{label}</p>
      <h3 className="mt-2 text-balance font-display text-[32px] font-semibold leading-[1.05] drop-shadow-[0_3px_0_rgba(0,0,0,0.12)] sm:text-[42px]">{title}</h3>
      <ul className="mt-6 flex-1 space-y-3">
        {points.map((p) => (
          <li key={p} className="flex items-start gap-3 text-[16.5px] font-bold leading-snug text-white/90">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white shadow-[0_2px_0_rgba(0,0,0,0.15)]" style={{ color: accent }}>
              <Check className="h-3.5 w-3.5" strokeWidth={3} />
            </span>
            {p}
          </li>
        ))}
      </ul>
      <div className="mt-8">
        <CtaLink href={href} variant={ctaVariant}>
          {cta}
          <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
        </CtaLink>
      </div>
    </div>
  )
}

export function Audiences() {
  return (
    <section className="px-4 sm:px-6">
      <div className="mx-auto grid max-w-[1180px] grid-cols-1 gap-5 lg:grid-cols-2">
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
            ctaVariant="coin"
            href="/sign-up"
            icons={[Wallet, Coins]}
            accent="#6A4CFF"
            background="bg-[linear-gradient(150deg,#6A4CFF_0%,#A24DF5_55%,#FF5CA8_100%)]"
            ledge="#3A20B5"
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
            ctaVariant="white"
            href={ADVERTISE_HREF}
            icons={[Crosshair, Trophy]}
            accent="#0E8C8C"
            background="bg-[linear-gradient(150deg,#1592D6_0%,#23B5F2_45%,#12B886_100%)]"
            ledge="#0B6B8F"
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
    <section id="faq" className="scroll-mt-24 px-4 pt-20 sm:px-6 sm:pt-28">
      <div className="mx-auto max-w-3xl">
        <SectionHeading eyebrow="FAQ" icon={HelpCircle} tone="mint" title="Questions, answered" />
        <Reveal delay={100}>
          <div className="mt-10 space-y-3">
            {FAQ_ITEMS.map((item) => (
              <details
                key={item.q}
                className="group rounded-[24px] border-2 border-[#EEE9FD] bg-white px-5 shadow-[0_4px_0_#EEE9FD] transition-colors open:border-[#D9CCFF] open:shadow-[0_4px_0_#D9CCFF] sm:px-6"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-left text-[17px] font-extrabold text-[#1C1442] sm:text-[18.5px] [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFEAFE] text-[#5537EE] shadow-[0_3px_0_#DCD2FD] transition group-open:rotate-45 group-open:bg-[#6A4CFF] group-open:text-white group-open:shadow-[0_3px_0_#4527D6]">
                    <Plus className="h-4 w-4" strokeWidth={3} />
                  </span>
                </summary>
                <p className="-mt-1 pb-5 pr-10 text-[16px] font-semibold leading-[1.65] text-[#6B6589]">{item.a}</p>
              </details>
            ))}
          </div>
        </Reveal>
        <p className="mt-7 text-center text-[15px] font-semibold text-[#6B6589]">
          More in the{" "}
          <Link href="/docs" className="font-extrabold text-[#5537EE] underline-offset-4 hover:underline">
            publisher docs
          </Link>{" "}
          or at{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-extrabold text-[#5537EE] underline-offset-4 hover:underline">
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
    <section className="px-3 pb-3 pt-20 sm:px-6 sm:pb-6 sm:pt-28">
      <Reveal y={40}>
        <div className="relative isolate mx-auto max-w-[1180px] overflow-hidden rounded-[36px] px-6 py-16 text-center shadow-[0_8px_0_#3A20B5] sm:rounded-[48px] sm:py-24">
          <div aria-hidden="true" className="absolute inset-0 -z-20 bg-[linear-gradient(150deg,#5B3DF5_0%,#8B3DF0_50%,#E0368A_100%)]" />
          <Confetti className="-z-10" />
          <FloatingCoin className="left-[7%] top-[16%] hidden [--fun-rot:-12deg] sm:block" size="h-14 w-14" />
          <FloatingCoin className="right-[8%] top-[22%] hidden [--fun-rot:10deg] sm:block" size="h-10 w-10" delay="-2s" />
          <FloatingCoin className="bottom-[14%] left-[15%] hidden [--fun-rot:6deg] md:block" size="h-9 w-9" delay="-4s" />
          <FloatingCoin className="bottom-[16%] right-[14%] hidden [--fun-rot:-8deg] md:block" size="h-16 w-16" delay="-1s" />
          <h2 className="mx-auto max-w-[760px] text-balance font-display text-[40px] font-semibold leading-[1.02] text-white drop-shadow-[0_4px_0_rgba(58,32,181,0.35)] sm:text-[64px]">
            Ready to reward your users?
          </h2>
          <p className="mx-auto mt-5 max-w-[520px] text-pretty text-[17px] font-semibold leading-[1.6] text-white/85 sm:text-[19px]">
            Create a free publisher account and add the offerwall to your app or site in minutes.
          </p>
          <div className="mx-auto mt-9 flex max-w-[420px] flex-col items-center justify-center gap-3 sm:max-w-none sm:flex-row">
            <CtaLink href="/sign-up" variant="coin">
              Create free account
              <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
            </CtaLink>
            <CtaLink href="/docs" variant="white">
              Read the docs
            </CtaLink>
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
    <footer className="relative isolate mt-3 overflow-hidden rounded-t-[36px] bg-[#1C1442] text-white sm:mt-6 sm:rounded-t-[48px]">
      <span aria-hidden="true" className="absolute -right-24 -top-24 -z-10 h-72 w-72 rounded-full bg-[#6A4CFF]/30 blur-3xl" />
      <span aria-hidden="true" className="absolute -bottom-24 -left-24 -z-10 h-64 w-64 rounded-full bg-[#FF4D9D]/20 blur-3xl" />
      <div className="mx-auto max-w-[1180px] px-5 pb-10 pt-14 sm:px-6 sm:pt-16">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="col-span-2 md:col-span-1">
            <BrandLockup />
            <p className="mt-4 max-w-[260px] text-[15px] font-semibold leading-relaxed text-white/60">The rewarded offerwall for apps and websites.</p>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-[14.5px] font-bold text-white/90 transition hover:bg-white/15 hover:text-white"
            >
              {SUPPORT_EMAIL}
            </a>
          </div>
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title}>
              <h3 className="font-display text-[16px] font-semibold text-white">{column.title}</h3>
              <ul className="mt-4 space-y-3">
                {column.links.map((link) => (
                  <li key={link.label}>
                    {link.href.startsWith("/") ? (
                      <Link href={link.href} className="text-[15px] font-semibold text-white/60 transition hover:text-white">
                        {link.label}
                      </Link>
                    ) : (
                      <a href={link.href} className="text-[15px] font-semibold text-white/60 transition hover:text-white">
                        {link.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-14 border-t border-white/10 pt-6 text-[13px] font-semibold text-white/50">
          © {new Date().getFullYear()} OfferZoro. All rights reserved.
        </div>
      </div>
    </footer>
  )
}
