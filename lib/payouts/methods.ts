import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { logAudit } from "@/lib/ops/audit"
import { METHOD_INFO, type MethodKey } from "@/lib/payouts/config"

/**
 * Makes a payout method the publisher's default and keeps it on file. Every
 * method arrives here only after the publisher confirmed it with the code we
 * emailed them, so switching between kept methods needs no new code; any
 * change still starts the 24-hour wait before money can go to it.
 */
export async function applyPayoutMethod(affiliateId: number, method: MethodKey, details: string, who: { userId: string; name: string }) {
  await ensureOpsSchema()
  await db.transaction(async (tx) => {
    await tx.execute(sql`update "affiliate" set "payoutMethod" = ${method}, "payoutDetails" = ${details}, "updatedAt" = now() where "id" = ${affiliateId}`)
    await tx.execute(sql`
      insert into "publisher_meta" ("affiliate_id", "method_changed_at", "updated_at") values (${affiliateId}, now(), now())
      on conflict ("affiliate_id") do update set "method_changed_at" = now(), "updated_at" = now()
    `)
    await tx.execute(sql`
      insert into "payout_method_saved" ("affiliate_id", "method", "details") values (${affiliateId}, ${method}, ${details})
      on conflict ("affiliate_id", "method", "details") do nothing
    `)
  })
  await logAudit(who, "publisher.payout_method", `${who.name} changed their payout method to ${METHOD_INFO[method].label}`, { type: "publisher", id: affiliateId })
}
