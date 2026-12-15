import { sql } from "drizzle-orm"
import { after } from "next/server"
import { db } from "@/lib/db"
import { readAppSetting, writeAppSetting } from "@/lib/app-settings"
import { getPausedSources } from "@/lib/network-control"
import { syncAllNetworks } from "@/lib/networks/registry"

// Offers from every connected network are refreshed every 30 minutes, so all
// offerwalls show current offers, payouts and countries. What starts it:
//  - an offerwall loading, a tracking-link click or the publisher Offers page,
//    when the last sync is over 30 minutes old (it runs after the answer has
//    gone out, so nobody waits for it);
//  - /api/sync-offers: the daily Vercel cron (Vercel's Hobby plan allows only
//    daily crons), the admin Sync offers button, or an outside scheduler
//    calling it every 30 minutes with the CRON_SECRET as a Bearer token.
// Only one sync runs at a time: whoever claims the slot first runs it.

export const SYNC_EVERY_MINUTES = 30
const LAST_KEY = "offer_sync:last"
const STATUS_KEY = "offer_sync:status"

export interface AutoSyncStatus {
  at: string
  trigger: string
  synced: number
  updated: number
  errors: string[]
}

/** Takes the sync slot if the last sync started over `seconds` ago. */
async function claim(seconds: number): Promise<boolean> {
  await readAppSetting(LAST_KEY) // makes sure the table exists
  const res = await db.execute(sql`
    insert into "app_setting" ("key", "value", "updated_at") values (${LAST_KEY}, ${new Date().toISOString()}, now())
    on conflict ("key") do update set "value" = excluded."value", "updated_at" = now()
    where "app_setting"."updated_at" < now() - make_interval(secs => ${seconds})
    returning "key"
  `)
  return res.rows.length > 0
}

/** Runs the sync of every connected network now if it's due (or always, with force). */
export async function syncOffersIfDue(trigger: string, opts: { force?: boolean } = {}) {
  // A forced run (scheduler or admin) only waits for one that started in the last 20 seconds.
  const ok = await claim(opts.force ? 20 : (SYNC_EVERY_MINUTES - 1) * 60)
  if (!ok) return { ran: false as const }
  const results = await syncAllNetworks(await getPausedSources())
  const n = (r: unknown, ...keys: string[]) => keys.reduce((s, k) => s + (Number((r as Record<string, unknown> | undefined)?.[k]) || 0), 0)
  const status: AutoSyncStatus = {
    at: new Date().toISOString(),
    trigger,
    synced: results.reduce((s, r) => s + n(r.result, "synced", "created"), 0),
    updated: results.reduce((s, r) => s + n(r.result, "updated"), 0),
    errors: results.filter((r) => !r.ok).map((r) => `${r.name}: ${r.error}`),
  }
  await writeAppSetting(STATUS_KEY, JSON.stringify(status)).catch(() => {})
  return { ran: true as const, results, status }
}

export async function getAutoSyncStatus(): Promise<AutoSyncStatus | null> {
  try {
    const raw = await readAppSetting(STATUS_KEY)
    return raw ? (JSON.parse(raw) as AutoSyncStatus) : null
  } catch {
    return null
  }
}

let lastCheck = 0

/**
 * Called whenever an offerwall loads its offers: if the last sync is over 30
 * minutes old, runs one after the response has gone out. Checked at most
 * once a minute per server instance, so busy walls add no load.
 */
export function syncOffersSoonIfDue() {
  if (Date.now() - lastCheck < 60_000) return
  lastCheck = Date.now()
  const run = () => syncOffersIfDue("activity").then(() => undefined, (e) => console.error("[auto-sync]", e))
  try {
    after(run)
  } catch {
    // Outside a request (shouldn't happen): run it now without waiting.
    void run()
  }
}
