// Fires the server-to-server reward postback to the PAGE OWNER's (publisher's)
// offerwall endpoint when an end user completes an offer. The publisher puts
// this URL on their offerwall config; we call it so they can credit the user
// the equivalent reward points in their own system.
//
// Supported macros (both {macro} and [macro] styles, case-insensitive):
//   {click_id} {offer_id} {offer_name} {user_id} {user_reward} {points}
//   {currency} {payout} {status} {txn_id} {transaction_id} {sub1} {sub2} {sub3}

export interface OfferwallPostbackMacros {
  click_id: string
  offer_id: string | number
  offer_name: string
  user_id: string // the publisher's end-user id (externalUserId)
  user_reward: string | number // reward points granted to the end user
  points: string | number // alias of user_reward
  currency: string // reward unit name (e.g. "Points", "Coins")
  payout: string | number // publisher NET payout in dollars
  status: string
  txn_id: string
  transaction_id: string
  sub1: string
  sub2: string
  sub3: string
}

// Replace {macro} and [macro] tokens with URL-encoded values.
export function buildOfferwallPostbackUrl(
  template: string,
  macros: Partial<OfferwallPostbackMacros>,
): string {
  let url = template.trim()
  for (const [key, value] of Object.entries(macros)) {
    const v = value === undefined || value === null ? '' : String(value)
    url = url.replace(new RegExp(`[{\\[]${key}[}\\]]`, 'gi'), encodeURIComponent(v))
  }
  return url
}

export interface DeliverOfferwallResult {
  status: 'sent' | 'failed' | 'skipped'
  url: string | null
  response: string
}

// Fire the outbound postback. Never throws — always returns a result so the
// conversion flow is never broken by a publisher's unreachable endpoint.
export async function deliverOfferwallPostback(
  template: string | null | undefined,
  macros: Partial<OfferwallPostbackMacros>,
): Promise<DeliverOfferwallResult> {
  const tpl = template?.trim()
  if (!tpl) {
    return { status: 'skipped', url: null, response: 'No offerwall postback URL configured' }
  }

  const url = buildOfferwallPostbackUrl(tpl, macros)

  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 10_000)
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': 'OfferZoro-Offerwall-Postback/1.0' },
    })
    clearTimeout(timeout)
    return { status: res.ok ? 'sent' : 'failed', url, response: `HTTP ${res.status}` }
  } catch (err) {
    const response = err instanceof Error ? err.message : 'Request failed'
    return { status: 'failed', url, response }
  }
}
