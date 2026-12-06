import { sql } from "drizzle-orm"
import { db } from "@/lib/db"

// Small key/value settings that live outside platform_settings, so adding one
// never needs a column (and never breaks a `select()` on platform_settings).
// The table is created on first use.

let ready: Promise<void> | null = null

function ensureAppSettings(): Promise<void> {
  if (!ready) {
    ready = db
      .execute(sql`
        create table if not exists "app_setting" (
          "key" text primary key,
          "value" text not null,
          "updated_at" timestamptz not null default now()
        )
      `)
      .then(() => undefined)
      .catch((error) => {
        ready = null
        throw error
      })
  }
  return ready
}

/** A stored value, or null when it was never set. Throws if the database can't be read. */
export async function readAppSetting(key: string): Promise<string | null> {
  await ensureAppSettings()
  const result = await db.execute(sql`select "value" from "app_setting" where "key" = ${key} limit 1`)
  const row = result.rows[0] as { value?: string } | undefined
  return row?.value ?? null
}

export async function writeAppSetting(key: string, value: string): Promise<void> {
  await ensureAppSettings()
  await db.execute(sql`
    insert into "app_setting" ("key", "value", "updated_at") values (${key}, ${value}, now())
    on conflict ("key") do update set "value" = excluded."value", "updated_at" = now()
  `)
}

// ---------------------------------------------------------------- approval --

/**
 * What happens when a network (AdBreak) confirms a conversion:
 *  - "auto":   it is approved at once, the publisher is credited and their
 *              postback fires straight away (the default).
 *  - "manual": it waits as pending; the postback fires when an admin approves.
 * Applies to tracking-link and offerwall conversions alike.
 */
export type ConversionApprovalMode = "auto" | "manual"

let lastMode: ConversionApprovalMode | null = null

export async function getConversionApprovalMode(): Promise<ConversionApprovalMode> {
  try {
    const value = await readAppSetting("conversion_approval")
    lastMode = value === "manual" ? "manual" : "auto"
    return lastMode
  } catch (error) {
    // Money depends on this answer: use the last value read, or fail loudly
    // (the network then retries its postback) rather than guess.
    if (lastMode) return lastMode
    throw error
  }
}

export async function setConversionApprovalMode(mode: ConversionApprovalMode): Promise<void> {
  const value: ConversionApprovalMode = mode === "manual" ? "manual" : "auto"
  await writeAppSetting("conversion_approval", value)
  lastMode = value
}
