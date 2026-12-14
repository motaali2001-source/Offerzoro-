import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { readAppSetting, writeAppSetting } from "@/lib/app-settings"
import { ensureOutboundTable } from "@/lib/postback/outbound"
import { getDefaultPublisherCutPercent } from "@/lib/settings"
import { publisherPayout } from "@/lib/payout-rules"
import { isLiveOffer } from "@/lib/live-offers"
import { and, desc, eq, gte } from "drizzle-orm"
import { offer } from "@/lib/db/schema"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { dayString, periodLabel } from "@/lib/invoices/core"

// The publisher's bell: what happened on their account, newest first. Built
// from the data itself (conversions, payouts, new offers, postbacks), so
// nothing extra is written when those things happen.

export type NoticeTone = "good" | "warn" | "bad" | "brand"
export type NoticeKind = "conversion" | "rejected" | "reversed" | "payout" | "offer" | "postback" | "support" | "announcement" | "invoice"

export interface Notice {
  id: string
  kind: NoticeKind
  tone: NoticeTone
  title: string
  text: string
  at: string
  href: string
  image?: string | null
}

const money = (n: number) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: Math.abs(n) < 1 && n !== 0 ? 4 : 2 })}`

const seenKey = (affiliateId: number) => `notif_seen:${affiliateId}`

export async function noticesFor(affiliateId: number): Promise<{ items: Notice[]; unread: number; seenAt: string }> {
  await Promise.all([ensureOutboundTable(), ensureOpsSchema()])
  const since14 = new Date(Date.now() - 14 * 86_400_000)
  const [support, announcements, invoices] = await Promise.all([
    db.execute(sql`
      select c."id", c."subject", c."last_message_at", c."publisher_unread", am."support_name" as agent
      from "support_conversation" c left join "admin_member" am on am."user_id" = c."assigned_to"
      where c."affiliate_id" = ${affiliateId} and c."last_message_by" = 'admin' and c."last_message_at" > ${since14}
      order by c."last_message_at" desc limit 5
    `),
    db.execute(sql`
      select "id", "title", "body", "tone", "created_at" from "announcement"
      where "active" = true and ("expires_at" is null or "expires_at" > now())
        and ("audience" = 'all' or ("audience" = 'active' and exists (select 1 from "affiliate" a where a."id" = ${affiliateId} and a."status" = 'active')))
      order by "created_at" desc limit 3
    `),
    db.execute(sql`
      select "id", "number", "total", "status", "period_start", "period_end", "offer_name", "created_at", "paid_at"
      from "publisher_invoice"
      where "affiliate_id" = ${affiliateId} and "status" <> 'void' and ("created_at" > ${since14} or "paid_at" > ${since14})
      order by greatest("created_at", coalesce("paid_at", "created_at")) desc limit 6
    `),
  ])
  const [conversions, payouts, newOffers, postbacks, seenRaw, defaultCut] = await Promise.all([
    db.execute(sql`
      select c."id", c."status", c."payout", c."createdAt", c."updatedAt",
             coalesce(o."name", c."offerName", 'An offer') as name, o."image"
      from "conversion" c
      left join "offer" o on o."id" = c."offerId"
      where c."affiliateId" = ${affiliateId} and c."createdAt" > ${since14}
        and coalesce(c."externalOfferId", '') <> 'publisher-postback-test'
      order by greatest(c."createdAt", c."updatedAt") desc
      limit 15
    `),
    db.execute(sql`
      select "id", "amount", "status", "createdAt", "processedAt", "updatedAt"
      from "payout"
      where "affiliateId" = ${affiliateId} and "updatedAt" > ${since14}
      order by "updatedAt" desc
      limit 5
    `),
    db
      .select({ id: offer.id, name: offer.name, image: offer.image, payoutAmount: offer.payoutAmount, publisherCutPercent: offer.publisherCutPercent, createdAt: offer.createdAt })
      .from(offer)
      .where(and(eq(offer.status, "active"), isLiveOffer, gte(offer.createdAt, new Date(Date.now() - 7 * 86_400_000))))
      .orderBy(desc(offer.popularity), desc(offer.createdAt))
      .limit(4),
    db.execute(sql`
      select o."status", o."last_response", o."updated_at", o."attempts"
      from "outbound_postback" o
      join "conversion" c on c."id" = o."conversion_id"
      where o."kind" = 'publisher' and c."affiliateId" = ${affiliateId}
        and o."status" in ('retry', 'failed') and o."updated_at" > now() - interval '3 days'
      order by o."updated_at" desc
      limit 20
    `),
    readAppSetting(seenKey(affiliateId)).catch(() => null),
    getDefaultPublisherCutPercent(),
  ])

  const items: Notice[] = []
  for (const row of conversions.rows as Array<{ id: number; status: string; payout: string; createdAt: Date; updatedAt: Date; name: string; image: string | null }>) {
    const amount = Number(row.payout || 0)
    if (row.status === "rejected") {
      items.push({ id: `cr${row.id}`, kind: "rejected", tone: "bad", title: "Conversion rejected", text: `${money(amount)} · ${row.name}`, at: new Date(row.updatedAt).toISOString(), href: `/publisher/conversions?open=${row.id}`, image: row.image })
    } else if (row.status === "chargeback") {
      items.push({ id: `cb${row.id}`, kind: "reversed", tone: "bad", title: "Conversion reversed by the advertiser", text: `${money(amount)} · ${row.name}`, at: new Date(row.updatedAt).toISOString(), href: `/publisher/conversions?open=${row.id}`, image: row.image })
    } else {
      items.push({
        id: `cv${row.id}`,
        kind: "conversion",
        tone: "good",
        title: `+${money(amount)} earned`,
        text: `${row.name} · ${row.status === "approved" ? "approved" : "waiting for approval"}`,
        at: new Date(row.createdAt).toISOString(),
        href: `/publisher/conversions?open=${row.id}`,
        image: row.image,
      })
    }
  }
  for (const p of payouts.rows as Array<{ id: number; amount: string; status: string; createdAt: Date; processedAt: Date | null; updatedAt: Date }>) {
    const amount = money(Number(p.amount || 0))
    const done = p.status === "completed" || p.status === "paid"
    const declined = p.status === "rejected"
    items.push({
      id: `po${p.id}${p.status}`,
      kind: "payout",
      tone: done ? "good" : declined ? "bad" : "brand",
      title: done ? `Payout of ${amount} sent` : declined ? `Payout of ${amount} returned` : `Payout of ${amount} on its way`,
      text: done ? "Check your payout method for the funds." : declined ? "The amount is back in your balance. See the reason on Payments." : "It was created on schedule and is being sent to your payout method.",
      at: new Date(done || declined ? p.processedAt ?? p.updatedAt : p.createdAt).toISOString(),
      href: "/publisher/payments",
    })
  }
  for (const o of newOffers) {
    const pays = publisherPayout(Number(o.payoutAmount || 0), o, { defaultCut })
    items.push({
      id: `of${o.id}`,
      kind: "offer",
      tone: "brand",
      title: "New offer",
      text: `${o.name} · pays ${money(pays)}`,
      at: new Date(o.createdAt).toISOString(),
      href: `/publisher/offers?q=${encodeURIComponent(o.name)}`,
      image: o.image,
    })
  }
  const failing = postbacks.rows as Array<{ status: string; last_response: string | null; updated_at: Date; attempts: number }>
  if (failing.length) {
    const gaveUp = failing.some((f) => f.status === "failed")
    items.push({
      id: `pb${new Date(failing[0].updated_at).getTime()}`,
      kind: "postback",
      tone: gaveUp ? "bad" : "warn",
      title: gaveUp ? "Some postbacks couldn't be delivered" : "Your server isn't accepting postbacks",
      text: `${failing.length} conversion${failing.length === 1 ? "" : "s"} affected${failing[0].last_response ? ` · ${failing[0].last_response.split(" · ")[0]}` : ""}. ${gaveUp ? "Fix your URL and we can resend them." : "We keep retrying automatically."}`,
      at: new Date(failing[0].updated_at).toISOString(),
      href: "/publisher/postbacks",
    })
  }

  for (const c of support.rows as Array<{ id: number; subject: string; last_message_at: Date; publisher_unread: number; agent: string | null }>) {
    items.push({
      id: `su${c.id}-${new Date(c.last_message_at).getTime()}`,
      kind: "support",
      tone: "brand",
      title: `${c.agent ?? "Support"} replied`,
      text: c.subject,
      at: new Date(c.last_message_at).toISOString(),
      href: `/publisher/support?c=${c.id}`,
    })
  }
  for (const a of announcements.rows as Array<{ id: number; title: string; body: string; tone: string; created_at: Date }>) {
    items.push({
      id: `an${a.id}`,
      kind: "announcement",
      tone: a.tone === "warning" ? "warn" : a.tone === "success" ? "good" : "brand",
      title: a.title,
      text: a.body.slice(0, 160),
      at: new Date(a.created_at).toISOString(),
      href: "/publisher",
    })
  }
  for (const inv of invoices.rows as Array<{ id: number; number: string; total: string; status: string; period_start: string | Date; period_end: string | Date; offer_name: string | null; created_at: Date; paid_at: Date | null }>) {
    const period = periodLabel(dayString(inv.period_start), dayString(inv.period_end))
    const scope = `${period}${inv.offer_name ? ` · ${inv.offer_name}` : ""}`
    if (new Date(inv.created_at) > since14) {
      items.push({ id: `iv${inv.id}`, kind: "invoice", tone: "brand", title: "New invoice", text: `${money(Number(inv.total))} · ${scope} · ${inv.number}`, at: new Date(inv.created_at).toISOString(), href: `/invoice/${inv.id}` })
    }
    if (inv.status === "paid" && inv.paid_at && new Date(inv.paid_at) > since14) {
      items.push({ id: `ip${inv.id}`, kind: "invoice", tone: "good", title: "Invoice paid", text: `${money(Number(inv.total))} · ${scope} · ${inv.number}`, at: new Date(inv.paid_at).toISOString(), href: `/invoice/${inv.id}` })
    }
  }
  items.sort((a, b) => b.at.localeCompare(a.at))
  const list = items.slice(0, 25)
  // First time: only the last day counts as new, so the bell doesn't start at 25.
  const seenAt = seenRaw ?? new Date(Date.now() - 86_400_000).toISOString()
  const unread = list.filter((n) => n.at > seenAt).length
  return { items: list, unread, seenAt }
}

export async function markNoticesSeen(affiliateId: number): Promise<string> {
  const now = new Date().toISOString()
  await writeAppSetting(seenKey(affiliateId), now)
  return now
}
