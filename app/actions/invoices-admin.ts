"use server"

import { revalidatePath } from "next/cache"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { canArea, getAdminIdentity, requirePermission } from "@/lib/ops/access"
import {
  draftInvoices,
  emailInvoice,
  generateInvoices,
  markInvoicePaid,
  monthRange,
  voidInvoice,
  type GenerateResult,
  type InvoiceDraft,
} from "@/lib/invoices/core"

async function requirePayoutsArea() {
  const me = await getAdminIdentity()
  if (!me || !canArea(me.team, "payouts")) throw new Error("Unauthorized")
  return me
}

export interface InvoiceRequest {
  /** "YYYY-MM", or "custom" with start/end. */
  month: string
  start?: string
  end?: string
  offerId?: number | null
  /** One publisher, or null for everyone with earnings. */
  affiliateId?: number | null
  note?: string
  email?: boolean
}

function scopeOf(r: InvoiceRequest) {
  const range = r.month === "custom" ? { start: String(r.start ?? ""), end: String(r.end ?? "") } : monthRange(String(r.month))
  if (!range) throw new Error("Pick a month.")
  return {
    start: range.start,
    end: range.end,
    offerId: r.offerId ? Number(r.offerId) : null,
    affiliateIds: r.affiliateId ? [Number(r.affiliateId)] : null,
  }
}

export async function previewInvoicesAction(r: InvoiceRequest): Promise<{ ok: true; drafts: InvoiceDraft[] } | { error: string }> {
  await requirePayoutsArea()
  try {
    return { ok: true, drafts: await draftInvoices(scopeOf(r)) }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Couldn't work out the invoices." }
  }
}

export async function generateInvoicesAction(r: InvoiceRequest): Promise<({ ok: true } & GenerateResult) | { error: string }> {
  const me = await requirePermission("payouts.manage")
  try {
    const res = await generateInvoices(scopeOf(r), String(r.note ?? ""), me, { email: r.email !== false })
    revalidatePath("/dashboard/invoices")
    return { ok: true, ...res }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Couldn't make the invoices." }
  }
}

export async function markInvoicePaidAction(id: number, reference: string) {
  const me = await requirePermission("payouts.manage")
  const res = await markInvoicePaid(Number(id), String(reference ?? ""), me)
  revalidatePath("/dashboard/invoices")
  return res
}

export async function voidInvoiceAction(id: number, reason: string) {
  const me = await requirePermission("payouts.manage")
  const res = await voidInvoice(Number(id), String(reason ?? ""), me)
  revalidatePath("/dashboard/invoices")
  return res
}

export async function resendInvoiceAction(id: number): Promise<{ ok: true } | { error: string }> {
  await requirePermission("payouts.manage")
  const sent = await emailInvoice(Number(id))
  revalidatePath("/dashboard/invoices")
  return sent ? { ok: true } : { error: "The email wasn't sent. Check email settings, or the publisher turned off payout emails." }
}

/** Offers and publishers for the invoice pickers. */
export async function invoicePickers(): Promise<{ offers: { id: number; name: string }[]; publishers: { id: number; name: string; visibleAffId: string | null }[] }> {
  await requirePayoutsArea()
  const [offers, pubs] = await Promise.all([
    db.execute(sql`
      select o."id", o."name" from "offer" o
      where exists (select 1 from "conversion" c where c."offerId" = o."id" and c."status" = 'approved')
      order by o."name" limit 1000
    `),
    db.execute(sql`select "id", "name", "visibleAffId" from "affiliate" where "status" <> 'rejected' order by "name" limit 3000`),
  ])
  return {
    offers: (offers.rows as { id: number; name: string }[]).map((o) => ({ id: Number(o.id), name: String(o.name) })),
    publishers: (pubs.rows as { id: number; name: string; visibleAffId: string | null }[]).map((p) => ({ id: Number(p.id), name: String(p.name), visibleAffId: p.visibleAffId ?? null })),
  }
}
