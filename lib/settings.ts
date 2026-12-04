import { db } from '@/lib/db'
import { platformSettings } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'

// Returns the global payout cut percentage that the PLATFORM keeps (0-100).
// Example: 30 means the platform keeps 30% and the publisher earns 70%.
export async function getPayoutCutPercent(): Promise<number> {
  try {
    const [row] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1))
    if (!row) return 0
    return parseFloat(row.payoutCutPercent?.toString() || '0')
  } catch {
    return 0
  }
}

export async function setPayoutCutPercent(percent: number): Promise<void> {
  const clamped = Math.min(100, Math.max(0, percent))
  await db
    .insert(platformSettings)
    .values({ id: 1, payoutCutPercent: clamped.toString(), updatedAt: new Date() })
    .onConflictDoUpdate({
      target: platformSettings.id,
      set: { payoutCutPercent: clamped.toString(), updatedAt: new Date() },
    })
}

// ==================== PUBLISHER CUT (per-offer with default fallback) ========

// Default percentage the PLATFORM keeps, applied to any offer whose own
// publisherCutPercent is not set (NULL). Example: 10 => publisher earns 90%.
export async function getDefaultPublisherCutPercent(): Promise<number> {
  try {
    const [row] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1))
    if (!row) return 0
    return parseFloat(row.defaultPublisherCutPercent?.toString() || '0')
  } catch {
    return 0
  }
}

export async function setDefaultPublisherCutPercent(percent: number): Promise<void> {
  const clamped = Math.min(100, Math.max(0, percent))
  await db
    .insert(platformSettings)
    .values({ id: 1, defaultPublisherCutPercent: clamped.toString(), updatedAt: new Date() })
    .onConflictDoUpdate({
      target: platformSettings.id,
      set: { defaultPublisherCutPercent: clamped.toString(), updatedAt: new Date() },
    })
}

// Resolve which cut % applies to an offer: the offer's own cut when set,
// otherwise the platform-wide default. Pure function — pass the default in.
export function resolveOfferCutPercent(
  offerCutPercent: number | string | null | undefined,
  defaultCutPercent: number,
): number {
  if (offerCutPercent === null || offerCutPercent === undefined || offerCutPercent === '') {
    return defaultCutPercent
  }
  const n = typeof offerCutPercent === 'number' ? offerCutPercent : parseFloat(String(offerCutPercent))
  return Number.isFinite(n) ? n : defaultCutPercent
}

// Publisher NET payout for an offer conversion = gross * (1 - resolvedCut/100).
// This is the ONLY dollar figure a publisher ever sees or is credited.
export function getPublisherNetPayout(
  grossAmount: number,
  offerCutPercent: number | string | null | undefined,
  defaultCutPercent: number,
): number {
  const cut = resolveOfferCutPercent(offerCutPercent, defaultCutPercent)
  return applyCut(grossAmount, cut)
}

// Convert a publisher NET payout into the end-user reward points shown by the
// offerwall widget and sent on the outbound postback.
// points = round(net * (userPayoutPercent/100) * pointsPerDollar).
export function offerwallPointsForUser(
  netPayout: number,
  userPayoutPercent: number,
  pointsPerDollar: number,
): number {
  const net = Number.isFinite(netPayout) ? netPayout : 0
  const pct = Math.max(0, Math.min(100, Number.isFinite(userPayoutPercent) ? userPayoutPercent : 100))
  const rate = Number.isFinite(pointsPerDollar) ? pointsPerDollar : 0
  const points = Math.round(net * (pct / 100) * rate)
  return Number.isFinite(points) ? points : 0
}

// ==================== OFFERWALL GLOBAL DEFAULTS ====================

// Default reward rate applied to newly created offerwalls.
export async function getDefaultPointsPerDollar(): Promise<number> {
  try {
    const [row] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1))
    return row?.defaultPointsPerDollar ?? 100
  } catch {
    return 100
  }
}

export async function setDefaultPointsPerDollar(points: number): Promise<void> {
  const clamped = Math.max(1, Math.round(points))
  await db
    .insert(platformSettings)
    .values({ id: 1, defaultPointsPerDollar: clamped, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: platformSettings.id,
      set: { defaultPointsPerDollar: clamped, updatedAt: new Date() },
    })
}

export type OfferwallApprovalMode = 'manual' | 'auto'

// How offerwall conversions are processed when a postback arrives.
export async function getOfferwallApprovalMode(): Promise<OfferwallApprovalMode> {
  try {
    const [row] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1))
    return row?.offerwallApprovalMode === 'auto' ? 'auto' : 'manual'
  } catch {
    return 'manual'
  }
}

export async function setOfferwallApprovalMode(mode: OfferwallApprovalMode): Promise<void> {
  const normalized: OfferwallApprovalMode = mode === 'auto' ? 'auto' : 'manual'
  await db
    .insert(platformSettings)
    .values({ id: 1, offerwallApprovalMode: normalized, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: platformSettings.id,
      set: { offerwallApprovalMode: normalized, updatedAt: new Date() },
    })
}

// Safely parse a monetary value coming from an external postback. Returns a
// finite number, defaulting to `fallback` when the input is null, empty, an
// unfired macro like "[PAYOUT]", or otherwise not a number. This is what
// prevents NaN from ever reaching the database or affiliate balances.
export function safeAmount(value: unknown, fallback = 0): number {
  if (value === null || value === undefined) return fallback
  const n = typeof value === 'number' ? value : parseFloat(String(value))
  return Number.isFinite(n) ? n : fallback
}

// Apply the platform cut to a gross amount, returning the publisher's net amount.
// cutPercent is the percentage the platform keeps.
export function applyCut(gross: number, cutPercent: number): number {
  const safeGross = Number.isFinite(gross) ? gross : 0
  const safeCut = Number.isFinite(cutPercent) ? cutPercent : 0
  const net = safeGross * (1 - safeCut / 100)
  // 4 decimals: offerwall milestones often pay fractions of a cent.
  const rounded = Math.round(net * 10000) / 10000
  return Number.isFinite(rounded) ? rounded : 0
}

/**
 * Calculate the payout tier breakdown for a conversion.
 * - publisherEarned: what the publisher makes (gross - platform cut)
 * - userReward: what the end-user gets (publisherEarned × userPayoutPercent)
 */
export function calculatePayoutTiers(
  grossAmount: number,
  platformCutPercent: number,
  userPayoutPercent: number,
): { publisherEarned: number; userReward: number } {
  const publisherEarned = applyCut(grossAmount, platformCutPercent)
  const userPayoutPct = Math.max(0, Math.min(100, userPayoutPercent || 80))
  const userReward = Math.round((publisherEarned * userPayoutPct) / 100 * 100) / 100
  return {
    publisherEarned: Number.isFinite(publisherEarned) ? publisherEarned : 0,
    userReward: Number.isFinite(userReward) ? userReward : 0,
  }
}

// ==================== GLOBAL INBOUND POSTBACK TOKEN ====================
// A single secret token is embedded in the one global postback URL that we
// hand to every advertiser/network. We generate it lazily the first time it's
// requested so the URL is always available without manual setup.

function randomToken(): string {
  // 32 hex chars, URL-safe.
  return Array.from({ length: 32 }, () =>
    Math.floor(Math.random() * 16).toString(16),
  ).join('')
}

export async function getInboundPostbackToken(): Promise<string> {
  try {
    const [row] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1))
    if (row?.inboundPostbackToken) return row.inboundPostbackToken

    // Generate and persist a token on first use.
    const token = randomToken()
    await db
      .insert(platformSettings)
      .values({ id: 1, inboundPostbackToken: token, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: platformSettings.id,
        set: { inboundPostbackToken: token, updatedAt: new Date() },
      })
    return token
  } catch {
    return ''
  }
}

export async function regenerateInboundPostbackToken(): Promise<string> {
  const token = randomToken()
  await db
    .insert(platformSettings)
    .values({ id: 1, inboundPostbackToken: token, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: platformSettings.id,
      set: { inboundPostbackToken: token, updatedAt: new Date() },
    })
  return token
}
