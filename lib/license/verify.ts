import crypto from "crypto"
import { LICENSE_PUBLIC_KEY_B64 } from "./public-key"
import { decodeKey, payloadBytes } from "./format"
import type { LicenseCheck, LicensePayload } from "./types"

// Verifies a license key offline, using only the embedded public key — no
// network call, so it works on any server the buyer installs on. (An optional
// online activation/revocation check can be layered on top; see the guide.)

let publicKeyObj: crypto.KeyObject | null = null
function publicKey(): crypto.KeyObject {
  if (!publicKeyObj) {
    publicKeyObj = crypto.createPublicKey({
      key: Buffer.from(LICENSE_PUBLIC_KEY_B64, "base64"),
      format: "der",
      type: "spki",
    })
  }
  return publicKeyObj
}

/** Normalises a host: lowercases, strips port and a leading "www.". */
export function normalizeHost(host: string | null | undefined): string {
  if (!host) return ""
  return host.trim().toLowerCase().replace(/:\d+$/, "").replace(/^www\./, "")
}

function domainAllowed(payload: LicensePayload, host: string): boolean {
  const allowed = payload.domains ?? []
  if (allowed.length === 0 || allowed.includes("*")) return true
  if (!host) return false
  const h = normalizeHost(host)
  return allowed.some((d) => normalizeHost(d) === h)
}

export interface VerifyOptions {
  /** The host this install runs on, for domain binding. Omit to skip the domain check. */
  host?: string | null
  /** Current time (unix seconds); defaults to now. Mainly for tests. */
  now?: number
}

/**
 * Checks a license key: signature first (unforgeable), then expiry, then the
 * domain binding. A good signature with a failed rule still returns the parsed
 * license, so the admin panel can explain exactly what's wrong.
 */
export function verifyLicenseKey(key: string | null | undefined, opts: VerifyOptions = {}): LicenseCheck {
  if (!key || !key.trim()) {
    return { valid: false, reason: "missing", message: "No license key was provided." }
  }
  const decoded = decodeKey(key)
  if (!decoded) {
    return { valid: false, reason: "malformed", message: "This license key isn't in the right format." }
  }

  let signatureOk = false
  try {
    signatureOk = crypto.verify(null, payloadBytes(decoded.payload), publicKey(), decoded.signature)
  } catch {
    signatureOk = false
  }
  if (!signatureOk) {
    return { valid: false, reason: "bad-signature", message: "This license key is not valid (signature check failed)." }
  }

  const now = opts.now ?? Math.floor(Date.now() / 1000)
  if (typeof decoded.payload.exp === "number" && now > decoded.payload.exp) {
    const on = new Date(decoded.payload.exp * 1000).toISOString().slice(0, 10)
    return { valid: false, license: decoded.payload, reason: "expired", message: `This license expired on ${on}.` }
  }

  if (opts.host !== undefined && !domainAllowed(decoded.payload, opts.host ?? "")) {
    return {
      valid: false,
      license: decoded.payload,
      reason: "domain-mismatch",
      message: `This license is not valid for ${normalizeHost(opts.host) || "this domain"}.`,
    }
  }

  return { valid: true, license: decoded.payload, message: "License valid." }
}
