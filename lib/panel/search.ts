import { and, desc, eq, ilike, or, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { conversion, offer } from "@/lib/db/schema"
import { isLiveOffer } from "@/lib/live-offers"
import { getDefaultPublisherCutPercent } from "@/lib/settings"
import { publisherPayout } from "@/lib/payout-rules"

// Quick search (Ctrl+K): the publisher's offers and conversions.

export interface SearchResults {
  offers: { id: number; name: string; image: string | null; category: string; payout: number }[]
  conversions: { id: number; offerName: string; payout: number; status: string; transactionId: string | null; createdAt: string }[]
}

export async function searchPanel(affiliateId: number, raw: string): Promise<SearchResults> {
  const q = raw.trim().slice(0, 80)
  if (q.length < 2) return { offers: [], conversions: [] }
  const like = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`
  const asId = /^\d{1,9}$/.test(q) ? Number(q) : null
  const [offers, convs, defaultCut] = await Promise.all([
    db
      .select({ id: offer.id, name: offer.name, image: offer.image, category: offer.category, payoutAmount: offer.payoutAmount, publisherCutPercent: offer.publisherCutPercent })
      .from(offer)
      .where(and(eq(offer.status, "active"), isLiveOffer, asId !== null ? or(eq(offer.id, asId), ilike(offer.name, like)) : ilike(offer.name, like)))
      .orderBy(desc(offer.popularity))
      .limit(6),
    db
      .select({
        id: conversion.id,
        offerName: sql<string>`coalesce(${conversion.offerName}, 'Conversion')`,
        payout: conversion.payout,
        status: conversion.status,
        transactionId: conversion.transactionId,
        createdAt: conversion.createdAt,
      })
      .from(conversion)
      .where(
        and(
          eq(conversion.affiliateId, affiliateId),
          or(
            ilike(conversion.transactionId, like),
            ilike(conversion.clickId, like),
            ilike(conversion.publisherClickId, like),
            ilike(conversion.offerName, like),
            ilike(conversion.sub1, like),
            ...(asId !== null ? [eq(conversion.id, asId)] : []),
          ),
        ),
      )
      .orderBy(desc(conversion.createdAt))
      .limit(5),
    getDefaultPublisherCutPercent(),
  ])
  return {
    offers: offers.map((o) => ({ id: o.id, name: o.name, image: o.image, category: o.category, payout: publisherPayout(Number(o.payoutAmount || 0), o, { defaultCut }) })),
    conversions: convs.map((c) => ({ ...c, payout: Number(c.payout || 0), createdAt: new Date(c.createdAt).toISOString() })),
  }
}
