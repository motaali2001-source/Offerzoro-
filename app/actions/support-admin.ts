"use server"

import { getAdminIdentity, can, TEAMS, type Team } from "@/lib/ops/access"
import { addSavedReply, adminReply, adminStart, assignTo, canSeeConversation, deleteSavedReply, setStatus } from "@/lib/support/store"

type Result<T = object> = ({ ok: true } & T) | { error: string }

async function me() {
  const m = await getAdminIdentity()
  if (!m) throw new Error("Unauthorized")
  return m
}

export async function adminSendMessage(conversationId: number, body: string, internal: boolean): Promise<Result> {
  const admin = await me()
  if (!(await canSeeConversation(admin, Number(conversationId)))) return { error: "You can't reply in this chat." }
  try {
    await adminReply(admin, Number(conversationId), String(body || ""), Boolean(internal))
    return { ok: true }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Couldn't send." }
  }
}

export async function adminSetConversationStatus(conversationId: number, status: "open" | "resolved"): Promise<Result> {
  const admin = await me()
  if (!(await canSeeConversation(admin, Number(conversationId)))) return { error: "Not allowed." }
  await setStatus(admin, Number(conversationId), status === "resolved" ? "resolved" : "open")
  return { ok: true }
}

/** target: an admin's user id, "me", or "team:<team>" to route it again. */
export async function adminAssignConversation(conversationId: number, target: string): Promise<Result> {
  const admin = await me()
  if (!(await canSeeConversation(admin, Number(conversationId)))) return { error: "Not allowed." }
  try {
    if (target.startsWith("team:")) {
      const team = target.slice(5)
      if (!(TEAMS as readonly string[]).includes(team)) return { error: "Unknown team." }
      await assignTo(admin, Number(conversationId), { team: team as Team })
    } else {
      const userId = target === "me" ? admin.userId : target
      if (userId !== admin.userId && !can(admin.team, "support.manage")) return { error: "Only Support and owners can assign chats to others. Move it to a team instead." }
      await assignTo(admin, Number(conversationId), { userId })
    }
    return { ok: true }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Couldn't assign." }
  }
}

export async function adminStartChat(affiliateId: number, subject: string, body: string): Promise<Result<{ id: number }>> {
  const admin = await me()
  try {
    const id = await adminStart(admin, Number(affiliateId), String(subject || ""), String(body || ""))
    return { ok: true, id }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Couldn't start the chat." }
  }
}

export async function saveSavedReply(title: string, body: string): Promise<Result> {
  const admin = await me()
  if (!can(admin.team, "support.manage")) return { error: "Only Support and owners can edit saved replies." }
  if (title.trim().length < 2 || body.trim().length < 2) return { error: "Add a title and the reply text." }
  await addSavedReply(admin, title, body)
  return { ok: true }
}

export async function removeSavedReply(id: number): Promise<Result> {
  const admin = await me()
  if (!can(admin.team, "support.manage")) return { error: "Only Support and owners can edit saved replies." }
  await deleteSavedReply(Number(id))
  return { ok: true }
}
