import { guardedFetch } from '@/lib/postback/url-guard'
export { PUBLISHER_MACROS } from '@/lib/postback/macros'

// Macros a publisher can put in their postback URL, e.g.
//   https://tracker.com/postback?cid={click_id}&payout={payout}&s1={sub1}
//
// {click_id} is the publisher's OWN click ID when they passed one on their
// tracking link (?click_id=...), which is what their tracker needs to match
// the conversion. If they didn't pass one, it is our click ID.
// {offerzoro_click_id} is always our click ID.
// {sub1}..{sub5} are the sub IDs they put on their tracking link.
export type PostbackMacros = Record<string, string | number>


type ConversionLike = {
  id: number
  clickId: string
  publisherClickId?: string | null
  payout?: string | null
  revenue?: string | null
  publisherEarned?: string | null
  userReward?: string | null
  externalOfferId?: string | null
  offerId: number
  offerName?: string | null
  transactionId?: string | null
  status: string
  currency?: string | null
  country?: string | null
  ipAddress?: string | null
  externalUserId?: string | null
  sub1?: string | null
  sub2?: string | null
  sub3?: string | null
  sub4?: string | null
  sub5?: string | null
  createdAt?: Date | null
}

/** Every macro value for one conversion. Used for real, test and preview postbacks. */
export function publisherMacros(
  c: ConversionLike,
  aff: { id: number; visibleAffId: string | null } | null | undefined,
  offerName?: string | null,
): PostbackMacros {
  const theirClick = c.publisherClickId || c.clickId
  const payout = c.payout ?? "0"
  const subs = [c.sub1, c.sub2, c.sub3, c.sub4, c.sub5].map((v) => v ?? "")
  return {
    click_id: theirClick,
    clickid: theirClick,
    id_click: theirClick,
    cid: theirClick,
    publisher_click_id: c.publisherClickId ?? "",
    p_click_id: c.publisherClickId ?? "",
    sub_click_id: c.publisherClickId ?? "",
    offerzoro_click_id: c.clickId,
    payout,
    amount: payout,
    price: payout,
    // The publisher's revenue IS their payout. OfferZoro's gross (what the
    // network paid) never leaves OfferZoro.
    revenue: payout,
    publisher_earned: c.publisherEarned ?? payout,
    user_reward: c.userReward ?? payout,
    offer_id: c.externalOfferId || c.offerId,
    offer_name: c.offerName || offerName || "",
    txn_id: c.transactionId ?? "",
    transaction_id: c.transactionId ?? "",
    status: c.status,
    currency: c.currency ?? "USD",
    conversion_id: c.id,
    aff_id: aff?.visibleAffId ?? aff?.id ?? "",
    country: c.country ?? "",
    ip: c.ipAddress ?? "",
    user_id: c.externalUserId ?? "",
    sub1: subs[0],
    sub2: subs[1],
    sub3: subs[2],
    sub4: subs[3],
    sub5: subs[4],
    aff_sub: subs[0],
    aff_sub2: subs[1],
    aff_sub3: subs[2],
    aff_sub4: subs[3],
    aff_sub5: subs[4],
    timestamp: Math.floor((c.createdAt ? c.createdAt.getTime() : Date.now()) / 1000),
    // Set by the sender with the publisher's secret key (lib/postback/signing.ts).
    signature: "",
  }
}

// Keys sent when the publisher's URL has no macros and no query string.
const DEFAULT_PAYLOAD_KEYS = [
  "click_id", "offerzoro_click_id", "payout", "amount", "transaction_id", "offer_id", "offer_name", "status",
  "currency", "conversion_id", "aff_id", "country", "sub1", "sub2", "sub3", "sub4", "sub5",
]

/** Replace {macro} and [macro] tokens (any case) in the publisher's URL. */
export function buildPostbackUrl(template: string, macros: PostbackMacros): string {
  let url = template.trim()
  // Longest keys first so {sub1} never eats part of a longer token.
  const keys = Object.keys(macros).sort((a, b) => b.length - a.length)
  for (const key of keys) {
    const v = macros[key]
    url = url.replace(new RegExp(`[{\\[]${key}[}\\]]`, "gi"), encodeURIComponent(v === undefined || v === null ? "" : String(v)))
  }

  // An endpoint with no macros still gets the full conversion, so webhook
  // testers and simple endpoints never receive an empty request.
  const remainingTokens = /[{\[][^}\]]+[}\]]/.test(url)
  if (!remainingTokens && !url.includes("?")) {
    url += "?" + new URLSearchParams(DEFAULT_PAYLOAD_KEYS.map((k) => [k, String(macros[k] ?? "")])).toString()
  }
  return url
}

export interface DeliverResult {
  status: 'sent' | 'failed' | 'skipped'
  url: string | null
  response: string
}

// Real publisher postbacks are queued and retried: lib/postback/outbound.ts.

// GET the resolved URL with a 10s timeout. Never throws.
async function sendPostback(url: string): Promise<DeliverResult> {
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 10_000)
    const res = await guardedFetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: { 'User-Agent': 'OfferZoro-Postback/1.0' },
    })
    clearTimeout(timeout)
    return { status: res.ok ? 'sent' : 'failed', url, response: `HTTP ${res.status}` }
  } catch (err) {
    return { status: 'failed', url, response: err instanceof Error ? err.message : 'Request failed' }
  }
}

/**
 * Send a clearly-labelled sample postback to a publisher's URL WITHOUT saving
 * anything. (The old test saved a fake approved $1.00 conversion every time
 * it ran, which inflated conversion counts and revenue on every dashboard.)
 */
export async function sendTestPublisherPostback(
  aff: { id: number; visibleAffId: string | null; postbackUrl: string | null },
): Promise<DeliverResult> {
  const template = aff.postbackUrl?.trim()
  if (!template) return { status: 'skipped', url: null, response: 'No publisher postback URL' }

  const stamp = Date.now()
  const macros = publisherMacros(
      {
        id: 0,
        clickId: `test${stamp}`,
        publisherClickId: "your_click_id",
        // Same format as real postbacks: 4 decimals.
        payout: "1.0000",
        revenue: "1.0000",
        externalOfferId: "test-offer",
        offerId: 0,
        offerName: "Postback test",
        transactionId: `test_txn_${stamp}`,
        status: "test",
        currency: "USD",
        country: "US",
        externalUserId: "test_user",
        sub1: "test_sub1",
        sub2: "test_sub2",
        sub3: "test_sub3",
        sub4: "test_sub4",
        sub5: "test_sub5",
      },
      aff,
    )
  const { getPublisherSecret, postbackSignature } = await import("@/lib/postback/signing")
  macros.signature = postbackSignature(String(macros.user_id), String(macros.payout), String(macros.transaction_id), await getPublisherSecret(aff.id))
  const url = buildPostbackUrl(template, macros)
  return sendPostback(url)
}
