// The Christmas season on OfferZoro: the festive look on the public site,
// the publisher panel and the offerwall, and the Christmas boost publishers
// can switch on. It switches itself off after 6 January (India time).

/** Festive look and Christmas boost run until the end of this day (IST). */
export const FESTIVE_LAST_DAY = "2027-01-06"
/** The Christmas boost ends at midnight India time after the last day. */
export const FESTIVE_ENDS_AT = new Date("2027-01-07T00:00:00+05:30")

const START = new Date("2026-12-01T00:00:00+05:30")

export function isFestive(at: Date = new Date()): boolean {
  return at >= START && at < FESTIVE_ENDS_AT
}

/** Multipliers a publisher can pick for the Christmas boost on their wall. */
export const CHRISTMAS_BOOSTS = [1.25, 1.5, 2] as const
export const CHRISTMAS_BOOST_LABEL = "Christmas boost"
