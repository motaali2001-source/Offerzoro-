import { sql } from "drizzle-orm"
import { unstable_cache } from "next/cache"
import { db } from "@/lib/db"
import { computeRisk, FAST_SECONDS, formatSeconds } from "@/lib/fraud-risk"
import { loadRiskInputs, riskInputFrom } from "@/lib/risk-inputs"

/**
 * Traffic quality as a publisher sees it: the same signals admins use in
 * Fraud & risk, turned into a 0–100 score with plain advice. Last 30 days.
 */

export type QualityGrade = "excellent" | "good" | "attention" | "risk" | "new"

export interface QualityIssue {
  key: string
  title: string
  detail: string
  tip: string
  severity: "medium" | "high"
}

export interface QualityReport {
  score: number
  grade: QualityGrade
  /** Too little traffic for a meaningful score yet. */
  early: boolean
  metrics: {
    clicks: number
    conversions: number
    approved: number
    reversed: number
    rejected: number
    approvalRate: number | null
    reversalRate: number | null
    cr: number | null
    networkCr: number
    uniqueIpShare: number | null
    fastShare: number | null
    medianSeconds: string
  }
  issues: QualityIssue[]
  /** Offers and sub IDs where reversals and rejections come from. */
  problemOffers: { name: string; reversed: number; rejected: number; total: number }[]
  problemSubs: { sub: string; reversed: number; rejected: number; total: number }[]
}

const TIPS: Record<string, { title: string; tip: string }> = {
  ip_spread: {
    title: "Many clicks come from the same few IPs",
    tip: "Each real person should click once. Don't test your links over and over from your own phone, and keep bots and click exchanges away from your links.",
  },
  top_ip: {
    title: "One IP makes a large share of your clicks",
    tip: "Check where that traffic comes from. A single IP clicking a lot looks like a bot or a test device to advertisers.",
  },
  speed: {
    title: "Conversions arrive seconds after the click",
    tip: "Installs and sign-ups take people minutes. Make sure users complete offers themselves; auto-filled or fake completions get reversed.",
  },
  cr: {
    title: "Your conversion rate is far above the network's",
    tip: "If your audience is genuinely this good, great: tell us about it in Support so we can mark your traffic as trusted.",
  },
  reversals: {
    title: "Advertisers reversed some of your conversions",
    tip: "Look at the offers and sub IDs below. Pause sources that keep getting reversed, and show users each offer's requirements before they start.",
  },
  rejections: {
    title: "Some conversions were rejected",
    tip: "Read each offer's requirements (country, device, new users only) and only send users who match them.",
  },
  burst: {
    title: "Clicks arrive in bursts",
    tip: "Spread promotions out over the day. Hundreds of clicks inside one hour look like bot traffic to advertisers.",
  },
}

const pct = (n: number | null) => (n === null ? null : Math.round(n * 1000) / 1000)

export function gradeFor(score: number, early: boolean): QualityGrade {
  if (early) return "new"
  if (score >= 85) return "excellent"
  if (score >= 70) return "good"
  if (score >= 50) return "attention"
  return "risk"
}

export async function qualityReport(affiliateId: number): Promise<QualityReport> {
  const since = new Date(Date.now() - 30 * 86400000)
  const [inputs, offers, subs] = await Promise.all([
    loadRiskInputs(affiliateId, 30),
    db.execute(sql`
      select coalesce(c."offerName", o."name", 'Offer') as name,
        count(*) filter (where c."status" = 'chargeback')::int as reversed,
        count(*) filter (where c."status" = 'rejected')::int as rejected,
        count(*)::int as total
      from "conversion" c left join "offer" o on o."id" = c."offerId"
      where c."affiliateId" = ${affiliateId} and c."createdAt" >= ${since} and coalesce(c."externalOfferId", '') <> 'publisher-postback-test'
      group by 1 having count(*) filter (where c."status" in ('chargeback', 'rejected')) > 0
      order by 2 desc, 3 desc limit 5
    `),
    db.execute(sql`
      select coalesce(nullif(c."sub1", ''), '(no sub ID)') as sub,
        count(*) filter (where c."status" = 'chargeback')::int as reversed,
        count(*) filter (where c."status" = 'rejected')::int as rejected,
        count(*)::int as total
      from "conversion" c
      where c."affiliateId" = ${affiliateId} and c."createdAt" >= ${since} and coalesce(c."externalOfferId", '') <> 'publisher-postback-test'
      group by 1 having count(*) filter (where c."status" in ('chargeback', 'rejected')) > 0
      order by 2 desc, 3 desc limit 5
    `),
  ])
  const { input } = riskInputFrom(inputs, affiliateId)
  const risk = computeRisk(input)
  const early = input.clicks < 30 && input.conversions < 5
  const score = Math.max(0, 100 - risk.score)
  const settled = input.approved + input.reversed + input.rejected
  const rows = (r: unknown) => ((r as { rows?: Record<string, unknown>[] }).rows ?? [])

  return {
    score,
    grade: gradeFor(score, early),
    early,
    metrics: {
      clicks: input.clicks,
      conversions: input.conversions,
      approved: input.approved,
      reversed: input.reversed,
      rejected: input.rejected,
      approvalRate: settled > 0 ? pct(input.approved / settled) : null,
      reversalRate: input.approved + input.reversed > 0 ? pct(input.reversed / (input.approved + input.reversed)) : null,
      cr: input.clicks > 0 ? pct(input.conversions / input.clicks) : null,
      networkCr: pct(input.networkCr) ?? 0,
      uniqueIpShare: input.clicks > 0 ? pct(input.uniqueIps / input.clicks) : null,
      fastShare: input.timedConversions > 0 ? pct(input.fastConversions / input.timedConversions) : null,
      medianSeconds: formatSeconds(input.medianSeconds),
    },
    issues: risk.signals.map((s) => ({
      key: s.key,
      title: TIPS[s.key]?.title ?? s.label,
      detail: s.detail.replace(/AdBreak/g, "The network"),
      tip: TIPS[s.key]?.tip ?? "",
      severity: s.severity === "high" ? "high" : "medium",
    })),
    problemOffers: rows(offers).map((r) => ({ name: String(r.name), reversed: Number(r.reversed), rejected: Number(r.rejected), total: Number(r.total) })),
    problemSubs: rows(subs).map((r) => ({ sub: String(r.sub), reversed: Number(r.reversed), rejected: Number(r.rejected), total: Number(r.total) })),
  }
}

export const FAST_CONVERSION_SECONDS = FAST_SECONDS

/**
 * The same report, reused for up to 5 minutes. It covers 30 days and changes
 * slowly, and it is the heaviest part of the panel home (two queries over a
 * month of clicks), so the home page shows this one. The Traffic quality page
 * itself always works it out fresh.
 */
export function cachedQualityReport(affiliateId: number): Promise<QualityReport> {
  return unstable_cache(() => qualityReport(affiliateId), ["publisher-quality-report", String(affiliateId)], {
    revalidate: 300,
    tags: [`publisher-quality-${affiliateId}`],
  })()
}
