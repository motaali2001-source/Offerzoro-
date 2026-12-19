import Link from "next/link"
import { Check, Gift, Plus } from "lucide-react"
import type { LandingData, LandingOffer } from "@/lib/landing-data"
import { DEFAULT_USER_PAYOUT_PERCENT, roundDownForDisplay } from "@/lib/landing-data"
import { OfferIcon } from "@/components/home/offer-icon"
import { OfferZoroLogo } from "@/components/shared/offerzoro-logo"
import { Garland, Snowfall } from "@/components/zoro/festive"
import { SUPPORT_EMAIL } from "@/components/marketing/site-footer"
import { cn } from "@/lib/utils"

// Noir: black, ivory and champagne. Instrument Serif for headlines and money,
// Instrument Sans for everything else.
const SERIF = "font-[family-name:var(--font-zoro-display)] font-normal"

function Button({ href, children, tone = "champ", className }: { href: string; children: React.ReactNode; tone?: "champ" | "line" | "ink"; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-12 items-center justify-center rounded-full px-7 text-[15.5px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 sm:h-14 sm:px-8 sm:text-[16px]",
        tone === "champ" && "z-champ focus-visible:ring-[#D9C29A] focus-visible:ring-offset-black",
        tone === "line" && "border border-white/15 text-[#F2EEE6] hover:border-white/40 focus-visible:ring-white/60 focus-visible:ring-offset-black",
        tone === "ink" && "bg-[#120F0A] text-[#F2EEE6] hover:bg-black focus-visible:ring-[#120F0A]",
        className,
      )}
    >
      {children}
    </Link>
  )
}

function Coin({ size = 18 }: { size?: number }) {
  return <span aria-hidden className="z-coin" style={{ width: size, height: size }} />
}

const coins = (n: number) => n.toLocaleString("en-US")
const offerMeta = (o: LandingOffer) => `${o.category}, ${o.platform}`
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

// ---------------------------------------------------------------- hero --

/** The payout card: the next payout day, the methods and the lowest payout. Real figures only. */
function PayoutCard({ data, className }: { data: LandingData; className?: string }) {
  const p = data.payouts
  return (
    <div className={cn("z-metal rounded-[26px] p-6 text-left sm:p-7", className)} role="img" aria-label={p ? `OfferZoro payout card: next payout ${p.nextRun}` : "OfferZoro payout card"}>
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-2 text-[17px] font-semibold tracking-[-0.03em] text-[#F2EEE6]">
          <OfferZoroLogo className="h-[18px] w-[20px] text-[#D9C29A]" />
          offerzoro
        </span>
        <span className="z-chip" />
      </div>
      <p className="mt-8 text-[13px] text-[#A39E95] sm:mt-10">Next payout day</p>
      <p className={cn(SERIF, "mt-1 text-[48px] leading-none text-[#F3E6C8] sm:text-[60px]")}>{p ? p.nextRun : "Every month"}</p>
      <div className="mt-6 flex items-end justify-between gap-4 text-[12.5px] text-[#A39E95]">
        <span className="min-w-0 truncate">{p?.methods.length ? `By ${p.methods.join(", ")}` : "Paid automatically"}</span>
        {p && (
          <span className="shrink-0">
            From <b className="font-semibold text-[#F2EEE6]">${p.minimum}</b>
          </span>
        )}
      </div>
    </div>
  )
}

/** A small offerwall on a phone, filled with today's real offers at the platform's default rate. */
function PhoneWall({ offers, festive, credited }: { offers: LandingOffer[]; festive: boolean; credited: number }) {
  const [first, ...rest] = offers
  return (
    <div className="relative h-[600px] w-[290px] rounded-[46px] bg-[#1A1A1F] p-[9px] shadow-[0_0_0_1px_rgba(255,255,255,0.12),0_60px_100px_-30px_#000,inset_0_0_0_2px_#2B2B31]">
      <div className="relative h-full w-full overflow-hidden rounded-[38px] bg-[#050506] text-left">
        <span aria-hidden className="absolute left-1/2 top-[10px] z-10 h-[25px] w-[86px] -translate-x-1/2 rounded-full bg-black" />
        <div className="px-3.5 pt-11">
          <div className="flex items-center gap-2.5">
            <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[9px] bg-[linear-gradient(145deg,#F3E6C8,#B99766)] text-[#120F0A]">
              <Gift className="h-4 w-4" strokeWidth={2} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold leading-tight text-[#F2EEE6]">Your Rewards</span>
              <span className="block truncate text-[10.5px] text-[#A39E95]">Complete offers, earn Coins</span>
            </span>
            <span className={cn(SERIF, "ml-auto inline-flex h-7 items-center gap-1.5 rounded-full border border-[#D9C29A]/35 pl-1 pr-2.5 text-[16px] text-[#F3E6C8]")}>
              <Coin size={18} />
              {coins(credited)}
            </span>
          </div>
          {festive && (
            <div className="mt-3 flex items-center gap-2.5 rounded-[14px] bg-[linear-gradient(120deg,#6E1224,#4A0A16)] px-3 py-2 shadow-[inset_0_0_0_1px_rgba(217,194,154,0.22)]">
              <span className={cn(SERIF, "text-[24px] leading-none text-[#F3E6C8]")}>2×</span>
              <span className="min-w-0">
                <span className="block text-[11px] font-semibold text-[#F2EEE6]">Christmas boost</span>
                <span className="block truncate text-[10px] text-[#F2EEE6]/75">Up to double coins until Jan 6</span>
              </span>
            </div>
          )}
          {first && (
            <>
              <div className="relative mt-3 grid h-[124px] place-items-center overflow-hidden rounded-[16px] bg-[radial-gradient(80%_100%_at_50%_0%,#2A2A31,#111114)]">
                <OfferIcon src={first.image} name={first.name} eager className="h-16 w-16 rounded-[18px] shadow-[0_14px_28px_-10px_rgba(0,0,0,0.7)]" />
                <span className={cn(SERIF, "absolute bottom-2.5 right-2.5 inline-flex h-7 items-center gap-1.5 rounded-full bg-black/55 pl-1 pr-2.5 text-[16px] text-[#F3E6C8] backdrop-blur")}>
                  <Coin size={16} />
                  {coins(first.points)}
                </span>
              </div>
              <p className="mt-2 truncate text-[13px] font-semibold text-[#F2EEE6]">{first.name}</p>
              <p className="truncate text-[11px] text-[#A39E95]">{offerMeta(first)}</p>
            </>
          )}
          <ul className="mt-2.5">
            {rest.slice(0, 3).map((o) => (
              <li key={o.id} className="flex items-center gap-2.5 border-t border-white/[0.08] py-2">
                <OfferIcon src={o.image} name={o.name} className="h-[30px] w-[30px] rounded-[9px]" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-semibold leading-tight text-[#F2EEE6]">{o.name}</span>
                  <span className="block truncate text-[10.5px] text-[#A39E95]">{o.category}</span>
                </span>
                <span className={cn(SERIF, "inline-flex h-6 items-center gap-1 rounded-full border border-[#D9C29A]/35 pl-1 pr-2 text-[14px] text-[#F3E6C8]")}>
                  <Coin size={13} />
                  {coins(o.points)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

export function Hero({ data, festive }: { data: LandingData; festive: boolean }) {
  const offers = data.offers.slice(0, 4)
  const first = offers[0]
  const paid = data.payouts ? `Paid ${lower(data.payouts.schedule)}` : "Paid every month"
  return (
    <section className="relative overflow-hidden bg-black text-[#F2EEE6]">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_42%_at_50%_72%,rgba(217,194,154,0.16),transparent_70%)]" />
      <div className="relative mx-auto max-w-[1200px] px-5 pt-14 text-center sm:px-8 lg:pt-20">
        <h1 className={cn(SERIF, "text-balance text-[60px] leading-[0.92] tracking-[-0.015em] sm:text-[96px] lg:text-[124px]")}>
          Your users play.
          <span className="block text-[#F3E6C8]">You get paid.</span>
        </h1>
        <p className="mx-auto mt-7 max-w-[54ch] text-[17px] leading-[1.6] text-[#A39E95] sm:text-[19px]">
          OfferZoro is an offerwall you add to your app, website or Telegram bot. Your users play games, take surveys and try apps for your coins, and you earn on every
          offer they finish.
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Button href="/sign-up">Start earning</Button>
          <Button href="/advertisers" tone="line">
            Advertise with us
          </Button>
        </div>
        <ul className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[14px] text-[#8E8981]">
          {["Free to join", "Reviewed within a day", paid].map((t) => (
            <li key={t} className="inline-flex items-center gap-1.5">
              <Check aria-hidden className="h-[15px] w-[15px] text-[#D9C29A]" />
              {t}
            </li>
          ))}
        </ul>
      </div>

      {offers.length > 0 && (
        <div className="relative mt-10 h-[800px] overflow-hidden sm:h-[780px] lg:mt-12 lg:h-[580px]">
          {festive && <Garland className="absolute inset-x-0 top-0 h-auto w-full" id="hero-garland" />}
          {festive && <Snowfall count={30} height={580} />}
          <PayoutCard
            data={data}
            className="absolute left-1/2 top-12 w-[310px] -translate-x-1/2 -rotate-3 sm:w-[380px] lg:left-[calc(50%-470px)] lg:top-[150px] lg:w-[460px] lg:translate-x-0 lg:[transform:perspective(1200px)_rotateY(14deg)_rotateZ(-6deg)]"
          />
          <div className="absolute left-1/2 top-[290px] -translate-x-1/2 sm:top-[320px] lg:left-[calc(50%+60px)] lg:top-[96px] lg:translate-x-0">
            <PhoneWall offers={offers} festive={festive} credited={first?.points ?? 0} />
          </div>
          {first && (
            <>
              <div className="absolute left-[calc(50%+336px)] top-[196px] hidden w-[240px] rounded-[18px] bg-[#17171C]/85 px-4 py-3.5 text-left shadow-[0_0_0_1px_rgba(255,255,255,0.1),0_30px_60px_-20px_#000] backdrop-blur-md lg:block">
                <div className="flex items-center gap-3">
                  <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-[#7BD8A8]/15 text-[#7BD8A8]">
                    <Check className="h-[18px] w-[18px]" strokeWidth={2.4} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[12.5px] text-[#A39E95]">Reward sent to your user</span>
                    <span className={cn(SERIF, "block text-[30px] leading-tight text-[#F3E6C8]")}>+{coins(first.points)} coins</span>
                  </span>
                </div>
              </div>
              <div className="absolute left-[calc(50%+336px)] top-[316px] hidden w-[210px] rounded-[18px] bg-[#17171C]/85 px-4 py-3.5 text-left shadow-[0_0_0_1px_rgba(255,255,255,0.1),0_30px_60px_-20px_#000] backdrop-blur-md lg:block">
                <span className="block text-[12.5px] text-[#A39E95]">You earn</span>
                <span className={cn(SERIF, "block text-[30px] leading-tight text-[#F3E6C8]")}>${first.payout.toFixed(2)}</span>
                <span className="block text-[12px] leading-snug text-[#8E8981]">when a user finishes {first.name}</span>
              </div>
            </>
          )}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-28 bg-gradient-to-t from-black to-transparent" />
        </div>
      )}
      {offers.length > 0 && data.pointsPerDollar && (
        <p className="relative px-5 pb-8 text-center text-[12.5px] text-[#7E7A72] lg:hidden">
          Live offers, with the coins a user gets on a wall at {coins(data.pointsPerDollar)} coins per $1.
        </p>
      )}
    </section>
  )
}

// ---------------------------------------------------------------- scoreboard --

export function Scoreboard({ data }: { data: LandingData }) {
  const items: { value: string; label: string }[] = []
  if (data.stats?.liveOffers) {
    const r = roundDownForDisplay(data.stats.liveOffers)
    items.push({ value: `${r.value}${r.plus ? "+" : ""}`, label: "offers live today" })
  }
  if (data.stats?.countries) items.push({ value: String(data.stats.countries), label: "countries with offers" })
  if (data.payouts) items.push({ value: `$${data.payouts.minimum}`, label: "lowest payout" })
  const day = data.payouts?.schedule.match(/every (\d{1,2}(?:st|nd|rd|th)) of the month/i)
  if (day) items.push({ value: day[1], label: "payout day, every month" })
  if (!items.length) return null
  return (
    <section aria-label="OfferZoro in numbers" className="border-y border-white/[0.08] bg-black text-[#F2EEE6]">
      <dl className={cn("mx-auto grid max-w-[1200px] grid-cols-2 px-5 sm:px-8", items.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
        {items.map((it, i) => (
          <div key={it.label} className={cn("flex flex-col py-8 lg:py-11", i % 2 === 1 && "border-l border-white/[0.08] pl-5 sm:pl-8", i > 1 && "border-t border-white/[0.08] lg:border-t-0", i > 0 && "lg:border-l lg:border-white/[0.08] lg:pl-9")}>
            <dd className={cn(SERIF, "order-1 text-[54px] leading-[0.95] sm:text-[72px] lg:text-[84px]")}>{it.value}</dd>
            <dt className="order-2 mt-2.5 text-[14.5px] text-[#A39E95]">{it.label}</dt>
          </div>
        ))}
      </dl>
    </section>
  )
}

// ---------------------------------------------------------------- how it works --

function SectionHead({ title, children, className }: { title: string; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-x-12 gap-y-4", className)}>
      <h2 className={cn(SERIF, "max-w-[16ch] text-balance text-[48px] leading-[0.95] sm:text-[64px] lg:text-[76px]")}>{title}</h2>
      {children && <div className="max-w-[40ch] text-[16px] leading-[1.6] text-[#A39E95] sm:text-[17px]">{children}</div>}
    </div>
  )
}

export function HowItWorks({ data }: { data: LandingData }) {
  const rate = data.pointsPerDollar ?? 1000
  const steps = [
    {
      title: "Create your wall",
      body: "Name your coins, set how many your users get for each $1 you earn, and pick your colours.",
      art: (
        <div className="text-[13px]">
          {[
            ["Coin name", "Coins"],
            ["Coins per $1", coins(rate)],
            ["Users get", `${DEFAULT_USER_PAYOUT_PERCENT}%`],
          ].map(([k, v], i) => (
            <div key={k} className={cn("flex justify-between py-2", i > 0 && "border-t border-white/[0.08]")}>
              <span className="text-[#A39E95]">{k}</span>
              <span className="font-medium text-[#F2EEE6]">{v}</span>
            </div>
          ))}
          <div className="flex gap-1.5 pt-2.5" aria-hidden>
            {["#D9C29A", "#F2EEE6", "#7BD8A8", "#8E1A2E", "#5B3DF5"].map((c, i) => (
              <span key={c} className={cn("h-5 w-5 rounded-full", i === 0 && "ring-2 ring-[#D9C29A] ring-offset-2 ring-offset-[#0E0E11]")} style={{ background: c }} />
            ))}
          </div>
        </div>
      ),
    },
    {
      title: "Add one link",
      body: "Open the wall in an iframe, a WebView or a bot button. Or build your own offer list with the Offers API.",
      art: (
        <p className="break-all font-mono text-[12.5px] leading-[1.7] text-[#CFC9BE]">
          &lt;<span className="text-[#D9C29A]">iframe</span> src=<span className="text-[#7BD8A8]">&quot;https://offerzoro.com/offerwall/YOUR_KEY/{"{user_id}"}&quot;</span>&gt;&lt;/
          <span className="text-[#D9C29A]">iframe</span>&gt;
        </p>
      ),
    },
    {
      title: "Users earn, you get paid",
      body: "We tell your server when to credit a user, and pay you automatically every month.",
      art: (
        <div>
          <p className="break-all font-mono text-[12.5px] leading-[1.7] text-[#CFC9BE]">your-app.com/reward?user={"{user_id}"}&amp;coins={"{user_reward}"}</p>
          <p className="mt-2.5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#7BD8A8]">
            <Check className="h-4 w-4" strokeWidth={2.4} />
            Signed, so nobody can fake a credit
          </p>
        </div>
      ),
    },
  ]
  return (
    <section className="bg-black text-[#F2EEE6]">
      <div className="mx-auto max-w-[1200px] px-5 py-24 sm:px-8 lg:py-32">
        <SectionHead title="Live in an afternoon">Three steps from sign-up to your users&apos; first reward. No SDK to ship.</SectionHead>
        <ol className="mt-14 grid border-t border-white/[0.08] md:grid-cols-3 lg:mt-16">
          {steps.map((s, i) => (
            <li key={s.title} className={cn("flex flex-col pt-9 md:pr-8", i > 0 && "mt-8 border-t border-white/[0.08] md:mt-0 md:border-l md:border-t-0 md:pl-8")}>
              <span className={cn(SERIF, "text-[64px] italic leading-[0.9] text-[#D9C29A]")}>{i + 1}</span>
              <h3 className="mt-4 text-[22px] font-semibold tracking-[-0.015em]">{s.title}</h3>
              <p className="mb-7 mt-2.5 text-[15.5px] leading-[1.6] text-[#A39E95]">{s.body}</p>
              <div className="mt-auto rounded-[16px] border border-white/[0.08] bg-[#0E0E11] p-4">{s.art}</div>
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
    <section className="bg-black pb-24 text-[#F2EEE6] lg:pb-32">
      <div className="mx-auto grid max-w-[1200px] gap-5 px-5 sm:px-8 lg:grid-cols-[1.2fr_1fr]">
        <div className="rounded-[28px] border border-white/[0.08] bg-[#0E0E11] p-8 sm:p-11">
          <h2 className={cn(SERIF, "text-[44px] leading-[0.95] sm:text-[58px]")}>For apps, sites and bots</h2>
          <ul className="mt-8 space-y-4 text-[16px] leading-[1.55] text-[#CFC9BE]">
            {[
              "Offers from several ad networks in one wall, updated every 30 minutes.",
              "Your coin name, your colours and your rate per $1.",
              "Signed reward postbacks, so nobody can fake a credit.",
              "A conversion missing? We credit it from the network's report.",
            ].map((t) => (
              <li key={t} className="flex gap-3.5">
                <span aria-hidden className="mt-[9px] h-[7px] w-[7px] shrink-0 rotate-45 bg-[#D9C29A]" />
                {t}
              </li>
            ))}
          </ul>
          <Button href="/sign-up" className="mt-10">
            Create your offerwall
          </Button>
        </div>
        <div className="rounded-[28px] bg-[#F2EEE6] p-8 text-[#120F0A] sm:p-11">
          <h2 className={cn(SERIF, "text-[44px] leading-[0.95] sm:text-[58px]")}>For advertisers</h2>
          <ul className="mt-8 space-y-4 text-[16px] leading-[1.55] text-[#3A3833]">
            {[
              "Pay for installs, sign-ups or levels reached, never for clicks.",
              "Traffic is checked for fraud before a conversion pays.",
              countries ? `Users in ${countries} countries, on Android, iPhone and desktop.` : "Users on Android, iPhone and desktop.",
            ].map((t) => (
              <li key={t} className="flex gap-3.5">
                <span aria-hidden className="mt-[9px] h-[7px] w-[7px] shrink-0 rotate-45 bg-[#8E1A2E]" />
                {t}
              </li>
            ))}
          </ul>
          <Button href="/advertisers" tone="ink" className="mt-10">
            Talk to our team
          </Button>
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- live offers --

export function LiveOffers({ data }: { data: LandingData }) {
  const offers = data.offers.slice(4, 13)
  if (offers.length < 3) return null
  const shown = offers.slice(0, offers.length - (offers.length % 3))
  return (
    <section className="bg-black text-[#F2EEE6]">
      <div className="mx-auto max-w-[1200px] px-5 pb-24 sm:px-8 lg:pb-32">
        <SectionHead title="On the wall right now">
          {data.pointsPerDollar ? `Real offers live today, with the coins a user gets on a wall at ${coins(data.pointsPerDollar)} coins per $1.` : "Real offers live today."}
        </SectionHead>
        <ul className="mt-12 grid gap-px overflow-hidden rounded-[24px] border border-white/[0.08] bg-white/[0.08] sm:grid-cols-2 lg:mt-14 lg:grid-cols-3">
          {shown.map((o) => (
            <li key={o.id} className="flex items-center gap-4 bg-black px-5 py-5 sm:px-6">
              <OfferIcon src={o.image} name={o.name} className="h-[52px] w-[52px] rounded-[15px]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-semibold">{o.name}</span>
                <span className="block truncate text-[13.5px] text-[#A39E95]">{offerMeta(o)}</span>
              </span>
              <span className={cn(SERIF, "inline-flex items-center gap-2 text-[28px] leading-none text-[#F3E6C8]")}>
                <Coin size={18} />
                {coins(o.points)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- payouts --

export function Payouts({ data }: { data: LandingData }) {
  const p = data.payouts
  if (!p) return null
  const rows = [
    ["Schedule", p.schedule],
    ["Lowest payout", `$${p.minimum}`],
    ["Paid by", p.methods.length ? p.methods.join(", ") : "PayPal"],
  ]
  return (
    <section className="border-t border-white/[0.08] bg-black text-[#F2EEE6]">
      <div className="mx-auto grid max-w-[1200px] items-center gap-14 px-5 py-24 sm:px-8 lg:grid-cols-2 lg:py-32">
        <div>
          <h2 className={cn(SERIF, "max-w-[14ch] text-[48px] leading-[0.95] sm:text-[64px] lg:text-[76px]")}>Paid every month, without asking</h2>
          <p className="mt-7 max-w-[30rem] text-[17px] leading-[1.6] text-[#A39E95]">
            Your approved earnings go out on payout day, once they pass the minimum for your payout method. There is nothing to request, and every payout comes with an
            invoice and a receipt.
          </p>
        </div>
        <div className="mx-auto w-full max-w-[470px] rounded-[22px] bg-[#F2EEE6] p-7 text-[#120F0A] shadow-[0_40px_80px_-30px_rgba(217,194,154,0.35)] sm:p-9">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-[15px] font-semibold">
              <OfferZoroLogo className="h-[16px] w-[18px] text-[#8E1A2E]" />
              OfferZoro payout
            </span>
            <span className="rounded-full border border-[#120F0A]/15 px-3 py-1 text-[12px] font-semibold text-[#3A3833]">Automatic</span>
          </div>
          <p className="mt-8 text-[13.5px] text-[#6B665D]">Next payout</p>
          <p className={cn(SERIF, "mt-1 text-[56px] leading-none sm:text-[64px]")}>{p.nextRun}</p>
          <dl className="mt-7 divide-y divide-[#120F0A]/10 border-y border-[#120F0A]/10 text-[15px]">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-6 py-3.5">
                <dt className="text-[#6B665D]">{k}</dt>
                <dd className="text-right font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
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
    <section id="faq" className="border-t border-white/[0.08] bg-black text-[#F2EEE6]">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-24 sm:px-8 lg:grid-cols-[1fr_1.35fr] lg:py-32">
        <h2 className={cn(SERIF, "max-w-[12ch] text-[48px] leading-[0.95] sm:text-[64px] lg:text-[76px]")}>Questions publishers ask</h2>
        <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
          {FAQ_ITEMS.map((f) => (
            <details key={f.q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[17px] font-semibold marker:hidden [&::-webkit-details-marker]:hidden">
                {f.q}
                <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#D9C29A]/40 text-[#D9C29A] transition-transform group-open:rotate-45">
                  <Plus className="h-4 w-4" />
                </span>
              </summary>
              <p className="mt-3 max-w-[40rem] text-[15.5px] leading-[1.65] text-[#A39E95]">{f.a}</p>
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
    <section className="bg-black px-5 pb-24 sm:px-8 lg:pb-32">
      <div className="relative mx-auto max-w-[1200px] overflow-hidden rounded-[32px] bg-[radial-gradient(80%_120%_at_50%_0%,#6E1224_0%,#3A0811_45%,#120306_100%)] px-6 pb-16 pt-24 text-center shadow-[inset_0_0_0_1px_rgba(217,194,154,0.2)] sm:px-12 sm:pb-20 sm:pt-28">
        {festive && <Garland className="absolute inset-x-0 top-[-4px] h-auto w-full" width={1120} height={120} sag={30} per={4} id="band-garland" />}
        {festive && <Snowfall count={16} height={420} />}
        <h2 className={cn(SERIF, "relative mx-auto max-w-[19ch] text-balance text-[44px] leading-[0.98] text-[#F3E6C8] sm:text-[60px] lg:text-[72px]")}>
          {festive ? "Christmas week is the busiest week on offerwalls. Be live before it." : "Put an offerwall in your app this week."}
        </h2>
        <div className="relative mt-10 flex flex-wrap justify-center gap-3">
          <Button href="/sign-up">Start earning</Button>
          <Button href="/docs" tone="line">
            Read the docs
          </Button>
        </div>
      </div>
    </section>
  )
}
