"use client"

import { useEffect } from "react"

/** Remembers an invite code from ?ref= for 30 days (the /r/ link sets it too). */
export function RefCapture({ code }: { code: string }) {
  useEffect(() => {
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(code)) return
    if (document.cookie.split("; ").some((c) => c.startsWith("oz_ref="))) return
    document.cookie = `oz_ref=${code}; max-age=${30 * 86400}; path=/; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`
  }, [code])
  return null
}
