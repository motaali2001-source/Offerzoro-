import { pool } from "@/lib/db"
import { ensureBaseSchema } from "@/lib/db/bootstrap"

/**
 * Indexes for the lookups the publisher panel and the postback endpoints make
 * on every request: one publisher's clicks, conversions, reversals and
 * payouts, and a click or conversion found by its click ID. Without them
 * Postgres reads the whole table each time, which gets slower as the tables
 * grow.
 *
 * Runs at most once per server instance, after the response is sent, and
 * costs one catalog query when every index is already there. Each missing
 * index is built in its own short transaction: writes to that one table wait
 * while it builds (well under a second at today's sizes), and only one server
 * builds at a time. If a table is busy, the build gives up after a few
 * seconds and the next server start tries again.
 */
export const PANEL_INDEXES: ReadonlyArray<readonly [name: string, ddl: string]> = [
  ["conversion_aff_created_idx", `CREATE INDEX IF NOT EXISTS "conversion_aff_created_idx" ON "conversion" ("affiliateId", "createdAt" DESC)`],
  ["conversion_click_idx", `CREATE INDEX IF NOT EXISTS "conversion_click_idx" ON "conversion" ("clickId")`],
  ["conversion_created_idx", `CREATE INDEX IF NOT EXISTS "conversion_created_idx" ON "conversion" ("createdAt")`],
  ["click_aff_created_idx", `CREATE INDEX IF NOT EXISTS "click_aff_created_idx" ON "click" ("affiliateId", "createdAt" DESC)`],
  ["click_created_idx", `CREATE INDEX IF NOT EXISTS "click_created_idx" ON "click" ("createdAt")`],
  ["offerwall_click_click_idx", `CREATE INDEX IF NOT EXISTS "offerwall_click_click_idx" ON "offerwall_click" ("clickId")`],
  ["offerwall_click_wall_created_idx", `CREATE INDEX IF NOT EXISTS "offerwall_click_wall_created_idx" ON "offerwall_click" ("offerwallId", "createdAt" DESC)`],
  ["offerwall_click_created_idx", `CREATE INDEX IF NOT EXISTS "offerwall_click_created_idx" ON "offerwall_click" ("createdAt")`],
  ["chargeback_aff_idx", `CREATE INDEX IF NOT EXISTS "chargeback_aff_idx" ON "chargeback" ("affiliateId", "createdAt" DESC)`],
  ["chargeback_conversion_idx", `CREATE INDEX IF NOT EXISTS "chargeback_conversion_idx" ON "chargeback" ("conversionId")`],
  ["payout_aff_idx", `CREATE INDEX IF NOT EXISTS "payout_aff_idx" ON "payout" ("affiliateId", "createdAt" DESC)`],
]

const LOCK = `hashtext('offerzoro:panel-indexes')`

let ensured: Promise<void> | null = null

export function ensurePanelIndexes(): Promise<void> {
  if (!ensured) {
    ensured = addMissingIndexes().catch((error) => {
      // Never break the caller; the next call tries again.
      ensured = null
      console.error("[schema] Could not add the panel indexes:", error)
    })
  }
  return ensured
}

async function addMissingIndexes(): Promise<void> {
  await ensureBaseSchema()
  const names = PANEL_INDEXES.map(([name]) => name)
  const have = await pool.query<{ indexname: string }>(
    `SELECT indexname FROM pg_indexes WHERE schemaname = current_schema() AND indexname = ANY($1::text[])`,
    [names],
  )
  const present = new Set(have.rows.map((r) => r.indexname))
  const missing = PANEL_INDEXES.filter(([name]) => !present.has(name))
  if (!missing.length) return

  const client = await pool.connect()
  try {
    for (const [name, ddl] of missing) {
      const started = Date.now()
      try {
        await client.query("BEGIN")
        // Transaction-level lock: it holds through connection poolers too.
        const lock = await client.query(`SELECT pg_try_advisory_xact_lock(${LOCK}) AS ok`)
        if (!lock.rows[0]?.ok) {
          // Another server is building them right now.
          await client.query("ROLLBACK")
          return
        }
        await client.query(`SET LOCAL lock_timeout = '5s'`)
        await client.query(`SET LOCAL statement_timeout = '120s'`)
        await client.query(ddl)
        await client.query("COMMIT")
        console.log(`[schema] Added index ${name} in ${Date.now() - started} ms`)
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {})
        throw error
      }
    }
  } finally {
    client.release()
  }
}
