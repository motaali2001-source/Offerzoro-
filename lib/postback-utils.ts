import { sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { getInboundPostbackToken } from '@/lib/settings'

/** A Drizzle transaction handle (the `tx` passed to `db.transaction`). */
export type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

// Networks sometimes send a macro they don't support back verbatim, e.g.
// `offer_id={offer_id}` or `sub1=[SUB1]`. Those are placeholders, not values.
const UNEXPANDED_MACRO = /^(\{\{?\s*[\w.\-]+\s*\}?\}|\[\s*[\w.\-]+\s*\]|\$\{\s*[\w.\-]+\s*\}|%[\w.\-]+%)$/

export function isUnexpandedMacro(value: string): boolean {
  return UNEXPANDED_MACRO.test(value.trim())
}

/** Normalize an incoming postback value: empty strings and unexpanded macros become null. */
export function cleanParam(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null
  const trimmed = value.trim()
  if (trimmed === '' || isUnexpandedMacro(trimmed)) return null
  return trimmed
}

const SECRET_PARAMS = new Set(['token', 'key', 'secret', 'signature', 'api_key', 'apikey'])

/**
 * The query string without secrets. Used for the stored `rawPostback` debug
 * field and for logs, so the inbound postback token is never written to the
 * database or to log output.
 */
export function redactSecrets(sp: URLSearchParams): string {
  const copy = new URLSearchParams()
  for (const [key, value] of sp.entries()) {
    if (!SECRET_PARAMS.has(key.toLowerCase())) copy.append(key, value)
  }
  return copy.toString()
}

/** True when the request carries the platform's global inbound postback token. */
export async function hasValidInboundToken(sp: URLSearchParams): Promise<boolean> {
  const token = sp.get('token') || sp.get('key') || sp.get('secret')
  if (!token) return false
  const expected = await getInboundPostbackToken()
  return !!expected && token === expected
}

/**
 * Serialize work on one conversion key (click id / transaction id) for the
 * rest of the transaction. Two copies of the same postback arriving at the
 * same time (network retries) wait for each other instead of both crediting.
 */
export async function lockConversionKey(tx: DbTx, key: string): Promise<void> {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${key}))`)
}
