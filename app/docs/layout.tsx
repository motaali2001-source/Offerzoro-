import type { ReactNode } from "react"
import { MIDNIGHT_VIEWPORT } from "@/lib/midnight"

export const viewport = MIDNIGHT_VIEWPORT

export default function DocsLayout({ children }: { children: ReactNode }) {
  return children
}
