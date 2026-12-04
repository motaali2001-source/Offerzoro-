import { pool } from '@/lib/db'
import { BASE_SCHEMA_SQL } from './base-schema'
import { hasDatabase } from './url'

/**
 * Creates every OfferZoro table the first time the app meets an EMPTY
 * database (a freshly connected Neon database, for example). On a database
 * that already has the tables it costs one tiny query per server instance and
 * changes nothing.
 *
 * Safe with many servers starting at once: the creation runs in a single
 * transaction behind an advisory lock, and re-checks after taking the lock.
 */
const TABLES_EXIST = `SELECT to_regclass('public."user"') IS NOT NULL AS ok`

let ready: Promise<void> | null = null

export function ensureBaseSchema(): Promise<void> {
  if (!hasDatabase()) return Promise.resolve()
  if (!ready) {
    ready = createTablesIfMissing().catch((error) => {
      // Allow a retry on the next call (e.g. the database was still waking up).
      ready = null
      console.error('[schema] Could not check or create the base tables:', error)
    })
  }
  return ready
}

async function createTablesIfMissing(): Promise<void> {
  const first = await pool.query(TABLES_EXIST)
  if (first.rows[0]?.ok) return

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(`SELECT pg_advisory_xact_lock(hashtext('offerzoro:base-schema'))`)
    const again = await client.query(TABLES_EXIST)
    if (!again.rows[0]?.ok) {
      await client.query(BASE_SCHEMA_SQL)
      console.log('[schema] Empty database: created all OfferZoro tables')
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}
