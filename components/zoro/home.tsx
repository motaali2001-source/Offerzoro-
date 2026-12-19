import Link from "next/link"
import type { LandingData, LandingOffer } from "@/lib/landing-data"
import { roundDownForDisplay } from "@/lib/landing-data"
import { PrizeTicket } from "@/components/zoro/ticket"
import { Garland, Snowfall } from "@/components/zoro/festive"
import { SUPPORT_EMAIL } from "@/components/marketing/site-footer"
import { cn } from "@/lib/utils"

const DISPLAY = "font-[family-name:var(--font-zoro-display)] font-extrabold"

function Button({ href, children, tone = "gold", className }: { href: string; children: React.ReactNode; tone?: "gold" | "pine" | "ghost-dark" | "ghost-light"; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-12 items-center justify-center rounded-full px-6 text-[15.5px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
        tone === "gold" && "bg-[#F5C33B] text-[#0A1A13] hover:bg-[#FFD45E] focus-visible:ring-[#F5C33B] focus-visible:ring-offset-[#06120D]",
        tone === "pine" && "bg-[#0F3B2B] text-white hover:bg-[#165A41] focus-visible:ring-[#0F3B2B]",
        tone === "ghost-dark" && "border border-white/20 text-white hover:border-white/45 focus-visible:ring-white/60 focus-visible:ring-offset-[#06120D]",
        tone === "ghost-light" && "border border-[#0F3B2B]/25 text-[#0F3B2B] hover:border-[#0F3B2B]/60 focus-visible:ring-[#0F3B2B]",
        className,
      )}
    >
      {children}
    </Link>
  )
}

function offerMeta(o: LandingOffer) {
  return `${o.category}, ${o.platform}`
}

// ---------------------------------------------------------------- hero --

export function Hero({ data, festive }: { data: LandingData; festive: boolean }) {
  const offers = data.offers.slice(0, 4)
  const paid = data.payouts ? `Paid ${data.payouts.schedule.charAt(0).toLowerCase()}${data.payouts.schedule.slice(1)}.` : "Paid automatically every month."
  return (
    <section className="relative overflow-hidden bg-[#06120D] text-white">
      {festive && <Snowfall className="left-auto w-full lg:w-[48%]" />}
      <div className="relative mx-auto grid max-w-[1200px] gap-12 px-5 pb-16 pt-14 sm:px-8 lg:grid-cols-12 lg:gap-8 lg:pb-24 lg:pt-20">
        <div className="lg:col-span-7">
          <h1 className={cn(DISPLAY, "text-[64px] leading-[0.9] tracking-[0.005em] sm:text-[92px] lg:text-[112px]")}>
            Your users play.
            <br />
            <span className="text-[#F5C33B]">You get paid.</span>
          </h1>
          <p className="mt-7 max-w-[34rem] text-[18px] leading-[1.6] text-[#C9D6CF] sm:text-[19px]">
            OfferZoro is an offerwall you add to your app, website or Telegram bot. Your users play games, take surveys and try apps for your coins, and you earn on
            every offer they finish.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button href="/sign-up">Start earning</Button>
            <Button href="/advertisers" tone="ghost-dark">
              Advertise with us
            </Button>
          </div>
          <p className="mt-6 text-[14.5px] text-[#94A79D]">Free to join. Accounts reviewed within a day. {paid}</p>
        </div>

        <div className="relative lg:col-span-5">
          {offers.length > 0 &&
            (festive ? (
              <div className="relative mx-auto max-w-[480px] lg:mt-2">
                <Garland className="relative z-10 w-full" />
                <div className="z-hang -mt-[26px] px-5 sm:px-8">
                  <span aria-hidden className="mx-auto block h-9 w-px bg-white/40" />
                  {offers.slice(0, 3).map((o, i) => (
                    <div key={o.id}>
                      {i > 0 && <span aria-hidden className="block h-4 w-px bg-white/40" style={{ marginLeft: i % 2 ? "26%" : "72%" }} />}
                      <div className="z-lift" style={{ transform: `rotate(${[-1.2, 1.4, -0.8][i] ?? 0}deg)` }}>
                        <PrizeTicket name={o.name} image={o.image} meta={offerMeta(o)} reward={o.points} tone="dark" eager />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="z-lift mx-auto flex max-w-[440px] flex-col gap-3 lg:mt-6">
                {offers.slice(0, 3).map((o, i) => (
                  <div key={o.id} style={{ transform: `translateX(${[0, 22, 6][i] ?? 0}px) rotate(${[-1.5, 1, -0.5][i] ?? 0}deg)` }}>
                    <PrizeTicket name={o.name} image={o.image} meta={offerMeta(o)} reward={o.points} tone="dark" eager />
                  </div>
                ))}
              </div>
            ))}
          {offers.length > 0 && data.pointsPerDollar && (
            <p className="mt-5 text-center text-[12.5px] text-[#687C72]">
              Live offers, with the coins a user gets on a wall at {data.pointsPerDollar.toLocaleString("en-US")} coins per $1.
            </p>
          )}
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- scoreboard --

function Digits({ value }: { value: string }) {
  return (
    <span className="inline-flex items-end gap-[3px]" aria-label={value}>
      {value.split("").map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={i} aria-hidden className={cn(DISPLAY, "flex h-[58px] w-[38px] items-center justify-center rounded-[6px] bg-[#10261D] text-[44px] leading-none text-[#F5C33B] shadow-[inset_0_-29px_0_rgba(0,0,0,0.18)] sm:h-[66px] sm:w-[44px] sm:text-[50px]")}>
            {ch}
          </span>
        ) : (
          <span key={i} aria-hidden className={cn(DISPLAY, "pb-1 text-[36px] leading-none text-[#F5C33B]/80")}>
            {ch}
          </span>
        ),
      )}
    </span>
  )
}

export function Scoreboard({ data }: { data: LandingData }) {
  const items: { value: string; label: string }[] = []
  if (data.stats?.liveOffers) {
    const r = roundDownForDisplay(data.stats.liveOffers)
    items.push({ value: `${r.value}${r.plus ? "+" : ""}`, label: "offers live today" })
  }
  if (data.stats?.countries) items.push({ value: String(data.stats.countries), label: "countries with offers" })
  if (data.stats?.networks) items.push({ value: String(data.stats.networks), label: "ad networks in one wall" })
  if (data.payouts) items.push({ value: `$${data.payouts.minimum}`, label: "lowest payout" })
  if (!items.length) return null
  return (
    <section aria-label="OfferZoro in numbers" className="border-y border-white/[0.06] bg-[#081710]">
      <dl className="mx-auto grid max-w-[1200px] grid-cols-2 gap-x-6 gap-y-8 px-5 py-10 sm:px-8 lg:grid-cols-4">
        {items.map((it) => (
          <div key={it.label} className="flex flex-col gap-3">
            <dd className="order-1">
              <Digits value={it.value} />
            </dd>
            <dt className="order-2 text-[14px] text-[#94A79D]">{it.label}</dt>
          </div>
        ))}
      </dl>
    </section>
  )
}

// ---------------------------------------------------------------- how it works --

const STEPS = [
  { title: "Create your wall", body: "Name your coins, set how many your users get for each $1 you earn, and pick your colours." },
  { title: "Add one link", body: "Open the wall in an iframe, a WebView or a bot button. Or build your own offer list with the Offers API." },
  { title: "Users earn, you get paid", body: "We tell your server when to credit a user, and pay you automatically every month." },
]

export function HowItWorks() {
  return (
    <section className="bg-white text-[#0A1A13]">
      <div className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8 lg:py-28">
        <h2 className={cn(DISPLAY, "max-w-[14ch] text-[48px] leading-[0.95] sm:text-[64px]")}>Live in an afternoon</h2>
        <ol className="relative mt-14 grid gap-10 md:grid-cols-3 md:gap-8">
          <span aria-hidden className="absolute left-[22px] right-[8%] top-[22px] hidden border-t-2 border-dashed border-[#BFD6C9] md:block" />
          <span aria-hidden className="absolute bottom-4 left-[21px] top-[22px] border-l-2 border-dashed border-[#BFD6C9] md:hidden" />
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative pl-16 md:pl-0">
              <span className={cn(DISPLAY, "absolute left-0 top-0 flex h-[44px] w-[44px] items-center justify-center rounded-full bg-[#0F3B2B] text-[24px] text-[#F5C33B] ring-8 ring-white md:relative")}>
                {i + 1}
              </span>
              <h3 className="text-[21px] font-bold md:mt-6">{s.title}</h3>
              <p className="mt-2 max-w-[22rem] text-[16px] leading-[1.6] text-[#3A4A42]">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- audiences --

export function Audiences({ data }: { data: LandingData }) {
  const countries = data.stats?.countries
  return (
    <section className="bg-white pb-20 text-[#0A1A13] lg:pb-28">
      <div className="mx-auto grid max-w-[1200px] gap-5 px-5 sm:px-8 lg:grid-cols-[1.25fr_1fr]">
        <div className="rounded-[28px] bg-[#0F3B2B] p-8 text-white sm:p-10">
          <h2 className={cn(DISPLAY, "text-[44px] leading-[0.95] sm:text-[54px]")}>For apps, sites and bots</h2>
          <ul className="mt-8 space-y-4 text-[16px] leading-[1.55] text-[#D7E6DD]">
            {[
              "Offers from several ad networks in one wall, updated every 30 minutes.",
              "Your coin name, your colours and your rate per $1.",
              "Signed reward postbacks, so nobody can fake a credit.",
              "A conversion missing? We credit it from the network's report.",
            ].map((t) => (
              <li key={t} className="flex gap-3">
                <span aria-hidden className="mt-[9px] h-2 w-2 shrink-0 rotate-45 bg-[#F5C33B]" />
                {t}
              </li>
            ))}
          </ul>
          <Button href="/sign-up" className="mt-9">
            Create your offerwall
          </Button>
        </div>
        <div className="rounded-[28px] bg-[#E6F2EB] p-8 sm:p-10">
          <h2 className={cn(DISPLAY, "text-[44px] leading-[0.95] sm:text-[54px]")}>For advertisers</h2>
          <ul className="mt-8 space-y-4 text-[16px] leading-[1.55] text-[#3A4A42]">
            {[
              "Pay for installs, sign-ups or levels reached, never for clicks.",
              "Traffic is checked for fraud before a conversion pays.",
              countries ? `Users in ${countries} countries, on Android, iPhone and desktop.` : "Users on Android, iPhone and desktop.",
            ].map((t) => (
              <li key={t} className="flex gap-3">
                <span aria-hidden className="mt-[9px] h-2 w-2 shrink-0 rotate-45 bg-[#0F3B2B]" />
                {t}
              </li>
            ))}
          </ul>
          <Button href="/advertisers" tone="pine" className="mt-9">
            Talk to our team
          </Button>
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- live offers --

export function LiveOffers({ data }: { data: LandingData }) {
  const offers = data.offers.slice(4, 12)
  if (offers.length < 4) return null
  return (
    <section className="bg-[#F1F7F3] text-[#0A1A13]">
      <div className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8 lg:py-28">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className={cn(DISPLAY, "text-[48px] leading-[0.95] sm:text-[64px]")}>On the wall right now</h2>
          {data.pointsPerDollar && (
            <p className="max-w-[26rem] text-[15px] leading-[1.55] text-[#3A4A42]">
              Real offers live today. Rewards are what a user gets on a wall at {data.pointsPerDollar.toLocaleString("en-US")} coins per $1.
            </p>
          )}
        </div>
        <div className="z-lift mt-10 grid gap-3 sm:grid-cols-2">
          {offers.map((o) => (
            <PrizeTicket key={o.id} name={o.name} image={o.image} meta={offerMeta(o)} reward={o.points} />
          ))}
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- payouts --

export function Payouts({ data }: { data: LandingData }) {
  const p = data.payouts
  if (!p) return null
  const rows = [
    ["Next payout", p.nextRun],
    ["Schedule", p.schedule],
    ["Lowest payout", `$${p.minimum}`],
    ["Paid by", p.methods.length ? p.methods.join(", ") : "PayPal"],
  ]
  return (
    <section className="bg-white text-[#0A1A13]">
      <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:py-28">
        <div>
          <h2 className={cn(DISPLAY, "text-[48px] leading-[0.95] sm:text-[64px]")}>Paid every month, without asking</h2>
          <p className="mt-6 max-w-[30rem] text-[17px] leading-[1.6] text-[#3A4A42]">
            Your approved earnings go out on payout day, once they pass the minimum for your payout method. There is nothing to request, and every payout comes with
            an invoice.
          </p>
        </div>
        <div className="z-lift">
          <div className="mx-auto max-w-[460px] rounded-[18px] bg-[#0F3B2B] text-white">
            <div className="relative border-b-2 border-dashed border-white/15 px-7 pb-5 pt-7">
              <span aria-hidden className="absolute -bottom-[13px] -left-[13px] h-6 w-6 rounded-full bg-white" />
              <span aria-hidden className="absolute -bottom-[13px] -right-[13px] h-6 w-6 rounded-full bg-white" />
              <p className="text-[14px] text-[#A9C4B5]">OfferZoro payout</p>
              <p className={cn(DISPLAY, "mt-1 text-[56px] leading-none text-[#F5C33B]")}>{p.nextRun}</p>
            </div>
            <dl className="divide-y divide-white/10 px-7 py-3 text-[15px]">
              {rows.slice(1).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-6 py-3">
                  <dt className="text-[#A9C4B5]">{k}</dt>
                  <dd className="text-right font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- faq --

export const FAQ_ITEMS: { q: string; a: string }[] = [
  {
    q: "What is OfferZoro?",
    a: "OfferZoro is a rewarded offerwall for apps, websites and bots. Your users complete offers such as games, app installs and surveys to earn your in-app coins, and you earn on every conversion.",
  },
  {
    q: "How do I add the offerwall to my app or site?",
    a: "Create an offerwall in your publisher panel, then open https://offerzoro.com/offerwall/{API_KEY}/{USER_ID} in an iframe, a WebView or a new tab. You can also fetch offers with the Offers API and show them your own way.",
  },
  {
    q: "How are my users rewarded?",
    a: "Add a postback URL to your offerwall. When a user completes an offer, we call it with their user ID and the coins to give, signed so you know it came from us. You can send a test postback from your panel.",
  },
  {
    q: "When do I get paid?",
    a: "Automatically on payout day each month, once your approved balance passes the minimum for your payout method. You can be paid by PayPal, bank transfer or crypto, and there is nothing to request.",
  },
  {
    q: "Does it cost anything?",
    a: "No. Publisher accounts are free. Our team reviews new accounts, usually within a day.",
  },
  {
    q: "I'm an advertiser. How do I run a campaign?",
    a: `Email us at ${SUPPORT_EMAIL} with your app or offer, the countries you want and your payout, and our team will get back to you.`,
  },
]

export function Faq() {
  return (
    <section className="bg-[#F1F7F3] text-[#0A1A13]">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_1.4fr] lg:py-28">
        <h2 className={cn(DISPLAY, "text-[48px] leading-[0.95] sm:text-[64px]")}>Questions publishers ask</h2>
        <div className="divide-y divide-[#CFE1D6] border-y border-[#CFE1D6]">
          {FAQ_ITEMS.map((f) => (
            <details key={f.q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[17px] font-semibold marker:hidden [&::-webkit-details-marker]:hidden">
                {f.q}
                <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[20px] leading-none text-[#0F3B2B] transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 max-w-[40rem] text-[15.5px] leading-[1.65] text-[#3A4A42]">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- closing --

export function ClosingBand({ festive }: { festive: boolean }) {
  return (
    <section className="relative overflow-hidden bg-[#0F3B2B] text-white">
      {festive && <Snowfall count={18} height={360} />}
      <div className="relative mx-auto flex max-w-[1200px] flex-col items-start gap-8 px-5 py-20 sm:px-8 lg:flex-row lg:items-end lg:justify-between lg:py-24">
        <h2 className={cn(DISPLAY, "max-w-[16ch] text-[52px] leading-[0.92] sm:text-[72px]")}>
          {festive ? "Christmas week is the busiest week on offerwalls. Be live before it." : "Put an offerwall in your app this week."}
        </h2>
        <div className="flex flex-wrap gap-3">
          <Button href="/sign-up">Start earning</Button>
          <Button href="/docs" tone="ghost-dark">
            Read the docs
          </Button>
        </div>
      </div>
    </section>
  )
}
