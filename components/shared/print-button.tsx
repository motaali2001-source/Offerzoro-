"use client"

import { Printer } from "lucide-react"

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex h-11 items-center gap-2 rounded-full bg-[#0F1222] px-5 text-[14px] font-semibold text-white hover:bg-[#262A3D]"
    >
      <Printer className="h-4 w-4" /> Print or save as PDF
    </button>
  )
}
