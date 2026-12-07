"use server"

import { revalidatePath } from "next/cache"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { sendBrandedEmail } from "@/lib/email"
import { logAudit } from "@/lib/ops/audit"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { getAdminIdentity, requirePermission, TEAM_INFO, TEAMS, type Team } from "@/lib/ops/access"
import { siteUrl } from "@/lib/panel/current"
import { hashToken, newToken } from "@/lib/ops/tokens"
import { cleanSupportName } from "@/lib/ops/support-names"

const rows = (r: unknown) => ((r as { rows?: Record<string, unknown>[] }).rows ?? []) as Record<string, unknown>[]
const iso = (v: unknown) => (v ? new Date(String(v)).toISOString() : null)
const ONLINE_MS = 5 * 60 * 1000
const INVITE_DAYS = 7

export interface TeamMember {
  userId: string
  name: string
  email: string
  team: Team
  available: boolean
  online: boolean
  lastSeenAt: string | null
  openChats: number
  joinedAt: string | null
  isMe: boolean
  /** The name publishers see in support chat. */
  supportName: string
}

export interface PendingInvite {
  id: number
  email: string
  team: Team
  invitedBy: string | null
  createdAt: string
  expiresAt: string
  expired: boolean
}

const isTeam = (v: unknown): v is Team => typeof v === "string" && (TEAMS as readonly string[]).includes(v)

/** Everyone on the admin team, for the Team page (owners) and for assigning chats (any admin). */
export async function listAdmins(): Promise<TeamMember[]> {
  const me = await getAdminIdentity()
  if (!me) throw new Error("Unauthorized")
  await ensureOpsSchema()
  const res = await db.execute(sql`
    select u."id", u."name", u."email", m."team", m."available", m."last_seen_at", m."created_at", m."support_name",
      (select count(*)::int from "support_conversation" c where c."assigned_to" = u."id" and c."status" <> 'resolved') as open_chats
    from "user" u join "admin_member" m on m."user_id" = u."id"
    where u."role" = 'admin'
    order by case m."team" when 'owner' then 0 when 'finance' then 1 when 'support' then 2 else 3 end, u."name"
  `)
  const now = Date.now()
  return rows(res).map((r) => {
    const seen = iso(r.last_seen_at)
    return {
      userId: String(r.id),
      name: String(r.name || r.email || "Admin"),
      email: String(r.email || ""),
      team: isTeam(r.team) ? r.team : "owner",
      available: r.available !== false,
      online: Boolean(seen && now - new Date(seen).getTime() < ONLINE_MS),
      lastSeenAt: seen,
      openChats: Number(r.open_chats ?? 0),
      joinedAt: iso(r.created_at),
      isMe: String(r.id) === me.userId,
      supportName: String(r.support_name || "Support"),
    }
  })
}

export async function getTeam(): Promise<{ members: TeamMember[]; invites: PendingInvite[] }> {
  await requirePermission("team.manage")
  const [members, inv] = await Promise.all([
    listAdmins(),
    db.execute(sql`
      select i."id", i."email", i."team", i."created_at", i."expires_at", u."name" as inviter
      from "admin_invite" i left join "user" u on u."id" = i."invited_by"
      where i."accepted_at" is null and i."revoked_at" is null
      order by i."created_at" desc
    `),
  ])
  const now = Date.now()
  return {
    members,
    invites: rows(inv).map((r) => ({
      id: Number(r.id),
      email: String(r.email),
      team: isTeam(r.team) ? r.team : "support",
      invitedBy: (r.inviter as string | null) ?? null,
      createdAt: iso(r.created_at)!,
      expiresAt: iso(r.expires_at)!,
      expired: new Date(String(r.expires_at)).getTime() < now,
    })),
  }
}

async function createInvite(email: string, team: Team, invitedBy: { userId: string; name: string }) {
  const token = newToken()
  const tokenHash = hashToken(token)
  await db.execute(sql`
    update "admin_invite" set "revoked_at" = now()
    where lower("email") = ${email} and "accepted_at" is null and "revoked_at" is null
  `)
  await db.execute(sql`
    insert into "admin_invite" ("email", "team", "token_hash", "invited_by", "expires_at")
    values (${email}, ${team}, ${tokenHash}, ${invitedBy.userId}, now() + make_interval(days => ${INVITE_DAYS}))
  `)
  const link = `${siteUrl()}/admin/invite/${token}`
  const sent = await sendBrandedEmail({
    to: email,
    subject: `${invitedBy.name} invited you to the OfferZoro admin team`,
    heading: "You're invited to OfferZoro",
    paragraphs: [
      `${invitedBy.name} added you to the OfferZoro admin team as ${TEAM_INFO[team].label}.`,
      `${TEAM_INFO[team].description} The link works for ${INVITE_DAYS} days.`,
    ],
    cta: { label: "Accept invite", url: link },
  }).catch(() => ({ success: false }))
  return { link, emailed: Boolean((sent as { success?: boolean }).success) }
}

export async function inviteAdmin(
  emailInput: string,
  teamInput: string,
): Promise<{ ok: true; link: string; emailed: boolean } | { error: string }> {
  const me = await requirePermission("team.manage")
  await ensureOpsSchema()
  const email = String(emailInput || "").trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address." }
  if (!isTeam(teamInput)) return { error: "Pick a role." }
  const existing = await db.execute(sql`select "role" from "user" where lower("email") = ${email} limit 1`)
  if ((rows(existing)[0]?.role as string | undefined) === "admin") return { error: "That person is already an admin." }
  const { link, emailed } = await createInvite(email, teamInput, me)
  await logAudit(me, "team.invite", `Invited ${email} as ${TEAM_INFO[teamInput].label}`, { type: "invite", id: email })
  revalidatePath("/dashboard/team")
  return { ok: true, link, emailed }
}

export async function renewInvite(id: number): Promise<{ ok: true; link: string; emailed: boolean } | { error: string }> {
  const me = await requirePermission("team.manage")
  const found = rows(await db.execute(sql`select "email", "team" from "admin_invite" where "id" = ${id} and "accepted_at" is null`))[0]
  if (!found || !isTeam(found.team)) return { error: "That invite is gone." }
  const { link, emailed } = await createInvite(String(found.email), found.team, me)
  await logAudit(me, "team.invite", `Sent a new invite link to ${found.email}`, { type: "invite", id: String(found.email) })
  revalidatePath("/dashboard/team")
  return { ok: true, link, emailed }
}

export async function revokeInvite(id: number): Promise<{ ok: true } | { error: string }> {
  const me = await requirePermission("team.manage")
  const res = await db.execute(sql`
    update "admin_invite" set "revoked_at" = now() where "id" = ${id} and "accepted_at" is null and "revoked_at" is null returning "email"
  `)
  const email = rows(res)[0]?.email
  if (!email) return { error: "That invite is already gone." }
  await logAudit(me, "team.invite_revoked", `Cancelled the invite for ${email}`, { type: "invite", id: String(email) })
  revalidatePath("/dashboard/team")
  return { ok: true }
}

async function ownerCount(): Promise<number> {
  const res = await db.execute(sql`
    select count(*)::int as n from "admin_member" m join "user" u on u."id" = m."user_id"
    where m."team" = 'owner' and u."role" = 'admin'
  `)
  return Number(rows(res)[0]?.n ?? 0)
}

export async function changeMemberTeam(userId: string, teamInput: string): Promise<{ ok: true } | { error: string }> {
  const me = await requirePermission("team.manage")
  if (!isTeam(teamInput)) return { error: "Pick a role." }
  const current = rows(await db.execute(sql`
    select m."team", u."name" from "admin_member" m join "user" u on u."id" = m."user_id" where m."user_id" = ${userId}
  `))[0]
  if (!current) return { error: "That admin is gone." }
  if (current.team === "owner" && teamInput !== "owner" && (await ownerCount()) <= 1) {
    return { error: "There must always be at least one owner." }
  }
  await db.execute(sql`update "admin_member" set "team" = ${teamInput} where "user_id" = ${userId}`)
  // Their chats move to the new team's queue on the next reply or reassignment.
  await logAudit(me, "team.role", `Changed ${current.name}'s role to ${TEAM_INFO[teamInput].label}`, { type: "admin", id: userId })
  revalidatePath("/dashboard/team")
  return { ok: true }
}

export async function removeMember(userId: string): Promise<{ ok: true } | { error: string }> {
  const me = await requirePermission("team.manage")
  const current = rows(await db.execute(sql`
    select m."team", u."name" from "admin_member" m join "user" u on u."id" = m."user_id" where m."user_id" = ${userId}
  `))[0]
  if (!current) return { error: "That admin is gone." }
  if (userId === me.userId) return { error: "You can't remove yourself. Ask another owner." }
  if (current.team === "owner" && (await ownerCount()) <= 1) return { error: "There must always be at least one owner." }
  await db.transaction(async (tx) => {
    await tx.execute(sql`update "user" set "role" = 'publisher' where "id" = ${userId}`)
    await tx.execute(sql`delete from "admin_member" where "user_id" = ${userId}`)
    // Sign them out everywhere, and put their open chats back in the team queue.
    await tx.execute(sql`delete from "session" where "userId" = ${userId}`)
    await tx.execute(sql`update "support_conversation" set "assigned_to" = null where "assigned_to" = ${userId} and "status" <> 'resolved'`)
  })
  await logAudit(me, "team.remove", `Removed ${current.name} from the admin team`, { type: "admin", id: userId })
  revalidatePath("/dashboard/team")
  return { ok: true }
}

/** Online for chats (new chats are assigned to you) or away. */
export async function setMyAvailability(available: boolean): Promise<{ ok: true }> {
  const me = await getAdminIdentity()
  if (!me) throw new Error("Unauthorized")
  await db.execute(sql`update "admin_member" set "available" = ${available}, "last_seen_at" = now() where "user_id" = ${me.userId}`)
  return { ok: true }
}

/**
 * Sets the name publishers see in support chat. Anyone can change their own;
 * owners can change anyone's. Messages already sent keep the name they had.
 */
export async function setSupportName(userId: string, input: string): Promise<{ ok: true; name: string } | { error: string }> {
  const me = await getAdminIdentity()
  if (!me) return { error: "Unauthorized" }
  if (userId !== me.userId) {
    try {
      await requirePermission("team.manage")
    } catch {
      return { error: "Only owners can change someone else's support name." }
    }
  }
  const name = cleanSupportName(input)
  if (!name) return { error: "Use 2–24 letters, like Luka or Allen. No emails or numbers." }
  await ensureOpsSchema()
  const taken = (await db.execute(sql`select 1 from "admin_member" where lower("support_name") = lower(${name}) and "user_id" <> ${userId} limit 1`)) as { rows?: unknown[] }
  if (taken.rows?.length) return { error: `A teammate already goes by ${name}. Pick another name so publishers can tell you apart.` }
  const res = (await db.execute(sql`update "admin_member" set "support_name" = ${name} where "user_id" = ${userId} returning "user_id"`)) as { rows?: unknown[] }
  if (!res.rows?.length) return { error: "That admin isn't on the team." }
  await logAudit(me, "team.support_name", userId === me.userId ? `Set their support name to ${name}` : `Set a teammate's support name to ${name}`, { type: "admin", id: userId })
  revalidatePath("/dashboard/team")
  revalidatePath("/dashboard/support")
  return { ok: true, name }
}
