"use server"

import { revalidatePath } from "next/cache"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { logAudit } from "@/lib/ops/audit"
import { requirePermission } from "@/lib/ops/access"
import { ensureOpsSchema } from "@/lib/ops/schema"

const rows = (r: unknown) => ((r as { rows?: Record<string, unknown>[] }).rows ?? []) as Record<string, unknown>[]
type Result = { ok: true } | { error: string }

async function publisher(id: number) {
  await ensureOpsSchema()
  return rows(await db.execute(sql`select "id", "name", "email", "userId", "balance" from "affiliate" where "id" = ${Number(id)} limit 1`))[0] ?? null
}

function refresh(id: number) {
  revalidatePath("/dashboard/affiliates")
  revalidatePath(`/dashboard/affiliates/${id}`)
}

/**
 * Credit (+) or debit (−) a publisher's balance with a reason, e.g. a bonus
 * or a manual correction. Recorded in the ledger so the balance check agrees.
 */
export async function adjustBalance(affiliateId: number, amountInput: number, reasonInput: string): Promise<Result> {
  const me = await requirePermission("balance.adjust")
  const amount = Math.round(Number(amountInput) * 100) / 100
  const reason = String(reasonInput || "").trim().slice(0, 300)
  if (!Number.isFinite(amount) || amount === 0) return { error: "Enter an amount (use a minus sign to take money off)." }
  if (Math.abs(amount) > 100000) return { error: "That amount is too large." }
  if (reason.length < 3) return { error: "Add a reason. The publisher's activity shows it." }
  const pub = await publisher(affiliateId)
  if (!pub) return { error: "Publisher not found." }
  await db.transaction(async (tx) => {
    await tx.execute(sql`
      insert into "balance_adjustment" ("affiliate_id", "amount", "reason", "created_by", "created_by_name")
      values (${Number(affiliateId)}, ${amount}, ${reason}, ${me.userId}, ${me.name})
    `)
    await tx.execute(sql`update "affiliate" set "balance" = "balance" + ${amount}, "updatedAt" = now() where "id" = ${Number(affiliateId)}`)
  })
  await logAudit(me, "balance.adjust", `${amount > 0 ? "Added" : "Took"} $${Math.abs(amount).toFixed(2)} ${amount > 0 ? "to" : "from"} ${pub.name}'s balance: ${reason}`, {
    type: "publisher",
    id: affiliateId,
  })
  refresh(affiliateId)
  return { ok: true }
}

export interface AdjustmentRow {
  id: number
  amount: number
  reason: string
  by: string | null
  createdAt: string
}

export async function listAdjustments(affiliateId: number): Promise<AdjustmentRow[]> {
  await requirePermission("balance.adjust").catch(async () => requirePermission("publishers.manage"))
  await ensureOpsSchema()
  const res = await db.execute(sql`
    select "id", "amount", "reason", "created_by_name", "created_at" from "balance_adjustment"
    where "affiliate_id" = ${Number(affiliateId)} order by "created_at" desc limit 50
  `)
  return rows(res).map((r) => ({
    id: Number(r.id),
    amount: Number(r.amount),
    reason: String(r.reason),
    by: (r.created_by_name as string | null) ?? null,
    createdAt: new Date(String(r.created_at)).toISOString(),
  }))
}

export async function setPublisherTags(affiliateId: number, tagsInput: string[]): Promise<Result> {
  const me = await requirePermission("publishers.manage")
  const tags = [...new Set((tagsInput ?? []).map((t) => String(t).trim().toLowerCase().replace(/[^a-z0-9 _-]/g, "").slice(0, 24)).filter(Boolean))].slice(0, 8)
  const pub = await publisher(affiliateId)
  if (!pub) return { error: "Publisher not found." }
  await db.execute(sql`
    insert into "publisher_meta" ("affiliate_id", "tags", "updated_at") values (${Number(affiliateId)}, ${sql.param(tags)}::text[], now())
    on conflict ("affiliate_id") do update set "tags" = excluded."tags", "updated_at" = now()
  `)
  await logAudit(me, "publisher.tags", `Tags for ${pub.name}: ${tags.length ? tags.join(", ") : "none"}`, { type: "publisher", id: affiliateId })
  refresh(affiliateId)
  return { ok: true }
}

export async function setAdminNote(affiliateId: number, noteInput: string): Promise<Result> {
  const me = await requirePermission("publishers.manage")
  const note = String(noteInput || "").trim().slice(0, 2000)
  const pub = await publisher(affiliateId)
  if (!pub) return { error: "Publisher not found." }
  await db.execute(sql`
    insert into "publisher_meta" ("affiliate_id", "admin_note", "updated_at") values (${Number(affiliateId)}, ${note || null}, now())
    on conflict ("affiliate_id") do update set "admin_note" = excluded."admin_note", "updated_at" = now()
  `)
  await logAudit(me, "publisher.note", `Updated the internal note on ${pub.name}`, { type: "publisher", id: affiliateId })
  refresh(affiliateId)
  return { ok: true }
}

/** Ends every login of this publisher (e.g. a suspected account takeover). */
export async function signOutEverywhere(affiliateId: number): Promise<Result> {
  const me = await requirePermission("publishers.manage")
  const pub = await publisher(affiliateId)
  if (!pub) return { error: "Publisher not found." }
  await db.execute(sql`delete from "session" where "userId" = ${String(pub.userId)}`)
  await logAudit(me, "publisher.signout", `Signed ${pub.name} out of every device`, { type: "publisher", id: affiliateId })
  return { ok: true }
}

/** Current details for the admin's edit dialog. */
export async function getPublisherDetailsForEdit(affiliateId: number): Promise<
  { name: string; company: string; website: string; country: string; telegram: string; skype: string; whatsapp: string } | { error: string }
> {
  await requirePermission("publishers.manage")
  await ensureOpsSchema()
  const r = rows(await db.execute(sql`
    select a."name", a."company", a."website", a."country", pm."contact_telegram", pm."contact_skype", pm."contact_whatsapp"
    from "affiliate" a left join "publisher_meta" pm on pm."affiliate_id" = a."id" where a."id" = ${Number(affiliateId)}
  `))[0]
  if (!r) return { error: "Publisher not found." }
  const str = (v: unknown) => (v == null ? "" : String(v))
  return {
    name: str(r.name),
    company: str(r.company),
    website: str(r.website),
    country: str(r.country),
    telegram: str(r.contact_telegram),
    skype: str(r.contact_skype),
    whatsapp: str(r.contact_whatsapp),
  }
}

export async function updatePublisherDetails(
  affiliateId: number,
  input: { name?: string; company?: string; website?: string; country?: string; telegram?: string; skype?: string; whatsapp?: string },
): Promise<Result> {
  const me = await requirePermission("publishers.manage")
  const pub = await publisher(affiliateId)
  if (!pub) return { error: "Publisher not found." }
  const name = String(input.name ?? "").trim().slice(0, 100)
  if (name.length < 2) return { error: "Enter a name." }
  const website = String(input.website ?? "").trim().slice(0, 200)
  if (website && !/^https?:\/\/\S+\.\S+/.test(website)) return { error: "Website must start with http:// or https://" }
  await db.execute(sql`
    update "affiliate" set "name" = ${name}, "company" = ${String(input.company ?? "").trim().slice(0, 120) || null},
      "website" = ${website || null}, "country" = ${String(input.country ?? "").trim().slice(0, 60) || null}, "updatedAt" = now()
    where "id" = ${Number(affiliateId)}
  `)
  if (input.telegram !== undefined || input.skype !== undefined || input.whatsapp !== undefined) {
    const clean = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max) || null
    const tg = clean(input.telegram, 40)
    await ensureOpsSchema()
    await db.execute(sql`
      insert into "publisher_meta" ("affiliate_id", "contact_telegram", "contact_skype", "contact_whatsapp", "updated_at")
      values (${Number(affiliateId)}, ${tg ? (tg.startsWith("@") ? tg : `@${tg}`) : null}, ${clean(input.skype, 64)}, ${clean(input.whatsapp, 24)}, now())
      on conflict ("affiliate_id") do update set "contact_telegram" = excluded."contact_telegram", "contact_skype" = excluded."contact_skype",
        "contact_whatsapp" = excluded."contact_whatsapp", "updated_at" = now()
    `)
  }
  await logAudit(me, "publisher.edit", `Edited ${pub.name}'s details`, { type: "publisher", id: affiliateId })
  refresh(affiliateId)
  return { ok: true }
}

export interface PublisherExtras {
  contacts: { telegram: string | null; skype: string | null; whatsapp: string | null }
  trafficSources: string[]
  tags: string[]
  note: string | null
  hold: boolean
  holdReason: string | null
  adjustments: AdjustmentRow[]
  wallet: {
    method: string | null
    destination: string | null
    methodChangedAt: string | null
    nextRun: string
    estimate: number
    ready: boolean
    reason: string | null
    maturing: number
  } | null
}

/** Notes, tags, holds, adjustments and the next payout, for the publisher page. */
export async function getPublisherExtras(affiliateId: number, userId: string): Promise<PublisherExtras> {
  const { getAdminIdentity, canArea } = await import("@/lib/ops/access")
  const me = await getAdminIdentity()
  if (!me || !canArea(me.team, "publishers")) throw new Error("Unauthorized")
  await ensureOpsSchema()
  const { loadPublisherWallet } = await import("@/lib/payouts/publisher")
  const [meta, adj, wallet] = await Promise.all([
    db.execute(sql`select "tags", "admin_note", "payout_hold", "hold_reason", "contact_telegram", "contact_skype", "contact_whatsapp", "traffic_sources" from "publisher_meta" where "affiliate_id" = ${Number(affiliateId)}`),
    db.execute(sql`
      select "id", "amount", "reason", "created_by_name", "created_at" from "balance_adjustment"
      where "affiliate_id" = ${Number(affiliateId)} order by "created_at" desc limit 20
    `),
    loadPublisherWallet(userId).catch(() => null),
  ])
  const m = rows(meta)[0] ?? {}
  return {
    contacts: {
      telegram: (m.contact_telegram as string | null) ?? null,
      skype: (m.contact_skype as string | null) ?? null,
      whatsapp: (m.contact_whatsapp as string | null) ?? null,
    },
    trafficSources: Array.isArray(m.traffic_sources) ? (m.traffic_sources as string[]) : [],
    tags: Array.isArray(m.tags) ? (m.tags as string[]) : [],
    note: (m.admin_note as string | null) ?? null,
    hold: Boolean(m.payout_hold),
    holdReason: (m.hold_reason as string | null) ?? null,
    adjustments: rows(adj).map((r) => ({
      id: Number(r.id),
      amount: Number(r.amount),
      reason: String(r.reason),
      by: (r.created_by_name as string | null) ?? null,
      createdAt: new Date(String(r.created_at)).toISOString(),
    })),
    wallet: wallet
      ? {
          method: wallet.method?.label ?? null,
          destination: wallet.method?.destination ?? null,
          methodChangedAt: wallet.method?.changedAt ?? null,
          nextRun: wallet.schedule.nextRun,
          estimate: wallet.estimate.amount,
          ready: wallet.estimate.ready,
          reason: wallet.estimate.reason,
          maturing: wallet.maturing,
        }
      : null,
  }
}
