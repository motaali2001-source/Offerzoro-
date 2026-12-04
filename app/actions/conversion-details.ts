'use server'

import { and, eq, ne, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { affiliate, click, conversion, offer, offerwall, offerwallClick } from '@/lib/db/schema'
import { isAdmin } from '@/lib/auth-utils'
import { cleanIp, getCachedIpRisks, getIpIntel, type IpIntel } from '@/lib/ip-quality'
import { intelVerdict, type TrafficSignals } from '@/lib/ip-assessment'

async function requireAdmin() {
  if (!(await isAdmin())) throw new Error('Unauthorized')
}

const iso = (d: Date | string | null | undefined) => (d ? new Date(d).toISOString() : null)
const num = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

export interface ConversionDetails {
  conversion: {
    id: number
    status: string
    clickId: string
    publisherClickId: string | null
    transactionId: string | null
    revenue: number
    payout: number
    publisherEarned: number | null
    userReward: number | null
    currency: string
    country: string | null
    ipAddress: string | null
    offerName: string | null
    externalOfferId: string | null
    externalUserId: string | null
    subs: (string | null)[]
    postbackStatus: string | null
    postbackUrl: string | null
    postbackResponse: string | null
    postbackSentAt: string | null
    rawPostback: string | null
    createdAt: string
    updatedAt: string
  }
  offer: {
    id: number
    name: string
    image: string | null
    category: string | null
    payoutType: string | null
    source: string | null
    countries: string[] | null
  } | null
  publisher: {
    id: number
    visibleAffId: string | null
    name: string
    email: string
    company: string | null
    website: string | null
    status: string
    country: string | null
    createdAt: string | null
    totalConversions: number
  } | null
  click: {
    source: 'link' | 'offerwall'
    createdAt: string | null
    ipAddress: string | null
    userAgent: string | null
    country: string | null
    city: string | null
    device: string | null
    browser: string | null
    os: string | null
    referrer: string | null
    subs: (string | null)[]
    wallName: string | null
  } | null
  signals: TrafficSignals
}

/** Everything about one conversion, for the admin details popup. */
export async function getConversionDetails(id: number): Promise<ConversionDetails | { error: string }> {
  await requireAdmin()
  const [row] = await db
    .select({ c: conversion, o: offer, a: affiliate })
    .from(conversion)
    .leftJoin(offer, eq(conversion.offerId, offer.id))
    .leftJoin(affiliate, eq(conversion.affiliateId, affiliate.id))
    .where(eq(conversion.id, id))
    .limit(1)
  if (!row) return { error: 'Conversion not found' }
  const c = row.c

  // The click that led to this conversion: a tracking-link click or an offerwall click.
  let clk: ConversionDetails['click'] = null
  const [linkClick] = await db.select().from(click).where(eq(click.clickId, c.clickId)).limit(1)
  if (linkClick) {
    clk = {
      source: 'link',
      createdAt: iso(linkClick.createdAt),
      ipAddress: linkClick.ipAddress,
      userAgent: linkClick.userAgent,
      country: linkClick.country,
      city: linkClick.city,
      device: linkClick.device,
      browser: linkClick.browser,
      os: linkClick.os,
      referrer: linkClick.referrer,
      subs: [linkClick.subId1, linkClick.subId2, linkClick.subId3, linkClick.subId4, linkClick.subId5],
      wallName: null,
    }
  } else {
    const [ow] = await db
      .select({ k: offerwallClick, wallName: offerwall.name })
      .from(offerwallClick)
      .leftJoin(offerwall, eq(offerwallClick.offerwallId, offerwall.id))
      .where(eq(offerwallClick.clickId, c.clickId))
      .limit(1)
    if (ow) {
      clk = {
        source: 'offerwall',
        createdAt: iso(ow.k.createdAt),
        ipAddress: ow.k.ipAddress,
        userAgent: ow.k.userAgent,
        country: ow.k.country,
        city: ow.k.city,
        device: ow.k.device,
        browser: ow.k.browser,
        os: ow.k.os,
        referrer: ow.k.referrer,
        subs: [ow.k.subId1, ow.k.subId2, ow.k.subId3, ow.k.subId4, ow.k.subId5],
        wallName: ow.wallName,
      }
    }
  }

  const ip = cleanIp(c.ipAddress) || cleanIp(clk?.ipAddress)

  // Traffic signals from our own data.
  let sameIp24h = 0
  let sameIp7d = 0
  let ipPublishers = 0
  let ipUsers = 0
  let clicksFromIp24h = 0
  if (ip) {
    const [conv] = await db
      .select({
        d1: sql<number>`count(*) filter (where ${conversion.createdAt} > now() - interval '1 day')`,
        d7: sql<number>`count(*) filter (where ${conversion.createdAt} > now() - interval '7 days')`,
        pubs: sql<number>`count(distinct ${conversion.affiliateId}) filter (where ${conversion.affiliateId} > 0)`,
        users: sql<number>`count(distinct ${conversion.externalUserId}) filter (where ${conversion.externalUserId} is not null and ${conversion.createdAt} > now() - interval '30 days')`,
      })
      .from(conversion)
      .where(eq(conversion.ipAddress, ip))
    sameIp24h = num(conv?.d1)
    sameIp7d = num(conv?.d7)
    ipPublishers = num(conv?.pubs)
    ipUsers = num(conv?.users)
    const [lc] = await db
      .select({ n: sql<number>`count(*)` })
      .from(click)
      .where(and(eq(click.ipAddress, ip), sql`${click.createdAt} > now() - interval '1 day'`))
    const [oc] = await db
      .select({ n: sql<number>`count(*)` })
      .from(offerwallClick)
      .where(and(eq(offerwallClick.ipAddress, ip), sql`${offerwallClick.createdAt} > now() - interval '1 day'`))
    clicksFromIp24h = num(lc?.n) + num(oc?.n)
  }

  let repeatUserOnOffer = 0
  if (c.externalUserId) {
    const [r] = await db
      .select({ n: sql<number>`count(*)` })
      .from(conversion)
      .where(and(eq(conversion.offerId, c.offerId), eq(conversion.externalUserId, c.externalUserId), ne(conversion.id, c.id), ne(conversion.status, 'rejected')))
    repeatUserOnOffer = num(r?.n)
  }

  const clickTime = clk?.createdAt ? new Date(clk.createdAt).getTime() : null
  const ctitSeconds = clickTime ? Math.max(0, (new Date(c.createdAt).getTime() - clickTime) / 1000) : null

  const o = row.o
  const a = row.a
  return {
    conversion: {
      id: c.id,
      status: c.status,
      clickId: c.clickId,
      publisherClickId: c.publisherClickId,
      transactionId: c.transactionId,
      revenue: num(c.revenue),
      payout: num(c.payout),
      publisherEarned: c.publisherEarned !== null ? num(c.publisherEarned) : null,
      userReward: c.userReward !== null ? num(c.userReward) : null,
      currency: c.currency,
      country: c.country,
      ipAddress: c.ipAddress,
      offerName: c.offerName,
      externalOfferId: c.externalOfferId,
      externalUserId: c.externalUserId,
      subs: [c.sub1, c.sub2, c.sub3, c.sub4, c.sub5],
      postbackStatus: c.postbackStatus,
      postbackUrl: c.postbackUrl,
      postbackResponse: c.postbackResponse,
      postbackSentAt: iso(c.postbackSentAt),
      rawPostback: c.rawPostback,
      createdAt: iso(c.createdAt)!,
      updatedAt: iso(c.updatedAt)!,
    },
    offer: o
      ? {
          id: o.id,
          name: o.name,
          image: o.image,
          category: o.category,
          payoutType: o.payoutType,
          source: o.externalSource,
          countries: o.countries,
        }
      : null,
    publisher: a
      ? {
          id: a.id,
          visibleAffId: a.visibleAffId ? String(a.visibleAffId) : null,
          name: a.name,
          email: a.email,
          company: a.company,
          website: a.website,
          status: a.status,
          country: a.country,
          createdAt: iso(a.createdAt),
          totalConversions: a.totalConversions || 0,
        }
      : null,
    click: clk,
    signals: {
      sameIp24h,
      sameIp7d,
      ipPublishers,
      ipUsers,
      clicksFromIp24h,
      repeatUserOnOffer,
      ctitSeconds,
      clickCountry: clk?.country ?? null,
      conversionCountry: c.country,
      offerCountries: o?.countries ?? null,
      clickIp: cleanIp(clk?.ipAddress),
      conversionIp: cleanIp(c.ipAddress),
    },
  }
}

/** IP quality for one conversion's IP (cached for 7 days; `refresh` forces a new check). */
export async function getConversionIpQuality(id: number, refresh = false): Promise<IpIntel | null> {
  await requireAdmin()
  const [row] = await db
    .select({ ip: conversion.ipAddress, clickId: conversion.clickId })
    .from(conversion)
    .where(eq(conversion.id, id))
    .limit(1)
  if (!row) return null
  let ip = cleanIp(row.ip)
  if (!ip) {
    const [k] = await db.select({ ip: click.ipAddress }).from(click).where(eq(click.clickId, row.clickId)).limit(1)
    const [w] = k ? [undefined] : await db.select({ ip: offerwallClick.ipAddress }).from(offerwallClick).where(eq(offerwallClick.clickId, row.clickId)).limit(1)
    ip = cleanIp(k?.ip) || cleanIp(w?.ip)
  }
  return getIpIntel(ip, { refresh })
}

export type IpVerdicts = Record<string, 'good' | 'review' | 'risky'>

/** Verdicts for IPs that were already checked (no outside lookups). */
export async function getIpVerdicts(ips: string[]): Promise<IpVerdicts> {
  await requireAdmin()
  const cached = await getCachedIpRisks(ips)
  const out: IpVerdicts = {}
  for (const [ip, intel] of Object.entries(cached)) {
    const v = intelVerdict(intel)
    if (v) out[ip] = v
  }
  return out
}

/**
 * Checks IPs that haven't been checked yet, a few at a time (at most 12 per
 * call to stay well inside the provider's daily limit), and returns verdicts.
 */
export async function captureIpQuality(ips: string[]): Promise<IpVerdicts> {
  await requireAdmin()
  const unique = Array.from(new Set(ips.map((i) => cleanIp(i)).filter((i): i is string => !!i)))
  const cached = await getCachedIpRisks(unique)
  const todo = unique.filter((ip) => !cached[ip]).slice(0, 12)
  const out: IpVerdicts = {}
  for (const [ip, intel] of Object.entries(cached)) {
    const v = intelVerdict(intel)
    if (v) out[ip] = v
  }
  for (let i = 0; i < todo.length; i += 3) {
    const batch = await Promise.all(todo.slice(i, i + 3).map((ip) => getIpIntel(ip).catch(() => null)))
    for (const intel of batch) {
      const v = intelVerdict(intel)
      if (intel && v) out[intel.ip] = v
    }
  }
  return out
}
