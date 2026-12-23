"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Loader2, SlidersHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Panel } from "@/components/shared/ui-kit"
import { saveOfferwallRules, updateOfferwallGlobalSettings } from "@/app/actions/admin-offerwall"
import type { WallRules } from "@/lib/ops/wall-rules"

/**
 * Rules every publisher's walls follow: the default reward rate, how many
 * walls each publisher may have, the allowed rate range and whether new
 * walls wait for approval. Margin and conversion approval stay in Settings.
 */
export function OfferwallGlobalSettings({
  initialDefaultPoints = 100,
  initialRules,
  canEdit = true,
}: {
  initialDefaultPoints?: number
  initialRules: WallRules
  canEdit?: boolean
}) {
  const [points, setPoints] = useState(String(initialDefaultPoints))
  const [maxWalls, setMaxWalls] = useState(String(initialRules.maxWalls))
  const [minRate, setMinRate] = useState(String(initialRules.minRate))
  const [maxRate, setMaxRate] = useState(String(initialRules.maxRate))
  const [approval, setApproval] = useState(initialRules.requireApproval)
  const [busy, start] = useTransition()

  function save(e: React.FormEvent) {
    e.preventDefault()
    const n = Number.parseInt(points, 10)
    const lo = Number.parseInt(minRate, 10)
    const hi = Number.parseInt(maxRate, 10)
    const walls = Number.parseInt(maxWalls, 10)
    if (!Number.isFinite(n) || n < 1) return toast.error("Use at least 1 point per $1")
    if (!Number.isFinite(walls) || walls < 1 || walls > 50) return toast.error("Walls per publisher: 1 to 50")
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo < 1 || hi < lo) return toast.error("The highest rate must be at least the lowest")
    if (n < lo || n > hi) return toast.error("The default rate must sit inside the allowed range")
    start(async () => {
      try {
        await updateOfferwallGlobalSettings({ defaultPointsPerDollar: n })
        const saved = await saveOfferwallRules({ maxWalls: walls, minRate: lo, maxRate: hi, requireApproval: approval })
        setMinRate(String(saved.minRate))
        setMaxRate(String(saved.maxRate))
        setMaxWalls(String(saved.maxWalls))
        toast.success("Offerwall rules saved")
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Couldn't save")
      }
    })
  }

  const field = "block text-[12.5px] font-medium text-[#A3A1B5]"

  return (
    <Panel
      icon={SlidersHorizontal}
      title="Offerwall rules"
      description={
        <>
          What publishers can do with their walls. Changes apply to new walls and the next time a publisher saves. Your margin and conversion approval are in{" "}
          <Link href="/dashboard/settings" className="font-medium text-[#B9A9FF] hover:underline">
            Settings
          </Link>
          .
        </>
      }
    >
      <form onSubmit={save} className="space-y-5">
        <fieldset disabled={!canEdit || busy} className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <label className="space-y-1.5">
            <span className={field}>Default points per $1</span>
            <Input type="number" min="1" step="1" value={points} onChange={(e) => setPoints(e.target.value)} />
          </label>
          <label className="space-y-1.5">
            <span className={field}>Lowest allowed rate</span>
            <Input type="number" min="1" step="1" value={minRate} onChange={(e) => setMinRate(e.target.value)} />
          </label>
          <label className="space-y-1.5">
            <span className={field}>Highest allowed rate</span>
            <Input type="number" min="1" step="1" value={maxRate} onChange={(e) => setMaxRate(e.target.value)} />
          </label>
          <label className="space-y-1.5">
            <span className={field}>Walls per publisher</span>
            <Input type="number" min="1" max="50" step="1" value={maxWalls} onChange={(e) => setMaxWalls(e.target.value)} />
          </label>
        </fieldset>
        <div className="flex items-start justify-between gap-4 rounded-2xl bg-[#8B6CFF]/[0.1] p-4 ring-1 ring-inset ring-white/[0.05]">
          <div>
            <p className="text-[14px] font-semibold text-[#ECEBF5]">New walls need approval</p>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-[#A3A1B5]">
              New walls start paused and show up at the top of the list with Approve and Turn down. The publisher is emailed either way.
            </p>
          </div>
          <Switch checked={approval} onCheckedChange={setApproval} disabled={!canEdit || busy} aria-label="New walls need approval" />
        </div>
        {canEdit ? (
          <Button type="submit" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />} Save rules
          </Button>
        ) : (
          <p className="text-[12.5px] text-[#A3A1B5]">Only Owners and the Offers &amp; tracking team can change these.</p>
        )}
      </form>
    </Panel>
  )
}
