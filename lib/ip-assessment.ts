/**
 * Turns an IP lookup plus our own traffic signals into one quality score.
 * Pure functions (no server imports), so both the server and the dialog can use them.
 */

export type IntelLike = {
  ok: boolean
  provider: string
  flags: {
    vpn: boolean | null
    proxy: boolean | null
    tor: boolean | null
    hosting: boolean | null
    abuser: boolean | null
    mobile: boolean | null
    crawler: boolean | null
  }
  providerRisk: number | null
  riskLabel?: string | null
  countryCode: string | null
  connectionType?: string | null
}

export interface TrafficSignals {
  sameIp24h: number
  sameIp7d: number
  ipPublishers: number
  ipUsers: number
  clicksFromIp24h: number
  repeatUserOnOffer: number
  ctitSeconds: number | null
  clickCountry: string | null
  conversionCountry: string | null
  offerCountries: string[] | null
  clickIp: string | null
  conversionIp: string | null
}

export type Tone = "good" | "warn" | "bad" | "info"

export interface Reason {
  label: string
  detail: string
  tone: Tone
  points: number
}

export interface Assessment {
  score: number
  verdict: "good" | "review" | "risky"
  label: string
  checked: boolean
  reasons: Reason[]
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.max(0, Math.round(seconds))}s`
  const m = Math.floor(seconds / 60)
  if (m < 60) return `${m}m ${Math.round(seconds % 60)}s`
  const h = Math.floor(m / 60)
  if (h < 48) return `${h}h ${m % 60}m`
  return `${Math.floor(h / 24)}d ${h % 24}h`
}

/** Verdict from the IP lookup alone (used for the coloured dots in lists). */
export function intelVerdict(intel: IntelLike | null | undefined): "good" | "review" | "risky" | null {
  if (!intel || !intel.ok) return null
  const f = intel.flags
  const r = intel.providerRisk ?? 0
  if (f.tor || f.crawler || r >= 85) return "risky"
  if (f.proxy || f.vpn || f.hosting || f.abuser || r >= 75) return "review"
  return "good"
}

export function assessConversion(intel: IntelLike | null | undefined, s: TrafficSignals): Assessment {
  const reasons: Reason[] = []
  const add = (label: string, detail: string, tone: Tone, points = 0) => reasons.push({ label, detail, tone, points })

  const checked = !!intel?.ok
  if (intel?.ok) {
    const f = intel.flags
    if (f.tor) add("Tor exit node", "The IP belongs to the Tor network, used to hide who someone is.", "bad", 60)
    if (f.crawler) add("Bot or crawler", "The IP is known for automated traffic.", "bad", 40)
    if (f.proxy) add("Proxy", "Traffic is routed through a proxy server.", "bad", 40)
    if (f.vpn) add("VPN", "The visitor is using a VPN, so their real location is hidden.", "bad", 35)
    if (f.hosting) add("Data center IP", "The IP belongs to a hosting or cloud provider, not a home or mobile network.", "bad", 35)
    if (f.abuser) add("Reported for abuse", "This IP or its network has recent abuse reports.", "warn", 30)

    const r = intel.providerRisk
    if (r !== null) {
      const ipqs = intel.provider === "ipqualityscore"
      const label = intel.riskLabel || (ipqs ? `Fraud score ${r}` : "Abuse on this network")
      if (r >= 85) add(label, ipqs ? "IPQualityScore rates this IP as high risk." : "The provider sees a lot of abuse from this network.", "bad", 40)
      else if (r >= 75) add(label, ipqs ? "IPQualityScore rates this IP as suspicious." : "The provider sees high abuse from this network.", "warn", 25)
      else if (r >= 40) add(label, ipqs ? "Slightly elevated risk from IPQualityScore." : "Somewhat more abuse than usual from this network.", "warn", ipqs ? 10 : 5)
    }
    if (!f.vpn && !f.proxy && !f.tor && !f.hosting) {
      add(f.mobile ? "Mobile network" : "Home or business network", "No VPN, proxy, Tor or data center detected.", "good")
    }
  }

  if (s.sameIp24h >= 5) add(`${s.sameIp24h} conversions from this IP today`, "Many conversions from one IP in 24 hours.", "bad", 20)
  else if (s.sameIp24h >= 3) add(`${s.sameIp24h} conversions from this IP today`, "Several conversions from one IP in 24 hours.", "warn", 10)

  if (s.ipUsers >= 3) add(`${s.ipUsers} user IDs on this IP`, "Different user IDs converting from the same IP (last 30 days).", "bad", 20)
  else if (s.ipUsers === 2) add("2 user IDs on this IP", "Could be one household, or one person with two accounts.", "warn", 8)

  if (s.ipPublishers >= 2) add(`${s.ipPublishers} publishers share this IP`, "The same IP converted for more than one publisher.", "bad", 15)

  if (s.clicksFromIp24h >= 50) add(`${s.clicksFromIp24h} clicks from this IP today`, "Very high click volume from one IP.", "bad", 15)
  else if (s.clicksFromIp24h >= 20) add(`${s.clicksFromIp24h} clicks from this IP today`, "High click volume from one IP.", "warn", 8)

  if (s.repeatUserOnOffer > 0) add("Same user converted this offer before", `${s.repeatUserOnOffer} earlier conversion${s.repeatUserOnOffer === 1 ? "" : "s"} by this user ID on this offer.`, "bad", 15)

  if (s.ctitSeconds !== null) {
    if (s.ctitSeconds < 10) add(`Converted ${formatDuration(s.ctitSeconds)} after the click`, "Too fast for a real person to finish most offers.", "bad", 20)
    else if (s.ctitSeconds < 30) add(`Converted ${formatDuration(s.ctitSeconds)} after the click`, "Very quick. Fine for some surveys, unusual for installs.", "warn", 8)
  }

  const ipCountry = intel?.ok ? intel.countryCode?.toUpperCase() || null : null
  const clickCountry = s.clickCountry?.toUpperCase() || null
  if (ipCountry && clickCountry && ipCountry !== clickCountry) {
    add("Country mismatch", `The IP is in ${ipCountry} but the click was recorded in ${clickCountry}.`, "warn", 10)
  }
  const userCountry = ipCountry || clickCountry || s.conversionCountry?.toUpperCase() || null
  if (userCountry && s.offerCountries && s.offerCountries.length > 0 && !s.offerCountries.map((c) => c.toUpperCase()).includes(userCountry)) {
    add("Outside the offer's countries", `The visitor is in ${userCountry}, which this offer doesn't target.`, "warn", 10)
  }
  if (s.clickIp && s.conversionIp && s.clickIp !== s.conversionIp) {
    add("IP changed", `Clicked from ${s.clickIp}, converted from ${s.conversionIp}.`, "info", 5)
  }

  const penalty = reasons.reduce((sum, r) => sum + r.points, 0)
  const score = Math.max(0, Math.min(100, 100 - penalty))
  const verdict = score >= 80 ? "good" : score >= 50 ? "review" : "risky"
  const label = verdict === "good" ? "Looks clean" : verdict === "review" ? "Worth a look" : "High risk"
  reasons.sort((a, b) => b.points - a.points)
  return { score, verdict, label, checked, reasons }
}
