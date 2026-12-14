import { createHash, timingSafeEqual } from "crypto"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { readAppSetting, writeAppSetting } from "@/lib/app-settings"
import { ensureMoneyPrecision } from "@/lib/db/ensure-schema"
import { categoryOf, keyHint } from "@/lib/networks/torox"

/**
 * Lootably as an offer source (Offers API v2, static use: we cache the
 * offers and serve them ourselves).
 *
 *  Offers   POST https://api.lootably.com/api/v2/offers/get
 *           { apiKey, placementID, countries? } → { success, data: { offers } }.
 *           singlestep offers have revenue (USD, or "variable"); multistep
 *           offers have goals [{ goalID, description, revenue }].
 *           link contains {userID}: our click ID goes there.
 *  Postback GET to our URL with {userID} (our click ID), {transactionID},
 *           {ip}, {offerID}, {goalID}, {revenue} (USD), {currencyReward},
 *           {status} ("1" completed, "0" chargeback) and
 *           {hash} = sha256(userID + ip + revenue + currencyReward + Postback Secret).
 *           Lootably wants the body "1" on success.
 */

export const LOOTABLY = "lootably"
export const LOOTABLY_NAME = "Lootably"
const SYSTEM_USER_ID = "system-lootably"
const SETTINGS_KEY = "network:lootably"
const STATE_KEY = "network_sync:lootably"
export const LOOTABLY_API_URL = "https://api.lootably.com/api/v2/offers/get"

export interface LootablySettings {
  apiKey: string
  placementId: string
  /** Placement → Postback → Postback Secret. Used to check every postback's hash. */
  postbackSecret: string
  /** Placement → Webhooks → Webhook Secret (sent in the x-lootably-webhook-secret header). */
  webhookSecret: string
  /** Webhooks: credit "pending" conversions straight away (off: wait for "approved"). */
  creditPending: boolean
  /** "all", or country codes to ask for. */
  countries: string
  updatedAt?: string
}

export interface LootablySyncState {
  at: string
  ok: boolean
  message: string
  total?: number
  created?: number
  updated?: number
  ended?: number
}

const clean = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max)

export function normalizeLootablySettings(s: Partial<LootablySettings>): LootablySettings {
  const countries = clean(s.countries, 400)
    .toUpperCase()
    .split(/[\s,;]+/)
    .filter((c) => /^[A-Z]{2}$/.test(c))
  return {
    apiKey: clean(s.apiKey, 200),
    placementId: clean(s.placementId, 100),
    postbackSecret: clean(s.postbackSecret, 200),
    webhookSecret: clean(s.webhookSecret, 200),
    creditPending: s.creditPending === true,
    countries: countries.length ? [...new Set(countries)].slice(0, 60).join(",") : "all",
    updatedAt: s.updatedAt,
  }
}

/** Saved settings, else LOOTABLY_API_KEY / LOOTABLY_PLACEMENT_ID / LOOTABLY_POSTBACK_SECRET. */
export async function getLootablySettings(): Promise<LootablySettings | null> {
  try {
    const raw = await readAppSetting(SETTINGS_KEY)
    if (raw) {
      const s = normalizeLootablySettings(JSON.parse(raw) as Partial<LootablySettings>)
      if (s.apiKey && s.placementId) return s
    }
  } catch {
    /* fall through to env */
  }
  const env = normalizeLootablySettings({
    apiKey: process.env.LOOTABLY_API_KEY,
    placementId: process.env.LOOTABLY_PLACEMENT_ID,
    postbackSecret: process.env.LOOTABLY_POSTBACK_SECRET,
    webhookSecret: process.env.LOOTABLY_WEBHOOK_SECRET,
  })
  return env.apiKey && env.placementId ? env : null
}

export async function saveLootablySettings(s: LootablySettings): Promise<void> {
  await writeAppSetting(SETTINGS_KEY, JSON.stringify({ ...normalizeLootablySettings(s), updatedAt: new Date().toISOString() }))
}

export async function clearLootablySettings(): Promise<void> {
  await db.execute(sql`delete from "app_setting" where "key" = ${SETTINGS_KEY}`).catch(() => undefined)
}

export async function getLootablySyncState(): Promise<LootablySyncState | null> {
  try {
    const raw = await readAppSetting(STATE_KEY)
    return raw ? (JSON.parse(raw) as LootablySyncState) : null
  } catch {
    return null
  }
}

async function setSyncState(s: LootablySyncState) {
  await writeAppSetting(STATE_KEY, JSON.stringify(s)).catch(() => undefined)
}

export { keyHint }

// ------------------------------------------------------------- signature --

export function lootablyHash(userId: string, ip: string, revenue: string, currencyReward: string, secret: string): string {
  return createHash("sha256").update(`${userId}${ip}${revenue}${currencyReward}${secret}`).digest("hex")
}

/** True when hash = sha256(userID + ip + revenue + currencyReward + secret), hex, any case. */
export function lootablyHashValid(p: { userId: string; ip: string; revenue: string; currencyReward: string; hash: string | null }, secret: string): boolean {
  if (!p.hash || !secret) return false
  const expected = Buffer.from(lootablyHash(p.userId, p.ip, p.revenue, p.currencyReward, secret))
  const got = Buffer.from(p.hash.trim().toLowerCase())
  return got.length === expected.length && timingSafeEqual(got, expected)
}

// ------------------------------------------------------------------ feed --

type Raw = Record<string, unknown>

const text = (v: unknown, max = 4000) => (v === undefined || v === null ? "" : String(v).trim().slice(0, max))
const usd = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(v)
  return Number.isFinite(n) && n > 0 ? Math.round(n * 10000) / 10000 : 0
}

/** Lootably devices → ours (android, ios, desktop). "*" or nothing = every device. */
function devicesOf(v: unknown): string[] {
  const list = (Array.isArray(v) ? v : []).map((d) => String(d).toLowerCase())
  if (!list.length || list.includes("*")) return []
  const out = new Set<string>()
  for (const d of list) {
    if (d === "android") out.add("android")
    if (d === "iphone" || d === "ipad" || d === "ios") out.add("ios")
    if (d === "windows" || d === "macos" || d === "desktop") out.add("desktop")
  }
  return [...out]
}

/** Lootably categories, in the names OfferZoro already uses. */
function lootablyCategory(cats: string[]): { category: string; sub: string[] } {
  const s = cats.map((c) => c.toLowerCase())
  const pick = s.includes("survey") || s.includes("quiz")
    ? "Surveys"
    : s.some((c) => c.includes("game"))
      ? "Gaming"
      : s.includes("creditcard") || s.includes("deposit")
        ? "Finance"
        : s.includes("shopping")
          ? "Shopping"
          : s.includes("signup") || s.includes("freetrial") || s.includes("oneclick")
            ? "Sign Up"
            : s.includes("video")
              ? "Videos"
              : s.includes("app") || s.includes("chromeextension")
                ? "Apps"
                : categoryOf(cats).category
  return { category: pick, sub: cats.slice(0, 8) }
}

export interface LootablyOffer {
  externalId: string
  name: string
  description: string
  url: string
  previewUrl: string | null
  image: string | null
  category: string
  subCategory: string[]
  payoutType: string
  payoutAmount: number
  conversionEvents: { id: string; action: string; payout: number }[]
  countries: string[]
  devices: string[]
}

/** One Lootably offer as an OfferZoro offer, or the reason it's skipped. */
export function normalizeLootablyOffer(o: Raw): LootablyOffer | { skip: string } {
  const id = text(o.offerID ?? o.offerId ?? o.id, 60)
  const name = text(o.name, 200)
  const link = text(o.link, 2000)
  if (!id || !name) return { skip: "no id or name" }
  if (!/^https?:\/\//i.test(link)) return { skip: "no link" }

  const goals = (Array.isArray(o.goals) ? (o.goals as Raw[]) : [])
    .map((g, i) => ({ id: text(g.goalID ?? g.goalId, 80) || String(i + 1), action: text(g.description ?? g.name, 300) || `Step ${i + 1}`, payout: usd(g.revenue) }))
    .filter((g) => g.payout > 0)
  const multi = String(o.type).toLowerCase() === "multistep" && goals.length > 0
  let payoutAmount: number
  if (multi) payoutAmount = Math.round(goals.reduce((t, g) => t + g.payout, 0) * 10000) / 10000
  else {
    if (String(o.revenue).toLowerCase() === "variable") return { skip: "variable payout" }
    payoutAmount = usd(o.revenue)
  }
  if (payoutAmount <= 0) return { skip: "no payout" }

  const cats = (Array.isArray(o.categories) ? (o.categories as unknown[]) : []).map((c) => text(c, 60)).filter(Boolean)
  const { category, sub } = lootablyCategory(cats)
  const model = text(o.paymentModel, 20).toLowerCase()
  const payoutType = multi ? "cpe" : ["cpi", "cpa", "cpl", "cps", "cpe"].includes(model) ? model : model === "survey" ? "cpa" : model === "soi" || model === "doi" ? "cpl" : "cpa"
  const countries = (Array.isArray(o.countries) ? (o.countries as unknown[]) : []).map((c) => String(c).toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c))

  // Store description and OS limits (e.g. Android 10+) help the user.
  const restr = o.restrictions && typeof o.restrictions === "object" ? (o.restrictions as Raw) : null
  const osRules = restr?.os && typeof restr.os === "object" ? Object.entries(restr.os as Raw).map(([k, v]) => `${k === "ios" ? "iOS" : k.charAt(0).toUpperCase() + k.slice(1)} ${(Array.isArray(v) ? v : [v]).join(", ")}`) : []
  const description = [text(o.description), osRules.length ? `Requires ${osRules.join("; ")}.` : ""].filter(Boolean).join("\n\n").slice(0, 4000)

  return {
    externalId: id,
    name,
    description,
    url: link,
    previewUrl: /^https?:\/\//i.test(text(o.previewURL, 1000)) ? text(o.previewURL, 1000) : null,
    image: /^https?:\/\//i.test(text(o.image, 1000)) ? text(o.image, 1000) : null,
    category,
    subCategory: sub,
    payoutType,
    payoutAmount,
    conversionEvents: multi && goals.length > 1 ? goals : [],
    countries: [...new Set(countries)],
    devices: devicesOf(o.devices),
  }
}

/** Never show the API key in an error. */
const redact = (s: string, key: string) => (key ? s.split(key).join("••••") : s)

export async function fetchLootablyFeed(s: LootablySettings): Promise<{ offers: LootablyOffer[]; raw: number; skipped: number; reasons: Record<string, number> }> {
  const body: Raw = { apiKey: s.apiKey, placementID: s.placementId }
  if (s.countries !== "all") body.countries = s.countries.split(",")
  let res: Response
  try {
    res = await fetch(LOOTABLY_API_URL, {
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45_000),
    })
  } catch (e) {
    throw new Error(`Couldn't reach Lootably: ${e instanceof Error ? e.message : "network error"}`)
  }
  const textBody = await res.text()
  let data: Raw | null = null
  try {
    data = JSON.parse(textBody) as Raw
  } catch {
    /* below */
  }
  if (!res.ok || !data || data.success === false) {
    const msg = data && typeof data.message === "string" ? data.message : textBody.slice(0, 160).replace(/\s+/g, " ")
    const requestId = data && data.data && typeof (data.data as Raw).requestID === "string" ? ` (request ID ${(data.data as Raw).requestID})` : ""
    throw new Error(`Lootably answered ${res.status}${msg ? `: ${redact(msg, s.apiKey)}` : ""}${requestId}`)
  }
  const list = (data.data && Array.isArray((data.data as Raw).offers) ? (data.data as Raw).offers : Array.isArray(data.offers) ? data.offers : []) as Raw[]
  const offers = new Map<string, LootablyOffer>()
  const reasons: Record<string, number> = {}
  let skipped = 0
  for (const item of list) {
    const o = normalizeLootablyOffer(item)
    if ("skip" in o) {
      skipped++
      reasons[o.skip] = (reasons[o.skip] ?? 0) + 1
      continue
    }
    offers.set(o.externalId, o)
  }
  return { offers: [...offers.values()], raw: list.length, skipped, reasons }
}

// ------------------------------------------------------------------ sync --

export async function syncLootablyOffers(): Promise<{ total: number; created: number; updated: number; ended: number; skipped: number }> {
  const s = await getLootablySettings()
  if (!s) throw new Error("Lootably isn't connected yet")
  try {
    const feed = await fetchLootablyFeed(s)
    if (!feed.offers.length) {
      throw new Error(feed.raw ? `Lootably sent ${feed.raw} offers, but none could be used (${Object.entries(feed.reasons).map(([k, v]) => `${v} ${k}`).join(", ")})` : "Lootably sent no offers for this placement")
    }
    await ensureMoneyPrecision()

    const existing = ((await db.execute(sql`select "id", "externalId", "status" from "offer" where "externalSource" = ${LOOTABLY}`)) as { rows: Raw[] }).rows
    const byExt = new Map(existing.map((r) => [String(r.externalId), { id: Number(r.id), status: String(r.status) }]))
    const toInsert: Raw[] = []
    const toUpdate: Raw[] = []
    for (const o of feed.offers) {
      const row = {
        externalId: o.externalId,
        name: o.name,
        description: o.description,
        url: o.url,
        previewUrl: o.previewUrl,
        image: o.image,
        category: o.category,
        subCategory: o.subCategory,
        payoutType: o.payoutType,
        payoutAmount: o.payoutAmount.toFixed(4),
        conversionEvents: o.conversionEvents,
        countries: o.countries,
        devices: o.devices,
      }
      const ex = byExt.get(o.externalId)
      if (ex) toUpdate.push({ ...row, id: ex.id, status: ex.status === "paused" ? "paused" : "active" })
      else toInsert.push({ ...row, status: "active" })
    }

    const CHUNK = 250
    for (let i = 0; i < toInsert.length; i += CHUNK) {
      const json = JSON.stringify(toInsert.slice(i, i + CHUNK))
      await db.execute(sql`
        insert into "offer" ("externalId", "externalSource", "userId", "name", "description", "url", "previewUrl", "image", "category", "subCategory",
          "status", "payoutType", "payoutAmount", "conversionEvents", "countries", "devices", "requiresApproval", "createdAt", "updatedAt")
        select v."externalId", ${LOOTABLY}, ${SYSTEM_USER_ID}, v."name", v."description", v."url", v."previewUrl", v."image", v."category",
          array(select jsonb_array_elements_text(v."subCategory")), v."status", v."payoutType", v."payoutAmount"::numeric, v."conversionEvents",
          array(select jsonb_array_elements_text(v."countries")), array(select jsonb_array_elements_text(v."devices")), false, now(), now()
        from jsonb_to_recordset(${json}::jsonb) as v("externalId" text, "name" text, "description" text, "url" text, "previewUrl" text, "image" text,
          "category" text, "subCategory" jsonb, "status" text, "payoutType" text, "payoutAmount" text, "conversionEvents" jsonb, "countries" jsonb, "devices" jsonb)
      `)
    }
    for (let i = 0; i < toUpdate.length; i += CHUNK) {
      const json = JSON.stringify(toUpdate.slice(i, i + CHUNK))
      await db.execute(sql`
        update "offer" o set "name" = v."name", "description" = v."description", "url" = v."url", "previewUrl" = v."previewUrl",
          "image" = v."image", "category" = v."category", "subCategory" = array(select jsonb_array_elements_text(v."subCategory")),
          "status" = v."status", "payoutType" = v."payoutType", "payoutAmount" = v."payoutAmount"::numeric, "conversionEvents" = v."conversionEvents",
          "countries" = array(select jsonb_array_elements_text(v."countries")), "devices" = array(select jsonb_array_elements_text(v."devices")),
          "updatedAt" = now()
        from jsonb_to_recordset(${json}::jsonb) as v("id" int, "name" text, "description" text, "url" text, "previewUrl" text, "image" text,
          "category" text, "subCategory" jsonb, "status" text, "payoutType" text, "payoutAmount" text, "conversionEvents" jsonb, "countries" jsonb, "devices" jsonb)
        where o."id" = v."id"
      `)
    }
    const live = feed.offers.map((o) => o.externalId)
    const ended = ((await db.execute(sql`
      update "offer" set "status" = 'draft', "updatedAt" = now()
      where "externalSource" = ${LOOTABLY} and "status" = 'active' and not ("externalId" = any(${sql.param(live)}::text[]))
      returning "id"
    `)) as { rows: Raw[] }).rows.length

    const result = { total: feed.offers.length, created: toInsert.length, updated: toUpdate.length, ended, skipped: feed.skipped }
    await setSyncState({
      at: new Date().toISOString(),
      ok: true,
      message: `${result.total} offers: ${result.created} new, ${result.updated} updated${ended ? `, ${ended} ended` : ""}${feed.skipped ? `, ${feed.skipped} skipped` : ""}`,
      ...result,
    })
    return result
  } catch (error) {
    const message = error instanceof Error ? redact(error.message, s.apiKey) : "Sync failed"
    await setSyncState({ at: new Date().toISOString(), ok: false, message })
    throw new Error(message)
  }
}

/** The postback URL to paste in Lootably → Placements → this placement → Postback. */
export function lootablyPostbackUrl(site: string, token: string): string {
  return (
    `${site}/api/networks/lootably/postback?token=${encodeURIComponent(token)}` +
    "&userID={userID}&transactionID={transactionID}&ip={ip}&offerID={offerID}&offerName={offerName}&goalID={goalID}&goalName={goalName}" +
    "&revenue={revenue}&currencyReward={currencyReward}&status={status}&hash={hash}"
  )
}

/** The Conversion Webhook URL: paste the same one in Approved, Pending and Rejected. */
export function lootablyWebhookUrl(site: string, token: string): string {
  return `${site}/api/networks/lootably/webhook?token=${encodeURIComponent(token)}`
}

/** Constant-time compare of the x-lootably-webhook-secret header. */
export function lootablyWebhookSecretValid(header: string | null, secret: string): boolean {
  if (!header || !secret) return false
  const a = Buffer.from(header.trim())
  const b = Buffer.from(secret)
  return a.length === b.length && timingSafeEqual(a, b)
}
