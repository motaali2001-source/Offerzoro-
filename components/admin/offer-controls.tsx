"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Loader2, Pause, Play } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatMoney } from "@/lib/money"

async function patchOffer(id: number, body: Record<string, unknown>) {
  const res = await fetch(`/api/admin/offers/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
  if (!res.ok) throw new Error()
  return res.json()
}

export function OfferStatusButton({ id, status }: { id: number; status: string }) {
  const router = useRouter()
  const [busy, start] = useTransition()
  const live = status === "active"
  return (
    <Button
      variant="outline"
      disabled={busy}
      onClick={() =>
        start(async () => {
          try {
            await patchOffer(id, { status: live ? "paused" : "active" })
            toast.success(live ? "Offer paused: publishers can't send traffic to it" : "Offer is live again")
            router.refresh()
          } catch {
            toast.error("Couldn't change the offer")
          }
        })
      }
    >
      {busy ? <Loader2 className="animate-spin" /> : live ? <Pause /> : <Play />} {live ? "Pause offer" : "Make live"}
    </Button>
  )
}

/** The margin you keep on this one offer (blank = your Settings margin). */
export function OfferMarginEditor({ id, gross, cutPercent, defaultCut }: { id: number; gross: number; cutPercent: number | null; defaultCut: number }) {
  const router = useRouter()
  const [value, setValue] = useState(cutPercent === null ? "" : String(cutPercent))
  const [busy, start] = useTransition()
  const cut = value.trim() === "" ? defaultCut : Math.min(100, Math.max(0, Number(value) || 0))
  const net = gross * (1 - cut / 100)

  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        start(async () => {
          try {
            await patchOffer(id, { publisherCutPercent: value.trim() === "" ? null : Number(value) })
            toast.success("Margin for this offer saved")
            router.refresh()
          } catch {
            toast.error("Couldn't save the margin")
          }
        })
      }}
    >
      <label className="space-y-1.5">
        <span className="block text-[12.5px] font-medium text-[#5F6479]">Your margin on this offer (%)</span>
        <Input type="number" step="0.01" min="0" max="100" value={value} onChange={(e) => setValue(e.target.value)} placeholder={`${defaultCut} (default)`} className="w-44" />
      </label>
      <Button type="submit" size="sm" disabled={busy} className="mb-0.5">
        {busy && <Loader2 className="animate-spin" />} Save
      </Button>
      <p className="mb-1.5 text-[13px] text-[#5F6479]">
        Publishers see and earn <b className="font-semibold tabular-nums text-[#0F1222]">{formatMoney(net)}</b> of {formatMoney(gross)}
        {value.trim() === "" ? " (your default margin)" : ""}.
      </p>
    </form>
  )
}
