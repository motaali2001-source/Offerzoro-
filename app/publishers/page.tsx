import type { Metadata } from "next"
import { ArrowRight, LayoutGrid, Megaphone, Palette, ShieldCheck, Smartphone, Users, Webhook } from "lucide-react"
import { SiteHeader } from "@/components/home/site-header"
import { ContactBand, FAQ_ITEMS, Faq } from "@/components/home/landing"
import { SiteFooter } from "@/components/marketing/site-footer"
import { Container, CtaLink, SectionHeading } from "@/components/marketing/primitives"
import { FeatureGrid, FlowDiagram, ProductHero, StatRow, Steps } from "@/components/marketing/sections"
import { ShowcaseTabs } from "@/components/marketing/showcase-tabs"
import { CodeCard, ConversionsCard, EarningsCard, PhoneOfferwall, PostbackCard, RewardToast } from "@/components/marketing/mockups"
import { getLandingData, roundDownForDisplay } from "@/lib/landing-data"
import { MIDNIGHT_VIEWPORT } from "@/lib/midnight"

export const viewport = MIDNIGHT_VIEWPORT

export const revalidate = 900

export const metadata: Metadata = {
  title: "Offerwall for publishers",
  description:
    "Add OfferZoro's rewarded offerwall to your app or website. Your users earn your currency for completing offers, and you earn on every conversion.",
}

export default async function PublishersPage() {
  const data = await getLandingData()
  const s = data.stats
  const live = s && s.liveOffers >= 50 ? roundDownForDisplay(s.liveOffers) : null

  return (
    <div className="site midnight min-h-screen bg-oz-canvas font-sans text-oz-ink antialiased">
      <SiteHeader />
      <main>
        <ProductHero
          eyebrow="For publishers"
          icon={LayoutGrid}
          title="Monetize your app with a rewarded offerwall."
          text="Give your users a branded wall of games, apps and surveys that pays out in your own currency. You earn on every offer they complete."
          actions={
            <>
              <CtaLink href="/sign-up">
                Get started free
                <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
              </CtaLink>
              <CtaLink href="/contact?topic=publishing" variant="outline">
                Talk to us
              </CtaLink>
            </>
          }
          points={["Your currency, exchange rate and colors", "Real-time postbacks to your server", "Paid by PayPal, wire transfer or crypto"]}
          visual={
            <>
              <div className="absolute left-1/2 top-10 -translate-x-1/2 sm:left-[7%] sm:translate-x-0">
                <PhoneOfferwall offers={data.offers} />
              </div>
              <EarningsCard className="absolute right-[4%] top-[170px] hidden sm:block" />
              <RewardToast className="absolute bottom-10 right-[5%] hidden sm:flex" />
            </>
          }
        />

        <StatRow
          stats={[
            live
              ? { value: `${live.value}${live.plus ? "+" : ""}`, label: "Live offers your users can complete right now" }
              : { value: "Instant", label: "Postbacks to your server on every conversion" },
            { value: "$50", label: "Minimum payout, by PayPal, wire transfer or crypto" },
            { value: "0", label: "SDKs to install: works in any web view or iframe" },
          ]}
        />

        <section className="py-24 sm:py-28">
          <Container>
            <SectionHeading
              eyebrow="How you earn"
              title="Advertisers fund the rewards. You keep the revenue."
              text="Every offer on your wall is paid for by an advertiser. When one of your users completes it, you earn the payout and your user gets your currency."
            />
            <div className="mt-12">
              <FlowDiagram
                nodes={[
                  { icon: Megaphone, title: "Advertisers", text: "Pay for completed installs, sign-ups, levels and purchases." },
                  { icon: LayoutGrid, title: "Your offerwall", text: "Shows offers available in each user's country and device." },
                  { icon: Users, title: "Your users", text: "Complete offers and receive your in-app currency." },
                ]}
                note="You choose the exchange rate and what share of each payout your users see as rewards. Earnings appear in your dashboard as conversions come in."
              />
            </div>
          </Container>
        </section>

        <section className="border-t border-oz-line py-24 sm:py-28">
          <Container>
            <SectionHeading align="left" eyebrow="Built in" title="Everything a reward economy needs" />
            <div className="mt-14">
              <FeatureGrid
                features={[
                  { icon: Palette, title: "Your currency and brand", text: "Name your currency, set the exchange rate and match the wall to your colors in light or dark." },
                  { icon: Webhook, title: "Real-time postbacks", text: "Your server is told about every conversion with the user ID and the reward to credit." },
                  { icon: ShieldCheck, title: "Fraud screening", text: "VPN and proxy checks, IP risk scoring and country matching keep conversions clean." },
                  { icon: Smartphone, title: "Works anywhere", text: "Load the wall in an iframe, a mobile WebView or a new browser tab. No SDK to install." },
                ]}
              />
            </div>
          </Container>
        </section>

        <section className="bg-oz-soft py-24 sm:py-28">
          <Container>
            <SectionHeading eyebrow="Go live" title="Launch in four steps" text="From sign-up to your first conversion." />
            <div className="mt-12">
              <Steps
                steps={[
                  { title: "Create your account", text: "Sign up free and tell us about your app or website." },
                  { title: "Set up your wall", text: "Name your currency, set the exchange rate and colors, and add your postback URL." },
                  { title: "Embed it", text: "Paste one iframe or open the wall in a WebView with each user's ID." },
                  { title: "Get paid", text: "Track earnings live and request a payout once you reach $50." },
                ]}
              />
            </div>
          </Container>
        </section>

        <section className="py-24 sm:py-28">
          <Container>
            <SectionHeading align="left" eyebrow="See it in action" title="Simple to integrate, easy to track" />
            <div className="mt-12">
              <ShowcaseTabs
                tabs={[
                  {
                    id: "embed",
                    label: "Embed",
                    title: "One line of code",
                    text: "Drop the wall into your app with your API key and each user's ID.",
                    panel: <CodeCard className="w-full max-w-[520px]" />,
                  },
                  {
                    id: "postback",
                    label: "Postbacks",
                    title: "Credit users instantly",
                    text: "We call your server the moment a conversion is recorded, with the reward to give.",
                    panel: <PostbackCard className="max-w-[460px]" />,
                  },
                  {
                    id: "dashboard",
                    label: "Dashboard",
                    title: "Watch earnings live",
                    text: "Clicks, conversions and earnings update as they happen, per offer and per country.",
                    panel: (
                      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                        <EarningsCard />
                        <ConversionsCard />
                      </div>
                    ),
                  },
                ]}
              />
            </div>
          </Container>
        </section>

        <Faq items={FAQ_ITEMS.filter((f) => !/advertiser/i.test(f.q))} />
        <ContactBand
          topic="publishing"
          title="Let's get your offerwall live."
          text="Tell us about your app or website and your audience. We'll help you set up your wall and your first postback."
        />
      </main>
      <SiteFooter />
    </div>
  )
}

