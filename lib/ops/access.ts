import { cache } from "react"
import { redirect } from "next/navigation"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { getRequestSession } from "@/lib/session"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { assignMissingSupportNames } from "@/lib/ops/support-names"
import { AREA_ACCESS, PERMISSIONS, type Area, type Permission, type Team, TEAMS } from "@/lib/ops/teams"

export * from "@/lib/ops/teams"

export interface AdminIdentity {
  userId: string
  name: string
  email: string
  team: Team
  available: boolean
  /** The name publishers see in support chat (never the real name or email). */
  supportName: string
}

const isTeam = (v: unknown): v is Team => typeof v === "string" && (TEAMS as readonly string[]).includes(v)

/**
 * The signed-in admin and their team, once per request. Null for anyone who
 * isn't an admin. An admin with no team yet (made admin before teams
 * existed, or through the invite code) is an owner.
 */
export const getAdminIdentity = cache(async (): Promise<AdminIdentity | null> => {
  const session = await getRequestSession()
  if (!session?.user) return null
  await ensureOpsSchema()
  const res = await db.execute(sql`
    select u."role", u."name", u."email", m."team", m."available", m."support_name"
    from "user" u left join "admin_member" m on m."user_id" = u."id"
    where u."id" = ${session.user.id}
  `)
  const row = res.rows[0] as { role?: string; name?: string; email?: string; team?: string | null; available?: boolean | null; support_name?: string | null } | undefined
  if (!row || row.role !== "admin") return null
  let team: Team = isTeam(row.team) ? row.team : "owner"
  if (!row.team) {
    await db.execute(sql`insert into "admin_member" ("user_id", "team") values (${session.user.id}, 'owner') on conflict do nothing`)
    team = "owner"
  }
  let supportName = row.support_name ?? null
  if (!supportName) {
    // New since this server started (e.g. just accepted an invite).
    await assignMissingSupportNames()
    const r = await db.execute(sql`select "support_name" from "admin_member" where "user_id" = ${session.user.id}`)
    supportName = ((r.rows[0] as { support_name?: string | null } | undefined)?.support_name ?? null) || "Support"
  }
  return {
    userId: session.user.id,
    name: row.name || "Admin",
    email: row.email || "",
    team,
    available: row.available ?? true,
    supportName,
  }
})

export function canArea(team: Team, area: Area): boolean {
  return AREA_ACCESS[area].includes(team)
}

export function can(team: Team, permission: Permission): boolean {
  return PERMISSIONS[permission].includes(team)
}

/** Throws unless the signed-in admin may do this. Returns who they are. */
export async function requirePermission(permission: Permission): Promise<AdminIdentity> {
  const me = await getAdminIdentity()
  if (!me) throw new Error("Unauthorized")
  if (!can(me.team, permission)) throw new Error("Your role can't do this. Ask an owner.")
  return me
}

/** For server pages: sends admins without access back to Overview. */
export async function requireArea(area: Area): Promise<AdminIdentity> {
  const me = await getAdminIdentity()
  if (!me) redirect("/admin/login")
  if (!canArea(me.team, area)) redirect(`/dashboard?denied=${area}`)
  return me
}
