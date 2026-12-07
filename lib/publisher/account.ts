import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { deviceName, readNotify, type NotifyPrefs } from "@/lib/publisher/account-options"

type Rows = { rows?: Record<string, unknown>[] }
const rows = (r: unknown) => (r as Rows).rows ?? []

export interface AccountSession {
  id: string
  device: string
  ip: string | null
  createdAt: string
  lastActive: string
  current: boolean
}

export interface AccountExtras {
  contacts: { telegram: string; skype: string; whatsapp: string }
  trafficSources: string[]
  notify: NotifyPrefs
  hasPassword: boolean
  google: boolean
  sessions: AccountSession[]
}

/** Contacts, email settings, sign-in methods and devices for the profile page. */
export async function loadAccountExtras(userId: string, affiliateId: number, currentSessionId: string | null): Promise<AccountExtras> {
  await ensureOpsSchema()
  const [meta, accounts, sessions] = await Promise.all([
    db.execute(sql`select "contact_telegram", "contact_skype", "contact_whatsapp", "traffic_sources", "notify" from "publisher_meta" where "affiliate_id" = ${affiliateId}`),
    db.execute(sql`select "providerId", ("password" is not null) as has_password from "account" where "userId" = ${userId}`),
    db.execute(sql`
      select "id", "userAgent", "ipAddress", "createdAt", "updatedAt" from "session"
      where "userId" = ${userId} and "expiresAt" > now() and "impersonatedBy" is null
      order by "updatedAt" desc limit 12
    `),
  ])
  const m = rows(meta)[0] ?? {}
  const acc = rows(accounts)
  return {
    contacts: {
      telegram: String(m.contact_telegram ?? ""),
      skype: String(m.contact_skype ?? ""),
      whatsapp: String(m.contact_whatsapp ?? ""),
    },
    trafficSources: Array.isArray(m.traffic_sources) ? (m.traffic_sources as string[]) : [],
    notify: readNotify(m.notify),
    hasPassword: acc.some((a) => a.providerId === "credential" && a.has_password === true),
    google: acc.some((a) => a.providerId === "google"),
    sessions: rows(sessions).map((s) => ({
      id: String(s.id),
      device: deviceName(s.userAgent as string | null),
      ip: (s.ipAddress as string | null) ?? null,
      createdAt: new Date(String(s.createdAt)).toISOString(),
      lastActive: new Date(String(s.updatedAt)).toISOString(),
      current: String(s.id) === currentSessionId,
    })),
  }
}
