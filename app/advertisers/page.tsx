import type { Metadata } from "next"
import { ArrowRight, Crosshair, Gamepad2, Layers, Megaphone, ShieldCheck, ShoppingBag, Smartphone, Target, Landmark } from "lucide-react"
import { SiteHeader } from "@/components/home/site-header"
import { ContactBand, Faq } from "@/components/home/landing"
import { SiteFooter } from "@/components/marketing/site-footer"
import { Container, CtaLink, SectionHeading } from "@/components/marketing/primitives"
import { FeatureGrid, ProductHero, StatRow, Steps } from "@/components/marketing/sections"
import { Reveal } from "@/components/home/reveal"
import { ChartCard, OfferStepsCard, PhoneOfferwall } from "@/components/marketing/mockups"
import { getLandingData, roundDownForDisplay } from "@/lib/landing-data"
import { MIDNIGHT_VIEWPORT } from "@/lib/midnight"

export const viewport = MIDNIGHT_VIEWPORT

export const revalidate = 900

export const metadata: Metadata = {
  title: "Advertise on OfferZoro",
  description:
    "Reach users who choose to try your app, game or service on rewarded offerwalls, and pay for completed installs, sign-ups, levels and purchases.",
}

const ADVERTISER_FAQ = [
  {
    q: "Which pricing models do you support?",
    a: "CPA, CPI, CPL, CPE and CPS. You pay for the event you choose, such as an install, a sign-up, a level reached or a purchase, and you can pay for several events in one multi-step offer.",
  },
  {
    q: "How do you keep traffic clean?",
    a: "Conversions are screened with VPN and proxy checks, IP risk scoring and country matching, and our team reviews conversions before they are approved.",
  },
  {
    q: "Which countries and devices can I target?",
    a: "You choose the countries and devices for each offer. Share your target markets with us and we'll tell you what to expect before you launch.",
  },
  {
    q: "How do I get started?",
    a: "Send us your brief with the form below: your app or service, target markets, the event you want to pay for and your payout. Our team will reply by email with next steps.",
  },
]

export default async function AdvertisersPage() {
  const data = await getLandingData()
  const s = data.stats
  const countries = s && s.countries >= 10 ? roundDownForDisplay(s.countries) : null

  return (
    <div className="site midnight min-h-screen bg-oz-canvas font-sans text-oz-ink antialiased">
      <SiteHeader />
      <main>
        <ProductHero
          eyebrow="For advertisers"
          icon={Megaphone}
          title="Acquire users who complete real actions."
          text="Your offer appears on rewarded offerwalls inside apps and websites. People choose to try it, and you pay when they reach the milestone you set."
          actions={
            <>
              <CtaLink href="/contact?topic=advertising">
                Talk to our team
                <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
              </CtaLink>
              <CtaLink href="#how-it-works" variant="outline">
                How it works
              </CtaLink>
            </>
          }
          points={["Pay per install, sign-up, level or purchase", "Country and device targeting", "Fraud screening on every conversion"]}
          visual={
            <>
              <div className="absolute left-1/2 top-12 -translate-x-1/2 sm:left-auto sm:right-[8%] sm:translate-x-0">
                <PhoneOfferwall offers={data.offers} />
              </div>
              <OfferStepsCard className="absolute left-[5%] top-14 hidden sm:block" />
              <ChartCard className="absolute bottom-12 left-[4%] hidden sm:block" />
            </>
          }
        />

        <StatRow
          stats={[
            { value: "Pay per action", label: "You set the event that counts: an install, a sign-up, a level or a purchase" },
            { value: "Multi-step", label: "Reward several milestones in one offer to keep users engaged longer" },
            countries
              ? { value: `${countries.value}${countries.plus ? "+" : ""}`, label: "Countries where offers run on OfferZoro today" }
              : { value: "Targeted", label: "Choose the countries and devices for every offer" },
          ]}
        />

        <section className="py-24 sm:py-28">
          <Container>
            <SectionHeading align="left" eyebrow="Why advertisers choose us" title="Built for performance, not impressions" />
            <div className="mt-14">
              <FeatureGrid
                features={[
                  { icon: Target, title: "Pay for outcomes", text: "No clicks or views billed. You pay when a user completes the event you chose." },
                  { icon: Layers, title: "Multi-step events", text: "Reward an install, then a level, then a purchase, all inside one offer." },
                  { icon: Crosshair, title: "Precise targeting", text: "Run each offer in the countries and on the devices that matter to you." },
                  { icon: ShieldCheck, title: "Clean traffic", text: "VPN and proxy checks, IP risk scoring and country matching on conversions." },
                ]}
              />
            </div>
          </Container>
        </section>

        <section id="how-it-works" className="scroll-mt-20 bg-oz-soft py-24 sm:py-28">
          <Container>
            <SectionHeading eyebrow="How it works" title="From brief to results" text="We set up and run your offer with you." />
            <div className="mt-12">
              <Steps
                steps={[
                  { title: "Share your goal", text: "Tell us your app or service, target markets, the event to pay for and your payout." },
                  { title: "We set up your offer", text: "We configure your events, targeting and creative, and confirm it with you." },
                  { title: "Users take action", text: "Your offer goes live on rewarded offerwalls in publisher apps and websites." },
                  { title: "Pay for results", text: "You pay only for completed events that pass our checks." },
                ]}
              />
            </div>
          </Container>
        </section>

        <section className="py-24 sm:py-28">
          <Container>
            <SectionHeading align="left" eyebrow="Use cases" title="Works for every kind of goal" />
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { icon: Gamepad2, title: "Mobile games", text: "Pay for installs and in-game milestones like levels and first purchases." },
                { icon: Smartphone, title: "Apps", text: "Grow with users who install, open and sign up." },
                { icon: Landmark, title: "Fintech", text: "Pay for completed sign-ups and funded accounts." },
                { icon: ShoppingBag, title: "E-commerce", text: "Reward first purchases and app downloads." },
              ].map((u, i) => (
                <Reveal key={u.title} delay={i * 70} className="rounded-2xl border border-oz-line bg-oz-surface p-6">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-oz-brand-soft text-oz-brand-text">
                    <u.icon className="h-5 w-5" />
                  </span>
                  <p className="mt-5 text-[17px] font-semibold tracking-[-0.015em] text-oz-ink">{u.title}</p>
                  <p className="mt-2 text-[15px] leading-relaxed text-oz-muted">{u.text}</p>
                </Reveal>
              ))}
            </div>
          </Container>
        </section>

        <Faq items={ADVERTISER_FAQ} />
        <ContactBand
          topic="advertising"
          title="Tell us about your campaign."
          text="Share your app or service, target markets and the action you want to pay for. Our team will reply by email with next steps."
        />
      </main>
      <SiteFooter />
    </div>
  )
}

