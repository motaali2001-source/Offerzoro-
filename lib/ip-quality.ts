import { isIP } from "node:net"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"

/**
 * IP quality lookups for fraud review.
 *
 * Provider: IPQualityScore when IPQS_API_KEY is set, otherwise ipapi.is
 * (works without a key for up to 1,000 lookups a day; set IPAPI_IS_KEY for
 * more). Results are cached per IP in the "ip_intel" table for 7 days, so the
 * same IP is only sent to the provider once a week.
 */

export interface IpIntel {
  ip: string
  provider: string
  checkedAt: string
  ok: boolean
  error?: string
  flags: {
    vpn: boolean | null
    proxy: boolean | null
    tor: boolean | null
    hosting: boolean | null
    abuser: boolean | null
    mobile: boolean | null
    crawler: boolean | null
  }
  /** Provider risk, 0 (clean) to 100 (worst), when the provider gives one. */
  providerRisk: number | null
  /** The provider's own words for that risk, e.g. "Elevated" or "Fraud score 82". */
  riskLabel: string | null
  isp: string | null
  org: string | null
  asn: string | null
  connectionType: string | null
  country: string | null
  countryCode: string | null
  region: string | null
  city: string | null
  timezone: string | null
}

const CACHE_DAYS = 7

let tableReady: Promise<void> | null = null
function ensureTable() {
  if (!tableReady) {
    tableReady = db
      .execute(
        sql`create table if not exists "ip_intel" (
          "ip" text primary key,
          "provider" text not null,
          "data" jsonb not null,
          "risk" integer,
          "checked_at" timestamptz not null default now()
        )`,
      )
      .then(() => undefined)
      .catch((error) => {
        tableReady = null
        throw error
      })
  }
  return tableReady
}

/** Private, loopback, link-local and other addresses that can't be looked up. */
export function isPublicIp(ip: string): boolean {
  const v = isIP(ip)
  if (v === 4) {
    const [a, b] = ip.split(".").map(Number)
    if (a === 10 || a === 127 || a === 0 || a >= 224) return false
    if (a === 169 && b === 254) return false
    if (a === 172 && b >= 16 && b <= 31) return false
    if (a === 192 && b === 168) return false
    if (a === 100 && b >= 64 && b <= 127) return false // carrier-grade NAT
    return true
  }
  if (v === 6) {
    const lower = ip.toLowerCase()
    if (lower === "::1" || lower === "::") return false
    if (lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80")) return false
    return true
  }
  return false
}

/** Pull the first usable address out of values like "1.2.3.4, 10.0.0.1" or "1.2.3.4:5678". */
export function cleanIp(raw: string | null | undefined): string | null {
  if (!raw) return null
  for (const part of raw.split(",")) {
    let candidate = part.trim()
    if (!candidate) continue
    if (candidate.startsWith("[") && candidate.includes("]")) candidate = candidate.slice(1, candidate.indexOf("]"))
    else if (isIP(candidate) === 0 && /^\d+\.\d+\.\d+\.\d+:\d+$/.test(candidate)) candidate = candidate.split(":")[0]
    if (candidate.startsWith("::ffff:") && isIP(candidate.slice(7)) === 4) candidate = candidate.slice(7)
    if (isIP(candidate)) return candidate
  }
  return null
}

const bool = (v: unknown): boolean | null => (typeof v === "boolean" ? v : null)
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null)

function emptyIntel(ip: string, provider: string, error?: string): IpIntel {
  return {
    ip,
    provider,
    checkedAt: new Date().toISOString(),
    ok: false,
    error,
    flags: { vpn: null, proxy: null, tor: null, hosting: null, abuser: null, mobile: null, crawler: null },
    providerRisk: null,
    riskLabel: null,
    isp: null,
    org: null,
    asn: null,
    connectionType: null,
    country: null,
    countryCode: null,
    region: null,
    city: null,
    timezone: null,
  }
}

async function lookupIpqs(ip: string, key: string): Promise<IpIntel> {
  const url = `https://ipqualityscore.com/api/json/ip/${encodeURIComponent(key)}/${encodeURIComponent(ip)}?strictness=1&allow_public_access_points=true`
  const res = await fetch(url, { signal: AbortSignal.timeout(5000), cache: "no-store" })
  const j = (await res.json()) as Record<string, unknown>
  if (!res.ok || j.success === false) return emptyIntel(ip, "ipqualityscore", str(j.message) || `HTTP ${res.status}`)
  const fraud = typeof j.fraud_score === "number" ? j.fraud_score : null
  const intel = emptyIntel(ip, "ipqualityscore")
  intel.ok = true
  intel.flags = {
    vpn: bool(j.vpn) || bool(j.active_vpn) || false,
    proxy: bool(j.proxy),
    tor: bool(j.tor) || bool(j.active_tor) || false,
    hosting: typeof j.connection_type === "string" ? /data ?center/i.test(j.connection_type) : null,
    abuser: bool(j.recent_abuse),
    mobile: bool(j.mobile),
    crawler: bool(j.is_crawler) || bool(j.bot_status) || false,
  }
  intel.providerRisk = fraud
  intel.riskLabel = fraud !== null ? `Fraud score ${fraud}` : null
  intel.isp = str(j.ISP)
  intel.org = str(j.organization)
  intel.asn = j.ASN ? `AS${j.ASN}` : null
  intel.connectionType = str(j.connection_type)
  intel.countryCode = str(j.country_code)
  intel.country = intel.countryCode
  intel.region = str(j.region)
  intel.city = str(j.city)
  intel.timezone = str(j.timezone)
  return intel
}

/**
 * ipapi.is reports abuser scores like "0.014 (Elevated)". The label is the
 * provider's own judgement, so map it onto the same 0-100 scale IPQS uses.
 */
const ABUSE_LEVELS: [RegExp, number, string][] = [
  [/very high/i, 90, "Very high"],
  [/high/i, 78, "High"],
  [/elevated/i, 45, "Elevated"],
  [/very low/i, 2, "Very low"],
  [/low/i, 10, "Low"],
]
function parseAbuserScore(v: unknown): { risk: number; label: string } | null {
  if (typeof v !== "string") return null
  for (const [re, risk, label] of ABUSE_LEVELS) if (re.test(v)) return { risk, label }
  return null
}

async function lookupIpapiIs(ip: string, key?: string): Promise<IpIntel> {
  const params = new URLSearchParams({ q: ip })
  if (key) params.set("key", key)
  const res = await fetch(`https://api.ipapi.is/?${params}`, { signal: AbortSignal.timeout(5000), cache: "no-store" })
  const j = (await res.json()) as Record<string, unknown>
  if (!res.ok || typeof j.error === "string") return emptyIntel(ip, "ipapi.is", str(j.error) || `HTTP ${res.status}`)
  const company = (j.company || {}) as Record<string, unknown>
  const asn = (j.asn || {}) as Record<string, unknown>
  const loc = (j.location || {}) as Record<string, unknown>
  const datacenter = (j.datacenter || {}) as Record<string, unknown>
  const vpn = (j.vpn || {}) as Record<string, unknown>
  const intel = emptyIntel(ip, "ipapi.is")
  intel.ok = true
  intel.flags = {
    vpn: bool(j.is_vpn),
    proxy: bool(j.is_proxy),
    tor: bool(j.is_tor),
    hosting: bool(j.is_datacenter),
    abuser: bool(j.is_abuser),
    mobile: bool(j.is_mobile),
    crawler: bool(j.is_crawler),
  }
  const abuse = [parseAbuserScore(company.abuser_score), parseAbuserScore(asn.abuser_score)].filter(
    (n): n is { risk: number; label: string } => n !== null,
  )
  const worst = abuse.sort((x, y) => y.risk - x.risk)[0]
  intel.providerRisk = worst ? worst.risk : null
  intel.riskLabel = worst ? `${worst.label} abuse on this network` : null
  intel.org = str(company.name) || str(asn.org)
  intel.isp = str(datacenter.datacenter) || str(vpn.service) || str(asn.org) || str(company.name)
  intel.asn = asn.asn ? `AS${asn.asn}` : null
  intel.connectionType = str(company.type) || str(asn.type)
  intel.country = str(loc.country)
  intel.countryCode = str(loc.country_code)
  intel.region = str(loc.state)
  intel.city = str(loc.city)
  intel.timezone = str(loc.timezone)
  return intel
}

async function readCache(ip: string): Promise<IpIntel | null> {
  await ensureTable()
  const result = await db.execute(
    sql`select "data" from "ip_intel" where "ip" = ${ip} and "checked_at" > now() - (${CACHE_DAYS} || ' days')::interval limit 1`,
  )
  const row = (result as unknown as { rows: { data: IpIntel }[] }).rows?.[0]
  return row?.data ?? null
}

async function writeCache(intel: IpIntel) {
  await ensureTable()
  await db.execute(sql`
    insert into "ip_intel" ("ip", "provider", "data", "risk", "checked_at")
    values (${intel.ip}, ${intel.provider}, ${JSON.stringify(intel)}::jsonb, ${intel.providerRisk}, now())
    on conflict ("ip") do update set "provider" = excluded."provider", "data" = excluded."data", "risk" = excluded."risk", "checked_at" = now()
  `)
}

/** Look up one IP, using the 7-day cache unless `refresh` is set. */
export async function getIpIntel(rawIp: string | null | undefined, opts: { refresh?: boolean } = {}): Promise<IpIntel | null> {
  const ip = cleanIp(rawIp)
  if (!ip) return null
  if (!isPublicIp(ip)) return emptyIntel(ip, "none", "Private or local address, so it can't be checked")

  if (!opts.refresh) {
    try {
      const cached = await readCache(ip)
      if (cached) return cached
    } catch (error) {
      console.error("[ip-quality] cache read failed:", error)
    }
  }

  let intel: IpIntel
  try {
    const ipqs = process.env.IPQS_API_KEY
    intel = ipqs ? await lookupIpqs(ip, ipqs) : await lookupIpapiIs(ip, process.env.IPAPI_IS_KEY || undefined)
  } catch (error) {
    const msg = error instanceof Error && error.name === "TimeoutError" ? "The IP check timed out" : "The IP check service couldn't be reached"
    return emptyIntel(ip, process.env.IPQS_API_KEY ? "ipqualityscore" : "ipapi.is", msg)
  }

  if (intel.ok) {
    try {
      await writeCache(intel)
    } catch (error) {
      console.error("[ip-quality] cache write failed:", error)
    }
  }
  return intel
}

/** Cached results only (no outside calls), for showing quality dots in lists. */
export async function getCachedIpRisks(ips: string[]): Promise<Record<string, IpIntel>> {
  const list = Array.from(new Set(ips.map((i) => cleanIp(i)).filter((i): i is string => !!i))).slice(0, 500)
  if (list.length === 0) return {}
  try {
    await ensureTable()
    const result = await db.execute(
      sql`select "ip", "data" from "ip_intel" where "ip" in (${sql.join(list.map((ip) => sql`${ip}`), sql`, `)}) and "checked_at" > now() - (${CACHE_DAYS} || ' days')::interval`,
    )
    const rows = (result as unknown as { rows: { ip: string; data: IpIntel }[] }).rows ?? []
    return Object.fromEntries(rows.map((r) => [r.ip, r.data]))
  } catch (error) {
    console.error("[ip-quality] cached lookup failed:", error)
    return {}
  }
}
