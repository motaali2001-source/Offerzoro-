// Publisher fraud risk scoring engine (review-only).
//
// The score is a transparent, weighted sum of independent signals derived from
// existing tracking data. Nothing here blocks traffic or conversions — it only
// produces an explainable 0-100 risk score plus the reasons behind it, so an
// admin can review a publisher and make a manual decision.

export type RiskLevel = 'low' | 'medium' | 'high'

export interface RiskInput {
  totalClicks: number
  totalConversions: number
  approvedConversions: number
  rejectedConversions: number
  pendingConversions: number
  distinctIps: number
  distinctCountries: number
  // Largest share of conversions attributed to a single IP (0-1).
  topIpShare: number
  // Largest share of clicks in a single hour vs. total (0-1) — velocity spike.
  peakHourClickShare: number
  // Conversions whose click was seen < 20s before converting (0-1).
  fastConversionShare: number
  // Account age in days.
  accountAgeDays: number
  totalPayout: number
}

export interface RiskSignal {
  key: string
  label: string
  detail: string
  points: number // contribution to the score
  severity: RiskLevel
}

export interface RiskResult {
  score: number // 0-100
  level: RiskLevel
  signals: RiskSignal[]
}

// Score thresholds. Kept here so the dashboard and engine agree.
export const RISK_THRESHOLDS = { medium: 40, high: 70 } as const

export function levelForScore(score: number): RiskLevel {
  if (score >= RISK_THRESHOLDS.high) return 'high'
  if (score >= RISK_THRESHOLDS.medium) return 'medium'
  return 'low'
}

function clampShare(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0
  return value > 1 ? 1 : value
}

export function computeRisk(input: RiskInput): RiskResult {
  const signals: RiskSignal[] = []
  const add = (s: RiskSignal) => {
    if (s.points > 0) signals.push(s)
  }

  const conversionRate = input.totalClicks > 0 ? input.totalConversions / input.totalClicks : 0
  const rejectionRate = input.totalConversions > 0 ? input.rejectedConversions / input.totalConversions : 0
  const topIpShare = clampShare(input.topIpShare)
  const fastShare = clampShare(input.fastConversionShare)
  const peakShare = clampShare(input.peakHourClickShare)

  // 1. Abnormal conversion rate (too-good-to-be-true CR is a classic signal).
  if (conversionRate > 0.6 && input.totalClicks >= 20) {
    add({
      key: 'conversion_rate',
      label: 'Unusually high conversion rate',
      detail: `${Math.round(conversionRate * 100)}% CR across ${input.totalClicks} clicks`,
      points: 22,
      severity: 'high',
    })
  } else if (conversionRate > 0.35 && input.totalClicks >= 20) {
    add({
      key: 'conversion_rate',
      label: 'Elevated conversion rate',
      detail: `${Math.round(conversionRate * 100)}% CR across ${input.totalClicks} clicks`,
      points: 12,
      severity: 'medium',
    })
  }

  // 2. High rejection/chargeback rate.
  if (rejectionRate > 0.4 && input.totalConversions >= 5) {
    add({
      key: 'rejection_rate',
      label: 'High rejected-conversion rate',
      detail: `${Math.round(rejectionRate * 100)}% of conversions rejected`,
      points: 20,
      severity: 'high',
    })
  } else if (rejectionRate > 0.2 && input.totalConversions >= 5) {
    add({
      key: 'rejection_rate',
      label: 'Some rejected conversions',
      detail: `${Math.round(rejectionRate * 100)}% of conversions rejected`,
      points: 10,
      severity: 'medium',
    })
  }

  // 3. IP concentration — many conversions from one IP.
  if (topIpShare > 0.5 && input.totalConversions >= 5) {
    add({
      key: 'ip_concentration',
      label: 'Conversions concentrated on one IP',
      detail: `${Math.round(topIpShare * 100)}% of conversions share a single IP`,
      points: 18,
      severity: 'high',
    })
  } else if (topIpShare > 0.3 && input.totalConversions >= 5) {
    add({
      key: 'ip_concentration',
      label: 'Moderate IP concentration',
      detail: `${Math.round(topIpShare * 100)}% of conversions share a single IP`,
      points: 9,
      severity: 'medium',
    })
  }

  // 4. Low IP diversity relative to conversions.
  if (input.totalConversions >= 10 && input.distinctIps > 0 && input.distinctIps < input.totalConversions * 0.25) {
    add({
      key: 'ip_diversity',
      label: 'Low IP diversity',
      detail: `${input.distinctIps} unique IPs for ${input.totalConversions} conversions`,
      points: 12,
      severity: 'medium',
    })
  }

  // 5. Velocity spike — clicks bunched into a single hour.
  if (peakShare > 0.6 && input.totalClicks >= 30) {
    add({
      key: 'velocity',
      label: 'Click velocity spike',
      detail: `${Math.round(peakShare * 100)}% of clicks in a single hour`,
      points: 14,
      severity: 'high',
    })
  } else if (peakShare > 0.4 && input.totalClicks >= 30) {
    add({
      key: 'velocity',
      label: 'Concentrated click timing',
      detail: `${Math.round(peakShare * 100)}% of clicks in a single hour`,
      points: 7,
      severity: 'medium',
    })
  }

  // 6. Suspiciously fast conversions (click-to-convert < 20s).
  if (fastShare > 0.5 && input.totalConversions >= 5) {
    add({
      key: 'fast_conversions',
      label: 'Very fast click-to-conversion',
      detail: `${Math.round(fastShare * 100)}% converted within 20s of the click`,
      points: 16,
      severity: 'high',
    })
  } else if (fastShare > 0.3 && input.totalConversions >= 5) {
    add({
      key: 'fast_conversions',
      label: 'Some rapid conversions',
      detail: `${Math.round(fastShare * 100)}% converted within 20s of the click`,
      points: 8,
      severity: 'medium',
    })
  }

  // 7. New account with high payout — limited history to trust.
  if (input.accountAgeDays < 14 && input.totalPayout > 500) {
    add({
      key: 'new_account_payout',
      label: 'New account with high payout',
      detail: `$${input.totalPayout.toFixed(0)} earned in ${input.accountAgeDays}d`,
      points: 10,
      severity: 'medium',
    })
  }

  const score = Math.min(100, signals.reduce((sum, s) => sum + s.points, 0))
  return { score, level: levelForScore(score), signals }
}
