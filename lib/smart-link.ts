import { and, eq, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { affiliateOffer, offer } from "@/lib/db/schema"
import { isLiveOffer } from "@/lib/live-offers"
import { getDefaultPublisherCutPercent } from "@/lib/settings"
import { publisherPayout } from "@/lib/payout-rules"
import type { OfferRow } from "@/lib/track-click"

// The smart link: one link a publisher can put anywhere. Each visitor goes to
// the offer that is expected to earn the publisher the most for that
// visitor's country and device, using the same payout publishers see
// (after the margin). The best three share the traffic 60/25/15, so a new
// offer gets a chance and one offer's cap or outage never takes all clicks.

export type SmartDevice = "android" | "ios" | "desktop"

export interface SmartPick {
  offer: OfferRow
  /** What the publisher earns per conversion (after the margin). */
  payout: number
  /** Publisher's expected earnings per click. */
  epc: number
  /** Share of traffic this offer gets among the picks (0-1). */
  share: number
}

/** The visitor's device family from the user agent. */
export function deviceFromUserAgent(ua: string | null | undefined): SmartDevice | null {
  const s = ua || ""
  if (/android/i.test(s)) return "android"
  if (/iphone|ipad|ipod|ios/i.test(s)) return "ios"
  if (/windows|macintosh|mac os x|linux|cros/i.test(s) && !/mobile/i.test(s)) return "desktop"
  return null
}

function matchesDevice(devices: string[] | null, device: SmartDevice | null): boolean {
  if (!device || !devices || devices.length === 0) return true
  const list = devices.map((d) => d.toLowerCase())
  if (device === "desktop") return list.includes("desktop") || list.includes("web")
  return list.includes(device) || list.includes("mobile")
}

function matchesCountry(countries: string[] | null, country: string | null): boolean {
  if (!countries || countries.length === 0) return true
  const list = countries.map((c) => (c || "").toUpperCase().trim())
  if (list.includes("ALL") || list.includes("WW")) return true
  return !!country && list.includes(country.toUpperCase())
}

// Every smart click reads the same live offers; keep them for a minute.
let cache: { at: number; rows: Promise<OfferRow[]> } | null = null
function liveOffers(): Promise<OfferRow[]> {
  if (!cache || Date.now() - cache.at > 60_000) {
    const rows = db.select().from(offer).where(and(eq(offer.status, "active"), isLiveOffer, eq(offer.requiresApproval, false)))
    cache = { at: Date.now(), rows }
    rows.catch(() => {
      cache = null
    })
  }
  return cache.rows
}

const SHARES = [0.6, 0.25, 0.15]
const ASSUMED_CONVERSION_RATE = 0.02

/** The offers a visitor from `country` on `device` would be sent to, best first. */
export async function smartPicks(opts: { affiliateId: number; country: string | null; device: SmartDevice | null }): Promise<SmartPick[]> {
  const [rows, defaultCut, customs] = await Promise.all([
    liveOffers(),
    getDefaultPublisherCutPercent(),
    db
      .select({ offerId: affiliateOffer.offerId, custom: affiliateOffer.customCommission })
      .from(affiliateOffer)
      .where(and(eq(affiliateOffer.affiliateId, opts.affiliateId), sql`${affiliateOffer.customCommission} is not null`)),
  ])
  const custom = new Map(customs.map((c) => [c.offerId, c.custom]))
  const scored = rows
    .filter((o) => matchesCountry(o.countries, opts.country) && matchesDevice(o.devices, opts.device))
    .map((o) => {
      const gross = Number(o.payoutAmount || 0)
      const payout = publisherPayout(gross, o, { defaultCut, customCommission: custom.get(o.id) ?? null })
      const networkEpc = Number(o.epc || 0)
      // The network's EPC is on its gross; the publisher earns their share of it.
      const epc = networkEpc > 0 && gross > 0 ? networkEpc * (payout / gross) : payout * ASSUMED_CONVERSION_RATE
      return { offer: o, payout, epc }
    })
    .filter((p) => p.payout > 0)
    .sort((a, b) => b.epc - a.epc || (b.offer.popularity ?? 0) - (a.offer.popularity ?? 0))
    .slice(0, SHARES.length)
  const total = SHARES.slice(0, scored.length).reduce((sum, s) => sum + s, 0)
  return scored.map((p, i) => ({ ...p, share: SHARES[i] / total }))
}

/** One offer from the picks, by their traffic share. */
export function choose(picks: SmartPick[]): SmartPick | null {
  if (!picks.length) return null
  let roll = Math.random()
  for (const p of picks) {
    if ((roll -= p.share) <= 0) return p
  }
  return picks[picks.length - 1]
}

// ---------------------------------------------------------------- stats --

let ready: Promise<void> | null = null

/** Which clicks came through a smart link (for the publisher's smart link stats). */
export function ensureSmartClickTable(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await db.execute(sql`
        create table if not exists "smart_click" (
          "click_id" text primary key,
          "affiliate_id" integer not null,
          "offer_id" integer not null,
          "country" text,
          "device" text,
          "created_at" timestamptz not null default now()
        )
      `)
      await db.execute(sql`create index if not exists "smart_click_aff_idx" on "smart_click" ("affiliate_id", "created_at" desc)`)
    })().catch((error) => {
      ready = null
      throw error
    })
  }
  return ready
}

export async function markSmartClick(row: { clickId: string; affiliateId: number; offerId: number; country: string | null; device: string | null }) {
  await ensureSmartClickTable()
  await db.execute(sql`
    insert into "smart_click" ("click_id", "affiliate_id", "offer_id", "country", "device")
    values (${row.clickId}, ${row.affiliateId}, ${row.offerId}, ${row.country}, ${row.device})
    on conflict do nothing
  `)
}

export interface SmartStats {
  clicks: number
  conversions: number
  earnings: number
  epc: number
  topOffers: { name: string; clicks: number; conversions: number; earnings: number }[]
}

/** The last 30 days of smart link traffic for one publisher. */
export async function smartStats(affiliateId: number): Promise<SmartStats> {
  await ensureSmartClickTable()
  const [totals, top] = await Promise.all([
    db.execute(sql`
      select count(distinct s."click_id")::int as clicks,
             count(c."id") filter (where c."status" not in ('rejected', 'chargeback'))::int as conversions,
             coalesce(sum(c."payout") filter (where c."status" not in ('rejected', 'chargeback')), 0)::float as earnings
      from "smart_click" s
      left join "conversion" c on c."clickId" = s."click_id"
      where s."affiliate_id" = ${affiliateId} and s."created_at" > now() - interval '30 days'
    `),
    db.execute(sql`
      select coalesce(o."name", 'Offer #' || s."offer_id") as name,
             count(distinct s."click_id")::int as clicks,
             count(c."id") filter (where c."status" not in ('rejected', 'chargeback'))::int as conversions,
             coalesce(sum(c."payout") filter (where c."status" not in ('rejected', 'chargeback')), 0)::float as earnings
      from "smart_click" s
      left join "conversion" c on c."clickId" = s."click_id"
      left join "offer" o on o."id" = s."offer_id"
      where s."affiliate_id" = ${affiliateId} and s."created_at" > now() - interval '30 days'
      group by 1
      order by earnings desc, clicks desc
      limit 5
    `),
  ])
  const t = totals.rows[0] as { clicks: number; conversions: number; earnings: number } | undefined
  const clicks = t?.clicks ?? 0
  const earnings = t?.earnings ?? 0
  return {
    clicks,
    conversions: t?.conversions ?? 0,
    earnings,
    epc: clicks ? earnings / clicks : 0,
    topOffers: (top.rows as SmartStats["topOffers"]).map((r) => ({ ...r, clicks: Number(r.clicks), conversions: Number(r.conversions), earnings: Number(r.earnings) })),
  }
}

export interface SmartPreviewRow {
  id: number
  name: string
  image: string | null
  category: string
  payout: number
  epc: number
  share: number
}

/** Where a visitor from `country` on `device` would go, with each offer's share of the traffic. */
export async function smartPreview(affiliateId: number, country: string, device: string): Promise<SmartPreviewRow[]> {
  const code = /^[A-Za-z]{2}$/.test(country) ? country.toUpperCase() : null
  const dev: SmartDevice | null = device === "android" || device === "ios" || device === "desktop" ? device : null
  const picks = await smartPicks({ affiliateId, country: code, device: dev })
  return picks.map((p) => ({
    id: p.offer.id,
    name: p.offer.name,
    image: p.offer.image,
    category: p.offer.category,
    payout: p.payout,
    epc: p.epc,
    share: p.share,
  }))
}
