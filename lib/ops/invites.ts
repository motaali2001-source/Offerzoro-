import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { hashToken } from "@/lib/ops/tokens"

/** True when the token is a live (unused, unexpired) admin invite for this email. */
export async function isPendingTeamInvite(token: string | null | undefined, email: string): Promise<boolean> {
  if (!token || token.length < 20 || !email) return false
  try {
    const res = await db.execute(sql`
      select 1 from "admin_invite"
      where "token_hash" = ${hashToken(token)} and lower("email") = ${email.toLowerCase()}
        and "accepted_at" is null and "revoked_at" is null and "expires_at" > now()
      limit 1
    `)
    return ((res as { rows?: unknown[] }).rows ?? []).length > 0
  } catch {
    return false
  }
}
