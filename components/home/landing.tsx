import type { ComponentType, ReactNode } from "react"
import {
  ArrowRight,
  Check,
  ClipboardList,
  Gamepad2,
  Globe2,
  Landmark,
  LayoutGrid,
  Megaphone,
  Palette,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Users,
  Wallet,
  Webhook,
} from "lucide-react"
import { Reveal, Rise } from "@/components/home/reveal"
import { OfferIcon } from "@/components/home/offer-icon"
import { ArrowLink, CheckList, Container, CtaLink, Eyebrow, SectionHeading } from "@/components/marketing/primitives"
import {
  ConversionsCard,
  EarningsCard,
  GameCard,
  OfferStepsCard,
  PhoneOfferwall,
  RewardToast,
} from "@/components/marketing/mockups"
import { ContactForm } from "@/components/marketing/contact-form"
import { SiteFooter, SUPPORT_EMAIL } from "@/components/marketing/site-footer"
import { roundDownForDisplay, type LandingData, type LandingOffer } from "@/lib/landing-data"
import { cn } from "@/lib/utils"

export { SiteFooter, SUPPORT_EMAIL }

type Icon = ComponentType<{ className?: string }>

const display = (n: number) => {
  const r = roundDownForDisplay(n)
  return `${r.value}${r.plus ? "+" : ""}`
}

/* -------------------------------------------------------------------------- */
/*                                    Hero                                    */
/* -------------------------------------------------------------------------- */

const HERO_POINTS = ["Pay only for completed actions", "Real-time postbacks", "No SDK to install"]

export function Hero({ data }: { data: LandingData }) {
  const s = data.stats
  const badge =
    s && s.liveOffers >= 50
      ? `${display(s.liveOffers)} live offers${s.countries >= 10 ? ` in ${display(s.countries)} countries` : ""}`
      : "The rewarded offerwall marketplace"
  return (
    <section className="relative isolate overflow-hidden">
      <div aria-hidden="true" className="grid-fade absolute inset-x-0 top-0 -z-10 h-[640px]" />
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-[-280px] -z-10 h-[600px] w-[960px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(91,61,245,0.11),transparent)]"
      />
      <Container className="pt-14 sm:pt-20">
        <div className="mx-auto max-w-[900px] text-center">
          <Rise>
            <span className="inline-flex items-center gap-2 rounded-full border border-[#E8EAF0] bg-white px-3.5 py-1.5 text-[13px] font-medium text-[#3D4152] shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10B981] opacity-60 motion-reduce:animate-none" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#10B981]" />
              </span>
              {badge}
            </span>
          </Rise>
          <Rise delay={60}>
            <h1 className="mt-6 text-balance text-[44px] font-semibold leading-[1.02] tracking-[-0.04em] text-[#0F1222] sm:text-[64px] lg:text-[76px]">
              Rewards that drive growth and revenue.
            </h1>
          </Rise>
          <Rise delay={120}>
            <p className="mx-auto mt-6 max-w-[660px] text-pretty text-[18px] leading-[1.6] text-[#5F6479] sm:text-[20px]">
              OfferZoro connects advertisers who need engaged users with apps and websites that reward their audience. Advertisers pay for
              completed actions. Publishers earn on every one.
            </p>
          </Rise>
          <Rise delay={180}>
            <div className="mx-auto mt-9 flex max-w-[420px] flex-col items-stretch justify-center gap-3 sm:max-w-none sm:flex-row sm:items-center">
              <CtaLink href="/sign-up">
                Get started
                <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
              </CtaLink>
              <CtaLink href="/contact" variant="outline">
                Talk to us
              </CtaLink>
            </div>
          </Rise>
          <Rise delay={240}>
            <ul className="mx-auto mt-8 flex flex-col items-center justify-center gap-x-7 gap-y-2 text-[14.5px] text-[#3D4152] sm:flex-row sm:flex-wrap">
              {HERO_POINTS.map((p) => (
                <li key={p} className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#10B981]" strokeWidth={2.5} />
                  {p}
                </li>
              ))}
            </ul>
          </Rise>
        </div>
        <Rise delay={300} y={40}>
          <ProductCollage offers={data.offers} />
        </Rise>
      </Container>
    </section>
  )
}

function ProductCollage({ offers }: { offers: LandingOffer[] }) {
  // Real offers from the feed once there are enough of them, otherwise the samples.
  const live = offers.length >= 6 ? offers : []
  return (
    <div className="mist-panel relative mt-14 overflow-hidden rounded-[28px] border border-[#E8EAF0] sm:mt-16">
      <div className="relative mx-auto h-[520px] max-w-[1100px] sm:h-[600px]">
        <div className="absolute left-1/2 top-10 z-10 -translate-x-1/2">
          <PhoneOfferwall offers={offers} />
        </div>
        <div className="home-float absolute left-[2%] top-10 hidden lg:block">
          <GameCard offer={live[0] ?? null} />
        </div>
        <div className="absolute left-[1%] top-[318px] hidden lg:block">
          <ConversionsCard />
        </div>
        <div className="home-float home-float-delay absolute right-[2%] top-14 hidden lg:block">
          <OfferStepsCard />
        </div>
        <div className="absolute right-[1%] top-[268px] hidden lg:block">
          <EarningsCard />
        </div>
        <div className="absolute left-0 top-16 hidden origin-top-left scale-[0.8] md:block lg:hidden">
          <GameCard offer={live[0] ?? null} />
        </div>
        <div className="absolute right-0 top-40 hidden origin-top-right scale-[0.82] md:block lg:hidden">
          <OfferStepsCard />
        </div>
        <div className="absolute bottom-12 left-1/2 z-20 hidden translate-x-[60px] md:block">
          <RewardToast />
        </div>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*                               Live offer strip                             */
/* -------------------------------------------------------------------------- */

export function LiveOffers({ offers }: { offers: LandingOffer[] }) {
  // Only real offers from the live feed are shown here, never samples.
  if (offers.length < 6) return null
  const items = offers.slice(0, 16)
  return (
    <section aria-labelledby="live-offers-title" className="pt-20 sm:pt-24">
      <Container>
        <div className="mx-auto max-w-[640px] text-center">
          <Eyebrow icon={Gamepad2}>Live right now</Eyebrow>
          <h2 id="live-offers-title" className="mt-3 text-balance text-[30px] font-semibold leading-[1.1] tracking-[-0.03em] text-[#0F1222] sm:text-[38px]">
            Games and apps running on OfferZoro
          </h2>
          <p className="mx-auto mt-4 max-w-[520px] text-pretty text-[16px] leading-[1.6] text-[#5F6479] sm:text-[17px]">
            Real offers from our live feed, updated automatically. Users earn rewards for playing, signing up and trying new apps.
          </p>
        </div>
      </Container>
      <div className="relative mt-10 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]">
        <ul className="home-marquee flex w-max py-2">
          {[...items, ...items].map((offer, i) => (
            <li key={`${offer.id}-${i}`} aria-hidden={i >= items.length} className="w-[164px] shrink-0 px-2.5 sm:w-[184px]">
              <div className="relative aspect-square overflow-hidden rounded-[26px] border border-[#E8EAF0] bg-[#F2F3F7] shadow-[0_18px_36px_-22px_rgba(15,18,34,0.4)]">
                <OfferIcon src={offer.image} name={offer.name} className="h-full w-full text-[44px]" />
              </div>
              <p className="mt-3 truncate px-0.5 text-[14.5px] font-semibold text-[#0F1222]">{offer.name}</p>
              <p className="mt-0.5 truncate px-0.5 text-[13px] text-[#5F6479]">
                {offer.category} · {offer.type}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                         What we bring: two products                        */
/* -------------------------------------------------------------------------- */

function TargetingCard({ className }: { className?: string }) {
  return (
    <div className={cn("w-[230px] rounded-2xl border border-[#E8EAF0] bg-white p-4 shadow-[0_24px_60px_-28px_rgba(15,18,34,0.28)]", className)}>
      <p className="text-[12.5px] font-medium text-[#5F6479]">Targeting</p>
      <p className="mt-2.5 text-[11.5px] text-[#8A8FA3]">Countries</p>
      <div className="mt-1 flex flex-wrap gap-1">
        {["US", "GB", "DE", "CA", "AU"].map((c) => (
          <span key={c} className="rounded-md bg-[#F4F5F8] px-1.5 py-0.5 text-[11.5px] font-medium text-[#3D4152]">
            {c}
          </span>
        ))}
      </div>
      <p className="mt-2.5 text-[11.5px] text-[#8A8FA3]">Devices</p>
      <div className="mt-1 flex gap-1">
        {["Android", "iOS"].map((d) => (
          <span key={d} className="rounded-md bg-[#F2F0FF] px-1.5 py-0.5 text-[11.5px] font-medium text-[#4C2EE6]">
            {d}
          </span>
        ))}
      </div>
    </div>
  )
}

function ProductCard({
  icon: CardIcon,
  label,
  title,
  text,
  visual,
  links,
}: {
  icon: Icon
  label: string
  title: string
  text: string
  visual: ReactNode
  links: { href: string; label: string }[]
}) {
  return (
    <Reveal className="flex h-full flex-col overflow-hidden rounded-[24px] border border-[#E8EAF0] bg-white">
      <div className="mist-panel relative h-[300px] overflow-hidden border-b border-[#E8EAF0] sm:h-[340px]">{visual}</div>
      <div className="flex flex-1 flex-col p-7 sm:p-9">
        <Eyebrow icon={CardIcon}>{label}</Eyebrow>
        <h3 className="mt-3 text-[26px] font-semibold leading-tight tracking-[-0.03em] text-[#0F1222] sm:text-[30px]">{title}</h3>
        <p className="mt-3 text-[16px] leading-[1.65] text-[#5F6479]">{text}</p>
        <div className="mt-auto flex flex-wrap gap-x-7 gap-y-2 pt-7">
          {links.map((l) => (
            <ArrowLink key={l.href} href={l.href}>
              {l.label}
            </ArrowLink>
          ))}
        </div>
      </div>
    </Reveal>
  )
}

export function Products({ offers }: { offers: LandingOffer[] }) {
  return (
    <section className="py-24 sm:py-32">
      <Container>
        <SectionHeading
          eyebrow="What we do"
          title="One marketplace. Two ways to grow."
          text="Whether you're buying users or monetizing them, OfferZoro runs on the same rewarded engine."
        />
        <div className="mt-14 grid gap-5 lg:grid-cols-2">
          <ProductCard
            icon={Megaphone}
            label="For advertisers"
            title="Acquire users who engage"
            text="Put your app, game or service in front of people who choose to try it, and pay when they reach the milestone you set: an install, a sign-up, a level or a purchase."
            visual={
              <>
                <OfferStepsCard className="absolute left-[7%] top-10" />
                <TargetingCard className="absolute right-[6%] top-[128px] hidden sm:block" />
              </>
            }
            links={[
              { href: "/advertisers", label: "Advertise with OfferZoro" },
              { href: "/contact?topic=advertising", label: "Talk to our team" },
            ]}
          />
          <ProductCard
            icon={LayoutGrid}
            label="For publishers"
            title="Monetize with a rewarded offerwall"
            text="Give your users a branded wall of offers that pays out in your own currency. You earn on every conversion and get paid by PayPal, wire transfer or crypto."
            visual={
              <>
                <div className="absolute left-[8%] top-10 hidden origin-top-left scale-[0.78] sm:block">
                  <PhoneOfferwall offers={offers} />
                </div>
                <EarningsCard className="absolute right-[6%] top-12 sm:right-[8%]" />
                <RewardToast className="absolute bottom-10 right-[6%] sm:right-[10%]" />
              </>
            }
            links={[
              { href: "/publishers", label: "Explore the offerwall" },
              { href: "/docs", label: "Read the docs" },
            ]}
          />
        </div>
      </Container>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                                Why OfferZoro                               */
/* -------------------------------------------------------------------------- */

function buildStats(data: LandingData): { value: string; label: string }[] {
  const s = data.stats
  const out: { value: string; label: string }[] = []
  if (s && s.liveOffers >= 50) out.push({ value: display(s.liveOffers), label: "Live offers on the marketplace right now" })
  if (s && s.countries >= 10) out.push({ value: display(s.countries), label: "Countries with live offers" })
  out.push({ value: "$50", label: "Minimum payout, by PayPal, wire transfer or crypto" })
  out.push({ value: "0", label: "SDKs to install: the wall runs in any web view or iframe" })
  if (out.length < 4) out.push({ value: "Instant", label: "Postbacks to your server on every conversion" })
  if (out.length < 4) out.push({ value: "Free", label: "To join as a publisher" })
  return out.slice(0, 4)
}

export function WhyUs({ data }: { data: LandingData }) {
  const stats = buildStats(data)
  return (
    <section className="border-y border-[#E8EAF0] bg-[#F7F8FA] py-24 sm:py-28">
      <Container>
        <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-end lg:gap-16">
          <Reveal>
            <Eyebrow icon={Sparkles}>Why OfferZoro</Eyebrow>
            <h2 className="mt-3 text-balance text-[34px] font-semibold leading-[1.08] tracking-[-0.035em] text-[#0F1222] sm:text-[48px]">
              Rewarded offers turn attention into action.
            </h2>
          </Reveal>
          <Reveal delay={100}>
            <p className="text-[17px] leading-[1.7] text-[#5F6479]">
              People engage more when there&apos;s something in it for them. A rewarded offerwall gives your users a reason to try new apps,
              finish sign-ups and keep playing, and gives advertisers a way to pay only for the results they want.
            </p>
          </Reveal>
        </div>
        <Reveal delay={150} className="mt-14 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-[#E8EAF0] bg-[#E8EAF0] lg:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="bg-white p-6 sm:p-8">
              <p className="text-[34px] font-semibold leading-none tracking-[-0.04em] tabular-nums text-[#0F1222] sm:text-[44px]">{s.value}</p>
              <p className="mt-3 text-[14.5px] leading-snug text-[#5F6479]">{s.label}</p>
            </div>
          ))}
        </Reveal>
      </Container>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                                  Use cases                                 */
/* -------------------------------------------------------------------------- */

const USE_CASES: { icon: Icon; title: string; text: string; facts: [string, string][] }[] = [
  {
    icon: Gamepad2,
    title: "Mobile games",
    text: "Let players earn gems or coins by trying other games and apps.",
    facts: [
      ["Placement", "In-game store"],
      ["Currency", "Gems, coins"],
      ["Best fit", "Games, apps"],
    ],
  },
  {
    icon: ClipboardList,
    title: "Survey & reward apps",
    text: "Give members more ways to earn between surveys.",
    facts: [
      ["Placement", "Earn tab"],
      ["Currency", "Points"],
      ["Best fit", "Surveys, sign-ups"],
    ],
  },
  {
    icon: ShoppingBag,
    title: "Cashback & loyalty",
    text: "Add partner offers next to your cashback deals.",
    facts: [
      ["Placement", "Rewards page"],
      ["Currency", "Cashback"],
      ["Best fit", "Shopping, finance"],
    ],
  },
  {
    icon: Landmark,
    title: "Fintech & wallets",
    text: "Reward users with bonus balance for completing offers.",
    facts: [
      ["Placement", "Rewards hub"],
      ["Currency", "Bonus cash"],
      ["Best fit", "Finance, apps"],
    ],
  },
  {
    icon: Users,
    title: "Communities",
    text: "Run an earn page for your Discord or Telegram members.",
    facts: [
      ["Placement", "Web link"],
      ["Currency", "Server points"],
      ["Best fit", "Mixed"],
    ],
  },
  {
    icon: Globe2,
    title: "Websites & content",
    text: "Unlock premium content or credits through offers.",
    facts: [
      ["Placement", "Members area"],
      ["Currency", "Credits"],
      ["Best fit", "Apps, sign-ups"],
    ],
  },
]

export function UseCases() {
  return (
    <section className="py-24 sm:py-32">
      <Container>
        <SectionHeading
          align="left"
          eyebrow="Use cases"
          title="Built for every kind of app"
          text="If your users collect something, a rewarded offerwall fits. Here is how different products put it to work."
          action={<ArrowLink href="/docs">Read the integration guide</ArrowLink>}
        />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {USE_CASES.map((u, i) => (
            <Reveal key={u.title} delay={(i % 3) * 80} className="h-full">
              <div className="flex h-full flex-col rounded-2xl border border-[#E8EAF0] bg-white p-6 transition-shadow hover:shadow-[0_16px_40px_-24px_rgba(15,18,34,0.3)]">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F2F0FF] text-[#5B3DF5]">
                    <u.icon className="h-5 w-5" />
                  </span>
                  <h3 className="text-[18px] font-semibold tracking-[-0.02em] text-[#0F1222]">{u.title}</h3>
                </div>
                <p className="mt-3 text-[15px] leading-relaxed text-[#5F6479]">{u.text}</p>
                <dl className="mt-auto grid grid-cols-3 gap-2 pt-6">
                  {u.facts.map(([k, v]) => (
                    <div key={k} className="rounded-lg bg-[#F7F8FA] px-2.5 py-2">
                      <dt className="text-[11.5px] text-[#8A8FA3]">{k}</dt>
                      <dd className="mt-0.5 text-[13px] font-medium leading-snug text-[#0F1222]">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                                 Built in                                   */
/* -------------------------------------------------------------------------- */

const BUILT_IN: { icon: Icon; title: string; text: string }[] = [
  { icon: ShieldCheck, title: "Fraud screening", text: "VPN and proxy checks, IP risk scoring and country matching." },
  { icon: Webhook, title: "Real-time postbacks", text: "Your server hears about every conversion with the reward to credit." },
  { icon: Wallet, title: "Reliable payouts", text: "PayPal, wire transfer or crypto once you reach $50." },
  { icon: Palette, title: "Your brand", text: "Your currency name, exchange rate and colors on every wall." },
]

export function BuiltIn() {
  return (
    <section className="pb-24 sm:pb-32">
      <Container>
        <Reveal className="grid gap-px overflow-hidden rounded-2xl border border-[#E8EAF0] bg-[#E8EAF0] sm:grid-cols-2 lg:grid-cols-4">
          {BUILT_IN.map((b) => (
            <div key={b.title} className="bg-white p-6">
              <b.icon className="h-5 w-5 text-[#5B3DF5]" />
              <p className="mt-4 text-[15.5px] font-semibold text-[#0F1222]">{b.title}</p>
              <p className="mt-1.5 text-[14px] leading-relaxed text-[#5F6479]">{b.text}</p>
            </div>
          ))}
        </Reveal>
      </Container>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                                  About us                                  */
/* -------------------------------------------------------------------------- */

export function AboutBlurb() {
  return (
    <section className="border-t border-[#E8EAF0] py-24 sm:py-28">
      <Container className="max-w-[980px] text-center">
        <Reveal>
          <Eyebrow>About us</Eyebrow>
          <p className="mt-6 text-balance text-[26px] leading-[1.35] tracking-[-0.025em] text-[#5F6479] sm:text-[34px]">
            OfferZoro is a rewarded advertising marketplace for apps and websites.{" "}
            <span className="text-[#0F1222]">We connect advertisers who need engaged users with publishers who reward their audience,</span>{" "}
            so every completed offer creates value for all three.
          </p>
          <ArrowLink href="/about" className="mt-8">
            More about us
          </ArrowLink>
        </Reveal>
      </Container>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                                Global reach                                */
/* -------------------------------------------------------------------------- */

export function Reach({ data }: { data: LandingData }) {
  const s = data.stats
  if (!s || s.countries < 10 || s.topCountries.length < 6) return null
  const names = new Intl.DisplayNames(["en"], { type: "region" })
  const shown = s.topCountries.slice(0, 8)
  const more = Math.max(0, s.countries - shown.length)
  return (
    <section className="pb-24 sm:pb-28">
      <Container>
        <Reveal className="rounded-[24px] border border-[#E8EAF0] bg-white p-7 sm:p-12 lg:flex lg:items-center lg:gap-16">
          <div className="lg:w-[38%]">
            <Eyebrow icon={Globe2}>Global reach</Eyebrow>
            <h3 className="mt-3 text-[30px] font-semibold leading-tight tracking-[-0.03em] text-[#0F1222] sm:text-[36px]">
              Offers in {display(s.countries)} countries
            </h3>
            <p className="mt-3 text-[16px] leading-relaxed text-[#5F6479]">
              Users only see offers available where they are. These markets have the most live offers right now.
            </p>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:mt-0 lg:flex-1">
            {shown.map((code) => (
              <div key={code} className="flex items-center gap-3 rounded-xl border border-[#EEF0F4] px-3.5 py-3">
                <span className="flex h-7 w-9 shrink-0 items-center justify-center rounded-md bg-[#F4F5F8] text-[12px] font-semibold text-[#3D4152]">{code}</span>
                <span className="truncate text-[14.5px] font-medium text-[#0F1222]">{names.of(code) || code}</span>
              </div>
            ))}
            {more > 0 && (
              <div className="flex items-center justify-center rounded-xl border border-dashed border-[#D3D7E1] px-3.5 py-3 text-[14px] text-[#5F6479]">
                +{more.toLocaleString("en-US")} more
              </div>
            )}
          </div>
        </Reveal>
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
    <section id="faq" className="scroll-mt-24 border-t border-[#E8EAF0] py-24 sm:py-28">
      <Container className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <Reveal>
          <Eyebrow>FAQ</Eyebrow>
          <h2 className="mt-3 text-[34px] font-semibold leading-[1.08] tracking-[-0.035em] text-[#0F1222] sm:text-[44px]">Questions, answered</h2>
          <p className="mt-4 text-[16px] leading-relaxed text-[#5F6479]">
            Can&apos;t find what you need? Read the{" "}
            <a href="/docs" className="font-medium text-[#4C2EE6] hover:underline">
              docs
            </a>{" "}
            or write to{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-[#4C2EE6] hover:underline">
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
        </Reveal>
        <Reveal delay={100} className="border-t border-[#E8EAF0]">
          {items.map((item) => (
            <details key={item.q} className="group border-b border-[#E8EAF0]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-left text-[16.5px] font-medium text-[#0F1222] [&::-webkit-details-marker]:hidden">
                {item.q}
                <Plus className="h-5 w-5 shrink-0 text-[#8A8FA3] transition-transform group-open:rotate-45" />
              </summary>
              <p className="-mt-1 pb-5 pr-10 text-[15.5px] leading-[1.7] text-[#5F6479]">{item.a}</p>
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
  text = "Tell us about your app, audience or campaign. Our team will reply by email with next steps.",
  topic = "advertising",
}: {
  title?: string
  text?: string
  topic?: "advertising" | "publishing" | "partnership" | "support" | "other"
}) {
  return (
    <section id="contact" className="scroll-mt-20 px-3 pb-3 sm:px-5 sm:pb-5">
      <div className="portal-glow mx-auto max-w-[1280px] overflow-hidden rounded-[28px] px-5 py-14 sm:px-10 sm:py-20 lg:px-16">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-16">
          <Reveal className="text-white">
            <Eyebrow light>Get in touch</Eyebrow>
            <h2 className="mt-3 text-balance text-[34px] font-semibold leading-[1.06] tracking-[-0.035em] sm:text-[48px]">{title}</h2>
            <p className="mt-5 text-[17px] leading-relaxed text-white/70">{text}</p>
            <CheckList
              light
              className="mt-8"
              items={[
                "Advertisers: share your goals, markets and the action you want to pay for",
                "Publishers: tell us about your app, site and audience",
                "Partners: networks and integrations are welcome",
              ]}
            />
            <p className="mt-8 text-[14.5px] text-white/60">
              Prefer email?{" "}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-white underline-offset-4 hover:underline">
                {SUPPORT_EMAIL}
              </a>
            </p>
          </Reveal>
          <Reveal delay={100}>
            <ContactForm defaultTopic={topic} />
          </Reveal>
        </div>
      </div>
    </section>
  )
}
