import { createHmac, randomBytes } from "crypto"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"

// One secret key per publisher. Every postback OfferZoro sends them (reward
// postbacks from their offerwalls and conversion postbacks for tracking
// links) carries {signature} = HMAC-SHA256(user_id + payout + transaction_id),
// hex, with this key, using exactly the values sent in the URL.

let ready: Promise<void> | null = null
function ensureTable(): Promise<void> {
  if (!ready) {
    ready = db
      .execute(sql`
        create table if not exists "publisher_secret" (
          "affiliate_id" integer primary key,
          "secret" text not null,
          "created_at" timestamptz not null default now()
        )
      `)
      .then(() => undefined)
      .catch((e) => {
        ready = null
        throw e
      })
  }
  return ready
}

const newSecret = () => `ozs_${randomBytes(24).toString("hex")}`

/** The publisher's secret key, made on first use. */
export async function getPublisherSecret(affiliateId: number): Promise<string> {
  await ensureTable()
  const found = await db.execute(sql`select "secret" from "publisher_secret" where "affiliate_id" = ${affiliateId}`)
  const row = found.rows[0] as { secret: string } | undefined
  if (row) return row.secret
  await db.execute(sql`insert into "publisher_secret" ("affiliate_id", "secret") values (${affiliateId}, ${newSecret()}) on conflict do nothing`)
  const again = await db.execute(sql`select "secret" from "publisher_secret" where "affiliate_id" = ${affiliateId}`)
  return (again.rows[0] as { secret: string }).secret
}

export async function regeneratePublisherSecret(affiliateId: number): Promise<string> {
  await ensureTable()
  const secret = newSecret()
  await db.execute(sql`
    insert into "publisher_secret" ("affiliate_id", "secret") values (${affiliateId}, ${secret})
    on conflict ("affiliate_id") do update set "secret" = excluded."secret", "created_at" = now()
  `)
  return secret
}

export function postbackSignature(userId: string, payout: string, transactionId: string, secret: string): string {
  return createHmac("sha256", secret).update(`${userId}${payout}${transactionId}`).digest("hex")
}
