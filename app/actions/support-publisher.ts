"use server"

import { currentSupportPublisher } from "@/lib/support/publisher-identity"
import { ownsConversation, publisherReply, publisherResolve, startConversation } from "@/lib/support/store"
import { SUPPORT_TOPICS } from "@/lib/ops/teams"

type Result<T = object> = ({ ok: true } & T) | { error: string }

export async function startSupportChat(topic: string, subject: string, body: string): Promise<Result<{ id: number; assignee: string | null }>> {
  const pub = await currentSupportPublisher()
  if (!pub) return { error: "Please sign in again." }
  if (!SUPPORT_TOPICS.some((t) => t.key === topic)) return { error: "Pick a topic." }
  if (body.trim().length < 2) return { error: "Tell us a bit more." }
  try {
    const res = await startConversation(pub, topic, subject, body)
    return { ok: true, id: res.id, assignee: res.assignee?.name ?? null }
  } catch (error) {
    console.error("[support] start", error)
    return { error: "Couldn't start the chat. Try again." }
  }
}

export async function sendSupportMessage(conversationId: number, body: string): Promise<Result> {
  const pub = await currentSupportPublisher()
  if (!pub) return { error: "Please sign in again." }
  if (!(await ownsConversation(pub.affiliateId, Number(conversationId)))) return { error: "Chat not found." }
  try {
    await publisherReply(pub, Number(conversationId), body)
    return { ok: true }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Couldn't send." }
  }
}

export async function closeSupportChat(conversationId: number, rating: number | null): Promise<Result> {
  const pub = await currentSupportPublisher()
  if (!pub) return { error: "Please sign in again." }
  if (!(await ownsConversation(pub.affiliateId, Number(conversationId)))) return { error: "Chat not found." }
  await publisherResolve(Number(conversationId), rating)
  return { ok: true }
}
