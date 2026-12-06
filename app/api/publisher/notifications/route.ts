import { panelJson } from "@/lib/panel/current"
import { markNoticesSeen, noticesFor } from "@/lib/panel/notifications"

// The bell polls this. Reads go through a route, not a server action, so a
// poll never holds up the router (server actions run one at a time).

export const dynamic = "force-dynamic"

export function GET() {
  return panelJson("notifications", (pub) => noticesFor(pub.id))
}

/** Mark everything up to now as seen. */
export function POST() {
  return panelJson("notifications seen", async (pub) => ({ seenAt: await markNoticesSeen(pub.id) }))
}
