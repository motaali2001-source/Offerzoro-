import type { ReactNode } from "react"
import { requireArea } from "@/lib/ops/access"

// Same people as the Postbacks page.
export default async function AreaLayout({ children }: { children: ReactNode }) {
  await requireArea("postbacks")
  return children
}
