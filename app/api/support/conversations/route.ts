import { NextResponse } from "next/server"
import { currentSupportPublisher } from "@/lib/support/publisher-identity"
import { publisherConversations } from "@/lib/support/store"

export const dynamic = "force-dynamic"

export async function GET() {
  const pub = await currentSupportPublisher()
  if (!pub) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const conversations = await publisherConversations(pub.affiliateId)
  const unread = conversations.reduce((t, c) => t + c.publisherUnread, 0)
  return NextResponse.json({ conversations, unread }, { headers: { "Cache-Control": "no-store" } })
}
