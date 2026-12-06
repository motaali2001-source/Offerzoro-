import type { NextRequest } from "next/server"
import { panelJson, smartLinkUrl } from "@/lib/panel/current"
import { smartPreview } from "@/lib/smart-link"

export const dynamic = "force-dynamic"

/**
 * The publisher's smart link. With ?country=US&device=android it also says
 * where such a visitor would be sent.
 */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const country = params.get("country")
  return panelJson("smart link", async (pub) => ({
    url: smartLinkUrl(pub),
    preview: country ? await smartPreview(pub.id, country, params.get("device") || "any") : undefined,
  }))
}
