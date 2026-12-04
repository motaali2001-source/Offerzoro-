import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool, type PoolClient } from 'pg'
import * as schema from './schema'
import { databaseUrl } from './url'

export const pool = new Pool({
  connectionString: databaseUrl(),
  max: 10,
  // Keep open connections for a minute between requests. Opening a new one
  // (TCP + TLS + login) costs several round trips to the database; the
  // default 10 seconds closed them between most page views.
  idleTimeoutMillis: 60_000,
  connectionTimeoutMillis: 20_000,
  keepAlive: true,
})

// A connection dropped while idle (e.g. the database restarted) must not
// crash the server; the pool simply opens a new one next time.
pool.on('error', (err) => {
  console.error('[db] idle connection closed:', err.message)
})

// Neon pauses the database when nobody uses it. The first connection after
// that can fail while it wakes up ("Authentication timed out"). Retry those,
// so the visitor waits a moment instead of seeing an error.
const WAKING = /authentication timed out|econnreset|etimedout|connection terminated|terminating connection|couldn't connect to compute|timeout exceeded when trying to connect/i
const isWaking = (err: unknown) => {
  const e = err as { code?: string; message?: string } | undefined
  return !!e && (e.code === '08P01' || e.code === '57P01' || e.code === '57P03' || WAKING.test(String(e.message ?? '')))
}

const rawConnect = pool.connect.bind(pool) as () => Promise<PoolClient>

async function connectWithRetry(): Promise<PoolClient> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await rawConnect()
    } catch (err) {
      if (attempt >= 2 || !isWaking(err)) throw err
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)))
    }
  }
}

// pg calls connect() both with a callback (pool.query) and as a promise
// (transactions, the auth library); handle both.
;(pool as unknown as { connect: unknown }).connect = (
  cb?: (err: Error | undefined, client?: PoolClient, done?: (release?: unknown) => void) => void,
) => {
  const p = connectWithRetry()
  if (typeof cb !== 'function') return p
  p.then(
    (client) => cb(undefined, client, (release?: unknown) => client.release(release as Error | boolean | undefined)),
    (err) => cb(err as Error),
  )
  return undefined
}

export const db = drizzle(pool, { schema })
