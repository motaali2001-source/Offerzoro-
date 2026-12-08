import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { getLevelsConfig } from "@/lib/programs/levels"
import { getReferralConfig } from "@/lib/programs/referrals"

const TZ = "Asia/Kolkata"

/** Overview card: levels and referrals this month, in four numbers. */
export async function programsSnapshot() {
  await ensureOpsSchema()
  const [levels, referral, r] = await Promise.all([
    getLevelsConfig(),
    getReferralConfig(),
    db.execute(sql`
      with m as (select date_trunc('month', now() at time zone ${TZ}) as start)
      select
        (select coalesce(sum(x."amount"), 0) from "conversion_bonus" x join "conversion" c on c."id" = x."conversion_id", m
           where c."status" = 'approved' and (x."created_at" at time zone ${TZ}) >= m.start) as bonus,
        (select count(distinct x."affiliate_id")::int from "conversion_bonus" x, m where (x."created_at" at time zone ${TZ}) >= m.start) as earning_bonus,
        (select count(*)::int from "referral", m where ("created_at" at time zone ${TZ}) >= m.start) as signups,
        (select coalesce(sum("amount"), 0) from "referral_earning", m where "status" = 'credited' and ("credited_at" at time zone ${TZ}) >= m.start) as referral_paid
    `),
  ])
  const x = ((r as { rows?: Record<string, unknown>[] }).rows ?? [])[0] ?? {}
  return {
    levelsOn: levels.enabled,
    referralsOn: referral.enabled,
    bonus: Number(x.bonus ?? 0),
    earningBonus: Number(x.earning_bonus ?? 0),
    signups: Number(x.signups ?? 0),
    referralPaid: Number(x.referral_paid ?? 0),
  }
}
