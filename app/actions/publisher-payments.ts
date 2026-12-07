"use server"

import { revalidatePath } from "next/cache"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { sendOtpEmail } from "@/lib/email"
import { emailDeliveryConfigured } from "@/lib/email-config"
import { logAudit } from "@/lib/ops/audit"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { hashCode, newCode } from "@/lib/ops/tokens"
import { METHOD_INFO, METHODS, type MethodKey } from "@/lib/payouts/config"
import { getPayoutSettings } from "@/lib/payouts/store"
import { getRequestSession } from "@/lib/session"

const rows = (r: unknown) => ((r as { rows?: Record<string, unknown>[] }).rows ?? []) as Record<string, unknown>[]

async function me() {
  const session = await getRequestSession()
  if (!session?.user) throw new Error("Please sign in again.")
  await ensureOpsSchema()
  const a = rows(await db.execute(sql`select "id", "name", "email", "userId" from "affiliate" where "userId" = ${session.user.id} limit 1`))[0]
  if (!a) throw new Error("Finish setting up your publisher account first.")
  return { affiliateId: Number(a.id), name: String(a.name || ""), email: String(a.email || session.user.email), userId: session.user.id }
}

async function apply(affiliateId: number, method: MethodKey, details: string, who: { userId: string; name: string }) {
  await db.transaction(async (tx) => {
    await tx.execute(sql`update "affiliate" set "payoutMethod" = ${method}, "payoutDetails" = ${details}, "updatedAt" = now() where "id" = ${affiliateId}`)
    await tx.execute(sql`
      insert into "publisher_meta" ("affiliate_id", "method_changed_at", "updated_at") values (${affiliateId}, now(), now())
      on conflict ("affiliate_id") do update set "method_changed_at" = now(), "updated_at" = now()
    `)
  })
  await logAudit(who, "publisher.payout_method", `${who.name} changed their payout method to ${METHOD_INFO[method].label}`, { type: "publisher", id: affiliateId })
  revalidatePath("/publisher/payments")
}

/**
 * Step 1: check the new details and email a 6-digit code. The change only
 * happens once the code is entered, so a stolen login can't redirect payouts.
 */
export async function startPayoutMethodChange(
  methodInput: string,
  fields: Record<string, string>,
): Promise<{ ok: true; needsCode: true; email: string } | { ok: true; needsCode: false } | { error: string }> {
  try {
    const pub = await me()
    if (!(METHODS as readonly string[]).includes(methodInput)) return { error: "Pick a payout method." }
    const method = methodInput as MethodKey
    const settings = await getPayoutSettings()
    if (!settings.methods[method].enabled) return { error: `${METHOD_INFO[method].label} isn't available right now.` }
    const clean: Record<string, string> = {}
    for (const f of METHOD_INFO[method].fields) {
      const v = String(fields?.[f.key] ?? "").trim().slice(0, 200)
      const problem = f.validate?.(v) ?? null
      if (problem) return { error: problem }
      clean[f.key] = f.key === "code" ? v.toUpperCase() : v
    }
    const details = JSON.stringify(clean)

    if (!emailDeliveryConfigured()) {
      // No email set up (local/dev): apply straight away; the 24-hour wait still applies.
      await apply(pub.affiliateId, method, details, pub)
      return { ok: true, needsCode: false }
    }

    const recent = rows(await db.execute(sql`
      select count(*)::int as n from "payout_method_change" where "affiliate_id" = ${pub.affiliateId} and "created_at" > now() - interval '1 hour'
    `))[0]
    if (Number(recent?.n ?? 0) >= 5) return { error: "Too many attempts. Try again in an hour." }

    const { code, hash } = newCode()
    await db.execute(sql`
      insert into "payout_method_change" ("affiliate_id", "method", "details", "code_hash", "expires_at")
      values (${pub.affiliateId}, ${method}, ${details}, ${hash}, now() + interval '10 minutes')
    `)
    const sent = await sendOtpEmail(pub.email, code, "payout")
    if (!sent?.success) return { error: "We couldn't send the code email. Try again in a minute." }
    return { ok: true, needsCode: true, email: pub.email }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Something went wrong." }
  }
}

/** Step 2: the emailed code confirms the change. */
export async function confirmPayoutMethodChange(code: string): Promise<{ ok: true } | { error: string }> {
  try {
    const pub = await me()
    const row = rows(await db.execute(sql`
      select "id", "method", "details", "code_hash", "attempts", "expires_at" from "payout_method_change"
      where "affiliate_id" = ${pub.affiliateId} and "confirmed_at" is null order by "id" desc limit 1
    `))[0]
    if (!row) return { error: "Start again: save your new details to get a code." }
    if (new Date(String(row.expires_at)).getTime() < Date.now()) return { error: "That code expired. Save your details again for a new one." }
    if (Number(row.attempts) >= 5) return { error: "Too many wrong codes. Save your details again for a new one." }
    if (hashCode(String(code || "")) !== row.code_hash) {
      await db.execute(sql`update "payout_method_change" set "attempts" = "attempts" + 1 where "id" = ${Number(row.id)}`)
      return { error: "That code isn't right." }
    }
    await db.execute(sql`update "payout_method_change" set "confirmed_at" = now() where "id" = ${Number(row.id)}`)
    await apply(pub.affiliateId, row.method as MethodKey, String(row.details), pub)
    return { ok: true }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Something went wrong." }
  }
}
