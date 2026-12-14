import { createHash, timingSafeEqual } from "crypto"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { readAppSetting, writeAppSetting } from "@/lib/app-settings"
import { ensureMoneyPrecision } from "@/lib/db/ensure-schema"
import { keyHint } from "@/lib/networks/torox"

/**
 * GemiAd (GemiWall) as an offer source, using its static offers API.
 *
 *  Offers   GET https://api.gemiwall.com/api/offers/static?placementId=&apiKey=
 *           → { success, offers: [...] }. payout is the total in USD; events
 *           [{ eventId?, action: { en }, payout? }] for multi-event offers.
 *           url contains [USER_ID]: our click ID goes there (sub1/sub2 optional).
 *           Max 5 requests a minute per placement.
 *  Postback GemiAd calls our postback URL with the user ID (our click ID),
 *           offer, event, payout and transaction. Parameter names are read
 *           flexibly; an optional secret, if GemiAd's postback sends one,
 *           is checked.
 */

export const GEMIAD = "gemiad"
export const GEMIAD_NAME = "GemiAd"
const SYSTEM_USER_ID = "system-gemiad"
const SETTINGS_KEY = "network:gemiad"
const STATE_KEY = "network_sync:gemiad"
export const GEMIAD_API_URLS = ["https://api.gemiwall.com/api/offers/static", "http://api.gemiwall.com/api/offers/static"]

export interface GemiAdSettings {
  apiKey: string
  placementId: string
  /** Optional: GemiAd's postback secret / key, checked against the postback's secret or hash. */
  postbackSecret: string
  /** "all", or country codes: only offers open to these are kept. */
  countries: string
  updatedAt?: string
}

export interface GemiAdSyncState {
  at: string
  ok: boolean
  message: string
  total?: number
  created?: number
  updated?: number
  ended?: number
}

const clean = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max)

export function normalizeGemiAdSettings(s: Partial<GemiAdSettings>): GemiAdSettings {
  const countries = clean(s.countries, 400)
    .toUpperCase()
    .split(/[\s,;]+/)
    .map((c) => (c === "UK" ? "GB" : c))
    .filter((c) => /^[A-Z]{2}$/.test(c))
  return {
    apiKey: clean(s.apiKey, 200),
    placementId: clean(s.placementId, 100),
    postbackSecret: clean(s.postbackSecret, 200),
    countries: countries.length ? [...new Set(countries)].slice(0, 60).join(",") : "all",
    updatedAt: s.updatedAt,
  }
}

/** Saved settings, else GEMIAD_API_KEY / GEMIAD_PLACEMENT_ID / GEMIAD_POSTBACK_SECRET. */
export async function getGemiAdSettings(): Promise<GemiAdSettings | null> {
  try {
    const raw = await readAppSetting(SETTINGS_KEY)
    if (raw) {
      const s = normalizeGemiAdSettings(JSON.parse(raw) as Partial<GemiAdSettings>)
      if (s.apiKey && s.placementId) return s
    }
  } catch {
    /* fall through to env */
  }
  const env = normalizeGemiAdSettings({ apiKey: process.env.GEMIAD_API_KEY, placementId: process.env.GEMIAD_PLACEMENT_ID, postbackSecret: process.env.GEMIAD_POSTBACK_SECRET })
  return env.apiKey && env.placementId ? env : null
}

export async function saveGemiAdSettings(s: GemiAdSettings): Promise<void> {
  await writeAppSetting(SETTINGS_KEY, JSON.stringify({ ...normalizeGemiAdSettings(s), updatedAt: new Date().toISOString() }))
}

export async function clearGemiAdSettings(): Promise<void> {
  await db.execute(sql`delete from "app_setting" where "key" = ${SETTINGS_KEY}`).catch(() => undefined)
}

export async function getGemiAdSyncState(): Promise<GemiAdSyncState | null> {
  try {
    const raw = await readAppSetting(STATE_KEY)
    return raw ? (JSON.parse(raw) as GemiAdSyncState) : null
  } catch {
    return null
  }
}

async function setSyncState(s: GemiAdSyncState) {
  await writeAppSetting(STATE_KEY, JSON.stringify(s)).catch(() => undefined)
}

export { keyHint }

/** Postback check: the secret sent as-is, or an md5/sha256 of userId + offer + secret style hash. */
export function gemiAdSecretValid(p: { secret: string | null; hash: string | null; userId: string; offerId: string; payout: string; transId: string }, secret: string): boolean {
  if (!secret) return true
  const eq = (a: string, b: string) => {
    const x = Buffer.from(a.trim().toLowerCase())
    const y = Buffer.from(b.toLowerCase())
    return x.length === y.length && timingSafeEqual(x, y)
  }
  if (p.secret && eq(p.secret, secret.toLowerCase())) return true
  if (!p.hash) return false
  const candidates = [
    `${p.userId}${p.transId}${p.payout}${secret}`,
    `${p.transId}${p.userId}${p.payout}${secret}`,
    `${p.userId}${p.offerId}${p.payout}${secret}`,
    `${p.userId}${secret}`,
    `${p.transId}${secret}`,
  ]
  return candidates.some((c) => eq(p.hash!, createHash("md5").update(c).digest("hex")) || eq(p.hash!, createHash("sha256").update(c).digest("hex")))
}

// ------------------------------------------------------------------ feed --

type Raw = Record<string, unknown>
const text = (v: unknown, max = 4000) => (v === undefined || v === null ? "" : String(v).trim().slice(0, max))
const usd = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(v)
  return Number.isFinite(n) && n > 0 ? Math.round(n * 10000) / 10000 : 0
}
/** English text of { en: "…" }, else the first language, else a plain string. */
function lang(v: unknown): string {
  if (!v) return ""
  if (typeof v === "string") return v
  if (typeof v !== "object") return ""
  const o = v as Raw
  if (typeof o.en === "string" && o.en.trim()) return o.en
  for (const x of Object.values(o)) if (typeof x === "string" && x.trim()) return x
  return ""
}
const CATEGORY: Record<string, string> = { app: "Apps", game: "Gaming", survey: "Surveys", web: "Sign Up", click: "Other" }

export interface GemiAdOffer {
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

export function normalizeGemiAdOffer(o: Raw): GemiAdOffer | { skip: string } {
  const id = text(o.id ?? o.offerId, 80)
  const name = text(o.name, 200)
  const url = text(o.url, 2000)
  if (!id || !name) return { skip: "no id or name" }
  if (!/^https?:\/\//i.test(url)) return { skip: "no tracking link" }

  const steps = (Array.isArray(o.events) ? (o.events as Raw[]) : []).map((e, i) => ({
    id: text(e.eventId ?? e.id, 80) || String(i + 1),
    action: text(lang(e.action ?? e.name), 300) || `Step ${i + 1}`,
    payout: usd(e.payout),
  }))
  const payable = steps.filter((s) => s.payout > 0)
  const listed = usd(o.payout)
  const sum = Math.round(payable.reduce((t, s) => t + s.payout, 0) * 10000) / 10000
  const payoutAmount = listed || sum
  if (payoutAmount <= 0) return { skip: "no payout" }
  const multi = o.multiEvent === true && payable.length > 1

  const cat = text(o.category, 40).toLowerCase()
  const tracking = text(o.trackingType, 10).toLowerCase()
  const countries = (Array.isArray(o.country) ? (o.country as unknown[]) : Array.isArray(o.countries) ? (o.countries as unknown[]) : [])
    .map((c) => String(c).toUpperCase().trim())
    .map((c) => (c === "UK" ? "GB" : c))
    .filter((c) => /^[A-Z]{2}$/.test(c))
  const devices = (Array.isArray(o.device) ? (o.device as unknown[]) : []).map((d) => String(d).toLowerCase()).filter((d) => ["android", "ios", "desktop"].includes(d))
  // Steps without their own payout are still worth showing in the description.
  const stepText = steps.length > 1 ? `\n\nSteps:\n${steps.map((s, i) => `${i + 1}. ${s.action}`).join("\n")}` : ""
  const image = text(o.icon, 1000) || text(o.banner, 1000)

  return {
    externalId: id,
    name,
    description: (text(lang(o.description)) + (multi ? "" : stepText)).trim().slice(0, 4000),
    url,
    previewUrl: /^https?:\/\//i.test(text(o.previewUrl, 1000)) ? text(o.previewUrl, 1000) : null,
    image: /^https?:\/\//i.test(image) ? image : null,
    category: CATEGORY[cat] ?? "Other",
    subCategory: cat ? [cat] : [],
    payoutType: multi ? "cpe" : ["cpi", "cpa", "cpl", "cpc", "cpe"].includes(tracking) ? tracking : "cpa",
    payoutAmount,
    conversionEvents: multi ? payable : [],
    countries: [...new Set(countries)],
    devices: devices.length === 3 ? [] : [...new Set(devices)],
  }
}

const redact = (s: string, key: string) => (key ? s.split(key).join("••••") : s)

export async function fetchGemiAdFeed(s: GemiAdSettings): Promise<{ offers: GemiAdOffer[]; raw: number; skipped: number; reasons: Record<string, number> }> {
  let lastError = "GemiAd didn't answer"
  for (const base of GEMIAD_API_URLS) {
    const u = new URL(base)
    u.searchParams.set("placementId", s.placementId)
    u.searchParams.set("apiKey", s.apiKey)
    let res: Response
    try {
      res = await fetch(u, { cache: "no-store", headers: { Accept: "application/json" }, signal: AbortSignal.timeout(30_000) })
    } catch (e) {
      lastError = `Couldn't reach ${u.host}: ${e instanceof Error ? e.message : "network error"}`
      continue
    }
    const body = await res.text()
    let data: Raw | null = null
    try {
      data = JSON.parse(body) as Raw
    } catch {
      /* below */
    }
    const msg = data && typeof data.message === "string" ? data.message : data && typeof data.error === "string" ? data.error : body.slice(0, 160).replace(/\s+/g, " ")
    if (res.status === 401) throw new Error("GemiAd refused the key (401). If you pasted the Secret key, ask GemiAd support for the placement's API key for the static offers API.")
    if (res.status === 404) throw new Error("GemiAd: placement not found or publisher inactive (404). Check the placement ID.")
    if (res.status === 429) throw new Error("GemiAd allows 5 requests a minute per placement. Wait a minute and try again.")
    if (res.status === 400) throw new Error(`GemiAd: ${redact(msg || "missing or invalid placement ID", s.apiKey)} (400)`)
    if (!res.ok || !data) {
      lastError = `${u.host} answered ${res.status}${msg ? `: ${redact(msg, s.apiKey)}` : ""}`
      continue
    }
    if (data.success === false) throw new Error(`GemiAd: ${redact(msg || "request failed", s.apiKey)}`)
    const list = (Array.isArray(data.offers) ? data.offers : []) as Raw[]
    const wanted = s.countries === "all" ? null : new Set(s.countries.split(","))
    const offers = new Map<string, GemiAdOffer>()
    const reasons: Record<string, number> = {}
    let skipped = 0
    for (const item of list) {
      const o = normalizeGemiAdOffer(item)
      if ("skip" in o) {
        skipped++
        reasons[o.skip] = (reasons[o.skip] ?? 0) + 1
        continue
      }
      if (wanted && o.countries.length && !o.countries.some((c) => wanted.has(c))) {
        skipped++
        reasons["not in your countries"] = (reasons["not in your countries"] ?? 0) + 1
        continue
      }
      offers.set(o.externalId, o)
    }
    return { offers: [...offers.values()], raw: list.length, skipped, reasons }
  }
  throw new Error(redact(lastError, s.apiKey))
}

// ------------------------------------------------------------------ sync --

export async function syncGemiAdOffers(): Promise<{ total: number; created: number; updated: number; ended: number; skipped: number }> {
  const s = await getGemiAdSettings()
  if (!s) throw new Error("GemiAd isn't connected yet")
  try {
    const feed = await fetchGemiAdFeed(s)
    if (!feed.offers.length) {
      throw new Error(feed.raw ? `GemiAd sent ${feed.raw} offers, but none could be used (${Object.entries(feed.reasons).map(([k, v]) => `${v} ${k}`).join(", ")})` : "GemiAd sent no offers for this placement")
    }
    await ensureMoneyPrecision()

    const existing = ((await db.execute(sql`select "id", "externalId", "status" from "offer" where "externalSource" = ${GEMIAD}`)) as { rows: Raw[] }).rows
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
        select v."externalId", ${GEMIAD}, ${SYSTEM_USER_ID}, v."name", v."description", v."url", v."previewUrl", v."image", v."category",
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
      where "externalSource" = ${GEMIAD} and "status" = 'active' and not ("externalId" = any(${sql.param(live)}::text[]))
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

/** The postback URL to paste in GemiAd → Placement → Postback. Unfilled {macros} are ignored. */
export function gemiAdPostbackUrl(site: string, token: string): string {
  return `${site}/api/networks/gemiad/postback?token=${encodeURIComponent(token)}`
}
