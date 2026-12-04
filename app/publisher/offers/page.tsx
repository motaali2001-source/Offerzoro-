import { redirect } from "next/navigation"
import { Gift } from "lucide-react"
import { getAvailableOffers, getMyOffers, getPublisherProfile } from "@/app/actions/publisher"
import { OffersList } from "@/components/publisher/offers-list"
import { HeroStat, HeroStats, PageHero } from "@/components/shared/ui-kit"

export default async function BrowseOffersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const profile = await getPublisherProfile()
  if (!profile || profile.status !== "active") redirect("/publisher")

  const [{ q }, offers, myOffers] = await Promise.all([searchParams, getAvailableOffers(), getMyOffers()])
  const payouts = offers.map((o) => Number(o.payoutAmount) || 0)
  const best = payouts.length ? Math.max(...payouts) : 0
  const categories = new Set(offers.map((o) => o.category)).size
  // Only send what the list needs to the browser: a smaller, faster page, and
  // no advertiser URLs or internal fields leave the server.
  const list = offers.map((o) => ({
    id: o.id,
    name: o.name,
    description: o.description,
    image: o.image,
    category: o.category,
    payoutAmount: String(o.payoutAmount),
    payoutType: o.payoutType,
    countries: o.countries,
    devices: o.devices,
    epc: o.epc != null ? String(o.epc) : null,
    popularity: o.popularity,
    conversionEvents: (o as { conversionEvents?: unknown }).conversionEvents as never,
  }))

  return (
    <div className="portal-enter space-y-5">
      <PageHero
        eyebrow="Offers"
        icon={Gift}
        title="Find your next winning offer"
        description="Compare payouts, open an offer for the details, and copy your tracking link in one tap."
      >
        <HeroStats>
          <HeroStat label="Live offers" value={offers.length.toLocaleString("en-US")} />
          <HeroStat label="Categories" value={categories} />
          <HeroStat label="Top payout" value={`$${best.toFixed(2)}`} tone="good" />
          <HeroStat label="Your links" value={myOffers.length} hint="Offers you've linked" />
        </HeroStats>
      </PageHero>

      <OffersList offers={list} myOffers={myOffers} initialQuery={q ?? ""} />
    </div>
  )
}
