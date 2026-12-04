import { sql } from 'drizzle-orm'
import { db } from '@/lib/db'

/**
 * Networks an admin paused. Stored on the platform settings row so the
 * scheduled offer sync can skip them instead of re-activating their offers.
 */

let ensured: Promise<void> | null = null

function ensureColumn(): Promise<void> {
  if (!ensured) {
    ensured = (async () => {
      await db.execute(sql`alter table "platform_settings" add column if not exists "paused_networks" text[] not null default '{}'`)
      await db.execute(sql`insert into "platform_settings" ("id") values (1) on conflict ("id") do nothing`)
    })().catch((error) => {
      ensured = null
      throw error
    })
  }
  return ensured
}

export async function getPausedSources(): Promise<Set<string>> {
  try {
    await ensureColumn()
    const result = await db.execute(sql`select "paused_networks" from "platform_settings" where "id" = 1`)
    const row = (result as unknown as { rows: { paused_networks: string[] | null }[] }).rows?.[0]
    return new Set((row?.paused_networks ?? []).map((s) => s.toLowerCase()))
  } catch (error) {
    console.error('[networks] could not read paused networks:', error)
    return new Set()
  }
}

export async function setSourcePaused(source: string, paused: boolean): Promise<void> {
  await ensureColumn()
  const key = source.toLowerCase()
  if (paused) {
    await db.execute(sql`
      update "platform_settings"
      set "paused_networks" = array(select distinct unnest(array_append("paused_networks", ${key})))
      where "id" = 1
    `)
  } else {
    await db.execute(sql`update "platform_settings" set "paused_networks" = array_remove("paused_networks", ${key}) where "id" = 1`)
  }
}
