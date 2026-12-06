"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Coins, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Panel } from "@/components/shared/ui-kit"
import { updateOfferwallGlobalSettings } from "@/app/actions/admin-offerwall"

/**
 * The one offerwall-wide default: how many points a new wall gives per $1.
 * Your margin and conversion approval live in Settings, in one place.
 */
export function OfferwallGlobalSettings({ initialDefaultPoints = 100 }: { initialDefaultPoints?: number }) {
  const [points, setPoints] = useState(String(initialDefaultPoints))
  const [busy, start] = useTransition()

  return (
    <Panel
      icon={Coins}
      title="Default reward rate"
      description={
        <>
          Points a new wall gives users for every $1 the publisher earns. Publishers can change it on their own wall. Your margin and conversion approval are in{" "}
          <Link href="/dashboard/settings" className="font-medium text-[#4C2EE6] hover:underline">
            Settings
          </Link>
          .
        </>
      }
    >
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          const n = Number.parseInt(points, 10)
          if (!Number.isFinite(n) || n < 1) {
            toast.error("Use at least 1 point per $1")
            return
          }
          start(async () => {
            try {
              await updateOfferwallGlobalSettings({ defaultPointsPerDollar: n })
              toast.success("Default reward rate saved")
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Couldn't save")
            }
          })
        }}
      >
        <label className="space-y-1.5">
          <span className="block text-[12.5px] font-medium text-[#5F6479]">Points per $1</span>
          <Input type="number" min="1" step="1" value={points} onChange={(e) => setPoints(e.target.value)} className="w-40" />
        </label>
        <Button type="submit" size="sm" disabled={busy} className="mb-0.5">
          {busy && <Loader2 className="animate-spin" />} Save
        </Button>
      </form>
    </Panel>
  )
}
