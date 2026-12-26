import type { LicensePayload } from "./types"

// A license key looks like:  OFLO-<base64url(payload)>.<base64url(signature)>
// The payload is readable (base64url JSON) so support can inspect it; the
// signature is what makes it unforgeable.

export const KEY_PREFIX = "OFLO-"

const b64url = {
  encode(buf: Buffer): string {
    return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
  },
  decode(str: string): Buffer {
    const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4))
    return Buffer.from(str.replace(/-/g, "+").replace(/_/g, "/") + pad, "base64")
  },
}

/** The exact bytes that get signed/verified (canonical JSON of the payload). */
export function payloadBytes(payload: LicensePayload): Buffer {
  return Buffer.from(JSON.stringify(payload), "utf8")
}

export function encodeKey(payload: LicensePayload, signature: Buffer): string {
  return `${KEY_PREFIX}${b64url.encode(payloadBytes(payload))}.${b64url.encode(signature)}`
}

export interface DecodedKey {
  payload: LicensePayload
  signature: Buffer
  payloadBuf: Buffer
}

/** Parses a key string into its parts. Returns null if it isn't shaped like a key. */
export function decodeKey(key: string): DecodedKey | null {
  const trimmed = key.trim()
  if (!trimmed.startsWith(KEY_PREFIX)) return null
  const body = trimmed.slice(KEY_PREFIX.length)
  const dot = body.indexOf(".")
  if (dot < 1) return null
  try {
    const payloadBuf = b64url.decode(body.slice(0, dot))
    const signature = b64url.decode(body.slice(dot + 1))
    const payload = JSON.parse(payloadBuf.toString("utf8")) as LicensePayload
    if (!payload || payload.v !== 1 || typeof payload.id !== "string") return null
    if (!Array.isArray(payload.domains)) return null
    return { payload, signature, payloadBuf }
  } catch {
    return null
  }
}
