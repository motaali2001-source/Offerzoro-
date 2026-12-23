"use server"

import { and, eq, sql } from "drizzle-orm"
import { publisherForSession } from "@/lib/panel/current"
import { revalidatePath } from "next/cache"
import { db } from "@/lib/db"
import { affiliate, offerwall } from "@/lib/db/schema"
import { getRequestSession } from "@/lib/session"
import { ensureOfferwallAdminTables } from "@/lib/offerwall-admin/store"
import { CHRISTMAS_BOOSTS, CHRISTMAS_BOOST_LABEL, FESTIVE_ENDS_AT, isFestive } from "@/lib/season"

/**
 * The Christmas boost: a publisher chooses to give their offerwall users
 * more coins on every offer until 6 January. It multiplies the coins their
 * app credits (shown on the wall and sent in the reward postback); what the
 * publisher earns stays the same. It uses the offerwall boost, so it shows
 * and counts exactly like a boost set by our team, and ends by itself.
 */

export interface ChristmasWall {
  id: number
  name: string
  currency: string
  /** Coins a user gets for each $1 the publisher earns, before any boost. */
  perDollar: number
  /** The Christmas boost running on this wall now, or null. */
  multiplier: number | null
}

async function myAffiliateId(): Promise<number> {
  const session = await getRequestSession()
  if (!session?.user) throw new Error("Not signed in")
  // Shared with the rest of the page: one lookup per request.
  const aff = await publisherForSession()
  if (!aff) throw new Error("Publisher profile not found")
  return aff.id
}

export async function getChristmasWalls(): Promise<{ festive: boolean; endsAt: string; walls: ChristmasWall[] }> {
  const affiliateId = await myAffiliateId()
  await ensureOfferwallAdminTables()
  const walls = await db
    .select({
      id: offerwall.id,
      name: offerwall.name,
      currencyName: offerwall.currencyName,
      pointsPerDollar: offerwall.pointsPerDollar,
      userPayoutPercent: offerwall.userPayoutPercent,
      publisherCutPercent: offerwall.publisherCutPercent,
    })
    .from(offerwall)
    .where(eq(offerwall.affiliateId, affiliateId))
    .orderBy(offerwall.id)
  const running = new Map<number, number>()
  if (walls.length) {
    const res = await db.execute(sql`
      select "offerwall_id", max("multiplier")::float as m from "offerwall_boost"
      where "label" = ${CHRISTMAS_BOOST_LABEL} and "starts_at" <= now() and "ends_at" > now()
        and "offerwall_id" in (${sql.join(walls.map((w) => sql`${w.id}`), sql`, `)})
      group by 1`)
    for (const r of res.rows as { offerwall_id: number; m: number }[]) running.set(Number(r.offerwall_id), Number(r.m))
  }
  return {
    festive: isFestive(),
    endsAt: FESTIVE_ENDS_AT.toISOString(),
    walls: walls.map((w) => {
      const share = Number(w.userPayoutPercent ?? 80) / 100
      const fee = Number(w.publisherCutPercent ?? 0) / 100
      return {
        id: w.id,
        name: w.name,
        currency: w.currencyName || "Points",
        perDollar: Math.round(w.pointsPerDollar * (1 - fee) * share * 100) / 100,
        multiplier: running.get(w.id) ?? null,
      }
    }),
  }
}

/** Switch the Christmas boost on (×1.25, ×1.5 or ×2) or off for one of your walls. */
export async function setChristmasBoost(wallId: number, multiplier: number | null): Promise<{ ok: true } | { ok: false; error: string }> {
  const affiliateId = await myAffiliateId()
  if (!Number.isInteger(wallId) || wallId <= 0) return { ok: false, error: "Pick one of your offerwalls" }
  if (multiplier !== null && !(CHRISTMAS_BOOSTS as readonly number[]).includes(multiplier)) {
    return { ok: false, error: "Pick 1.25×, 1.5× or 2×" }
  }
  if (multiplier !== null && !isFestive()) return { ok: false, error: "The Christmas boost has ended for this year" }
  const [wall] = await db
    .select({ id: offerwall.id })
    .from(offerwall)
    .where(and(eq(offerwall.id, wallId), eq(offerwall.affiliateId, affiliateId)))
    .limit(1)
  if (!wall) return { ok: false, error: "Offerwall not found" }

  await ensureOfferwallAdminTables()
  // End any Christmas boost running on this wall, then start the new one.
  await db.execute(sql`
    update "offerwall_boost" set "ends_at" = now()
    where "offerwall_id" = ${wallId} and "label" = ${CHRISTMAS_BOOST_LABEL} and "ends_at" > now()`)
  if (multiplier !== null) {
    await db.execute(sql`
      insert into "offerwall_boost" ("offerwall_id", "multiplier", "label", "starts_at", "ends_at")
      values (${wallId}, ${multiplier}, ${CHRISTMAS_BOOST_LABEL}, now(), ${FESTIVE_ENDS_AT.toISOString()})`)
  }
  revalidatePath("/publisher")
  revalidatePath(`/publisher/offerwall/${wallId}`)
  return { ok: true }
}
