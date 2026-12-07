"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Check, Loader2, Pencil, ShieldCheck, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { setSupportName } from "@/app/actions/team"

/** "Publishers see you as Luka" with an inline editor (Support page). */
export function SupportNameBar({ userId, initial }: { userId: string; initial: string }) {
  const router = useRouter()
  const [name, setName] = useState(initial)
  const [draft, setDraft] = useState(initial)
  const [editing, setEditing] = useState(false)
  const [busy, start] = useTransition()

  function save() {
    start(async () => {
      const r = await setSupportName(userId, draft)
      if ("error" in r) return void toast.error(r.error)
      setName(r.name)
      setEditing(false)
      toast.success(`Publishers now see you as ${r.name}`)
      router.refresh()
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-white px-4 py-3 text-[13.5px] ring-1 ring-[#0F1222]/[0.06]">
      <ShieldCheck className="h-4 w-4 shrink-0 text-[#12B76A]" />
      {editing ? (
        <form
          className="flex flex-1 flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <span className="text-[#5F6479]">Publishers see you as</span>
          <Input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={24} className="h-9 w-40" autoFocus aria-label="Support name" />
          <Button type="submit" size="sm" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Check />} Save
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setDraft(name)
              setEditing(false)
            }}
          >
            <X /> Cancel
          </Button>
        </form>
      ) : (
        <>
          <p className="min-w-0 flex-1 text-[#5F6479]">
            Publishers see you as <b className="font-semibold text-[#0F1222]">{name}</b> from OfferZoro Support, never your name or email.
          </p>
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            <Pencil /> Change
          </Button>
        </>
      )}
    </div>
  )
}
