import { NextRequest, NextResponse } from "next/server"
import { currentSupportPublisher } from "@/lib/support/publisher-identity"
import { getConversation, markSeenByPublisher, ownsConversation, threadMessages } from "@/lib/support/store"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const pub = await currentSupportPublisher()
  if (!pub) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const id = Number(request.nextUrl.searchParams.get("c"))
  const after = Number(request.nextUrl.searchParams.get("after") || 0)
  if (!Number.isInteger(id) || !(await ownsConversation(pub.affiliateId, id))) return NextResponse.json({ error: "Not found" }, { status: 404 })
  const [conversation, messages] = await Promise.all([getConversation(id), threadMessages(id, Number.isFinite(after) ? after : 0)])
  await markSeenByPublisher(id)
  // Publishers see who helps them, not admin notes or internal routing.
  return NextResponse.json(
    {
      conversation: conversation && { ...conversation, publisherEmail: undefined, team: undefined },
      messages: messages.map((m) => (m.sender === "system" ? { ...m, body: m.body.replace(/ \((Owner|Finance|Support|Offers & tracking)\)/, "") } : m)),
    },
    { headers: { "Cache-Control": "no-store" } },
  )
}
