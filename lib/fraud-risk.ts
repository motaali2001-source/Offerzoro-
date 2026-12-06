// Publisher risk scoring (review only: nothing is blocked automatically).
//
// Signals come from the publisher's OWN traffic, never from conversion IPs:
// conversions arrive as postbacks from AdBreak's servers, so their IP says
// nothing about the publisher's users.
//
//   1. Click IP spread     many clicks from few IPs (bots, click farms, one person clicking)
//   2. Click-to-conversion installs and sign-ups take minutes; seconds means faked events
//   3. Conversion rate     far above the network's average
//   4. Reversal rate       AdBreak keeps taking conversions back
//   5. Rejection rate      conversions you or the network rejected
//   6. Click bursts        most clicks inside one hour
//
// Each signal adds points; the score is capped at 100.

export type RiskLevel = "low" | "medium" | "high"

export interface RiskInput {
  clicks: number
  uniqueIps: number
  /** Clicks from the single busiest IP. */
  topIpClicks: number
  /** Approved + pending + reversed conversions in the window. */
  conversions: number
  /** Conversions whose click time is known. */
  timedConversions: number
  /** Of those, converted within FAST_SECONDS of the click. */
  fastConversions: number
  medianSeconds: number | null
  approved: number
  reversed: number
  rejected: number
  /** Clicks in the busiest single hour. */
  peakHourClicks: number
  /** Network-wide conversions per click in the same window. */
  networkCr: number
}

export interface RiskSignal {
  key: string
  label: string
  detail: string
  points: number
  severity: RiskLevel
}

export interface RiskResult {
  score: number
  level: RiskLevel
  signals: RiskSignal[]
}

export const RISK_THRESHOLDS = { medium: 35, high: 60 } as const
export const FAST_SECONDS = 30
/** Below these volumes a rate says too little to score. */
const MIN_CLICKS = 30
const MIN_CONVERSIONS = 5

export function levelForScore(score: number): RiskLevel {
  if (score >= RISK_THRESHOLDS.high) return "high"
  if (score >= RISK_THRESHOLDS.medium) return "medium"
  return "low"
}

const pct = (v: number) => `${Math.round(v * 100)}%`

export function formatSeconds(s: number | null): string {
  if (s === null || !Number.isFinite(s)) return "—"
  if (s < 60) return `${Math.round(s)}s`
  if (s < 3600) return `${Math.round(s / 60)} min`
  if (s < 86400) return `${(s / 3600).toFixed(1)} h`
  return `${(s / 86400).toFixed(1)} days`
}

export function computeRisk(input: RiskInput): RiskResult {
  const signals: RiskSignal[] = []
  const add = (s: RiskSignal) => s.points > 0 && signals.push(s)

  // 1. Click IP spread.
  if (input.clicks >= MIN_CLICKS) {
    const spread = input.uniqueIps / input.clicks
    const top = input.topIpClicks / input.clicks
    if (spread < 0.2) {
      add({ key: "ip_spread", label: "Clicks come from very few IPs", detail: `${input.uniqueIps} IP${input.uniqueIps === 1 ? "" : "s"} for ${input.clicks} clicks (${pct(spread)} unique)`, points: 25, severity: "high" })
    } else if (spread < 0.45) {
      add({ key: "ip_spread", label: "Low click IP spread", detail: `${input.uniqueIps} IP${input.uniqueIps === 1 ? "" : "s"} for ${input.clicks} clicks (${pct(spread)} unique)`, points: 12, severity: "medium" })
    }
    if (top > 0.25) {
      add({ key: "top_ip", label: "One IP makes many of the clicks", detail: `${pct(top)} of clicks from a single IP`, points: top > 0.5 ? 15 : 8, severity: top > 0.5 ? "high" : "medium" })
    }
  }

  // 2. Click-to-conversion speed.
  if (input.timedConversions >= MIN_CONVERSIONS) {
    const fast = input.fastConversions / input.timedConversions
    const median = formatSeconds(input.medianSeconds)
    if (fast > 0.5) {
      add({ key: "speed", label: "Conversions come seconds after the click", detail: `${pct(fast)} within ${FAST_SECONDS}s (median ${median})`, points: 25, severity: "high" })
    } else if (fast > 0.2) {
      add({ key: "speed", label: "Many very fast conversions", detail: `${pct(fast)} within ${FAST_SECONDS}s (median ${median})`, points: 12, severity: "medium" })
    }
  }

  // 3. Conversion rate against the network.
  if (input.clicks >= MIN_CLICKS && input.conversions >= MIN_CONVERSIONS) {
    const cr = input.conversions / input.clicks
    const net = input.networkCr
    const vs = net > 0 ? ` (network ${pct(net)})` : ""
    if (cr > 0.3 && (net === 0 || cr > net * 3)) {
      add({ key: "cr", label: "Conversion rate far above the network", detail: `${pct(cr)} of clicks convert${vs}`, points: 20, severity: "high" })
    } else if (cr > 0.15 && (net === 0 || cr > net * 2)) {
      add({ key: "cr", label: "High conversion rate", detail: `${pct(cr)} of clicks convert${vs}`, points: 10, severity: "medium" })
    }
  }

  // 4. Reversal rate.
  const settled = input.approved + input.reversed
  if (settled >= MIN_CONVERSIONS && input.reversed > 0) {
    const rate = input.reversed / settled
    if (rate > 0.3) {
      add({ key: "reversals", label: "AdBreak reverses many conversions", detail: `${input.reversed} of ${settled} reversed (${pct(rate)})`, points: 20, severity: "high" })
    } else if (rate > 0.1) {
      add({ key: "reversals", label: "Some conversions reversed", detail: `${input.reversed} of ${settled} reversed (${pct(rate)})`, points: 10, severity: "medium" })
    }
  }

  // 5. Rejection rate.
  const decided = input.conversions + input.rejected
  if (decided >= MIN_CONVERSIONS && input.rejected > 0) {
    const rate = input.rejected / decided
    if (rate > 0.4) add({ key: "rejections", label: "Many rejected conversions", detail: `${input.rejected} of ${decided} rejected (${pct(rate)})`, points: 12, severity: "high" })
    else if (rate > 0.2) add({ key: "rejections", label: "Some rejected conversions", detail: `${input.rejected} of ${decided} rejected (${pct(rate)})`, points: 6, severity: "medium" })
  }

  // 6. Click bursts.
  if (input.clicks >= 50) {
    const peak = input.peakHourClicks / input.clicks
    if (peak > 0.6) add({ key: "burst", label: "Clicks arrive in bursts", detail: `${pct(peak)} of clicks inside one hour`, points: 12, severity: "high" })
    else if (peak > 0.4) add({ key: "burst", label: "Bunched-up clicks", detail: `${pct(peak)} of clicks inside one hour`, points: 6, severity: "medium" })
  }

  const score = Math.min(100, signals.reduce((s, x) => s + x.points, 0))
  signals.sort((a, b) => b.points - a.points)
  return { score, level: levelForScore(score), signals }
}
