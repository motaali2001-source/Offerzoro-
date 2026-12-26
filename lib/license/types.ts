// The shape of an Offerlio license. The seller signs this payload with their
// private key; the product verifies it with the embedded public key.

export interface LicensePayload {
  /** Format version, for forward compatibility. */
  v: 1
  /** Unique license id (also used to revoke, if online checks are enabled). */
  id: string
  /** Who it was sold to (shown in the admin panel). */
  buyer: string
  /**
   * Domains allowed to run this install. Empty or ["*"] means any domain
   * (handy for a buyer who hasn't picked a domain yet). Otherwise the install
   * host must match one of these (exact host, or its "www." form).
   */
  domains: string[]
  /** A label you choose, e.g. "starter" | "pro" | "unlimited". */
  plan: string
  /** Issued-at, unix seconds. */
  iat: number
  /** Optional expiry, unix seconds. Omitted = perpetual. */
  exp?: number
  /** Optional feature flags you can gate on, e.g. { offerwall: true }. */
  features?: Record<string, boolean | number | string>
}

export interface LicenseCheck {
  valid: boolean
  /** Present when valid, or when the signature is good but a rule failed. */
  license?: LicensePayload
  /** A short machine-readable reason when invalid. */
  reason?:
    | "missing"
    | "malformed"
    | "bad-signature"
    | "expired"
    | "domain-mismatch"
    | "unknown"
  /** A human-readable message safe to show in the admin panel. */
  message?: string
}
