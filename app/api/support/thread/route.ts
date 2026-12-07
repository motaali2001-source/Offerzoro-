import { NextRequest, NextResponse } from "next/server"
import { currentSupportPublisher } from "@/lib/support/publisher-identity"
import { forPublisher, getConversation, markSeenByPublisher, ownsConversation, publisherThread } from "@/lib/support/store"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const pub = await currentSupportPublisher()
  if (!pub) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const id = Number(request.nextUrl.searchParams.get("c"))
  const after = Number(request.nextUrl.searchParams.get("after") || 0)
  if (!Number.isInteger(id) || !(await ownsConversation(pub.affiliateId, id))) return NextResponse.json({ error: "Not found" }, { status: 404 })
  const [conversation, messages] = await Promise.all([getConversation(id), publisherThread(id, Number.isFinite(after) ? after : 0)])
  await markSeenByPublisher(id)
  // Publishers see support names only: never an admin's real name, email,
  // team or internal notes.
  return NextResponse.json(
    {
      conversation: conversation && forPublisher(conversation),
      messages,
    },
    { headers: { "Cache-Control": "no-store" } },
  )
}
