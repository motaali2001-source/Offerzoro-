import crypto from "crypto"
import fs from "fs"
import path from "path"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { encodeKey, payloadBytes } from "./format"
import { verifyLicenseKey } from "./verify"
import type { LicensePayload } from "./types"

/**
 * The "license authority": the seller's own instance. It holds the PRIVATE key,
 * keeps a registry of every key it issued, and answers activation check-ins so a
 * key can be used exactly once. Customer instances never run as an authority —
 * they only call /api/activate on the seller's instance.
 *
 * This instance is an authority when it can see the private key, via the
 * LICENSE_PRIVATE_KEY env var (base64 pkcs8) or the seller-secret file in dev.
 */

export function isAuthority(): boolean {
  // Explicit off switch — lets you run a build as a customer even if the private
  // key happens to be reachable (e.g. in development).
  if (process.env.LICENSE_AUTHORITY === "0") return false
  return getPrivateKeyB64() !== null
}

function getPrivateKeyB64(): string | null {
  const env = (process.env.LICENSE_PRIVATE_KEY || "").trim()
  if (env) return env
  try {
    const file = path.join(process.cwd(), ".offerlio-seller-secret", "private-key.b64")
    const v = fs.readFileSync(file, "utf8").trim()
    return v || null
  } catch {
    return null
  }
}

/** Thrown when the key value is present but can't be parsed — carries buyer-safe guidance. */
export class BadPrivateKeyError extends Error {}

function privateKey(): crypto.KeyObject {
  const raw = getPrivateKeyB64()
  if (!raw) throw new Error("Not a license authority: no private key available.")
  // Be forgiving about how the value was pasted: strip surrounding quotes and whitespace.
  const cleaned = raw.replace(/^\s*['"]?|['"]?\s*$/g, "")
  // PEM form (has BEGIN/END markers)?
  if (cleaned.includes("BEGIN")) {
    try {
      return crypto.createPrivateKey({ key: cleaned, format: "pem" })
    } catch {
      /* fall through to the base64 path */
    }
  }
  // base64-encoded DER (pkcs8). Drop any spaces or line breaks inside it.
  const b64 = cleaned.replace(/\s+/g, "")
  try {
    return crypto.createPrivateKey({ key: Buffer.from(b64, "base64"), format: "der", type: "pkcs8" })
  } catch {
    throw new BadPrivateKeyError(
      "LICENSE_PRIVATE_KEY is set but isn't a valid signing key. Re-copy the whole key from your key file into Vercel — one line, no quotes, no extra spaces or characters — then redeploy.",
    )
  }
}

// ---- registry table -----------------------------------------------------------

let ready: Promise<void> | null = null
function ensureRegistry(): Promise<void> {
  if (!ready) {
    ready = db
      .execute(sql`
        create table if not exists "license_registry" (
          "id" text primary key,
          "buyer" text not null,
          "domains" text[] not null default '{}',
          "plan" text not null default 'standard',
          "expires_at" timestamptz,
          "key" text not null,
          "status" text not null default 'active',
          "created_at" timestamptz not null default now(),
          "activated_at" timestamptz,
          "activated_domain" text,
          "activated_fingerprint" text,
          "last_seen_at" timestamptz
        );
      `)
      .then(() => undefined)
      .catch((e) => {
        ready = null
        throw e
      })
  }
  return ready
}

export interface LicenseRecord {
  id: string
  buyer: string
  domains: string[]
  plan: string
  expiresAt: string | null
  key: string
  status: "active" | "revoked"
  createdAt: string
  activatedAt: string | null
  activatedDomain: string | null
  lastSeenAt: string | null
}

function rowToRecord(r: Record<string, unknown>): LicenseRecord {
  return {
    id: String(r.id),
    buyer: String(r.buyer ?? ""),
    domains: (r.domains as string[]) ?? [],
    plan: String(r.plan ?? "standard"),
    expiresAt: r.expires_at ? new Date(r.expires_at as string).toISOString() : null,
    key: String(r.key ?? ""),
    status: (r.status as "active" | "revoked") ?? "active",
    createdAt: new Date(r.created_at as string).toISOString(),
    activatedAt: r.activated_at ? new Date(r.activated_at as string).toISOString() : null,
    activatedDomain: (r.activated_domain as string | null) ?? null,
    lastSeenAt: r.last_seen_at ? new Date(r.last_seen_at as string).toISOString() : null,
  }
}

// ---- issuing ------------------------------------------------------------------

export interface CreateLicenseInput {
  buyer: string
  domains?: string[] // empty / ["*"] = any domain
  plan?: string
  expiresAt?: string | null // ISO date or null
}

export async function createLicense(input: CreateLicenseInput): Promise<LicenseRecord> {
  await ensureRegistry()
  const domains = input.domains && input.domains.length ? input.domains : ["*"]
  const exp = input.expiresAt ? Math.floor(new Date(input.expiresAt).getTime() / 1000) : undefined
  const payload: LicensePayload = {
    v: 1,
    id: "lic_" + crypto.randomBytes(8).toString("hex"),
    buyer: input.buyer.trim(),
    domains,
    plan: (input.plan || "standard").trim(),
    iat: Math.floor(Date.now() / 1000),
    ...(exp ? { exp } : {}),
  }
  const signature = crypto.sign(null, payloadBytes(payload), privateKey())
  const key = encodeKey(payload, signature)
  const domainsSql = domains.length
    ? sql`ARRAY[${sql.join(domains.map((d) => sql`${d}`), sql`, `)}]::text[]`
    : sql`'{}'::text[]`
  await db.execute(sql`
    insert into "license_registry" ("id","buyer","domains","plan","expires_at","key","status")
    values (${payload.id}, ${payload.buyer}, ${domainsSql}, ${payload.plan},
      ${exp ? new Date(exp * 1000).toISOString() : null}, ${key}, 'active')
  `)
  const got = await getLicense(payload.id)
  return got!
}

export async function listLicenses(): Promise<LicenseRecord[]> {
  await ensureRegistry()
  const res = await db.execute(sql`select * from "license_registry" order by "created_at" desc limit 500`)
  return (res.rows as Array<Record<string, unknown>>).map(rowToRecord)
}

export async function getLicense(id: string): Promise<LicenseRecord | null> {
  await ensureRegistry()
  const res = await db.execute(sql`select * from "license_registry" where "id" = ${id} limit 1`)
  const row = res.rows[0] as Record<string, unknown> | undefined
  return row ? rowToRecord(row) : null
}

export async function setStatus(id: string, status: "active" | "revoked"): Promise<void> {
  await ensureRegistry()
  await db.execute(sql`update "license_registry" set "status" = ${status} where "id" = ${id}`)
}

/** Clears the activation so the key can be used on a new install again. */
export async function resetActivation(id: string): Promise<void> {
  await ensureRegistry()
  await db.execute(sql`
    update "license_registry"
    set "activated_at" = null, "activated_domain" = null, "activated_fingerprint" = null
    where "id" = ${id}
  `)
}

export async function deleteLicense(id: string): Promise<void> {
  await ensureRegistry()
  await db.execute(sql`delete from "license_registry" where "id" = ${id}`)
}

// ---- activation (the single-use check-in) -------------------------------------

export type ActivationOutcome =
  | { ok: true; status: "activated" | "already-yours" }
  | { ok: false; reason: "bad-key" | "unknown-id" | "revoked" | "expired" | "already-used"; message: string }

/**
 * Claim a key for one install. First valid claim wins and is bound to that
 * install's fingerprint; the same fingerprint may re-claim (idempotent), a
 * different one is refused as already used.
 */
export async function activate(key: string, domain: string, fingerprint: string): Promise<ActivationOutcome> {
  await ensureRegistry()

  // The signature must be ours (and not expired) before we touch the registry.
  const check = verifyLicenseKey(key)
  if (!check.valid || !check.license) {
    if (check.reason === "expired") return { ok: false, reason: "expired", message: "This license has expired." }
    return { ok: false, reason: "bad-key", message: "This license key is not valid." }
  }
  const id = check.license.id
  const fp = fingerprint.trim() || "unknown"
  const dom = domain.trim().toLowerCase()

  const existing = await getLicense(id)
  if (!existing) return { ok: false, reason: "unknown-id", message: "This license is not recognised." }
  if (existing.status === "revoked") return { ok: false, reason: "revoked", message: "This license has been revoked." }
  if (existing.expiresAt && Date.now() > Date.parse(existing.expiresAt)) {
    return { ok: false, reason: "expired", message: "This license has expired." }
  }

  // First claim: bind it. Done as a conditional UPDATE so two installs racing
  // can't both win — only the row still unactivated gets bound.
  const claim = await db.execute(sql`
    update "license_registry"
    set "activated_at" = now(), "activated_domain" = ${dom}, "activated_fingerprint" = ${fp}, "last_seen_at" = now()
    where "id" = ${id} and "activated_fingerprint" is null
    returning "id"
  `)
  if (claim.rows.length > 0) return { ok: true, status: "activated" }

  // Already activated — fine only if it's the same install coming back.
  const again = await db.execute(sql`
    update "license_registry" set "last_seen_at" = now()
    where "id" = ${id} and "activated_fingerprint" = ${fp}
    returning "id"
  `)
  if (again.rows.length > 0) return { ok: true, status: "already-yours" }

  return { ok: false, reason: "already-used", message: "This license key has already been used on another installation." }
}
