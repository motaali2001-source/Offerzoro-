import { redirect } from "next/navigation"
import { getRequestSession } from "@/lib/session"
import { getAvailableOffers, getMyOffers, getPublisherProfile } from "@/app/actions/publisher"
import { OffersList } from "@/components/publisher/offers-list"
import { syncOffersSoonIfDue } from "@/lib/networks/auto-sync"
import { Screen } from "@/components/publisher/studio"

export default async function BrowseOffersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  // Network offers refresh in the background when the last sync is over 30 minutes old.
  syncOffersSoonIfDue()
  // Signed-out visitors go to sign-in instead of hitting an error.
  const [signedIn, profile] = await Promise.all([getRequestSession(), getPublisherProfile().catch(() => null)])
  if (!signedIn?.user) redirect("/sign-in")
  if (!profile || profile.status !== "active") redirect("/publisher")

  const [{ q }, offers, myOffers] = await Promise.all([searchParams, getAvailableOffers(), getMyOffers()])
  const payouts = offers.map((o) => Number(o.payoutAmount) || 0)
  const best = payouts.length ? Math.max(...payouts) : 0
  const categories = new Set(offers.map((o) => (o.category || "other").trim().toLowerCase())).size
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
    <Screen>
      <OffersList
        offers={list}
        myOffers={myOffers}
        initialQuery={q ?? ""}
        summary={{ total: offers.length, categories, best, linked: myOffers.length }}
      />
    </Screen>
  )
}
