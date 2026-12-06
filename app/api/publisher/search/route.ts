import type { NextRequest } from "next/server"
import { panelJson } from "@/lib/panel/current"
import { searchPanel } from "@/lib/panel/search"

export const dynamic = "force-dynamic"

/** Quick search (Ctrl+K): offers and the publisher's own conversions. */
export function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") || "").slice(0, 80)
  return panelJson("search", (pub) => searchPanel(pub.id, q))
}
