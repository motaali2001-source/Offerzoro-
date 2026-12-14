import { lookup } from "dns/promises"
import { isIP } from "net"

// Postback URLs are typed in by publishers and admins, and OfferZoro's server
// calls them. They must point at the public internet: never at this server,
// a private network or a cloud metadata address (169.254.169.254 and friends).
// Checked when a URL is saved and again on every call, redirects included,
// because a name can be re-pointed after it was saved.

const BLOCKED_NAMES = [/^localhost$/i, /\.localhost$/i, /\.local$/i, /\.internal$/i, /^metadata\./i]

function ipv4Private(ip: string): boolean {
  const [a, b, c] = ip.split(".").map(Number)
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
    (a === 169 && b === 254) || // link-local, cloud metadata
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) || // IETF and documentation ranges
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224 // multicast and reserved
  )
}

function ipPrivate(ip: string): boolean {
  const v = isIP(ip)
  if (v === 4) return ipv4Private(ip)
  if (v === 6) {
    const x = ip.toLowerCase()
    if (x === "::" || x === "::1") return true
    if (x.startsWith("fc") || x.startsWith("fd") || x.startsWith("fe8") || x.startsWith("fe9") || x.startsWith("fea") || x.startsWith("feb")) return true
    const mapped = x.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
    if (mapped) return ipv4Private(mapped[1])
    return false
  }
  return true
}

/** host:port pairs allowed anyway (local testing only), from POSTBACK_ALLOW_HOSTS. */
function allowedForTesting(u: URL): boolean {
  const list = (process.env.POSTBACK_ALLOW_HOSTS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)
  return list.includes(u.host.toLowerCase())
}

const cache = new Map<string, { ok: boolean; at: number }>()

/** Null when the URL may be called, otherwise the reason (in plain words). */
export async function postbackUrlProblem(raw: string): Promise<string | null> {
  let u: URL
  try {
    u = new URL(raw.trim())
  } catch {
    return "That isn't a valid web address. It must start with http:// or https://"
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return "The URL must start with http:// or https://"
  if (allowedForTesting(u)) return null
  const host = u.hostname.replace(/^\[|\]$/g, "")
  if (!host || BLOCKED_NAMES.some((r) => r.test(host))) return "Postbacks must go to a public address, not a local or internal one"
  if (isIP(host)) return ipPrivate(host) ? "Postbacks must go to a public address, not a private or internal IP" : null

  const hit = cache.get(host)
  if (hit && Date.now() - hit.at < 60_000) return hit.ok ? null : "Postbacks must go to a public address, not a private or internal one"
  try {
    const addrs = await lookup(host, { all: true })
    const ok = addrs.length > 0 && addrs.every((a) => !ipPrivate(a.address))
    cache.set(host, { ok, at: Date.now() })
    return ok ? null : "Postbacks must go to a public address, not a private or internal one"
  } catch {
    // Unknown names are allowed to be saved (DNS may not exist yet); calls fail on their own.
    return null
  }
}

/**
 * GET a postback URL, following up to 5 redirects, checking every hop.
 * Throws when a hop isn't allowed.
 */
export async function guardedFetch(url: string, init: RequestInit & { redirect?: never }): Promise<Response> {
  let current = url
  for (let hop = 0; hop <= 5; hop++) {
    const problem = await postbackUrlProblem(current)
    if (problem) throw new Error(`Blocked: ${problem}`)
    const res = await fetch(current, { ...init, redirect: "manual" })
    const loc = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null
    if (!loc) return res
    current = new URL(loc, current).toString()
  }
  throw new Error("Too many redirects")
}
