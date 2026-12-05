import type { Metadata, Viewport } from "next"
import { SiteHeader } from "@/components/home/site-header"
import {
  Audiences,
  ClosingCta,
  FAQ_ITEMS,
  Faq,
  Features,
  Hero,
  HowItWorks,
  LiveOffers,
  SiteFooter,
  Statement,
} from "@/components/home/landing"
import { getLandingData } from "@/lib/landing-data"

// Rebuild the page with fresh offers and numbers every 15 minutes.
export const revalidate = 900

// Match the phone browser bar to the top of the violet hero.
export const viewport: Viewport = { themeColor: "#5B3DF5" }

export const metadata: Metadata = {
  description:
    "OfferZoro is a rewarded offerwall for apps and websites. Your users complete games, apps and surveys to earn your in-app currency, and you earn on every conversion.",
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
    <div className="min-h-screen bg-[#F7F4FF] font-sans text-[#1C1442] antialiased">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <noscript>
        <style>{"[data-reveal]{opacity:1!important;transform:none!important}"}</style>
      </noscript>
      <SiteHeader />
      <main>
        <Hero data={data} />
        <LiveOffers offers={data.offers} />
        <Statement />
        <Features />
        <HowItWorks />
        <Audiences />
        <Faq />
        <ClosingCta />
      </main>
      <SiteFooter />
    </div>
  )
}
