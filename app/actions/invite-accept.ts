"use server"

import { sql } from "drizzle-orm"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { logAudit } from "@/lib/ops/audit"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { TEAM_INFO, TEAMS, type Team } from "@/lib/ops/teams"
import { hashToken } from "@/lib/ops/tokens"
import { getRequestSession } from "@/lib/session"

// Public: the invite link itself is the permission. Everything is checked
// against the stored invite (hashed token, not expired, not used).

const rows = (r: unknown) => ((r as { rows?: Record<string, unknown>[] }).rows ?? []) as Record<string, unknown>[]

export interface InviteView {
  state: "valid" | "expired" | "used" | "missing"
  email: string
  team: Team
  teamLabel: string
  teamDescription: string
  inviterName: string | null
  hasAccount: boolean
  signedInEmail: string | null
}

async function loadInvite(token: string) {
  await ensureOpsSchema()
  if (!token || token.length < 20) return null
  const res = await db.execute(sql`
    select i."id", i."email", i."team", i."expires_at", i."accepted_at", i."revoked_at", u."name" as inviter
    from "admin_invite" i left join "user" u on u."id" = i."invited_by"
    where i."token_hash" = ${hashToken(token)} limit 1
  `)
  return rows(res)[0] ?? null
}

export async function getInvite(token: string): Promise<InviteView> {
  const inv = await loadInvite(token)
  const session = await getRequestSession().catch(() => null)
  const signedInEmail = session?.user?.email?.toLowerCase() ?? null
  if (!inv) {
    return { state: "missing", email: "", team: "support", teamLabel: "", teamDescription: "", inviterName: null, hasAccount: false, signedInEmail }
  }
  const team = (TEAMS as readonly string[]).includes(String(inv.team)) ? (inv.team as Team) : "support"
  const email = String(inv.email).toLowerCase()
  const acct = await db.execute(sql`select 1 from "user" where lower("email") = ${email} limit 1`)
  const state = inv.accepted_at || inv.revoked_at ? "used" : new Date(String(inv.expires_at)).getTime() < Date.now() ? "expired" : "valid"
  return {
    state: inv.revoked_at && !inv.accepted_at ? "missing" : state,
    email,
    team,
    teamLabel: TEAM_INFO[team].label,
    teamDescription: TEAM_INFO[team].description,
    inviterName: (inv.inviter as string | null) ?? null,
    hasAccount: rows(acct).length > 0,
    signedInEmail,
  }
}

async function finish(inviteId: number, userId: string, team: Team, name: string, email: string) {
  await db.transaction(async (tx) => {
    await tx.execute(sql`update "user" set "role" = 'admin', "emailVerified" = true where "id" = ${userId}`)
    await tx.execute(sql`
      insert into "admin_member" ("user_id", "team", "invited_by")
      select ${userId}, ${team}, "invited_by" from "admin_invite" where "id" = ${inviteId}
      on conflict ("user_id") do update set "team" = excluded."team"
    `)
    await tx.execute(sql`update "admin_invite" set "accepted_at" = now(), "accepted_user_id" = ${userId} where "id" = ${inviteId}`)
  })
  await logAudit({ userId, name }, "team.join", `${name} (${email}) joined as ${TEAM_INFO[team].label}`, { type: "admin", id: userId })
}

/** The signed-in person accepts (their email must match the invite). */
export async function acceptInvite(token: string): Promise<{ ok: true } | { error: string }> {
  const inv = await loadInvite(token)
  if (!inv || inv.accepted_at || inv.revoked_at) return { error: "This invite has already been used or cancelled." }
  if (new Date(String(inv.expires_at)).getTime() < Date.now()) return { error: "This invite has expired. Ask for a new one." }
  const session = await getRequestSession()
  if (!session?.user) return { error: "Sign in first." }
  if (session.user.email.toLowerCase() !== String(inv.email).toLowerCase()) {
    return { error: `This invite is for ${inv.email}. Sign in with that email.` }
  }
  const team = (TEAMS as readonly string[]).includes(String(inv.team)) ? (inv.team as Team) : "support"
  await finish(Number(inv.id), session.user.id, team, session.user.name || session.user.email, session.user.email)
  return { ok: true }
}

/** No account yet: create one for the invited email, already an admin. */
export async function createInvitedAdmin(token: string, nameInput: string, password: string): Promise<{ ok: true; email: string } | { error: string }> {
  const inv = await loadInvite(token)
  if (!inv || inv.accepted_at || inv.revoked_at) return { error: "This invite has already been used or cancelled." }
  if (new Date(String(inv.expires_at)).getTime() < Date.now()) return { error: "This invite has expired. Ask for a new one." }
  const email = String(inv.email).toLowerCase()
  const name = String(nameInput || "").trim().slice(0, 80)
  if (name.length < 2) return { error: "Enter your name." }
  if (String(password || "").length < 8) return { error: "Use at least 8 characters for your password." }
  const exists = await db.execute(sql`select 1 from "user" where lower("email") = ${email} limit 1`)
  if (rows(exists).length) return { error: "An account with this email already exists. Sign in instead." }
  try {
    const created = await auth.api.signUpEmail({ body: { email, password, name } })
    const userId = (created as { user?: { id?: string } }).user?.id
    if (!userId) return { error: "Couldn't create the account. Try again." }
    const team = (TEAMS as readonly string[]).includes(String(inv.team)) ? (inv.team as Team) : "support"
    await finish(Number(inv.id), userId, team, name, email)
    return { ok: true, email }
  } catch (error) {
    console.error("[invite] sign-up failed", error)
    return { error: error instanceof Error ? error.message : "Couldn't create the account. Try again." }
  }
}
