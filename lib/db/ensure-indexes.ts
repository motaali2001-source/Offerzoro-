import { pool } from "@/lib/db"
import { ensureBaseSchema } from "@/lib/db/bootstrap"

/**
 * Indexes for the lookups OfferZoro makes all the time: one publisher's
 * clicks, conversions, reversals and payouts; a click or conversion found by
 * its click ID; an offerwall user's rewards; the admin badge counts and
 * reports. Without them Postgres reads the whole table each time, which gets
 * slower as the tables grow (found with a load test on 3 million clicks).
 *
 * Runs at most once per server instance, after the response is sent, and
 * costs one catalog query when every index is already there. Each missing
 * index is built in its own short transaction: writes to that one table wait
 * while it builds (well under a second at today's sizes), and only one server
 * builds at a time. If a table is busy, the build gives up after a few
 * seconds and the next server start tries again. An index that `replaces` an
 * older one drops it in the same transaction, so a table never carries both.
 * Tables that don't exist yet (created on first use) are skipped until they do.
 */
export interface IndexSpec {
  name: string
  table: string
  ddl: string
  /** An older index this one makes redundant; dropped once this one exists. */
  replaces?: string
}

const idx = (name: string, table: string, ddl: string, replaces?: string): IndexSpec => ({ name, table, ddl, replaces })

export const PANEL_INDEXES: ReadonlyArray<IndexSpec> = [
  // Publisher panel: one publisher's history, newest first.
  idx("conversion_aff_created_idx", "conversion", `CREATE INDEX IF NOT EXISTS "conversion_aff_created_idx" ON "conversion" ("affiliateId", "createdAt" DESC)`),
  idx("click_aff_created_idx", "click", `CREATE INDEX IF NOT EXISTS "click_aff_created_idx" ON "click" ("affiliateId", "createdAt" DESC)`),
  idx("chargeback_aff_idx", "chargeback", `CREATE INDEX IF NOT EXISTS "chargeback_aff_idx" ON "chargeback" ("affiliateId", "createdAt" DESC)`),
  idx("payout_aff_idx", "payout", `CREATE INDEX IF NOT EXISTS "payout_aff_idx" ON "payout" ("affiliateId", "createdAt" DESC)`),
  idx("affiliate_user_idx", "affiliate", `CREATE INDEX IF NOT EXISTS "affiliate_user_idx" ON "affiliate" ("userId")`),

  // Postbacks: a click or conversion by its click ID.
  idx("conversion_click_idx", "conversion", `CREATE INDEX IF NOT EXISTS "conversion_click_idx" ON "conversion" ("clickId")`),
  idx("offerwall_click_click_idx", "offerwall_click", `CREATE INDEX IF NOT EXISTS "offerwall_click_click_idx" ON "offerwall_click" ("clickId")`),
  idx("chargeback_conversion_idx", "chargeback", `CREATE INDEX IF NOT EXISTS "chargeback_conversion_idx" ON "chargeback" ("conversionId")`),

  // Tracking links: is this offer assigned to this publisher?
  idx("affiliate_offer_aff_offer_idx", "affiliate_offer", `CREATE INDEX IF NOT EXISTS "affiliate_offer_aff_offer_idx" ON "affiliate_offer" ("affiliateId", "offerId")`),

  // Offerwalls: one user's rewards (every wall open and balance check), the
  // admin's user list and the "users on one IP" check.
  idx("offerwall_click_wall_created_idx", "offerwall_click", `CREATE INDEX IF NOT EXISTS "offerwall_click_wall_created_idx" ON "offerwall_click" ("offerwallId", "createdAt" DESC)`),
  idx("offerwall_click_wall_user_idx", "offerwall_click", `CREATE INDEX IF NOT EXISTS "offerwall_click_wall_user_idx" ON "offerwall_click" ("offerwallId", "externalUserId", "createdAt" DESC)`),
  idx("offerwall_click_wall_ip_idx", "offerwall_click", `CREATE INDEX IF NOT EXISTS "offerwall_click_wall_ip_idx" ON "offerwall_click" ("offerwallId", "ipAddress")`),

  // Admin reports count clicks by day, publisher and offer straight from
  // these (no table reads), so they replace the plain date indexes.
  idx("click_created_cover_idx", "click", `CREATE INDEX IF NOT EXISTS "click_created_cover_idx" ON "click" ("createdAt") INCLUDE ("affiliateId", "offerId", "country")`, "click_created_idx"),
  idx("offerwall_click_created_cover_idx", "offerwall_click", `CREATE INDEX IF NOT EXISTS "offerwall_click_created_cover_idx" ON "offerwall_click" ("createdAt") INCLUDE ("offerwallId", "offerId", "country")`, "offerwall_click_created_idx"),
  idx("conversion_created_idx", "conversion", `CREATE INDEX IF NOT EXISTS "conversion_created_idx" ON "conversion" ("createdAt")`),

  // Admin badge counts and review queues: only the rows waiting for someone.
  idx("conversion_pending_idx", "conversion", `CREATE INDEX IF NOT EXISTS "conversion_pending_idx" ON "conversion" ("createdAt" DESC) WHERE "status" = 'pending'`),
  idx("outbound_postback_open_idx", "outbound_postback", `CREATE INDEX IF NOT EXISTS "outbound_postback_open_idx" ON "outbound_postback" ("updated_at" DESC) WHERE "status" IN ('failed', 'retry', 'queued', 'sending')`),
  idx("outbound_postback_updated_idx", "outbound_postback", `CREATE INDEX IF NOT EXISTS "outbound_postback_updated_idx" ON "outbound_postback" ("updated_at" DESC)`),
  idx("postback_log_source_idx", "postback_log", `CREATE INDEX IF NOT EXISTS "postback_log_source_idx" ON "postback_log" ("source", "created_at" DESC)`),

  // Sign-in: sessions, passwords and email codes by user or address.
  idx("session_user_idx", "session", `CREATE INDEX IF NOT EXISTS "session_user_idx" ON "session" ("userId")`),
  idx("account_user_idx", "account", `CREATE INDEX IF NOT EXISTS "account_user_idx" ON "account" ("userId")`),
  idx("verification_identifier_idx", "verification", `CREATE INDEX IF NOT EXISTS "verification_identifier_idx" ON "verification" ("identifier")`),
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

/** Indexes still to build (or older ones still to drop), skipping tables that don't exist yet. */
export async function pendingIndexes(): Promise<IndexSpec[]> {
  const names = PANEL_INDEXES.flatMap((s) => (s.replaces ? [s.name, s.replaces] : [s.name]))
  const tables = [...new Set(PANEL_INDEXES.map((s) => s.table))]
  const [have, existing] = await Promise.all([
    pool.query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes WHERE schemaname = current_schema() AND indexname = ANY($1::text[])`,
      [names],
    ),
    pool.query<{ relname: string }>(
      `SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = current_schema() AND c.relkind IN ('r', 'p') AND c.relname = ANY($1::text[])`,
      [tables],
    ),
  ])
  const present = new Set(have.rows.map((r) => r.indexname))
  const tableExists = new Set(existing.rows.map((r) => r.relname))
  return PANEL_INDEXES.filter(
    (s) => tableExists.has(s.table) && (!present.has(s.name) || (s.replaces !== undefined && present.has(s.replaces))),
  )
}

async function addMissingIndexes(): Promise<void> {
  await ensureBaseSchema()
  const missing = await pendingIndexes()
  if (!missing.length) return

  const failed: string[] = []
  const client = await pool.connect()
  try {
    for (const spec of missing) {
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
        await client.query(spec.ddl)
        if (spec.replaces) await client.query(`DROP INDEX IF EXISTS "${spec.replaces}"`)
        await client.query("COMMIT")
        console.log(`[schema] Added index ${spec.name}${spec.replaces ? ` (replacing ${spec.replaces})` : ""} in ${Date.now() - started} ms`)
      } catch (error) {
        // A busy table (lock timeout) shouldn't hold up the other indexes.
        await client.query("ROLLBACK").catch(() => {})
        failed.push(`${spec.name}: ${error instanceof Error ? error.message : String(error)}`)
      }
    }
  } finally {
    client.release()
  }
  if (failed.length) throw new Error(`Some indexes weren't added yet (next server start tries again): ${failed.join("; ")}`)
}
