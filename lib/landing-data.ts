import { and, desc, eq, isNotNull, sql } from "drizzle-orm"
import { ensureBaseSchema } from "@/lib/db/bootstrap"
import { isLiveOffer } from "@/lib/live-offers"
import { db } from "@/lib/db"
import { offer } from "@/lib/db/schema"
import { hasDatabase } from "@/lib/db/url"
import { getPayoutSettings } from "@/lib/payouts/store"
import { formatRunDate, METHOD_INFO, nextRunDate, scheduleLabel, type MethodKey } from "@/lib/payouts/config"
import {
  getDefaultPointsPerDollar,
  getDefaultPublisherCutPercent,
  getPublisherNetPayout,
  offerwallPointsForUser,
} from "@/lib/settings"

/**
 * Live data for the public home page.
 *
 * Everything shown on the landing page comes from the database, so nothing on
 * it is an invented number. When the database is unreachable (or a figure is
 * too small to be worth showing) the page hides that element instead of
 * falling back to made-up values.
 */

export type LandingOffer = {
  id: number
  name: string
  image: string
  category: string
  type: string
  /** Where the offer runs: "iOS", "Android", "iOS & Android", "Web" or "All devices". */
  platform: string
  /** Reward a user would see on a wall that uses the platform defaults. */
  points: number
  /** What the publisher earns when a user finishes it, in USD after our cut. */
  payout: number
}

export type LandingStats = {
  liveOffers: number
  countries: number
  users: number
  networks: number
  /** ISO country codes with the most live offers, most first. */
  topCountries: string[]
}

export type LandingPayouts = {
  /** Lowest minimum across the payout methods that are switched on, in USD. */
  minimum: number
  /** "Every 28th of the month", from Payout settings. */
  schedule: string
  /** "Mon, Dec 28": the next payout day (a date picked on the calendar wins). */
  nextRun: string
  /** Payout methods that are switched on, e.g. ["PayPal", "Bank transfer"]. */
  methods: string[]
}

export type LandingData = {
  offers: LandingOffer[]
  stats: LandingStats | null
  payouts: LandingPayouts | null
  /** Coins per $1 that the reward figures on the page assume. */
  pointsPerDollar: number | null
}

/** Default share of the publisher's payout that a new wall gives to users. */
export const DEFAULT_USER_PAYOUT_PERCENT = 80

const EMPTY: LandingData = { offers: [], stats: null, payouts: null, pointsPerDollar: null }

const CATEGORY_LABELS: Record<string, string> = {
  game: "Gaming",
  games: "Gaming",
  gaming: "Gaming",
  survey: "Surveys",
  surveys: "Surveys",
  finance: "Finance",
  fintech: "Finance",
  crypto: "Crypto",
  shopping: "Shopping",
  ecommerce: "Shopping",
  app: "Apps",
  apps: "Apps",
  mobile: "Apps",
  casino: "Casino",
  dating: "Dating",
  entertainment: "Entertainment",
  health: "Health",
  education: "Education",
  web: "Web",
  other: "Offer",
}

// Offers we don't feature on the public home page (they stay live on the wall).
const NOT_FOR_HOMEPAGE =
  /(casino|poker|\bslots?\b|sportsbook|\bbet(s|ting)?\b|gambl|bet365|codere|lotter|lotto|jackpot|bingo|adult|dating|flirt|hookup|singles|\bsex(y|ual)?\b|xxx|escort|\bcams?\b|milf|onlyfans)/i

const REGION_NAMES = new Intl.DisplayNames(["en"], { type: "region" })
// Retired codes that Intl still maps onto a current country.
const RETIRED_CODES = new Set(["AN", "BU", "CS", "DD", "FX", "SU", "TP", "UK", "YU", "ZR"])

/** True for a current ISO country code, false for "XX", "EU", regions and retired codes. */
function isRealCountry(code: string): boolean {
  if (!/^[A-Z]{2}$/.test(code) || RETIRED_CODES.has(code)) return false
  let name = code
  try {
    name = REGION_NAMES.of(code) ?? code
  } catch {
    return false
  }
  return name !== code && !/unknown|outlying|european union|united nations|eurozone/i.test(name)
}

/** "iOS & Android", "Web", ... from the offer's device list. */
function platformLabel(devices: string[] | null | undefined, category: string | null | undefined): string {
  const list = (devices || []).map((d) => d.toLowerCase())
  const ios = list.some((d) => d.includes("ios") || d.includes("iphone") || d.includes("ipad"))
  const android = list.some((d) => d.includes("android"))
  const web = list.some((d) => d.includes("desktop") || d.includes("web"))
  if (ios && android) return "iOS & Android"
  if (ios) return "iOS"
  if (android) return "Android"
  if (web || (category || "").trim().toLowerCase() === "web") return "Web"
  return "All devices"
}

/** Images the browser can show without mixed-content warnings. */
function usableImage(image: string): boolean {
  if (/^https:\/\//i.test(image)) return true
  if (image.startsWith("/") && !image.startsWith("//")) return true
  // Some networks send small logos inline; keep the reasonably sized ones.
  return /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(image) && image.length <= 40_000
}

function categoryLabel(raw: string | null | undefined): string {
  const key = (raw || "").trim().toLowerCase()
  if (!key) return "Offer"
  if (CATEGORY_LABELS[key]) return CATEGORY_LABELS[key]
  return key.charAt(0).toUpperCase() + key.slice(1)
}

/** "Monopoly GO! - Android - US (Incent)" -> "Monopoly GO!" */
export function cleanOfferName(raw: string): string {
  let name = raw
    .replace(/\[[^\]]*\]|\([^)]*\)/g, " ")
    .replace(/\s+/g, " ")
    .trim()
  const first = name.split(/\s+[-–—|]\s+/)[0]?.trim()
  if (first && first.length >= 3) name = first
  return name.length > 40 ? `${name.slice(0, 39).trimEnd()}…` : name
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timed out after ${ms}ms`)), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

async function loadOffers(): Promise<LandingOffer[]> {
  const [rows, defaultCut, pointsPerDollar] = await Promise.all([
    db
      .select({
        id: offer.id,
        name: offer.name,
        image: offer.image,
        category: offer.category,
        payoutType: offer.payoutType,
        payoutAmount: offer.payoutAmount,
        publisherCutPercent: offer.publisherCutPercent,
        devices: offer.devices,
      })
      .from(offer)
      .where(and(eq(offer.status, "active"), isNotNull(offer.image), isLiveOffer))
      .orderBy(desc(offer.popularity), desc(offer.epc), desc(offer.id))
      .limit(240),
    getDefaultPublisherCutPercent(),
    getDefaultPointsPerDollar(),
  ])

  const seen = new Set<string>()
  const offers: LandingOffer[] = []
  for (const row of rows) {
    const image = (row.image || "").trim()
    if (!usableImage(image)) continue
    const name = cleanOfferName(row.name || "")
    if (name.length < 2) continue
    if (NOT_FOR_HOMEPAGE.test(row.name || "") || NOT_FOR_HOMEPAGE.test(row.category || "")) continue
    // One tile per brand and per logo, so the same picture never shows twice.
    const key = name.toLowerCase()
    if (seen.has(key) || seen.has(image)) continue
    seen.add(key)
    seen.add(image)

    const gross = parseFloat(String(row.payoutAmount ?? "0"))
    const net = getPublisherNetPayout(Number.isFinite(gross) ? gross : 0, row.publisherCutPercent, defaultCut)
    offers.push({
      id: row.id,
      name,
      image,
      category: categoryLabel(row.category),
      type: (row.payoutType || "cpa").toUpperCase(),
      platform: platformLabel(row.devices, row.category),
      points: offerwallPointsForUser(net, DEFAULT_USER_PAYOUT_PERCENT, pointsPerDollar),
      payout: Math.round(net * 100) / 100,
    })
    if (offers.length >= 40) break
  }
  return offers
}

async function loadStats(): Promise<LandingStats> {
  const result = await db.execute(sql`
    select
      (select count(*) from "offer" where "status" = 'active')::int as "liveOffers",
      (
        select count(distinct ("offerwallId", "externalUserId"))
        from "offerwall_click"
      )::int as "users",
      (
        select count(distinct lower("externalSource"))
        from "offer"
        where "status" = 'active'
          and coalesce("externalSource", '') not in ('', 'internal')
          and "externalSource" not ilike '%test%'
      )::int as "networks"
  `)
  const row = (result as unknown as { rows: Record<string, unknown>[] }).rows?.[0] ?? {}
  const top = await db.execute(sql`
    select case when upper(trim(c)) = 'UK' then 'GB' else upper(trim(c)) end as code, count(*)::int as n
    from "offer", unnest("countries") as c
    where "status" = 'active'
      and length(trim(c)) = 2
      and upper(trim(c)) not in ('WW', 'XX', 'ZZ', 'EU')
    group by 1
    order by 2 desc, 1
  `)
  // Networks sometimes send codes that are not countries ("XX", "AP", old codes),
  // so only real, current country codes are counted.
  const codes = ((top as unknown as { rows: { code: string }[] }).rows ?? [])
    .map((r) => String(r.code || ""))
    .filter(isRealCountry)
  const topCountries = codes.slice(0, 12)
  const num = (value: unknown) => {
    const n = Number(value)
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
  }
  return {
    liveOffers: num(row.liveOffers),
    countries: codes.length,
    users: num(row.users),
    networks: num(row.networks),
    topCountries,
  }
}

async function loadPayouts(): Promise<LandingPayouts> {
  const s = await getPayoutSettings()
  const on = (Object.keys(s.methods) as MethodKey[]).filter((k) => s.methods[k]?.enabled)
  const minimum = on.length ? Math.min(...on.map((k) => Number(s.methods[k].minimum) || s.minimum)) : s.minimum
  return {
    minimum,
    schedule: scheduleLabel(s),
    nextRun: formatRunDate(nextRunDate(s)),
    methods: on.map((k) => METHOD_INFO[k].short),
  }
}

export async function getLandingData(): Promise<LandingData> {
  if (!hasDatabase()) return EMPTY
  await ensureBaseSchema()

  const [offers, stats, payouts, rate] = await Promise.allSettled([
    withTimeout(loadOffers(), 8000),
    withTimeout(loadStats(), 8000),
    withTimeout(loadPayouts(), 8000),
    withTimeout(getDefaultPointsPerDollar(), 8000),
  ])

  if (offers.status === "rejected") console.error("[home] live offers unavailable:", offers.reason)
  if (stats.status === "rejected") console.error("[home] live stats unavailable:", stats.reason)

  return {
    offers: offers.status === "fulfilled" ? offers.value : [],
    stats: stats.status === "fulfilled" ? stats.value : null,
    payouts: payouts.status === "fulfilled" ? payouts.value : null,
    pointsPerDollar: rate.status === "fulfilled" ? rate.value : null,
  }
}

/**
 * Round a live count down to a tidy figure so it can be shown with a "+":
 * 1,994 -> 1,900+   4,991,382 -> 4,900,000+   87 -> 87
 */
export function roundDownForDisplay(n: number): { value: string; plus: boolean } {
  if (!Number.isFinite(n) || n <= 0) return { value: "0", plus: false }
  if (n < 100) return { value: n.toLocaleString("en-US"), plus: false }
  const magnitude = Math.pow(10, Math.floor(Math.log10(n)) - 1)
  const rounded = Math.floor(n / magnitude) * magnitude
  return { value: rounded.toLocaleString("en-US"), plus: true }
}
