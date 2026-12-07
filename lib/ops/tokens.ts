import { createHash, randomBytes } from "node:crypto"

export function newToken(): string {
  return randomBytes(24).toString("base64url")
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex")
}

/** A 6-digit code and its hash (for codes we email ourselves). */
export function newCode(): { code: string; hash: string } {
  const code = String(100000 + (randomBytes(4).readUInt32BE(0) % 900000))
  return { code, hash: hashToken(`code:${code}`) }
}

export function hashCode(code: string): string {
  return hashToken(`code:${code.trim()}`)
}
