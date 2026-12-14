import { sql } from "drizzle-orm"
import { offer } from "@/lib/db/schema"

// Offers from the networks OfferZoro is connected to (AdBreak Media,
// Torox, Traffic Icon, Lootably and GemiAd) are the live ones. Offers from any other source (old custom
// networks, manual or test offers) are never shown to publishers or wall
// users and can't be clicked, even if one is active.
export const LIVE_SOURCES = ["adbreak", "torox", "trafficicon", "lootably", "gemiad"]

export const isLiveOffer = sql`lower(coalesce(${offer.externalSource}, '')) in ${LIVE_SOURCES}`
