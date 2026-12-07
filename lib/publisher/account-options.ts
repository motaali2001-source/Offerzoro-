/** Where a publisher's users come from (chosen on their profile, shown to admins). */
export const TRAFFIC_SOURCES = [
  { key: "website", label: "Website" },
  { key: "android", label: "Android app" },
  { key: "ios", label: "iOS app" },
  { key: "telegram", label: "Telegram" },
  { key: "discord", label: "Discord" },
  { key: "youtube", label: "YouTube" },
  { key: "social", label: "Social media" },
  { key: "email", label: "Email list" },
  { key: "search", label: "Search ads" },
  { key: "rewards", label: "Rewards / GPT site" },
  { key: "other", label: "Other" },
] as const

export type TrafficSource = (typeof TRAFFIC_SOURCES)[number]["key"]

export const trafficLabel = (key: string) => TRAFFIC_SOURCES.find((t) => t.key === key)?.label ?? key

/** Emails a publisher can turn off. Every key defaults to on. */
export const NOTIFY_OPTIONS = [
  { key: "payouts", label: "Payouts", text: "When a payout is created or paid. Security codes always come by email." },
  { key: "support", label: "Support replies", text: "When our team answers your chat and you're not on the page." },
  { key: "walls", label: "Offerwall reviews", text: "When a wall is approved, turned down or paused by our team." },
] as const

export type NotifyKey = (typeof NOTIFY_OPTIONS)[number]["key"]
export type NotifyPrefs = Record<NotifyKey, boolean>

export function readNotify(raw: unknown): NotifyPrefs {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {}
  const on = (k: string) => !(o[k] === false || o[k] === "false")
  return { payouts: on("payouts"), support: on("support"), walls: on("walls") }
}

/** Short, readable device name from a user agent string. */
export function deviceName(ua: string | null | undefined): string {
  const s = ua ?? ""
  if (!s) return "Unknown device"
  const browser = /Edg\//.test(s) ? "Edge" : /OPR\//.test(s) ? "Opera" : /Chrome\//.test(s) ? "Chrome" : /Firefox\//.test(s) ? "Firefox" : /Safari\//.test(s) ? "Safari" : "Browser"
  const os = /Android/.test(s) ? "Android" : /iPhone|iPad|iOS/.test(s) ? "iPhone" : /Windows/.test(s) ? "Windows" : /Mac OS X|Macintosh/.test(s) ? "Mac" : /Linux/.test(s) ? "Linux" : "Unknown OS"
  return `${browser} on ${os}`
}
