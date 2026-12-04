import { sql } from "drizzle-orm"
import { offer } from "@/lib/db/schema"

// OfferZoro runs on AdBreak Media only. Offers from any other source (other
// networks, custom networks, manual or test offers) are never shown to
// publishers or wall users and can't be clicked, even if one is active.
export const LIVE_SOURCE = "adbreak"

export const isLiveOffer = sql`lower(coalesce(${offer.externalSource}, '')) = ${LIVE_SOURCE}`
