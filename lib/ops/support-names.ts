import { sql } from "drizzle-orm"
import { db } from "@/lib/db"

/**
 * Publishers never see an admin's real name or email in support. Each admin
 * has a friendly first name instead ("Luka from OfferZoro Support"), picked
 * from this list and changeable on the Team page.
 */
export const SUPPORT_NAME_POOL = [
  "Luka", "Allen", "Maya", "Noah", "Zara", "Leo", "Aria", "Ethan", "Isla", "Kai", "Nina", "Ryan",
  "Sara", "Adam", "Mia", "Omar", "Lena", "Theo", "Ava", "Sam", "Ella", "Max", "Ivy", "Ben",
] as const

export const SUPPORT_TEAM_LABEL = "OfferZoro Support"

type Rows = { rows?: Record<string, unknown>[] }

/** Letters, spaces, dots, hyphens and apostrophes; 2–24 characters; never an email or a number. */
export function cleanSupportName(input: string): string | null {
  const name = String(input ?? "").trim().replace(/\s+/g, " ")
  if (name.length < 2 || name.length > 24) return null
  if (!/^[\p{L}][\p{L} .'-]*$/u.test(name)) return null
  return name
}

/** Gives every admin without a support name an unused one from the list. */
export async function assignMissingSupportNames(): Promise<void> {
  const res = (await db.execute(sql`select "user_id", "support_name" from "admin_member" order by "created_at", "user_id"`)) as Rows
  const list = res.rows ?? []
  const used = new Set(list.map((r) => String(r.support_name ?? "")).filter(Boolean))
  for (const r of list) {
    if (r.support_name) continue
    const free = SUPPORT_NAME_POOL.find((n) => !used.has(n)) ?? SUPPORT_NAME_POOL[Math.floor(Math.random() * SUPPORT_NAME_POOL.length)]
    used.add(free)
    await db.execute(sql`update "admin_member" set "support_name" = ${free} where "user_id" = ${String(r.user_id)} and "support_name" is null`)
  }
}
