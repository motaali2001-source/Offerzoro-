"use server"

import { headers } from "next/headers"
import { revalidatePath } from "next/cache"
import { sql } from "drizzle-orm"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { getRequestSession } from "@/lib/session"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { NOTIFY_OPTIONS, TRAFFIC_SOURCES } from "@/lib/publisher/account-options"

type Result = { ok: true } | { error: string }
type Rows = { rows?: Record<string, unknown>[] }

async function currentPublisher() {
  const session = await getRequestSession()
  if (!session?.user) return null
  const r = ((await db.execute(sql`select "id" from "affiliate" where "userId" = ${session.user.id} limit 1`)) as Rows).rows?.[0]
  if (!r) return null
  return { userId: session.user.id, sessionId: session.session.id, affiliateId: Number(r.id) }
}

const handle = (v: unknown, max = 64) =>
  String(v ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, max)

/** Saves the publisher's messenger handles and where their traffic comes from. */
type Contacts = { telegram: string; skype: string; whatsapp: string; trafficSources: string[] }

export async function updateMyContacts(input: { telegram?: string; skype?: string; whatsapp?: string; trafficSources?: string[] }): Promise<{ ok: true; saved: Contacts } | { error: string }> {
  const me = await currentPublisher()
  if (!me) return { error: "Please sign in again." }
  const telegram = handle(input.telegram).replace(/^https?:\/\/t\.me\//i, "@")
  const skype = handle(input.skype)
  const whatsapp = handle(input.whatsapp, 24)
  if (telegram && !/^@?[A-Za-z0-9_]{4,32}$/.test(telegram)) return { error: "Telegram: use your @username (letters, numbers and _)." }
  if (whatsapp && !/^\+?[0-9 ()-]{7,20}$/.test(whatsapp)) return { error: "WhatsApp: use a phone number with the country code, e.g. +91 98765 43210." }
  const allowed = new Set<string>(TRAFFIC_SOURCES.map((t) => t.key))
  const sources = [...new Set((input.trafficSources ?? []).filter((s) => allowed.has(s)))]
  const tg = telegram ? (telegram.startsWith("@") ? telegram : `@${telegram}`) : ""
  await ensureOpsSchema()
  await db.execute(sql`
    insert into "publisher_meta" ("affiliate_id", "contact_telegram", "contact_skype", "contact_whatsapp", "traffic_sources", "updated_at")
    values (${me.affiliateId}, ${tg || null}, ${skype || null}, ${whatsapp || null}, ${sql.param(sources)}::text[], now())
    on conflict ("affiliate_id") do update set "contact_telegram" = excluded."contact_telegram", "contact_skype" = excluded."contact_skype",
      "contact_whatsapp" = excluded."contact_whatsapp", "traffic_sources" = excluded."traffic_sources", "updated_at" = now()
  `)
  revalidatePath("/publisher/profile")
  return { ok: true, saved: { telegram: tg, skype, whatsapp, trafficSources: sources } }
}

/** Turns one kind of email on or off. */
export async function setMyNotification(key: string, on: boolean): Promise<Result> {
  const me = await currentPublisher()
  if (!me) return { error: "Please sign in again." }
  if (!NOTIFY_OPTIONS.some((o) => o.key === key)) return { error: "Unknown setting." }
  await ensureOpsSchema()
  const patch = JSON.stringify({ [key]: Boolean(on) })
  await db.execute(sql`
    insert into "publisher_meta" ("affiliate_id", "notify", "updated_at") values (${me.affiliateId}, ${patch}::jsonb, now())
    on conflict ("affiliate_id") do update set "notify" = coalesce("publisher_meta"."notify", '{}'::jsonb) || excluded."notify", "updated_at" = now()
  `)
  return { ok: true }
}

function authMessage(error: unknown, fallback: string): string {
  const raw = error instanceof Error ? error.message : String(error ?? "")
  const code = (error as { body?: { code?: string } })?.body?.code ?? ""
  const text = `${code} ${raw}`.toUpperCase()
  if (text.includes("INVALID_PASSWORD")) return "Your current password isn't right."
  if (text.includes("PASSWORD_TOO_SHORT") || text.includes("TOO SHORT")) return "Use at least 8 characters."
  if (text.includes("PASSWORD_TOO_LONG") || text.includes("TOO LONG")) return "That password is too long."
  if (text.includes("CREDENTIAL_ACCOUNT_NOT_FOUND")) return "You sign in with Google and have no password yet. Set one instead."
  if (text.includes("PASSWORD_ALREADY_SET")) return "You already have a password. Change it instead."
  if (text.includes("FRESH") || text.includes("SESSION_EXPIRED")) return "For your safety, sign out and sign back in, then try again."
  return fallback
}

/** Changes the password; can also sign out every other device. */
export async function changeMyPassword(currentPassword: string, newPassword: string, signOutOthers: boolean): Promise<Result> {
  const me = await currentPublisher()
  if (!me) return { error: "Please sign in again." }
  if (String(newPassword).length < 8) return { error: "Use at least 8 characters." }
  if (newPassword === currentPassword) return { error: "Choose a password you haven't used here." }
  const h = await headers()
  try {
    await auth.api.changePassword({ body: { currentPassword, newPassword }, headers: h })
  } catch (error) {
    return { error: authMessage(error, "Couldn't change your password. Try again.") }
  }
  if (signOutOthers) await revokeOthers(me.userId, me.sessionId)
  revalidatePath("/publisher/profile")
  return { ok: true }
}

/** Adds a password to an account that only signs in with Google. */
export async function setMyPassword(newPassword: string): Promise<Result> {
  const me = await currentPublisher()
  if (!me) return { error: "Please sign in again." }
  if (String(newPassword).length < 8) return { error: "Use at least 8 characters." }
  try {
    await auth.api.setPassword({ body: { newPassword }, headers: await headers() })
  } catch (error) {
    return { error: authMessage(error, "Couldn't set a password. Try again.") }
  }
  revalidatePath("/publisher/profile")
  return { ok: true }
}

async function revokeOthers(userId: string, keepId: string) {
  await db.execute(sql`delete from "session" where "userId" = ${userId} and "id" <> ${keepId} and "impersonatedBy" is null`)
}

/** Signs out one other device, or every other device when no id is given. */
export async function signOutDevice(sessionId?: string): Promise<Result> {
  const me = await currentPublisher()
  if (!me) return { error: "Please sign in again." }
  if (sessionId) {
    if (sessionId === me.sessionId) return { error: "Use Sign out in the menu to leave this device." }
    await db.execute(sql`delete from "session" where "id" = ${sessionId} and "userId" = ${me.userId} and "impersonatedBy" is null`)
  } else {
    await revokeOthers(me.userId, me.sessionId)
  }
  revalidatePath("/publisher/profile")
  return { ok: true }
}
