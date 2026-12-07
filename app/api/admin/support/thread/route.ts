import { NextRequest, NextResponse } from "next/server"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { getAdminIdentity } from "@/lib/ops/access"
import { canSeeConversation, getConversation, listAgents, listSavedReplies, markSeenByAdmin, threadMessages } from "@/lib/support/store"
import { loadPublisherWallet } from "@/lib/payouts/publisher"
import { formatRunDate } from "@/lib/payouts/config"

export const dynamic = "force-dynamic"

const rows = (r: unknown) => ((r as { rows?: Record<string, unknown>[] }).rows ?? []) as Record<string, unknown>[]

/** One chat for the admin inbox; the first load (after=0) also brings the publisher's context. */
export async function GET(request: NextRequest) {
  const me = await getAdminIdentity()
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const id = Number(request.nextUrl.searchParams.get("c"))
  const after = Number(request.nextUrl.searchParams.get("after") || 0)
  if (!Number.isInteger(id) || !(await canSeeConversation(me, id))) return NextResponse.json({ error: "Not found" }, { status: 404 })
  const [conversation, messages] = await Promise.all([getConversation(id), threadMessages(id, after, true)])
  if (!conversation) return NextResponse.json({ error: "Not found" }, { status: 404 })
  await markSeenByAdmin(me, id)
  if (after > 0) return NextResponse.json({ conversation, messages }, { headers: { "Cache-Control": "no-store" } })

  const pub = rows(await db.execute(sql`
    select a."id", a."userId", a."name", a."email", a."status", a."visibleAffId", a."balance", a."createdAt", a."country"
    from "affiliate" a where a."id" = ${conversation.affiliateId}
  `))[0]
  const [wallet, recent, agents, savedReplies, history] = await Promise.all([
    pub?.userId ? loadPublisherWallet(String(pub.userId)).catch(() => null) : null,
    db.execute(sql`
      select c."id", c."status", c."payout", c."createdAt", coalesce(o."name", c."offerName", 'Offer') as offer
      from "conversion" c left join "offer" o on o."id" = c."offerId"
      where c."affiliateId" = ${conversation.affiliateId} order by c."createdAt" desc limit 4
    `),
    listAgents(),
    listSavedReplies(),
    db.execute(sql`select count(*)::int as n from "support_conversation" where "affiliate_id" = ${conversation.affiliateId}`),
  ])
  return NextResponse.json(
    {
      conversation,
      messages,
      agents,
      savedReplies,
      context: pub
        ? {
            affiliateId: Number(pub.id),
            name: String(pub.name),
            email: String(pub.email),
            status: String(pub.status),
            publisherId: String(pub.visibleAffId ?? pub.id),
            country: (pub.country as string | null) ?? null,
            joined: new Date(String(pub.createdAt)).toISOString(),
            chats: Number(rows(history)[0]?.n ?? 0),
            balance: wallet?.balance ?? Number(pub.balance ?? 0),
            nextPayout: wallet ? { date: formatRunDate(wallet.schedule.nextRun), amount: wallet.estimate.amount, ready: wallet.estimate.ready, reason: wallet.estimate.reason } : null,
            method: wallet?.method ? `${wallet.method.label} · ${wallet.method.destination}` : null,
            hold: wallet?.hold.on ?? false,
            recent: rows(recent).map((r) => ({ id: Number(r.id), status: String(r.status), payout: Number(r.payout ?? 0), offer: String(r.offer), createdAt: new Date(String(r.createdAt)).toISOString() })),
          }
        : null,
    },
    { headers: { "Cache-Control": "no-store" } },
  )
}
