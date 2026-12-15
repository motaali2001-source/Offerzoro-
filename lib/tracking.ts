// One set of rules for the IDs that travel with a click:
//   - our click ID (the key that ties a network postback back to a click),
//   - the publisher's own click ID (echoed back to their tracker),
//   - the publisher's sub IDs 1-5 (echoed back in their postback),
//   - the affiliate's public ID.
// Both tracking-link clicks and offerwall clicks use these helpers, so the
// outbound offer URL is always built the same way.

import { customAlphabet } from "nanoid"

// Lowercase letters and digits only. Some networks drop "-" or "_" or change
// the case of pass-through values, which used to break matching.
const CLICK_ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz"
const makeId = customAlphabet(CLICK_ALPHABET, 20)

/** A new click ID for a tracking-link click (20 chars, a-z 0-9). */
export function newClickId(): string {
  return makeId()
}

/** A new click ID for an offerwall click ("ow" + 20 chars, a-z 0-9). */
export function newOfferwallClickId(): string {
  return `ow${makeId()}`
}

/** Could this value be a click ID we issued (new or legacy format)? */
export function looksLikeClickId(value: string): boolean {
  return /^[A-Za-z0-9_-]{10,64}$/.test(value)
}

export type PublisherSubs = [string | null, string | null, string | null, string | null, string | null]

const clean = (v: string | null | undefined): string | null => {
  if (v === null || v === undefined) return null
  const t = v.trim()
  if (!t || isPlaceholderValue(t)) return null
  return t.slice(0, 255)
}

/**
 * The publisher's sub IDs from their tracking link.
 *
 * Current links use sub1..sub5 (aliases s1..s5, aff_sub..aff_sub5).
 * Older links built by the previous link builder put the publisher's
 * values in sub2..sub6 because sub1 was reserved. A link with no sub1 but
 * with sub2..sub6 is read the old way, so those links keep working.
 */
export function readPublisherSubs(sp: URLSearchParams): PublisherSubs {
  const pick = (...keys: string[]) => {
    for (const k of keys) {
      const v = clean(sp.get(k))
      if (v) return v
    }
    return null
  }
  const hasNew = ["sub1", "s1", "aff_sub", "aff_sub1", "subid", "subid1"].some((k) => clean(sp.get(k)))
  const hasLegacy = !hasNew && ["sub2", "sub3", "sub4", "sub5", "sub6"].some((k) => clean(sp.get(k)))
  if (hasLegacy) {
    return [pick("sub2"), pick("sub3"), pick("sub4"), pick("sub5"), pick("sub6")]
  }
  return [
    pick("sub1", "s1", "aff_sub", "aff_sub1", "subid", "subid1"),
    pick("sub2", "s2", "aff_sub2", "subid2"),
    pick("sub3", "s3", "aff_sub3", "subid3"),
    pick("sub4", "s4", "aff_sub4", "subid4"),
    pick("sub5", "s5", "aff_sub5", "subid5"),
  ]
}

/** The publisher's own click ID from their tracking link. */
export function readPublisherClickId(sp: URLSearchParams): string | null {
  for (const k of ["click_id", "clickid", "cid", "p_click_id", "publisher_click_id"]) {
    const v = clean(sp.get(k))
    if (v) return v
  }
  return null
}

/**
 * A value that is a template slot, not data: [YOUR_USER_ID], {subid},
 * {{click_id}}, %5BUSER_ID%5D, ${uid}, %uid%, YOUR_USER_ID, __SUBID__ ...
 */
export function isPlaceholderValue(raw: string): boolean {
  let v = raw
  try {
    v = decodeURIComponent(raw)
  } catch {
    /* keep raw */
  }
  v = v.trim()
  if (!v) return false
  if (/^[\[{<].*[\]}>]$/.test(v)) return true
  if (/^\$\{.*\}$/.test(v) || /^%[\w.-]+%$/.test(v) || /^#[\w.-]+#$/.test(v)) return true
  if (/^__?[A-Za-z0-9_]+__?$/.test(v) && /__/.test(v)) return true
  return /^your[_-]?(user|aff|sub|pub|click)?[_-]?id$/i.test(v)
}

// Query keys networks commonly echo back in their postback. When an offer
// link already carries one of these EMPTY or as a template slot, it is the
// network's pass-through slot, so we fill it with our click ID.
const ECHO_KEYS = new Set([
  "subid", "sub_id", "subid1", "sid", "s1", "aff_sub", "aff_sub1", "aff_click_id", "clickid", "click_id",
  "cid", "tid", "user_id", "userid", "uid", "p1", "ref", "ref_id", "external_id", "partner_click_id",
])

// Sources whose links have their own sub-ID parameter name (none today:
// AdBreak echoes sub1).
const SOURCE_ECHO_PARAM: Record<string, string> = {}

/**
 * Traffic Icon (Affise) and offers added by hand use one fixed sub layout,
 * the same one the missing-postback upload reads from their reports:
 *   sub1        OfferZoro click ID
 *   sub2        offerwall user (empty for tracking-link clicks)
 *   sub3-sub7   the publisher's own sub IDs 1-5
 * A fixed value the admin put in the offer link for sub3-sub8 is kept.
 */
export function usesFixedSubLayout(source: string | null | undefined): boolean {
  const s = (source || "").trim().toLowerCase()
  return s === "" || s === "trafficicon" || s === "manual" || s === "internal" || s === "direct"
}

export interface OutboundContext {
  clickId: string
  /** The publisher's sub IDs 1-5 (tracking links). Sent on as sub2..sub6 (sub3..sub7 for Traffic Icon and manual offers). */
  subs?: PublisherSubs
  /** Offerwall end user. Sent on as sub2 (AdBreak convention). */
  endUserId?: string | null
  /** offer.externalSource, e.g. "adbreak". */
  source?: string | null
}

/**
 * Build the URL the visitor is sent to for an offer.
 *
 * Our click ID goes in every place a network can echo it back:
 *   - every template slot in the link ({subid}, [YOUR_USER_ID], {click_id} ...),
 *   - empty pass-through slots (?subid=, ?aff_sub=),
 *   - click_id and sub1,
 *   - the network's own sub-ID parameter where we know it.
 * The network's own parameters (aff_id, offer_id, pub id ...) are never
 * touched or duplicated, so its own attribution keeps working.
 *
 * The publisher's sub IDs ride along as sub2..sub6 for the network's reports
 * (Traffic Icon and manual offers: see usesFixedSubLayout); we never depend
 * on them coming back, because they are stored on the click.
 */
export function buildOutboundUrl(offerUrl: string, ctx: OutboundContext): string {
  let url: URL
  try {
    url = new URL(offerUrl.trim())
  } catch {
    return offerUrl
  }

  // What the offer link itself says for sub2..sub8, before anything is filled.
  const fixedLayout = usesFixedSubLayout(ctx.source)
  const linkSubs = new Map<string, string>()
  if (fixedLayout) {
    for (const [key, value] of url.searchParams.entries()) {
      if (/^sub[2-8]$/i.test(key)) linkSubs.set(key.toLowerCase(), value)
    }
  }

  // Template slots in the path, e.g. https://net.com/c/123/{click_id}
  url.pathname = url.pathname.replace(/(%7B|%5B|\{|\[)[^/]*?(%7D|%5D|\}|\])/gi, encodeURIComponent(ctx.clickId))

  for (const [key, value] of Array.from(url.searchParams.entries())) {
    if (value && isPlaceholderValue(value)) url.searchParams.set(key, ctx.clickId)
    else if (!value && ECHO_KEYS.has(key.toLowerCase())) url.searchParams.set(key, ctx.clickId)
  }

  url.searchParams.set("click_id", ctx.clickId)
  url.searchParams.set("sub1", ctx.clickId)

  const sourceKey = (ctx.source || "").toLowerCase()
  const extra = SOURCE_ECHO_PARAM[sourceKey]
  if (extra) url.searchParams.set(extra, ctx.clickId)

  if (fixedLayout) {
    // sub2 is only ever the offerwall user; sub3-sub7 the publisher's subs.
    // A slot the link left empty or as a template is not given our click ID.
    for (let i = 2; i <= 8; i++) {
      const key = `sub${i}`
      for (const k of Array.from(url.searchParams.keys())) if (k.toLowerCase() === key && k !== key) url.searchParams.delete(k)
      const own = linkSubs.get(key)
      const fixed = own !== undefined && own.trim() !== "" && !isPlaceholderValue(own) ? own : null
      const ours = i === 2 ? ctx.endUserId || null : i <= 7 ? ctx.subs?.[i - 3] || null : null
      const value = i === 2 ? ours ?? fixed : fixed ?? ours
      if (value) url.searchParams.set(key, value)
      else url.searchParams.delete(key)
    }
    return url.toString()
  }

  if (ctx.endUserId) url.searchParams.set("sub2", ctx.endUserId)
  ctx.subs?.forEach((v, i) => {
    if (v) url.searchParams.set(`sub${i + 2}`, v)
  })

  return url.toString()
}

/** Device, browser and OS from a user agent. */
export function parseUserAgent(ua: string | null | undefined): { device: string; browser: string; os: string } {
  const s = ua || ""
  const device = /ipad|tablet/i.test(s) ? "tablet" : /mobile|android|iphone|ipod/i.test(s) ? "mobile" : s ? "desktop" : "unknown"
  let browser = "unknown"
  if (/edg\//i.test(s)) browser = "Edge"
  else if (/opr\/|opera/i.test(s)) browser = "Opera"
  else if (/samsungbrowser/i.test(s)) browser = "Samsung Internet"
  else if (/firefox|fxios/i.test(s)) browser = "Firefox"
  else if (/chrome|crios/i.test(s)) browser = "Chrome"
  else if (/safari/i.test(s)) browser = "Safari"
  let os = "unknown"
  if (/android/i.test(s)) os = "Android"
  else if (/iphone|ipad|ipod|ios/i.test(s)) os = "iOS"
  else if (/windows/i.test(s)) os = "Windows"
  else if (/mac os|macintosh/i.test(s)) os = "macOS"
  else if (/cros/i.test(s)) os = "ChromeOS"
  else if (/linux/i.test(s)) os = "Linux"
  return { device, browser, os }
}

/** The visitor's IP from proxy headers. */
export function requestIp(headers: Headers): string | null {
  const fwd = headers.get("x-forwarded-for")
  const ip = (fwd ? fwd.split(",")[0] : headers.get("x-real-ip") || "").trim()
  return ip || null
}
