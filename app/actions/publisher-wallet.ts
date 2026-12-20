"use server"

import { revalidatePath } from "next/cache"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { sendBrandedEmail } from "@/lib/email"
import { background } from "@/lib/ops/background"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { siteUrl } from "@/lib/panel/current"
import { methodMinimum, METHODS, normalizeMethod, METHOD_INFO } from "@/lib/payouts/config"
import { getPayoutSettings, notifyAllowed, requestWithdrawal, type WithdrawQuote } from "@/lib/payouts/store"
import { applyPayoutMethod } from "@/lib/payouts/methods"
import { getRequestSession } from "@/lib/session"

/*
 * The Wallet's own actions: Withdraw now, the publisher's payout rules,
 * payment emails, and the payout methods they keep on file.
 */

const rows = (r: unknown) => ((r as { rows?: Record<string, unknown>[] }).rows ?? []) as Record<string, unknown>[]

async function me() {
  const session = await getRequestSession()
  if (!session?.user) throw new Error("Please sign in again.")
  await ensureOpsSchema()
  const a = rows(await db.execute(sql`select "id", "name", "email", "status", "payoutMethod" from "affiliate" where "userId" = ${session.user.id} limit 1`))[0]
  if (!a) throw new Error("Finish setting up your publisher account first.")
  return { affiliateId: Number(a.id), name: String(a.name || ""), email: String(a.email || session.user.email), userId: session.user.id, status: String(a.status), method: normalizeMethod(a.payoutMethod as string | null) }
}

const fail = (error: unknown) => ({ error: error instanceof Error ? error.message : "Something went wrong. Try again." })

/** Withdraw now: take unlocked money before the payout day, for the early fee. */
export async function withdrawNow(amount: number): Promise<{ ok: true; payoutId: number; quote: WithdrawQuote } | { error: string }> {
  try {
    const pub = await me()
    const out = await requestWithdrawal(pub.affiliateId, amount, { userId: pub.userId, name: pub.name })
    if ("error" in out) return out
    if (pub.email && (await notifyAllowed(pub.affiliateId, "payouts"))) {
      const q = out.quote
      background(() =>
        sendBrandedEmail({
          to: pub.email,
          subject: `Withdrawal requested: $${q.net.toFixed(2)} from OfferZoro`,
          heading: `We're sending you $${q.net.toFixed(2)}`,
          paragraphs: [
            `Hi ${pub.name}, you asked to withdraw $${q.amount.toFixed(2)} now.${q.earlyFee > 0 ? ` The early withdrawal fee is $${q.earlyFee.toFixed(2)}.` : ""}${q.methodFee > 0 ? ` The payout method's fee is $${q.methodFee.toFixed(2)}.` : ""}`,
            "We check it and send it within 2 business days. You'll get another email when it's on its way.",
          ],
          cta: { label: "Open your Wallet", url: `${siteUrl()}/publisher/payments` },
        }),
      )
    }
    revalidatePath("/publisher/payments")
    revalidatePath("/publisher")
    return out
  } catch (error) {
    return fail(error)
  }
}

/** The publisher's own rules: automatic payouts on or off, and the smallest amount to send. */
export async function savePayoutRules(input: { autoPayout: boolean; minimum: number | null }): Promise<{ ok: true } | { error: string }> {
  try {
    const pub = await me()
    const settings = await getPayoutSettings()
    const floor = pub.method ? methodMinimum(settings, pub.method) : settings.minimum
    let minimum: number | null = input.minimum == null || !Number.isFinite(Number(input.minimum)) ? null : Math.round(Number(input.minimum) * 100) / 100
    if (minimum != null && minimum <= floor) minimum = null
    if (minimum != null && minimum > 100000) return { error: "Pick an amount up to $100,000." }
    await db.execute(sql`
      insert into "publisher_meta" ("affiliate_id", "auto_payout", "payout_minimum", "updated_at")
      values (${pub.affiliateId}, ${Boolean(input.autoPayout)}, ${minimum}, now())
      on conflict ("affiliate_id") do update set "auto_payout" = excluded."auto_payout", "payout_minimum" = excluded."payout_minimum", "updated_at" = now()
    `)
    revalidatePath("/publisher/payments")
    return { ok: true }
  } catch (error) {
    return fail(error)
  }
}

/** Emails when money is sent (and when a withdrawal is asked for). */
export async function setPaymentEmails(on: boolean): Promise<{ ok: true } | { error: string }> {
  try {
    const pub = await me()
    await db.execute(sql`
      insert into "publisher_meta" ("affiliate_id", "notify", "updated_at") values (${pub.affiliateId}, jsonb_build_object('payouts', ${Boolean(on)}), now())
      on conflict ("affiliate_id") do update set "notify" = coalesce("publisher_meta"."notify", '{}'::jsonb) || jsonb_build_object('payouts', ${Boolean(on)}), "updated_at" = now()
    `)
    revalidatePath("/publisher/payments")
    return { ok: true }
  } catch (error) {
    return fail(error)
  }
}

/** Make a kept method the default. It was confirmed by email when it was added; the 24-hour wait starts again. */
export async function makeMethodDefault(savedId: number): Promise<{ ok: true } | { error: string }> {
  try {
    const pub = await me()
    const r = rows(await db.execute(sql`select "method", "details" from "payout_method_saved" where "id" = ${Number(savedId)} and "affiliate_id" = ${pub.affiliateId}`))[0]
    if (!r) return { error: "That payout method isn't on file any more." }
    const method = normalizeMethod(r.method as string)
    if (!method || !(METHODS as readonly string[]).includes(method)) return { error: "That payout method can't be used." }
    const settings = await getPayoutSettings()
    if (!settings.methods[method].enabled) return { error: `${METHOD_INFO[method].label} isn't available right now.` }
    await applyPayoutMethod(pub.affiliateId, method, String(r.details), pub)
    revalidatePath("/publisher/payments")
    return { ok: true }
  } catch (error) {
    return fail(error)
  }
}

/** Take a kept method off file (never the default). */
export async function removeSavedMethod(savedId: number): Promise<{ ok: true } | { error: string }> {
  try {
    const pub = await me()
    const res = await db.execute(sql`
      delete from "payout_method_saved" s
      using "affiliate" a
      where s."id" = ${Number(savedId)} and s."affiliate_id" = ${pub.affiliateId} and a."id" = s."affiliate_id"
        and not (s."method" = a."payoutMethod" and s."details" = a."payoutDetails")
      returning s."id"
    `)
    if (!rows(res).length) return { error: "The default method can't be removed. Make another one the default first." }
    revalidatePath("/publisher/payments")
    return { ok: true }
  } catch (error) {
    return fail(error)
  }
}
