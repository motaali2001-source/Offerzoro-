// Safe to import from client components (no database code here).
// One list per postback type: the dashboards, the admin and /docs all show
// these, and the senders fill every one of them, so nothing is documented
// that isn't sent.

export interface MacroDoc {
  token: string
  desc: string
}

/** Conversion postback for tracking links (Publisher → Postbacks). */
export const PUBLISHER_MACROS: MacroDoc[] = [
  { token: "{click_id}", desc: "Your click ID from the link (?click_id=), or ours if you sent none" },
  { token: "{offerzoro_click_id}", desc: "OfferZoro's click ID" },
  { token: "{sub1}", desc: "Sub ID 1 from your link" },
  { token: "{sub2}", desc: "Sub ID 2 from your link" },
  { token: "{sub3}", desc: "Sub ID 3 from your link" },
  { token: "{sub4}", desc: "Sub ID 4 from your link" },
  { token: "{sub5}", desc: "Sub ID 5 from your link" },
  { token: "{payout}", desc: "Your payout in USD, e.g. 1.2500 (also {amount})" },
  { token: "{offer_id}", desc: "Offer ID" },
  { token: "{offer_name}", desc: "Offer name" },
  { token: "{transaction_id}", desc: "Network transaction ID (also {txn_id})" },
  { token: "{conversion_id}", desc: "OfferZoro conversion ID: unique per conversion, use it to avoid double credit" },
  { token: "{status}", desc: "approved" },
  { token: "{aff_id}", desc: "Your publisher ID" },
  { token: "{user_id}", desc: "Offerwall user ID (offerwall conversions only)" },
  { token: "{user_reward}", desc: "Reward given to the offerwall user, in your currency (offerwall conversions only)" },
  { token: "{country}", desc: "Visitor country (2 letters)" },
  { token: "{ip}", desc: "Visitor IP address" },
  { token: "{currency}", desc: "USD" },
  { token: "{timestamp}", desc: "Unix time of the conversion" },
  { token: "{signature}", desc: "HMAC-SHA256 of user_id + payout + transaction_id with your secret key (user_id is empty for tracking links)" },
]

/** Reward postback for offerwalls (Offerwall → Postback URL). */
export const REWARD_MACROS: MacroDoc[] = [
  { token: "{user_id}", desc: "Your user's ID, from the offerwall URL" },
  { token: "{user_reward}", desc: "Reward to credit, in your currency (points, coins…), never dollars (also {points})" },
  { token: "{currency}", desc: "Your currency name, e.g. Coins" },
  { token: "{payout}", desc: "Your earning for this conversion in USD, e.g. 1.2500" },
  { token: "{status}", desc: "confirmed: credit the user · rejected: take the reward back" },
  { token: "{transaction_id}", desc: "Unique per conversion and step: use it to avoid double credit (also {txn_id})" },
  { token: "{conversion_id}", desc: "OfferZoro conversion ID" },
  { token: "{click_id}", desc: "OfferZoro click ID" },
  { token: "{offer_id}", desc: "Offer ID" },
  { token: "{offer_name}", desc: "Offer name (with the step for multi-step offers)" },
  { token: "{event_id}", desc: "Step ID for multi-step offers (empty otherwise)" },
  { token: "{event_name}", desc: "Step name for multi-step offers (empty otherwise)" },
  { token: "{sub1}", desc: "Sub ID 1 from the offerwall URL (also {subid})" },
  { token: "{sub2}", desc: "Sub ID 2 from the offerwall URL" },
  { token: "{sub3}", desc: "Sub ID 3 from the offerwall URL" },
  { token: "{sub4}", desc: "Sub ID 4 from the offerwall URL" },
  { token: "{sub5}", desc: "Sub ID 5 from the offerwall URL" },
  { token: "{country}", desc: "User country (2 letters)" },
  { token: "{ip}", desc: "User IP address" },
  { token: "{timestamp}", desc: "Unix time of the conversion" },
  { token: "{signature}", desc: "HMAC-SHA256 of user_id + payout + transaction_id with your secret key" },
]

/**
 * Whether an app at this address can tell "credit this reward" from "take it
 * back". Without {status} both calls look the same, and the app would credit
 * the user a second time, so the second one isn't sent there.
 */
export const canTakeBack = (address: string | null | undefined): boolean => /[{\[]status[}\]]/i.test(address ?? "")
