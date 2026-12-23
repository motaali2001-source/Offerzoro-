"use client"

import { useState } from "react"
import { useSession, admin } from "@/lib/auth-client"
import { Button } from "@/components/ui/button"
import { ShieldAlert, Loader2 } from "lucide-react"
import { toast } from "sonner"

export function ImpersonationBanner() {
  const { data: session, isPending } = useSession()
  const [stopping, setStopping] = useState(false)

  // Better Auth sets `impersonatedBy` on the session when an admin is acting
  // as another user. If it's absent, there's nothing to show.
  const impersonatedBy = session?.session?.impersonatedBy

  if (isPending || !impersonatedBy) {
    return null
  }

  const handleStop = async () => {
    setStopping(true)
    try {
      const { error } = await admin.stopImpersonating()
      if (error) {
        toast.error(error.message || "Couldn't leave this account. Sign out and sign in again as yourself.")
        setStopping(false)
        return
      }
      // Back to the publishers list in the admin console.
      window.location.href = "/dashboard/affiliates"
    } catch {
      toast.error("Couldn't leave this account. Sign out and sign in again as yourself.")
      setStopping(false)
    }
  }

  return (
    <div className="sticky top-0 z-[60] flex items-center justify-center gap-3 bg-amber-500 px-4 py-2 text-sm font-medium text-[#FFC857]">
      <ShieldAlert className="h-4 w-4 shrink-0" />
      <span className="text-pretty">
        You are viewing as{" "}
        <strong>{session?.user?.name || session?.user?.email}</strong> (impersonation mode).
      </span>
      <Button
        size="sm"
        variant="outline"
        onClick={handleStop}
        disabled={stopping}
        className="h-7 border-amber-700 bg-[#FFC857]/[0.12] px-3 text-[#FFC857] hover:bg-amber-200"
      >
        {stopping ? <Loader2 className="h-3 w-3 animate-spin" /> : "Exit impersonation"}
      </Button>
    </div>
  )
}
