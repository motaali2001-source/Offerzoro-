import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { Container } from "@/components/marketing/primitives"
import { SAMPLE_OFFERS } from "@/components/marketing/mockups"
import { LedgerFeed } from "@/components/home/ledger-feed"
import { roundDownForDisplay, type LandingData } from "@/lib/landing-data"
import { cn } from "@/lib/utils"

/*
 * The public home page, refined: one idea per section, left aligned, no
 * glows. The only motion is the hero's conversion feed.
 */

const btn = {
  primary:
    "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#ECEDF0] px-6 text-[15px] font-semibold text-[#0E1014] transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A99DFF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0E1014]",
  quiet:
    "inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/15 px-6 text-[15px] font-medium text-white transition-colors hover:border-white/30 hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A99DFF]",
}

function count(n: number) {
  const r = roundDownForDisplay(n)
  return `${r.value}${r.plus ? "+" : ""}`
}

export function PremiumHero({ data }: { data: LandingData }) {
  const offers = data.offers.length >= 5 ? data.offers : SAMPLE_OFFERS
  const s = data.stats
  const facts = [
    s && s.liveOffers >= 50 ? `${count(s.liveOffers)} live offers` : null,
    s && s.countries >= 10 ? `${count(s.countries)} countries` : null,
    "Free to join",
    "No SDK",
  ].filter(Boolean) as string[]
  return (
    <section className="border-b border-white/[0.07]">
      <Container className="grid gap-12 pb-16 pt-12 sm:pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-16 lg:pb-24 lg:pt-20">
        <div>
          <h1 className="max-w-[640px] text-balance text-[44px] leading-[0.98] text-[#ECEDF0] sm:text-[64px] lg:text-[76px]">
            Your users finish offers. You get paid for every one.
          </h1>
          <p className="mt-6 max-w-[520px] text-pretty text-[17px] leading-[1.6] text-white/60 sm:text-[18px]">
            OfferZoro is a rewarded offerwall for apps and websites. Users earn your currency for installs, sign-ups and levels; advertisers pay only
            when the action is done.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link href="/sign-up" className={btn.primary}>
              Start earning
            </Link>
            <Link href="/contact?topic=advertising" className={btn.quiet}>
              Advertise with us
            </Link>
          </div>
          <ul className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-[14px] text-white/50">
            {facts.map((f) => (
              <li key={f} className="flex items-center gap-2">
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-white/30" />
                {f}
              </li>
            ))}
          </ul>
        </div>
        <LedgerFeed offers={offers} />
      </Container>
    </section>
  )
}

const SIDES = [
  {
    who: "For apps and websites",
    title: "An offerwall that looks like yours.",
    points: [
      "Your currency name, exchange rate and colours.",
      "Add it with one link: iframe, WebView or a new tab.",
      "We call your server the moment a user earns, so you credit them instantly.",
    ],
    link: { href: "/publishers", label: "How publishing works" },
  },
  {
    who: "For advertisers",
    title: "Pay for the action, not the impression.",
    points: [
      "Choose the milestone: an install, a sign-up, a level, a purchase.",
      "Reach people who chose to try your product.",
      "Fraud checks on every conversion before you're billed.",
    ],
    link: { href: "/advertisers", label: "How advertising works" },
  },
]

export function TwoSides() {
  return (
    <section className="border-b border-white/[0.07]">
      <Container className="grid lg:grid-cols-2">
        {SIDES.map((side, i) => (
          <div key={side.who} className={cn("py-16 sm:py-20", i === 0 ? "lg:pr-16" : "border-t border-white/[0.07] lg:border-l lg:border-t-0 lg:pl-16")}>
            <p className="text-[14px] text-white/50">{side.who}</p>
            <h2 className="mt-3 max-w-[460px] text-balance text-[32px] leading-[1.04] text-[#ECEDF0] sm:text-[40px]">{side.title}</h2>
            <ul className="mt-8 space-y-4">
              {side.points.map((pt) => (
                <li key={pt} className="flex gap-3 text-[16px] leading-relaxed text-white/65">
                  <span aria-hidden="true" className="mt-[11px] h-px w-4 shrink-0 bg-white/30" />
                  {pt}
                </li>
              ))}
            </ul>
            <Link href={side.link.href} className="mt-9 inline-flex items-center gap-1.5 text-[15px] font-medium text-[#B5ABFF] hover:text-white">
              {side.link.label} <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        ))}
      </Container>
    </section>
  )
}

const STEPS = [
  { title: "Create your wall", text: "Pick a name, your currency and colours. It takes a few minutes and needs no SDK." },
  { title: "Add one link", text: "Open the wall with each user's ID, and set the URL we call when they earn." },
  { title: "Get paid", text: "Conversions show up live in your reports. Payouts go out by PayPal, bank transfer or crypto." },
]

export function ThreeSteps() {
  return (
    <section className="border-b border-white/[0.07]">
      <Container className="py-16 sm:py-24">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <h2 className="max-w-[560px] text-balance text-[32px] leading-[1.04] text-[#ECEDF0] sm:text-[44px]">From sign-up to first conversion in an afternoon.</h2>
          <Link href="/docs" className="inline-flex shrink-0 items-center gap-1.5 text-[15px] font-medium text-[#B5ABFF] hover:text-white">
            Read the integration guide <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
        <ol className="mt-14 grid gap-10 md:grid-cols-3 md:gap-0">
          {STEPS.map((st, i) => (
            <li key={st.title} className={cn("relative md:pr-10", i > 0 && "md:border-l md:border-white/[0.07] md:pl-10")}>
              <span className="text-[14px] font-medium tabular-nums text-white/40">Step {i + 1}</span>
              <h3 className="mt-3 text-[21px] font-semibold tracking-[-0.015em] text-[#ECEDF0]">{st.title}</h3>
              <p className="mt-2 max-w-[340px] text-[15.5px] leading-relaxed text-white/55">{st.text}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  )
}

export function Closing() {
  return (
    <section>
      <Container className="flex flex-col items-start justify-between gap-8 py-20 sm:py-28 lg:flex-row lg:items-end">
        <h2 className="max-w-[720px] text-balance text-[38px] leading-[1.02] text-[#ECEDF0] sm:text-[56px]">Start with your first offer today.</h2>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href="/sign-up" className={btn.primary}>
            Create a free account
          </Link>
          <Link href="/contact" className={btn.quiet}>
            Talk to our team
          </Link>
        </div>
      </Container>
    </section>
  )
}
