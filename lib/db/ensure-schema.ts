import { sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { ensureBaseSchema } from '@/lib/db/bootstrap'

/**
 * Self-healing schema check for the `conversion` table.
 *
 * The Drizzle schema (lib/db/schema.ts) lists every conversion column, and
 * Drizzle names ALL of them in every INSERT and in every `select()`. If the
 * live database is missing even one of them, every conversion write fails.
 * That is exactly what broke postbacks in production: `sub3`, `sub4` and
 * `sub5` were added to the schema but never to the database, so every
 * postback returned HTTP 500 with `column "sub3" of relation "conversion"
 * does not exist`.
 *
 * This adds any missing (nullable) columns. It runs at most once per server
 * instance and costs a single information_schema query when nothing is
 * missing. Safe to call from any request path.
 */
const CONVERSION_COLUMNS: ReadonlyArray<readonly [name: string, type: string]> = [
  ['publisherClickId', 'text'],
  ['transactionId', 'text'],
  ['country', 'text'],
  ['ipAddress', 'text'],
  ['offerName', 'text'],
  ['externalOfferId', 'text'],
  ['externalUserId', 'text'],
  ['sub1', 'text'],
  ['sub2', 'text'],
  ['sub3', 'text'],
  ['sub4', 'text'],
  ['sub5', 'text'],
  ['rawPostback', 'text'],
  ['publisherEarned', 'numeric(16, 4)'],
  ['userReward', 'numeric(12, 2)'],
  ['postbackStatus', 'text'],
  ['postbackUrl', 'text'],
  ['postbackResponse', 'text'],
  ['postbackSentAt', 'timestamp'],
]

let ensured: Promise<void> | null = null

export function ensureConversionColumns(): Promise<void> {
  if (!ensured) {
    ensured = addMissingConversionColumns().catch((error) => {
      // Never break the caller; allow a retry on the next call.
      ensured = null
      console.error('[schema] Could not verify conversion columns:', error)
    })
  }
  return ensured
}

async function addMissingConversionColumns(): Promise<void> {
  await ensureBaseSchema()
  const result = await db.execute(sql`
    SELECT column_name FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'conversion'
  `)
  const existing = new Set(
    (result.rows as Array<{ column_name: string }>).map((row) => row.column_name),
  )
  // Table not visible (wrong schema / no access): nothing safe to do here.
  if (existing.size === 0) return

  const missing = CONVERSION_COLUMNS.filter(([name]) => !existing.has(name))
  for (const [name, type] of missing) {
    // Identifiers and types come from the constant list above, never from input.
    await db.execute(sql.raw(`ALTER TABLE "conversion" ADD COLUMN IF NOT EXISTS "${name}" ${type}`))
  }
  if (missing.length > 0) {
    console.log(`[schema] Added missing conversion columns: ${missing.map(([name]) => name).join(', ')}`)
  }
  await widenMoneyColumns()
}

/**
 * Money is kept to 4 decimals. Offerwall milestones often pay fractions of a
 * cent ($0.014), and 2-decimal columns rounded every one of them to $0.01,
 * so totals never matched the network's report. Widening a numeric column
 * keeps every existing value exactly. Runs once; later checks cost one query.
 */
const MONEY_COLUMNS: ReadonlyArray<readonly [table: string, column: string]> = [
  ['affiliate', 'pendingBalance'],
  ['affiliate', 'approvedBalance'],
  ['affiliate', 'balance'],
  ['affiliate', 'totalEarnings'],
  ['offer', 'payoutAmount'],
  ['offer', 'totalRevenue'],
  ['conversion', 'revenue'],
  ['conversion', 'payout'],
  ['conversion', 'publisherEarned'],
  ['chargeback', 'amount'],
]

async function narrowMoneyColumns(): Promise<Array<readonly [string, string]>> {
  const result = await db.execute(sql`
    SELECT table_name, column_name, numeric_scale FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name IN ('affiliate', 'offer', 'conversion', 'chargeback')
      AND data_type = 'numeric'
  `)
  const scale = new Map(
    (result.rows as Array<{ table_name: string; column_name: string; numeric_scale: number | null }>).map((r) => [
      `${r.table_name}.${r.column_name}`,
      r.numeric_scale === null ? 99 : Number(r.numeric_scale),
    ]),
  )
  return MONEY_COLUMNS.filter(([t, c]) => {
    const s = scale.get(`${t}.${c}`)
    return s !== undefined && s < 4
  })
}

async function widenMoneyColumns(): Promise<void> {
  await ensureBaseSchema()
  if ((await narrowMoneyColumns()).length === 0) return
  await db.transaction(async (tx) => {
    // One instance at a time; the others wait, then find nothing to do.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('offerzoro:widen-money-columns'))`)
    const result = await tx.execute(sql`
      SELECT table_name, column_name FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND table_name IN ('affiliate', 'offer', 'conversion', 'chargeback')
        AND data_type = 'numeric' AND coalesce(numeric_scale, 99) < 4
    `)
    const narrow = new Set((result.rows as Array<{ table_name: string; column_name: string }>).map((r) => `${r.table_name}.${r.column_name}`))
    const todo = MONEY_COLUMNS.filter(([t, c]) => narrow.has(`${t}.${c}`))
    for (const [table, column] of todo) {
      // Identifiers come from the constant list above, never from input.
      await tx.execute(sql.raw(`ALTER TABLE "${table}" ALTER COLUMN "${column}" TYPE numeric(16, 4)`))
    }
    if (todo.length) console.log(`[schema] Money columns now keep 4 decimals: ${todo.map(([t, c]) => `${t}.${c}`).join(', ')}`)
  })
}

let moneyEnsured: Promise<void> | null = null

/** For code paths that write money without touching conversions (offer sync). */
export function ensureMoneyPrecision(): Promise<void> {
  if (!moneyEnsured) {
    moneyEnsured = widenMoneyColumns().catch((error) => {
      moneyEnsured = null
      console.error('[schema] Could not widen money columns:', error)
    })
  }
  return moneyEnsured
}


/**
 * Publisher IDs are plain numbers: the account number (affiliate.id), the
 * same number AdBreak and other networks report as the user ID.
 * Older publishers had codes like "AFF-MUZUEIX04UYX". Those are kept in
 * legacyAffId so every link already shared keeps working, saved tracking
 * links are rewritten to the number, and new publishers get their number.
 * Runs once; after that it costs one query per server instance.
 */
let numericIds: Promise<void> | null = null

export function ensureNumericPublisherIds(): Promise<void> {
  if (!numericIds) {
    numericIds = migrateToNumericPublisherIds().catch((error) => {
      numericIds = null
      console.error('[schema] Could not switch publisher IDs to numbers:', error)
    })
  }
  return numericIds
}

async function migrateToNumericPublisherIds(): Promise<void> {
  await ensureBaseSchema()
  // One read answers both questions, and ALTER TABLE (which briefly locks
  // the table) only runs if the column is really missing.
  const check = await db.execute(sql`
    SELECT
      EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = current_schema() AND table_name = 'affiliate' AND column_name = 'legacyAffId') AS has_col,
      EXISTS (SELECT 1 FROM "affiliate" WHERE "visibleAffId" IS DISTINCT FROM id::text) AS pending
  `)
  const state = check.rows[0] as { has_col?: boolean; pending?: boolean } | undefined
  if (!state?.has_col) await db.execute(sql`ALTER TABLE "affiliate" ADD COLUMN IF NOT EXISTS "legacyAffId" text`)
  if (!state?.pending) return

  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('offerzoro:numeric-publisher-ids'))`)
    // Keep each old code so links that use it still find the publisher.
    await tx.execute(sql`
      UPDATE "affiliate" SET "legacyAffId" = "visibleAffId"
      WHERE "visibleAffId" IS NOT NULL AND "visibleAffId" !~ '^[0-9]+$' AND "legacyAffId" IS NULL
    `)
    // Saved tracking links show the number from now on.
    await tx.execute(sql`
      UPDATE "affiliate_offer"
      SET "trackingLink" = regexp_replace("trackingLink", 'aff_id=[^&#]*', 'aff_id=' || "affiliateId"::text, 'g')
      WHERE "trackingLink" ~ 'aff_id=' AND "trackingLink" !~ ('aff_id=' || "affiliateId"::text || '($|[&#])')
    `)
    // Two steps so a unique index on visibleAffId never sees a clash midway.
    await tx.execute(sql`UPDATE "affiliate" SET "visibleAffId" = 'tmp-' || id::text WHERE "visibleAffId" IS DISTINCT FROM id::text`)
    await tx.execute(sql`UPDATE "affiliate" SET "visibleAffId" = id::text WHERE "visibleAffId" = 'tmp-' || id::text`)
  })
  console.log('[schema] Publisher IDs are now account numbers')
}

/**
 * OfferZoro runs on AdBreak Media only. Once (recorded in app_migration), every
 * offer from any other source is paused and custom networks are switched
 * off. Nothing is deleted: past conversions, payouts and stats keep their
 * offer. Running once means an admin's later choices are never undone.
 */
let adbreakOnly: Promise<void> | null = null

export function ensureAdbreakOnly(): Promise<void> {
  if (!adbreakOnly) {
    adbreakOnly = runOnce('adbreak-only-2026-11', async (tx) => {
      const paused = await tx.execute(sql`
        UPDATE "offer" SET "status" = 'paused', "updatedAt" = now()
        WHERE lower(coalesce("externalSource", '')) <> 'adbreak' AND "status" = 'active'
        RETURNING id
      `)
      await tx.execute(sql`UPDATE "offerwall_network" SET "isActive" = false WHERE "isActive" = true`)
      console.log(`[schema] AdBreak only: paused ${paused.rows.length} offers from other sources`)
    }).catch((error) => {
      adbreakOnly = null
      console.error('[schema] Could not switch to AdBreak only:', error)
    })
  }
  return adbreakOnly
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/** Run a data change exactly once across all servers, recorded by name. */
async function runOnce(name: string, change: (tx: Tx) => Promise<void>): Promise<void> {
  await ensureBaseSchema()
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "app_migration" ("name" text PRIMARY KEY, "ran_at" timestamptz NOT NULL DEFAULT now())
  `)
  const done = await db.execute(sql`SELECT 1 FROM "app_migration" WHERE "name" = ${name}`)
  if (done.rows.length) return
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`offerzoro:migration:${name}`}))`)
    const again = await tx.execute(sql`SELECT 1 FROM "app_migration" WHERE "name" = ${name}`)
    if (again.rows.length) return
    await change(tx)
    await tx.execute(sql`INSERT INTO "app_migration" ("name") VALUES (${name})`)
  })
}
