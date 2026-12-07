import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { getRequestSession } from "@/lib/session"

/** The signed-in publisher (for support chat), or null. */
export async function currentSupportPublisher(): Promise<{ affiliateId: number; userId: string; name: string; email: string } | null> {
  const session = await getRequestSession()
  if (!session?.user) return null
  const r = ((await db.execute(sql`select "id", "name", "email" from "affiliate" where "userId" = ${session.user.id} limit 1`)) as { rows?: Record<string, unknown>[] }).rows?.[0]
  if (!r) return null
  return { affiliateId: Number(r.id), userId: session.user.id, name: String(r.name || session.user.name || "Publisher"), email: String(r.email || session.user.email) }
}
