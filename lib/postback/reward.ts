import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import type { OfferwallPostbackMacros } from "@/lib/offerwall-postback"

type Executor = Pick<typeof db, "execute">

/**
 * The reward postback values for a conversion that came from an offerwall
 * click, built from what was stored when it was recorded (so a later approval
 * or reversal sends exactly the reward the user was shown). Null when the
 * conversion isn't an offerwall one.
 */
export async function rewardPayloadFor(
  exec: Executor,
  conversionId: number,
  status: "confirmed" | "rejected",
): Promise<{ offerwallId: number; payload: Partial<OfferwallPostbackMacros> } | null> {
  const r = await exec.execute(sql`
    select c."id", c."clickId", c."payout", c."userReward", c."transactionId", c."externalOfferId", c."offerName", c."offerId",
      w."offerwallId", w."externalUserId", w."subId1", w."subId2", w."subId3", w."subId4", w."subId5",
      ow."currencyName", o."externalId", o."name" as offer
    from "conversion" c
    join "offerwall_click" w on w."clickId" = c."clickId"
    join "offerwall" ow on ow."id" = w."offerwallId"
    left join "offer" o on o."id" = c."offerId"
    where c."id" = ${conversionId}
    limit 1
  `)
  const row = r.rows[0] as Record<string, unknown> | undefined
  if (!row) return null
  const tx = row.transactionId ? String(row.transactionId) : String(row.clickId)
  // Multi-step offers store "txid:eventId"; the step name follows " · " in the offer name.
  const multi = tx.includes(":") ? tx.slice(tx.lastIndexOf(":") + 1) : ""
  const name = String(row.offerName ?? row.offer ?? "")
  const points = Math.round(Number(row.userReward ?? 0) || 0)
  return {
    offerwallId: Number(row.offerwallId),
    payload: {
      click_id: String(row.clickId),
      offer_id: String(row.externalOfferId ?? row.externalId ?? row.offerId ?? ""),
      offer_name: name,
      user_id: String(row.externalUserId ?? ""),
      user_reward: points,
      points,
      currency: String(row.currencyName || "Points"),
      payout: (Math.round((Number(row.payout ?? 0) || 0) * 10000) / 10000).toFixed(4),
      status,
      txn_id: tx,
      transaction_id: tx,
      sub1: String(row.subId1 ?? ""),
      sub2: String(row.subId2 ?? ""),
      sub3: String(row.subId3 ?? ""),
      sub4: String(row.subId4 ?? ""),
      sub5: String(row.subId5 ?? ""),
      event_id: multi,
      event_name: multi && name.includes(" · ") ? name.slice(name.lastIndexOf(" · ") + 3) : "",
    },
  }
}

/**
 * Queue (and send soon) the reward postback for a conversion whose status an
 * admin or a reversal changed. Does nothing for conversions that didn't come
 * from an offerwall. A "rejected" one is only sent if the user was credited
 * (prepareReward checks that when it sends). Never throws.
 */
export async function queueRewardFor(conversionIds: number[], status: "confirmed" | "rejected"): Promise<void> {
  if (!conversionIds.length) return
  try {
    const { ensureOutboundTable, queuePostback, deliverSoon } = await import("@/lib/postback/outbound")
    await ensureOutboundTable()
    const ids: number[] = []
    for (const id of conversionIds) {
      const built = await rewardPayloadFor(db, id, status)
      if (!built) continue
      ids.push(
        await queuePostback({ kind: "reward", conversionId: id, event: status, offerwallId: built.offerwallId, payload: built.payload, requeue: true }),
      )
    }
    if (ids.length) deliverSoon(ids)
  } catch (e) {
    console.error("[reward-postback] queue failed", e)
  }
}
