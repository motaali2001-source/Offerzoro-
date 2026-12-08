import type { ReactNode } from "react"
import { requireArea } from "@/lib/ops/access"

export default async function ReversalsLayout({ children }: { children: ReactNode }) {
  await requireArea("fraud")
  return children
}
