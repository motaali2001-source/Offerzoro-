import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { readAppSetting, writeAppSetting } from "@/lib/app-settings"
import { ensureMoneyPrecision } from "@/lib/db/ensure-schema"
import { categoryOf, countriesOf, devicesOf, keyHint, normalizeIps } from "@/lib/networks/torox"

/**
 * Traffic Icon as an offer source. Traffic Icon runs on Affise, so this uses
 * the Affise Affiliate API (v3):
 *
 *  Offers   GET {api}/3.0/partner/live-offers?page=&limit=500
 *           header API-Key: <affiliate API key>. Falls back to
 *           /3.0/partner/offers. Each offer has an int id, title, link
 *           (https://…/click?pid=…&offer_id=…), logo, payments per goal
 *           (revenue = our payout, currency), countries and OS.
 *  Clicks   Our click ID goes in sub1 (and click_id), the offerwall user in
 *           sub2, the publisher's sub IDs in sub3–sub7 (Affise has
 *           sub1–sub8). Missing-postback uploads read reports the same way.
 *  Postback Affise has no click ID macro for affiliates, so the click ID
 *           comes back as {sub1}. {offerid}, {goal}, {sum}, {currency},
 *           {status} (1 approved, 2 pending, 3 declined, 5 approved on hold),
 *           {transactionid}.
 */

export const TRAFFICICON = "trafficicon"
export const TRAFFICICON_NAME = "Traffic Icon"
/** Owner of offers that came from the API (hand-added ones belong to the admin who added them). */
export const TRAFFICICON_SYSTEM_USER = "system-trafficicon"
const SYSTEM_USER_ID = TRAFFICICON_SYSTEM_USER
const SETTINGS_KEY = "network:trafficicon"
const STATE_KEY = "network_sync:trafficicon"

export interface TrafficIconSettings {
  /** The Affise API address of Traffic Icon, e.g. https://api-trafficicon.affise.com */
  apiUrl: string
  /** Affiliate API key (Traffic Icon → Profile → API key). Optional: without it, offers are added by hand. */
  apiKey: string
  /** "all", or country codes: only offers open to these countries are kept. */
  countries: string
  /**
   * Credit a conversion only once Traffic Icon approves it (status 1 or 5).
   * Off: pending conversions (status 2) are credited too, and a later
   * "declined" undoes them.
   */
  waitForApproval: boolean
  /** Accept postbacks only from the IPs below (off until Traffic Icon gives its IPs). */
  ipLock: boolean
  ips: string
  updatedAt?: string
}

export interface TrafficIconSyncState {
  at: string
  ok: boolean
  message: string
  total?: number
  created?: number
  updated?: number
  ended?: number
}

const clean = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max)

/** "api-x.affise.com/3.0/…" or "https://api-x.affise.com/" → "https://api-x.affise.com". */
export function normalizeApiUrl(v: unknown): string {
  let s = clean(v, 300)
  if (!s) return ""
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`
  try {
    const u = new URL(s)
    const local = /^(localhost|127\.0\.0\.1)$/.test(u.hostname)
    if (u.protocol !== "https:" && !local) return ""
    if (!local && !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname)) return ""
    return `${u.protocol}//${u.host}`
  } catch {
    return ""
  }
}

export function normalizeTrafficIconSettings(s: Partial<TrafficIconSettings>): TrafficIconSettings {
  const countries = clean(s.countries, 400)
    .toUpperCase()
    .split(/[\s,;]+/)
    .filter((c) => /^[A-Z]{2}$/.test(c))
  return {
    apiUrl: normalizeApiUrl(s.apiUrl),
    apiKey: clean(s.apiKey, 200),
    countries: countries.length ? [...new Set(countries)].slice(0, 60).join(",") : "all",
    waitForApproval: s.waitForApproval !== false,
    ipLock: s.ipLock === true && !!normalizeIps(s.ips),
    ips: normalizeIps(s.ips),
    updatedAt: s.updatedAt,
  }
}

async function readStored(): Promise<TrafficIconSettings> {
  try {
    const raw = await readAppSetting(SETTINGS_KEY)
    if (raw) return normalizeTrafficIconSettings(JSON.parse(raw) as Partial<TrafficIconSettings>)
  } catch {
    /* defaults */
  }
  return normalizeTrafficIconSettings({})
}

/** The API connection (for syncing offers), or null when there's no API key: offers are then added by hand. */
export async function getTrafficIconSettings(): Promise<TrafficIconSettings | null> {
  const s = await readStored()
  if (s.apiUrl && s.apiKey) return s
  const env = normalizeTrafficIconSettings({ ...s, apiUrl: process.env.TRAFFICICON_API_URL, apiKey: process.env.TRAFFICICON_API_KEY })
  return env.apiUrl && env.apiKey ? env : null
}

/** Postback options; they work with or without an API connection. */
export async function getTrafficIconOptions(): Promise<Pick<TrafficIconSettings, "waitForApproval" | "ipLock" | "ips">> {
  const s = await readStored()
  return { waitForApproval: s.waitForApproval, ipLock: s.ipLock, ips: s.ips }
}

export async function saveTrafficIconSettings(s: TrafficIconSettings): Promise<void> {
  await writeAppSetting(SETTINGS_KEY, JSON.stringify({ ...normalizeTrafficIconSettings(s), updatedAt: new Date().toISOString() }))
}

export async function saveTrafficIconOptions(patch: Partial<Pick<TrafficIconSettings, "waitForApproval" | "ipLock" | "ips">>): Promise<void> {
  const s = await readStored()
  await saveTrafficIconSettings({ ...s, ...patch })
}

/** Forget the API key; postback options and hand-added offers stay. */
export async function clearTrafficIconSettings(): Promise<void> {
  const s = await readStored()
  await saveTrafficIconSettings({ ...s, apiUrl: "", apiKey: "" })
}

export async function getTrafficIconSyncState(): Promise<TrafficIconSyncState | null> {
  try {
    const raw = await readAppSetting(STATE_KEY)
    return raw ? (JSON.parse(raw) as TrafficIconSyncState) : null
  } catch {
    return null
  }
}

async function setSyncState(s: TrafficIconSyncState) {
  await writeAppSetting(STATE_KEY, JSON.stringify(s)).catch(() => undefined)
}

export { keyHint }

// ------------------------------------------------------------------ feed --

type Raw = Record<string, unknown>

const text = (v: unknown, max = 4000) => (v === undefined || v === null ? "" : String(v).trim().slice(0, max))
const amount = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? Math.round(n * 10000) / 10000 : 0
}

/** Affise descriptions are HTML: keep the words and line breaks. */
export function htmlToText(html: string): string {
  return html
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim()
}

/** The English text of a {en: "…", ru: "…"} field, else the first one filled in. */
function langText(v: unknown): string {
  if (!v) return ""
  if (typeof v === "string") return v
  if (typeof v !== "object") return ""
  const o = v as Raw
  const en = o.en ?? o.EN ?? o.eng
  if (typeof en === "string" && en.trim()) return en
  for (const x of Object.values(o)) if (typeof x === "string" && x.trim()) return x
  return ""
}

export interface TrafficIconOffer {
  externalId: string
  /** Affise's 24-character offer ID, for matching postbacks that send it. */
  hexId: string | null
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

/** One Affise offer as an OfferZoro offer, or a reason it can't be used. */
export function normalizeTrafficIconOffer(o: Raw, apiUrl = ""): TrafficIconOffer | { skip: string } {
  const id = text(o.id, 40)
  const name = text(o.title ?? o.name, 200)
  const links = Array.isArray(o.links) ? (o.links as Raw[]) : []
  let link = text(o.link, 2000) || text(links.find((l) => typeof l?.url === "string")?.url, 2000)
  if (!id || !name) return { skip: "no id or title" }
  if (!/^https?:\/\//i.test(link)) return { skip: "no tracking link" }
  if (o.use_https === true) link = link.replace(/^http:\/\//i, "https://")

  // Payments: one row per goal (and sometimes per country). Fixed USD rows count.
  const pays = (Array.isArray(o.payments) ? (o.payments as Raw[]) : []).filter((p) => String(p.type ?? "fixed").toLowerCase() !== "percent")
  const usd = pays.filter((p) => !p.currency || String(p.currency).toLowerCase() === "usd")
  const rows = usd.length ? usd : []
  if (!rows.length) return { skip: pays.length ? "payout is not in USD" : "no fixed payout" }
  const goals = new Map<string, { title: string; payout: number }>()
  for (const p of rows) {
    const g = text(p.goal, 60) || "1"
    const v = amount(p.revenue)
    const prev = goals.get(g)
    if (!prev || v > prev.payout) goals.set(g, { title: text(p.title, 200), payout: v })
  }
  const list = [...goals.entries()].filter(([, v]) => v.payout > 0)
  if (!list.length) return { skip: "payout is 0" }
  const multi = list.length > 1
  const payoutAmount = Math.round(list.reduce((t, [, v]) => t + (multi ? v.payout : 0), multi ? 0 : list[0][1].payout) * 10000) / 10000
  const conversionEvents = multi
    ? list.map(([g, v], i) => ({ id: g, action: v.title || `Goal ${g === String(i + 1) ? i + 1 : g}`, payout: v.payout }))
    : []

  // Countries: from payments (unless they exclude), else the targeting allow-list.
  const payCountries = rows.filter((p) => p.country_exclude !== true).flatMap((p) => (Array.isArray(p.countries) ? (p.countries as unknown[]) : []))
  const targeting = Array.isArray(o.targeting) ? (o.targeting as Raw[]) : []
  const allow = (k: string) => targeting.flatMap((t) => {
    const x = t?.[k] as Raw | undefined
    return x && Array.isArray(x.allow) ? (x.allow as unknown[]) : []
  })
  const countries = countriesOf(payCountries.length ? payCountries : allow("country"))
  const os = [...rows.flatMap((p) => (Array.isArray(p.os) ? (p.os as unknown[]) : [])), ...allow("os")].map(String)
  const devices = devicesOf(os, Array.isArray(o.devices) ? o.devices : [])

  const cats = [
    ...(Array.isArray(o.full_categories) ? (o.full_categories as Raw[]).map((c) => text(c?.title, 80)) : []),
    ...(Array.isArray(o.categories) ? (o.categories as unknown[]).map((c) => text(c, 80)) : []),
  ].filter((c) => c && !/^[0-9a-f]{24}$/i.test(c))
  const { category, sub } = categoryOf(cats)

  const desc = htmlToText(langText(o.description_lang) || text(o.description))
  const kpi = htmlToText(langText(o.kpi))
  const description = [desc, kpi ? `Rules: ${kpi}` : ""].filter(Boolean).join("\n\n").slice(0, 4000)
  let image = text(o.logo, 1000) || null
  if (image && image.startsWith("/") && apiUrl) image = `${apiUrl}${image}`
  if (image && !/^https?:\/\//i.test(image)) image = null
  const offerHex = text(o.offer_id, 40)

  return {
    externalId: id,
    hexId: /^[0-9a-f]{24}$/i.test(offerHex) ? offerHex : null,
    name,
    description,
    url: link,
    previewUrl: text(o.preview_url, 1000).match(/^https?:\/\//i) ? text(o.preview_url, 1000) : null,
    image,
    category,
    subCategory: sub,
    payoutType: o.is_cpi === true ? "cpi" : multi ? "cpe" : "cpa",
    payoutAmount,
    conversionEvents,
    countries,
    devices,
  }
}

/** Never show the API key in an error. */
const redact = (s: string, key: string) => (key ? s.split(key).join("••••") : s)

async function fetchPage(s: TrafficIconSettings, path: string, page: number): Promise<{ offers: Raw[]; next: number | null; total: number | null } | { error: string; status: number }> {
  const u = new URL(`${s.apiUrl}${path}`)
  u.searchParams.set("page", String(page))
  u.searchParams.set("limit", "500")
  let res: Response
  try {
    res = await fetch(u, { cache: "no-store", headers: { "API-Key": s.apiKey, Accept: "application/json" }, signal: AbortSignal.timeout(30_000) })
  } catch (e) {
    return { error: `Couldn't reach ${u.host}: ${e instanceof Error ? e.message : "network error"}`, status: 0 }
  }
  const body = await res.text()
  let data: Raw | null = null
  try {
    data = JSON.parse(body) as Raw
  } catch {
    /* handled below */
  }
  if (res.status === 401 || res.status === 403) {
    return { error: `${TRAFFICICON_NAME} refused the API key (${res.status}). Copy the affiliate API key from your Traffic Icon profile.`, status: res.status }
  }
  if (!res.ok) {
    const msg = data && typeof data.error === "string" ? data.error : body.slice(0, 160).replace(/\s+/g, " ")
    return { error: `${u.host} answered ${res.status}${msg ? `: ${redact(msg, s.apiKey)}` : ""}`, status: res.status }
  }
  if (!data) return { error: `${u.host} didn't send JSON. Is the API URL right? It looks like https://api-….affise.com`, status: res.status }
  if (data.status !== undefined && Number(data.status) !== 1 && !Array.isArray(data.offers)) {
    const msg = typeof data.error === "string" ? data.error : typeof data.message === "string" ? data.message : JSON.stringify(data).slice(0, 160)
    return { error: `${TRAFFICICON_NAME}: ${redact(msg, s.apiKey)}`, status: res.status }
  }
  const offers = Array.isArray(data.offers) ? (data.offers as Raw[]) : []
  const pg = (data.pagination ?? {}) as Raw
  const next = Number(pg.next_page)
  return { offers, next: Number.isFinite(next) && next > page ? next : null, total: Number.isFinite(Number(pg.total_count)) ? Number(pg.total_count) : null }
}

/** Every live offer, page by page. */
export async function fetchTrafficIconFeed(s: TrafficIconSettings): Promise<{ offers: TrafficIconOffer[]; raw: number; skipped: number; reasons: Record<string, number>; endpoint: string }> {
  if (!s.apiUrl || !s.apiKey) throw new Error(`${TRAFFICICON_NAME} isn't connected yet`)
  const wanted = s.countries === "all" ? null : new Set(s.countries.split(","))
  let lastError = `${TRAFFICICON_NAME} didn't answer`
  for (const path of ["/3.0/partner/live-offers", "/3.0/partner/offers"]) {
    const merged = new Map<string, TrafficIconOffer>()
    const reasons: Record<string, number> = {}
    let raw = 0
    let skipped = 0
    let page = 1
    let failed: { error: string; status: number } | null = null
    for (let i = 0; i < 60; i++) {
      const r = await fetchPage(s, path, page)
      if ("error" in r) {
        failed = r
        break
      }
      raw += r.offers.length
      for (const item of r.offers) {
        const off = normalizeTrafficIconOffer(item, s.apiUrl)
        if ("skip" in off) {
          skipped++
          reasons[off.skip] = (reasons[off.skip] ?? 0) + 1
          continue
        }
        if (wanted && off.countries.length && !off.countries.some((c) => wanted.has(c))) {
          skipped++
          reasons["not in your countries"] = (reasons["not in your countries"] ?? 0) + 1
          continue
        }
        merged.set(off.externalId, off)
      }
      if (!r.next || !r.offers.length) break
      page = r.next
    }
    if (!failed) return { offers: [...merged.values()], raw, skipped, reasons, endpoint: `${new URL(s.apiUrl).host}${path}` }
    lastError = failed.error
    // A wrong key fails the same on both lists: stop there.
    if (failed.status === 401 || failed.status === 403) break
  }
  throw new Error(lastError)
}

// ------------------------------------------------------------------ sync --

/** Pull the live offers and update OfferZoro's Traffic Icon offers. */
export async function syncTrafficIconOffers(): Promise<{ total: number; created: number; updated: number; ended: number; skipped: number }> {
  const s = await getTrafficIconSettings()
  if (!s) throw new Error(`${TRAFFICICON_NAME} isn't connected yet`)
  try {
    const feed = await fetchTrafficIconFeed(s)
    if (!feed.offers.length) {
      throw new Error(feed.raw ? `${TRAFFICICON_NAME} sent ${feed.raw} offers, but none could be used (${Object.entries(feed.reasons).map(([k, v]) => `${v} ${k}`).join(", ")})` : `${TRAFFICICON_NAME} sent no live offers for your account yet`)
    }
    await ensureMoneyPrecision()

    const existing = ((await db.execute(sql`select "id", "externalId", "status" from "offer" where "externalSource" = ${TRAFFICICON}`)) as { rows: Raw[] }).rows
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
        select v."externalId", ${TRAFFICICON}, ${SYSTEM_USER_ID}, v."name", v."description", v."url", v."previewUrl", v."image", v."category",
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
    // API offers no longer live leave the walls (kept as drafts, with their
    // stats). Offers an admin added by hand are left alone.
    const live = feed.offers.map((o) => o.externalId)
    const ended = ((await db.execute(sql`
      update "offer" set "status" = 'draft', "updatedAt" = now()
      where "externalSource" = ${TRAFFICICON} and "userId" = ${SYSTEM_USER_ID} and "status" = 'active' and not ("externalId" = any(${sql.param(live)}::text[]))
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

// -------------------------------------------------------------- postback --

/** The postback URL to add in Traffic Icon (Profile → Postbacks, global). */
export function trafficIconPostbackUrl(site: string, token: string): string {
  return (
    `${site}/api/networks/trafficicon/postback?token=${encodeURIComponent(token)}` +
    "&click_id={sub1}&offer_id={offerid}&goal={goal}&sum={sum}&currency={currency}&status={status}&txid={transactionid}&ip={ip}&geo={geo}"
  )
}
