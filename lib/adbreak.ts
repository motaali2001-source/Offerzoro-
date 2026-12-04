"use server"

import { db } from "@/lib/db"
import { offer } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { ensureMoneyPrecision } from "@/lib/db/ensure-schema"

const ADBREAK_API_URL = "https://api.adbreakmedia.com/api/offers/static"
const SYSTEM_USER_ID = "system-adbreak" // System user for external offers

interface AdBreakEvent {
  id: string
  action: { en: string }
  payout?: number
}

interface AdBreakOffer {
  id: number
  name: string
  description: { en: string }
  totalPayout: number
  events: AdBreakEvent[]
  multiEvent: boolean
  subCategory: string[]
  trackingType: string // CPA, CPI, CPE
  videoId?: string
  featuredImage?: string
  icon: string
  country: string[]
  category: string
  epc: number
  url: string
  device: string[]
  popularity: string
}

interface AdBreakResponse {
  error: boolean
  message: string
  offers: AdBreakOffer[]
}

export async function syncAdBreakOffers() {
  const placementIdentifier = process.env.ADBREAK_PLACEMENT_IDENTIFIER
  const publisherKey = process.env.ADBREAK_PUBLISHER_KEY

  if (!placementIdentifier || !publisherKey) {
    throw new Error("AdBreakMedia credentials not configured")
  }

  const url = `${ADBREAK_API_URL}?placementIdentifier=${placementIdentifier}&publisherKey=${publisherKey}`

  const response = await fetch(url, {
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
    },
  })

  if (!response.ok) {
    throw new Error(`AdBreakMedia API error: ${response.statusText}`)
  }

  const data: AdBreakResponse = await response.json()

  if (data.error) {
    throw new Error(`AdBreakMedia error: ${data.message}`)
  }

  // Offer payouts like $0.014 need 4 decimals, or they are stored as $0.01.
  await ensureMoneyPrecision()

  let synced = 0
  let updated = 0
  let failed = 0

  for (const adBreakOffer of data.offers) {
    try {
      const externalId = adBreakOffer.id.toString()

      // Check if offer already exists
      const [existing] = await db
        .select()
        .from(offer)
        .where(eq(offer.externalId, externalId))
        .limit(1)

      const offerData = {
        externalId,
        externalSource: "adbreak",
        userId: SYSTEM_USER_ID,
        name: adBreakOffer.name,
        description: adBreakOffer.description?.en || "",
        url: adBreakOffer.url,
        image: adBreakOffer.icon,
        category: adBreakOffer.category || "other",
        subCategory: adBreakOffer.subCategory || [],
        status: "active" as const,
        payoutType: adBreakOffer.trackingType?.toLowerCase() || "cpa",
        payoutAmount: adBreakOffer.totalPayout?.toString() || "0",
        conversionEvents: adBreakOffer.events.map((e) => ({
          id: e.id,
          action: e.action?.en || "",
          payout: e.payout || 0,
        })),
        countries: adBreakOffer.country || [],
        devices: adBreakOffer.device || [],
        requiresApproval: false,
        epc: adBreakOffer.epc?.toString() || "0",
        popularity: parseInt(adBreakOffer.popularity) || 0,
        updatedAt: new Date(),
      }

      if (existing) {
        await db
          .update(offer)
          .set(offerData)
          .where(eq(offer.id, existing.id))
        updated++
      } else {
        await db.insert(offer).values({
          ...offerData,
          createdAt: new Date(),
        })
        synced++
      }
    } catch (error) {
      console.error(`Failed to sync offer ${adBreakOffer.id}:`, error)
      failed++
    }
  }

  return {
    total: data.offers.length,
    synced,
    updated,
    failed,
  }
}

export async function getAdBreakOffers(options?: {
  country?: string
  category?: string
  payout?: number
}) {
  const placementIdentifier = process.env.ADBREAK_PLACEMENT_IDENTIFIER
  const publisherKey = process.env.ADBREAK_PUBLISHER_KEY

  if (!placementIdentifier || !publisherKey) {
    return []
  }

  let url = `${ADBREAK_API_URL}?placementIdentifier=${placementIdentifier}&publisherKey=${publisherKey}`

  if (options?.country) {
    url += `&country=${options.country}`
  }
  if (options?.category) {
    url += `&category=${options.category}`
  }
  if (options?.payout) {
    url += `&payout=${options.payout}`
  }

  try {
    const response = await fetch(url, {
      next: { revalidate: 300 }, // Cache for 5 minutes
    })

    if (!response.ok) {
      return []
    }

    const data: AdBreakResponse = await response.json()
    return data.error ? [] : data.offers
  } catch {
    return []
  }
}
