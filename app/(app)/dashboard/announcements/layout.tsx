import type { ReactNode } from "react"
import { requireArea } from "@/lib/ops/access"

// Only admin teams with access to this area can open these pages.
export default async function AreaLayout({ children }: { children: ReactNode }) {
  await requireArea("announcements")
  return children
}
