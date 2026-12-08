/**
 * The postback URL to paste into Torox. Torox fills in the {macros}; if it
 * appends its own parameters instead, those are read too.
 */
/** Every parameter Torox sends (Torox docs → Postback Notifications → Parameters List). */
export const TOROX_POSTBACK_PARAMS = [
  "id",
  "oid",
  "user_id",
  "amount",
  "currency_name",
  "payout",
  "o_name",
  "sig",
  "event",
  "package_id",
  "ip_address",
  "subid1",
  "subid2",
  "subid3",
  "click_ts",
  "conversion_ts",
] as const

/**
 * "Custom Parameter Postback" (Torox recommends it for API / stand-alone
 * offers, which is how OfferZoro uses Torox): every parameter as a {macro}.
 */
export function toroxPostbackUrl(site: string, token: string): string {
  return `${toroxMinimalPostbackUrl(site, token)}&${TOROX_POSTBACK_PARAMS.map((p) => `${p}={${p}}`).join("&")}`
}

/** "Minimal Parameter Postback": Torox appends its parameters to this URL itself. */
export function toroxMinimalPostbackUrl(site: string, token: string): string {
  return `${site}/api/networks/torox/postback?token=${encodeURIComponent(token)}`
}
