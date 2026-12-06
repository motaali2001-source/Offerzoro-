import type { Metadata } from "next"
import { SiteHeader } from "@/components/home/site-header"
import {
  BuiltIn,
  ContactBand,
  FAQ_ITEMS,
  Faq,
  FeaturedOffers,
  Hero,
  HowItWorks,
  LiveOffers,
  Products,
  SiteFooter,
  UseCases,
} from "@/components/home/landing"
import { PartnerStrip } from "@/components/marketing/partner-strip"
import { SpotlightTracker } from "@/components/home/spotlight"
import { getLandingData } from "@/lib/landing-data"
import { MIDNIGHT_VIEWPORT } from "@/lib/midnight"

export const viewport = MIDNIGHT_VIEWPORT

// Rebuild the page with fresh offers and numbers every 15 minutes.
export const revalidate = 900

export const metadata: Metadata = {
  description:
    "OfferZoro is a rewarded offerwall marketplace. Advertisers pay for completed installs, sign-ups and levels; apps and websites earn on every conversion their users complete.",
}

export default async function HomePage() {
  const data = await getLandingData()

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://offerzoro.com/#organization",
        name: "OfferZoro",
        url: "https://offerzoro.com",
        logo: "https://offerzoro.com/icon.svg",
        email: "support@offerzoro.com",
        description:
          "OfferZoro is a rewarded offerwall for apps and websites that connects publishers and advertisers through CPA, CPI, CPL and CPS offers.",
      },
      {
        "@type": "WebSite",
        "@id": "https://offerzoro.com/#website",
        url: "https://offerzoro.com",
        name: "OfferZoro",
        publisher: { "@id": "https://offerzoro.com/#organization" },
      },
      {
        "@type": "Service",
        name: "OfferZoro Offerwall",
        serviceType: "Rewarded offerwall",
        provider: { "@id": "https://offerzoro.com/#organization" },
        areaServed: "Worldwide",
        description:
          "A rewarded offerwall that publishers add to their apps and websites. Users complete offers to earn the publisher's in-app currency, and publishers earn on every conversion.",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      },
      {
        "@type": "FAQPage",
        mainEntity: FAQ_ITEMS.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
    ],
  }

  return (
    <div className="site midnight min-h-screen bg-oz-canvas font-sans text-oz-ink antialiased">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <noscript>
        <style>{"[data-reveal]{opacity:1!important;transform:none!important}"}</style>
      </noscript>
      <SiteHeader />
      <main>
        <Hero data={data} />
        <PartnerStrip />
        <LiveOffers offers={data.offers} />
        <Products offers={data.offers} />
        <FeaturedOffers data={data} />
        <HowItWorks />
        <BuiltIn data={data} />
        <UseCases />
        <Faq />
        <ContactBand />
      </main>
      <SiteFooter />
      <SpotlightTracker />
    </div>
  )
}
