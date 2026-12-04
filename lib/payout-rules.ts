// ONE calculation for what a publisher earns on an offer or a milestone.
//
// The same function makes the number publishers see (offers list, offer
// details, each milestone, the offerwall's points) and the number they are
// paid (their balance, their postback {payout}, the reward postback's
// {payout} and {user_reward}). So what a publisher sees is what they get.

import { applyCut, getPublisherNetPayout, offerwallPointsForUser } from "@/lib/settings"

export type EventDef = { id?: string; action?: string; payout?: number }

export type OfferLike = {
  payoutAmount?: string | number | null
  publisherCutPercent?: string | number | null
  conversionEvents?: unknown
}

export interface PayoutContext {
  /** Platform default cut (Settings page), used when the offer has none. */
  defaultCut: number
  /** Extra cut set on an offerwall (Offerwalls → wall → Settings). */
  wallCut?: number | null
  /** A custom commission an admin gave this publisher for this offer. */
  customCommission?: string | number | null
}

const num = (v: unknown) => {
  const n = typeof v === "number" ? v : Number.parseFloat(String(v ?? ""))
  return Number.isFinite(n) ? n : 0
}

export const round4 = (n: number) => Math.round(n * 10000) / 10000

/** The offer's milestones (e.g. AdBreak "events"). */
export function offerEvents(o: OfferLike | null | undefined): EventDef[] {
  const ev = o?.conversionEvents
  return Array.isArray(ev) ? (ev as EventDef[]) : []
}

/** A milestone by the network's event ID, else by its name. */
export function findEvent(o: OfferLike | null | undefined, eventId?: string | null, eventName?: string | null): EventDef | null {
  const events = offerEvents(o)
  if (eventId) {
    const hit = events.find((e) => String(e.id ?? "") === eventId)
    if (hit) return hit
  }
  if (eventName) {
    const name = eventName.trim().toLowerCase()
    const hit = events.find((e) => (e.action ?? "").trim().toLowerCase() === name)
    if (hit) return hit
  }
  return null
}

function customAmount(v: PayoutContext["customCommission"]): number | null {
  if (v === null || v === undefined || v === "") return null
  const n = num(v)
  return n >= 0 ? n : null
}

/**
 * What the publisher earns for a listed gross amount on this offer (the whole
 * offer, or one milestone of it).
 *  - A custom commission for this publisher replaces the cut. It is for the
 *    whole offer, so each milestone gets its share of it.
 *  - Otherwise: the offer's own cut, else the default cut, then the wall's
 *    extra cut for offerwall traffic.
 */
export function publisherPayout(gross: number, o: OfferLike | null | undefined, ctx: PayoutContext): number {
  const custom = customAmount(ctx.customCommission)
  if (custom !== null) {
    const total = num(o?.payoutAmount)
    const share = total > 0 ? Math.min(1, Math.max(0, gross / total)) : 1
    return round4(custom * share)
  }
  const net = getPublisherNetPayout(gross, o?.publisherCutPercent ?? null, ctx.defaultCut)
  const wallCut = num(ctx.wallCut)
  return round4(wallCut > 0 ? applyCut(net, wallCut) : net)
}

/** End-user points for a publisher payout on a wall, boost included. */
export function wallPoints(net: number, wall: { userPayoutPercent?: string | number | null; pointsPerDollar: number }, multiplier = 1): number {
  const pct = wall.userPayoutPercent === null || wall.userPayoutPercent === undefined ? 100 : num(wall.userPayoutPercent)
  return Math.round(offerwallPointsForUser(net, pct, wall.pointsPerDollar) * multiplier)
}

/** Money as text with 4 decimals, the precision it is stored with. */
export const money4 = (n: number) => round4(n).toFixed(4)
