"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"
import { ArrowUpRight, Loader2, Settings2, Trash2 } from "lucide-react"
import { CurrencyToken, textOn } from "@/components/offerwall/wall-theme"
import { cn } from "@/lib/utils"
import { deleteOfferwall } from "@/app/actions/offerwall"
import type { Offerwall } from "@/lib/db/schema"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"


const REVIEW_LABEL: Record<string, { text: string; cls: string; dot: string }> = {
  pending: { text: "In review", cls: "bg-[#F59E0B]/15 text-[#F6C454]", dot: "bg-[#F6C454]" },
  rejected: { text: "Needs changes", cls: "bg-[#EF4444]/15 text-[#FF8080]", dot: "bg-[#FF8080]" },
  suspended: { text: "Paused by our team", cls: "bg-[#EF4444]/15 text-[#FF8080]", dot: "bg-[#FF8080]" },
}

export function OfferwallList({ offerwalls, reviews = {}, maxWalls }: { offerwalls: Offerwall[]; reviews?: Record<number, string>; maxWalls?: number }) {
  const router = useRouter()
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [confirm, setConfirm] = useState<Offerwall | null>(null)
  const limit = maxWalls ?? 3
  const canCreate = offerwalls.length < limit

  async function handleDelete(wall: Offerwall) {
    setDeletingId(wall.id)
    try {
      await deleteOfferwall(wall.id)
      toast.success("Offerwall deleted")
      router.refresh()
    } catch {
      toast.error("Couldn't delete the offerwall. Please try again.")
    } finally {
      setDeletingId(null)
      setConfirm(null)
    }
  }

  return (
    <div className="oz-walls">
      {offerwalls.map((wall) => {
        const color = wall.primaryColor || "#6F52FF"
        const ctr = wall.totalImpressions > 0 ? (wall.totalClicks / wall.totalImpressions) * 100 : 0
        return (
          <article
            key={wall.id}
            className="relative overflow-hidden rounded-[22px] border border-white/[0.07] bg-[linear-gradient(180deg,rgba(255,255,255,0.04),rgba(255,255,255,0.014))]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-16 -top-20 h-56 w-72 rounded-full opacity-30"
              style={{ background: `radial-gradient(closest-side, ${color}, transparent)` }}
            />
            <div className="relative flex flex-col gap-4 p-4 sm:p-5">
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <span
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]"
                  style={{ background: color, color: textOn(color) }}
                >
                  <CurrencyToken className="h-6 w-6" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate text-[17px] font-semibold tracking-[-0.02em] text-white">{wall.name}</h3>
                    {(() => {
                      const rv = !wall.isActive ? REVIEW_LABEL[reviews[wall.id] ?? ""] : undefined
                      return (
                        <span
                          className={cn(
                            "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-medium",
                            wall.isActive ? "bg-[#10B981]/15 text-[#3DDC97]" : rv ? rv.cls : "bg-white/[0.06] text-white/50",
                          )}
                        >
                          <span className={cn("h-1.5 w-1.5 rounded-full", wall.isActive ? "bg-[#3DDC97]" : rv ? rv.dot : "bg-white/40")} />
                          {wall.isActive ? "Live" : rv ? rv.text : "Paused"}
                        </span>
                      )
                    })()}
                  </div>
                  <p className="mt-0.5 truncate text-[13px] text-white/50">
                    $1 = {wall.pointsPerDollar.toLocaleString("en-US")} {wall.currencyName} · {wall.theme === "light" ? "Light" : "Dark"} theme
                  </p>
                </div>
              </div>

              <dl className="grid grid-cols-3 gap-2 ">
                {[
                  ["Views", wall.totalImpressions.toLocaleString("en-US")],
                  ["Clicks", wall.totalClicks.toLocaleString("en-US")],
                  ["Conversions", wall.totalConversions.toLocaleString("en-US")],
                ].map(([k, v]) => (
                  <div key={k} className="min-w-0 rounded-xl bg-white/[0.05] px-1 py-3 text-center [overflow-wrap:anywhere]">
                    <dd className="font-display text-[16px] font-semibold tracking-[-0.03em] tabular-nums text-white">{v}</dd>
                    <dt className="text-[11.5px] text-oz-muted">{k}</dt>
                  </div>
                ))}
              </dl>

              <div className="flex items-center gap-2 md:shrink-0">
                <Button asChild variant="bright" className="h-10 flex-1 rounded-full px-5 font-semibold">
                  <Link href={`/publisher/offerwall/${wall.id}`}>
                    <Settings2 /> Manage
                  </Link>
                </Button>
                <Button asChild variant="frost" size="icon" className="h-10 w-10 rounded-full" aria-label={`Open ${wall.name}`}>
                  <a href={`/offerwall/${wall.apiKey}/demo_user`} target="_blank" rel="noopener noreferrer">
                    <ArrowUpRight />
                  </a>
                </Button>
                <Button
                  variant="frost"
                  size="icon"
                  onClick={() => setConfirm(wall)}
                  disabled={deletingId === wall.id}
                  aria-label={`Delete ${wall.name}`}
                  className="h-10 w-10 rounded-full text-[#FF8080] hover:text-[#FF9A9A]"
                >
                  {deletingId === wall.id ? <Loader2 className="animate-spin" /> : <Trash2 />}
                </Button>
              </div>
            </div>
            <p className="relative border-t border-white/[0.05] px-4 py-2.5 text-[12px] text-oz-muted sm:px-5">
              {wall.totalImpressions ? `${ctr.toFixed(1)}% click-through rate` : "No views yet"}
              <span className="mt-2 block h-1 overflow-hidden rounded-full bg-white/10">
                <span className="oz-progress block h-full" style={{background: color, width: `${Math.min(100, ctr)}%`}} />
              </span>
            </p>
          </article>
        )
      })}

      {!canCreate && (
        <p className="col-span-full px-1 pt-1 text-[13px] text-white/45">You&apos;re using all {limit} offerwall{limit === 1 ? "" : "s"}. Delete one to create another.</p>
      )}

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent className="rounded-[26px] border border-white/10 bg-[#0E0F17]">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{confirm?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the offerwall and its embed link for good. Any app or site using it will stop showing offers.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel asChild>
              <Button variant="frost" className="rounded-full">
                Keep it
              </Button>
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button variant="destructive" className="rounded-full" onClick={() => confirm && handleDelete(confirm)}>
                Delete offerwall
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
