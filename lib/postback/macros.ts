// Safe to import from client components (no database code here).

export const PUBLISHER_MACROS: { token: string; desc: string }[] = [
  { token: "{click_id}", desc: "Your click ID from the link (or ours if you sent none)" },
  { token: "{offerzoro_click_id}", desc: "OfferZoro's click ID" },
  { token: "{sub1}", desc: "Sub ID 1 from your link" },
  { token: "{sub2}", desc: "Sub ID 2 from your link" },
  { token: "{sub3}", desc: "Sub ID 3 from your link" },
  { token: "{sub4}", desc: "Sub ID 4 from your link" },
  { token: "{sub5}", desc: "Sub ID 5 from your link" },
  { token: "{payout}", desc: "Your payout in USD" },
  { token: "{offer_id}", desc: "Offer ID" },
  { token: "{offer_name}", desc: "Offer name" },
  { token: "{txn_id}", desc: "Transaction ID" },
  { token: "{status}", desc: "approved, pending or rejected" },
  { token: "{aff_id}", desc: "Your affiliate ID" },
  { token: "{country}", desc: "Visitor country" },
  { token: "{user_id}", desc: "Offerwall user ID" },
  { token: "{user_reward}", desc: "Reward given to the user" },
  { token: "{conversion_id}", desc: "OfferZoro conversion ID" },
  { token: "{timestamp}", desc: "Unix time of the conversion" },
]
