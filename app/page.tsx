import type { Metadata } from "next"
import { SiteHeader } from "@/components/home/site-header"
import {
  Audiences,
  FAQ_ITEMS,
  Faq,
  FinalCta,
  Hero,
  HowItWorks,
  Integration,
  Mission,
  OfferMarquee,
  SiteFooter,
  WhyOfferZoro,
} from "@/components/home/sections"
import { getLandingData } from "@/lib/landing-data"

// Rebuild the page with fresh offers and numbers every 15 minutes.
export const revalidate = 900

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
        legalName: "OfferZoro Technology Private Limited",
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
    <div className="min-h-screen bg-[#F2F1F8] font-[family-name:var(--font-geist-sans)] text-[#0B0A1F] antialiased">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <noscript>
        <style>{"[data-reveal]{opacity:1!important;transform:none!important}"}</style>
      </noscript>
      <SiteHeader />
      <main>
        <Hero data={data} />
        <OfferMarquee offers={data.offers} />
        <Mission />
        <Integration stats={data.stats} offers={data.offers} />
        <WhyOfferZoro data={data} />
        <Audiences />
        <HowItWorks />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  )
}
