import { createHash, timingSafeEqual } from "crypto"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { readAppSetting, writeAppSetting } from "@/lib/app-settings"
import { ensureMoneyPrecision } from "@/lib/db/ensure-schema"

/**
 * Torox (formerly OfferToro) as an offer source.
 *
 *  Offers   GET {api}?pubid=&appid=&secretkey=&country=&platform=&format=json
 *           pubid = Publisher ID (Account tab), appid = App Placement ID,
 *           secretkey = that placement's App Key. One feed per placement.
 *           Each offer's tracking link is offer_url_easy, with [USER_ID]
 *           where the click ID goes: we put OfferZoro's click ID there.
 *  Postback id (conversion), oid (offer), user_id (our click ID), amount
 *           (placement currency), payout (USD), o_name, sig.
 *           sig = md5(oid + "-" + user_id + "-" + App Key).
 */

export const TOROX = "torox"
const SYSTEM_USER_ID = "system-torox"
const SETTINGS_KEY = "network:torox"
const STATE_KEY = "network_sync:torox"
/** Tried in order unless an admin set their own endpoint. */
export const TOROX_API_URLS = ["https://www.offertoro.com/api/", "https://torox.io/api/"]

export type ToroxPlatform = "all" | "mobile" | "desktop"

/** Torox sends every postback from this one IP (Torox docs: "Postback IPs"). */
export const TOROX_POSTBACK_IP = "44.212.211.226"

export interface ToroxSettings {
  pubId: string
  appId: string
  secretKey: string
  /** "all", or country codes to fetch one by one ("US,GB,IN"). */
  countries: string
  platform: ToroxPlatform
  /** Optional endpoint override, e.g. a new API URL from Torox. */
  apiUrl: string
  /** Accept postbacks only from the IPs below (on by default, as Torox asks). */
  ipLock: boolean
  /** Comma-separated IPs Torox posts from. */
  ips: string
  updatedAt?: string
}

export interface ToroxSyncState {
  at: string
  ok: boolean
  message: string
  total?: number
  created?: number
  updated?: number
  ended?: number
}

const clean = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max)

/** Saved settings, else TOROX_PUB_ID / TOROX_APP_ID / TOROX_SECRET_KEY. */
export async function getToroxSettings(): Promise<ToroxSettings | null> {
  try {
    const raw = await readAppSetting(SETTINGS_KEY)
    if (raw) {
      const s = JSON.parse(raw) as Partial<ToroxSettings>
      if (s.pubId && s.appId && s.secretKey) return normalizeSettings(s)
    }
  } catch {
    /* fall through to env */
  }
  const env = { pubId: process.env.TOROX_PUB_ID, appId: process.env.TOROX_APP_ID, secretKey: process.env.TOROX_SECRET_KEY }
  return env.pubId && env.appId && env.secretKey ? normalizeSettings(env) : null
}

export function normalizeSettings(s: Partial<ToroxSettings>): ToroxSettings {
  const platform = (["all", "mobile", "desktop"] as const).includes(s.platform as ToroxPlatform) ? (s.platform as ToroxPlatform) : "all"
  const countries = clean(s.countries, 400)
    .toUpperCase()
    .split(/[\s,;]+/)
    .filter((c) => /^[A-Z]{2}$/.test(c))
  return {
    pubId: clean(s.pubId, 40),
    appId: clean(s.appId, 40),
    secretKey: clean(s.secretKey, 120),
    countries: countries.length ? [...new Set(countries)].slice(0, 40).join(",") : "all",
    platform,
    // https only (plain http just for a local test server).
    apiUrl: /^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)[:/])[^\s]+$/i.test(clean(s.apiUrl, 300)) ? clean(s.apiUrl, 300) : "",
    ipLock: s.ipLock !== false,
    ips: normalizeIps(s.ips) || TOROX_POSTBACK_IP,
    updatedAt: s.updatedAt,
  }
}

/** "44.1.2.3, 2001:db8::1" → validated, de-duplicated, comma-joined. */
export function normalizeIps(v: unknown): string {
  const ips = String(v ?? "")
    .split(/[\s,;]+/)
    .map((x) => x.trim().toLowerCase())
    .filter((x) => /^(\d{1,3}\.){3}\d{1,3}$/.test(x) || /^[0-9a-f:]{3,45}$/.test(x))
  return [...new Set(ips)].slice(0, 10).join(",")
}

/** Is this caller one of the allowed Torox IPs? ("::ffff:1.2.3.4" counts as 1.2.3.4.) */
export function toroxIpAllowed(callerIp: string | null, ips: string): boolean {
  const ip = (callerIp ?? "").trim().toLowerCase().replace(/^::ffff:/, "")
  return !!ip && ips.split(",").includes(ip)
}

export async function saveToroxSettings(s: ToroxSettings): Promise<void> {
  await writeAppSetting(SETTINGS_KEY, JSON.stringify({ ...normalizeSettings(s), updatedAt: new Date().toISOString() }))
}

export async function clearToroxSettings(): Promise<void> {
  await db.execute(sql`delete from "app_setting" where "key" = ${SETTINGS_KEY}`).catch(() => undefined)
}

export async function getToroxSyncState(): Promise<ToroxSyncState | null> {
  try {
    const raw = await readAppSetting(STATE_KEY)
    return raw ? (JSON.parse(raw) as ToroxSyncState) : null
  } catch {
    return null
  }
}

async function setSyncState(s: ToroxSyncState) {
  await writeAppSetting(STATE_KEY, JSON.stringify(s)).catch(() => undefined)
}

/** "••••ab12" for showing a saved key. */
export const keyHint = (key: string) => (key ? `••••${key.slice(-4)}` : "")

// ------------------------------------------------------------- signature --

export function toroxSignature(oid: string, userId: string, secretKey: string): string {
  return createHash("md5").update(`${oid}-${userId}-${secretKey}`).digest("hex")
}

/** True when sig = md5(oid-user_id-App Key). Case-insensitive, constant time. */
export function toroxSignatureValid(oid: string | null, userId: string | null, sig: string | null, secretKey: string): boolean {
  if (!oid || !userId || !sig || !secretKey) return false
  const expected = Buffer.from(toroxSignature(oid, userId, secretKey))
  const got = Buffer.from(sig.trim().toLowerCase())
  return got.length === expected.length && timingSafeEqual(got, expected)
}

// ------------------------------------------------------------------ feed --

type Raw = Record<string, unknown>

/** First present value among keys, any case. */
function pick(o: Raw, ...keys: string[]): unknown {
  for (const k of keys) {
    if (o[k] !== undefined && o[k] !== null && o[k] !== "") return o[k]
  }
  const lower = new Map(Object.keys(o).map((k) => [k.toLowerCase(), k]))
  for (const k of keys) {
    const real = lower.get(k.toLowerCase())
    if (real && o[real] !== undefined && o[real] !== null && o[real] !== "") return o[real]
  }
  return undefined
}

const text = (v: unknown, max = 4000) => (v === undefined || v === null ? "" : String(v).replace(/\s+\n/g, "\n").trim().slice(0, max))
const amountOf = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/[^0-9.\-]/g, ""))
  return Number.isFinite(n) && n > 0 ? Math.round(n * 10000) / 10000 : 0
}

/** A list from an array, a comma/pipe string, or an object's values. */
function listOf(v: unknown): string[] {
  if (v === undefined || v === null) return []
  if (Array.isArray(v)) return v.flatMap((x) => (typeof x === "object" && x ? Object.values(x as Raw).map(String) : [String(x)]))
  if (typeof v === "object") return Object.values(v as Raw).map(String)
  return String(v).split(/[,|;]+/)
}

export function countriesOf(v: unknown): string[] {
  const list = listOf(v)
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean)
  if (!list.length || list.some((c) => c === "ALL" || c === "WW" || c === "WORLDWIDE" || c === "GLOBAL")) return []
  return [...new Set(list.filter((c) => /^[A-Z]{2}$/.test(c)))]
}

/** Our device names: android, ios, desktop. Empty = every device. */
export function devicesOf(device: unknown, platform: unknown): string[] {
  const s = `${listOf(device).join(" ")} ${listOf(platform).join(" ")}`.toLowerCase()
  if (!s.trim() || /\ball\b/.test(s)) return []
  const out = new Set<string>()
  if (/android/.test(s)) out.add("android")
  if (/iphone|ipad|ios|apple/.test(s)) out.add("ios")
  if (/desktop|web|pc|windows|mac|computer/.test(s)) out.add("desktop")
  if (!out.size && /mobile/.test(s)) {
    out.add("android")
    out.add("ios")
  }
  return [...out]
}

/** Torox categories, mapped to the names AdBreak offers already use. */
export function categoryOf(v: unknown): { category: string; sub: string[] } {
  const all = listOf(v)
    .map((c) => c.trim())
    .filter(Boolean)
  const s = all.join(" ").toLowerCase()
  const category = /game|gaming/.test(s)
    ? "Gaming"
    : /survey|poll|quiz/.test(s)
      ? "Surveys"
      : /crypto|financ|bank|trading|invest|loan|insur|credit|casino|betting/.test(s)
        ? "Finance"
        : /shop|cashback|purchase|e-?commerce|deposit/.test(s)
          ? "Shopping"
          : /sign ?up|regist|lead|email|trial|subscri|sweepstake|free/.test(s)
            ? "Sign Up"
            : /video|watch/.test(s)
              ? "Videos"
              : /app|install|mobile|download/.test(s)
                ? "Apps"
                : all[0]
                  ? all[0].charAt(0).toUpperCase() + all[0].slice(1).toLowerCase()
                  : "Other"
  return { category, sub: all.slice(0, 8) }
}

/**
 * Keep the [USER_ID] slot (our click ID goes there). Torox's other slots
 * (GAID, IDFA …) are device IDs we don't have: those parameters are dropped
 * so nothing wrong is sent in them.
 */
export function cleanToroxUrl(raw: string): string {
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    return raw.trim()
  }
  for (const [key, value] of Array.from(url.searchParams.entries())) {
    let v = value
    try {
      v = decodeURIComponent(value)
    } catch {
      /* keep */
    }
    if (/^[\[{<].*[\]}>]$/.test(v.trim())) {
      if (/user[_ -]?id|click[_ -]?id|sub[_ -]?id/i.test(v) || /^(user_?id|uid|u|subid|sub1)$/i.test(key)) url.searchParams.set(key, "[USER_ID]")
      else url.searchParams.delete(key)
    }
  }
  return url.toString().replace(/%5BUSER_ID%5D/g, "[USER_ID]")
}

export interface ToroxOffer {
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

/** One Torox feed item as an OfferZoro offer, or null if it can't be used. */
export function normalizeToroxOffer(o: Raw): ToroxOffer | null {
  const id = text(pick(o, "offer_id", "id", "offerid", "campaign_id"), 60)
  const name = text(pick(o, "offer_name", "name", "title"), 200)
  const link = text(pick(o, "offer_url_easy", "offer_url", "url", "link", "tracking_link", "click_url"), 2000)
  if (!id || !name || !/^https?:\/\//i.test(link)) return null

  const desc = text(pick(o, "offer_desc", "description", "desc"))
  const cta = text(pick(o, "call_to_action", "cta", "instructions"), 600)
  const disclaimer = text(pick(o, "disclaimer", "requirements", "conditions", "restrictions"), 1200)
  const description = [cta && !desc.includes(cta) ? cta : "", desc, disclaimer ? `Note: ${disclaimer}` : ""].filter(Boolean).join("\n\n").slice(0, 4000)

  const rawEvents = pick(o, "events", "goals", "steps", "event_list")
  const events = (Array.isArray(rawEvents) ? rawEvents : rawEvents && typeof rawEvents === "object" ? Object.values(rawEvents as Raw) : [])
    .map((e, i) => {
      const ev = (e && typeof e === "object" ? e : { name: e }) as Raw
      const label = text(pick(ev, "event_name", "name", "title", "goal"), 200)
      const what = text(pick(ev, "call_to_action", "cta", "description", "action"), 400)
      return {
        id: text(pick(ev, "event_id", "id", "goal_id"), 60) || String(i + 1),
        action: [label, what && what !== label ? what : ""].filter(Boolean).join(": ") || `Step ${i + 1}`,
        payout: amountOf(pick(ev, "payout", "payout_usd", "revenue", "amount")),
      }
    })
    .filter((e) => e.action)
  const listed = amountOf(pick(o, "payout", "payout_usd", "revenue", "rate"))
  const eventsSum = Math.round(events.reduce((s, e) => s + e.payout, 0) * 10000) / 10000
  // Torox: event payouts replace the offer payout; the potential payout is their sum.
  const payoutAmount = events.length > 1 && eventsSum > 0 ? eventsSum : listed || eventsSum
  const typeText = text(pick(o, "payout_type", "type", "conversion_type"), 60).toLowerCase()
  const payoutType = /cpi|install/.test(typeText) ? "cpi" : events.length > 1 || /cpe|event|multi/.test(typeText) ? "cpe" : "cpa"
  const { category, sub } = categoryOf(pick(o, "category", "categories", "vertical", "verticals"))

  return {
    externalId: id,
    name,
    description,
    url: cleanToroxUrl(link),
    previewUrl: text(pick(o, "preview_url", "store_url", "app_url"), 1000) || null,
    image: text(pick(o, "image_url", "image", "icon", "icon_url", "image_url_220x124", "thumbnail"), 1000) || null,
    category,
    subCategory: sub,
    payoutType,
    payoutAmount,
    conversionEvents: events.length > 1 ? events : [],
    countries: countriesOf(pick(o, "countries", "country", "geo", "geos")),
    devices: devicesOf(pick(o, "device", "devices", "os"), pick(o, "platform", "platforms")),
  }
}

function offersIn(data: unknown): Raw[] | null {
  if (Array.isArray(data)) return data as Raw[]
  if (!data || typeof data !== "object") return null
  const d = data as Raw
  for (const path of [["response", "offers"], ["offers"], ["data", "offers"], ["data"], ["response"], ["result", "offers"]]) {
    let cur: unknown = d
    for (const k of path) cur = cur && typeof cur === "object" ? (cur as Raw)[k] : undefined
    if (Array.isArray(cur)) return cur as Raw[]
    if (cur && typeof cur === "object" && path[path.length - 1] === "offers") return Object.values(cur as Raw) as Raw[]
  }
  return null
}

function errorIn(data: unknown): string | null {
  if (!data || typeof data !== "object") return null
  const d = data as Raw
  const r = (d.response && typeof d.response === "object" ? d.response : {}) as Raw
  const e = d.error ?? d.errors ?? r.error ?? (d.status === "error" || d.success === false ? d.message : undefined)
  if (!e || e === false || e === 0) return null
  return typeof e === "string" ? e : typeof d.message === "string" ? d.message : JSON.stringify(e).slice(0, 200)
}

/** Never show the App Key in an error. */
const redact = (s: string, key: string) => (key ? s.split(key).join("••••") : s)

async function fetchOnce(base: string, s: ToroxSettings, country: string | null): Promise<{ offers: Raw[] } | { error: string }> {
  const u = new URL(base)
  u.searchParams.set("pubid", s.pubId)
  u.searchParams.set("appid", s.appId)
  u.searchParams.set("secretkey", s.secretKey)
  if (country) u.searchParams.set("country", country)
  u.searchParams.set("platform", s.platform)
  u.searchParams.set("format", "json")
  let res: Response
  try {
    res = await fetch(u, { cache: "no-store", headers: { Accept: "application/json" }, signal: AbortSignal.timeout(25_000) })
  } catch (e) {
    return { error: `Couldn't reach ${u.host}: ${e instanceof Error ? e.message : "network error"}` }
  }
  const body = await res.text()
  if (!res.ok) return { error: `${u.host} answered ${res.status}${body ? `: ${redact(body.slice(0, 160), s.secretKey)}` : ""}` }
  let data: unknown
  try {
    data = JSON.parse(body)
  } catch {
    return { error: `${u.host} didn't send JSON: ${redact(body.slice(0, 120).replace(/\s+/g, " "), s.secretKey)}` }
  }
  const err = errorIn(data)
  if (err) return { error: `Torox: ${redact(err, s.secretKey)}` }
  const offers = offersIn(data)
  if (!offers) return { error: `Torox answered, but no offer list was found in it` }
  return { offers }
}

/**
 * Every offer of the placement, merged across the requested countries
 * (an offer seen in several countries keeps all of them).
 */
export async function fetchToroxFeed(s: ToroxSettings): Promise<{ offers: ToroxOffer[]; raw: number; endpoint: string; skipped: number }> {
  const bases = s.apiUrl ? [s.apiUrl] : TOROX_API_URLS
  const countries = s.countries === "all" ? [null] : s.countries.split(",")
  let lastError = "Torox didn't answer"
  for (const base of bases) {
    const merged = new Map<string, ToroxOffer>()
    let raw = 0
    let skipped = 0
    let failed: string | null = null
    for (const c of countries) {
      // "all": ask for every country; if this endpoint wants a code, try "all".
      let r = await fetchOnce(base, s, c)
      if ("error" in r && c === null) r = await fetchOnce(base, s, "all")
      if ("error" in r) {
        failed = r.error
        break
      }
      raw += r.offers.length
      for (const item of r.offers) {
        const off = normalizeToroxOffer(item)
        if (!off) {
          skipped++
          continue
        }
        const prev = merged.get(off.externalId)
        if (prev) {
          if (c && prev.countries.length && !prev.countries.includes(c)) prev.countries.push(c)
        } else {
          if (c && !off.countries.length) off.countries = [c]
          merged.set(off.externalId, off)
        }
      }
    }
    if (!failed) return { offers: [...merged.values()], raw, endpoint: new URL(base).host, skipped }
    lastError = failed
  }
  throw new Error(lastError)
}

// ------------------------------------------------------------------ sync --

/** Pull the feed and update OfferZoro's Torox offers. */
export async function syncToroxOffers(): Promise<{ total: number; created: number; updated: number; ended: number; skipped: number }> {
  const s = await getToroxSettings()
  if (!s) throw new Error("Torox isn't connected yet")
  try {
    const feed = await fetchToroxFeed(s)
    if (!feed.offers.length) throw new Error(feed.raw ? "Torox sent offers, but none had a usable name and link" : "Torox sent no offers for this placement")
    await ensureMoneyPrecision()

    const existing = ((await db.execute(sql`select "id", "externalId", "status" from "offer" where "externalSource" = ${TOROX}`)) as { rows: Raw[] }).rows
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
      // An offer an admin paused stays paused; one that left the feed comes back.
      if (ex) toUpdate.push({ ...row, id: ex.id, status: ex.status === "paused" ? "paused" : "active" })
      else toInsert.push({ ...row, status: "active" })
    }

    const CHUNK = 250
    for (let i = 0; i < toInsert.length; i += CHUNK) {
      const json = JSON.stringify(toInsert.slice(i, i + CHUNK))
      await db.execute(sql`
        insert into "offer" ("externalId", "externalSource", "userId", "name", "description", "url", "previewUrl", "image", "category", "subCategory",
          "status", "payoutType", "payoutAmount", "conversionEvents", "countries", "devices", "requiresApproval", "createdAt", "updatedAt")
        select v."externalId", ${TOROX}, ${SYSTEM_USER_ID}, v."name", v."description", v."url", v."previewUrl", v."image", v."category",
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
    // Offers Torox no longer lists leave the walls (kept as drafts, with their stats).
    const live = feed.offers.map((o) => o.externalId)
    const ended = ((await db.execute(sql`
      update "offer" set "status" = 'draft', "updatedAt" = now()
      where "externalSource" = ${TOROX} and "status" = 'active' and not ("externalId" = any(${sql.param(live)}::text[]))
      returning "id"
    `)) as { rows: Raw[] }).rows.length

    const result = { total: feed.offers.length, created: toInsert.length, updated: toUpdate.length, ended, skipped: feed.skipped }
    await setSyncState({
      at: new Date().toISOString(),
      ok: true,
      message: `${result.total} offers from ${feed.endpoint}: ${result.created} new, ${result.updated} updated${ended ? `, ${ended} ended` : ""}`,
      ...result,
    })
    return result
  } catch (error) {
    const message = error instanceof Error ? redact(error.message, s.secretKey) : "Sync failed"
    await setSyncState({ at: new Date().toISOString(), ok: false, message })
    throw new Error(message)
  }
}
