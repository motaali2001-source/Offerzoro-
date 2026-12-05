"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"
import { ArrowUpRight, Coins, Loader2, Plus, Settings, Trash2 } from "lucide-react"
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

const MAX_OFFERWALLS = 3

export function OfferwallList({ offerwalls }: { offerwalls: Offerwall[] }) {
  const router = useRouter()
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [confirm, setConfirm] = useState<Offerwall | null>(null)
  const canCreate = offerwalls.length < MAX_OFFERWALLS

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
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {offerwalls.map((wall) => {
          const color = wall.primaryColor || "#6A4CFF"
          const ctr = wall.totalImpressions > 0 ? (wall.totalClicks / wall.totalImpressions) * 100 : 0
          return (
            <article
              key={wall.id}
              className="flex min-w-0 flex-col overflow-hidden rounded-[24px] bg-white ring-1 ring-[#1C1442]/[0.06] shadow-[0_18px_40px_-34px_rgba(28,20,66,0.35)]"
            >
              <div className="relative overflow-hidden bg-[#1C1442] px-5 pb-5 pt-5 text-white">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{ background: `radial-gradient(90% 120% at 100% 100%, ${color}88, transparent 65%)` }}
                />
                <div className="relative flex items-start justify-between gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl ring-1 ring-white/15" style={{ backgroundColor: `${color}33` }}>
                    <Coins className="h-5 w-5" style={{ color }} />
                  </span>
                  <span
                    className={
                      wall.isActive
                        ? "inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-2.5 py-1 text-[12px] font-semibold text-emerald-300"
                        : "inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[12px] font-semibold text-white/60"
                    }
                  >
                    <span className={wall.isActive ? "h-1.5 w-1.5 rounded-full bg-emerald-400" : "h-1.5 w-1.5 rounded-full bg-white/40"} />
                    {wall.isActive ? "Live" : "Paused"}
                  </span>
                </div>
                <h3 className="relative mt-4 truncate text-[19px] font-semibold tracking-[-0.025em]">{wall.name}</h3>
                <p className="relative mt-0.5 text-[13px] text-white/60">
                  $1 = {wall.pointsPerDollar.toLocaleString("en-US")} {wall.currencyName}
                </p>
              </div>

              <dl className="grid grid-cols-3 divide-x divide-[#1C1442]/[0.06] border-b border-[#1C1442]/[0.06]">
                {[
                  ["Views", wall.totalImpressions.toLocaleString("en-US")],
                  ["Clicks", wall.totalClicks.toLocaleString("en-US")],
                  ["Conversions", wall.totalConversions.toLocaleString("en-US")],
                ].map(([k, v]) => (
                  <div key={k} className="px-3 py-3.5 text-center">
                    <dd className="text-[17px] font-semibold tabular-nums tracking-[-0.02em]">{v}</dd>
                    <dt className="mt-0.5 text-[11.5px] text-[#6B6589]">{k}</dt>
                  </div>
                ))}
              </dl>

              <div className="flex items-center gap-2 p-4">
                <Button asChild className="flex-1">
                  <Link href={`/publisher/offerwall/${wall.id}`}>
                    <Settings /> Manage
                  </Link>
                </Button>
                <Button asChild variant="outline" size="icon" aria-label={`Open ${wall.name}`}>
                  <a href={`/offerwall/${wall.apiKey}`} target="_blank" rel="noopener noreferrer">
                    <ArrowUpRight />
                  </a>
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setConfirm(wall)}
                  disabled={deletingId === wall.id}
                  aria-label={`Delete ${wall.name}`}
                  className="text-rose-600 hover:text-rose-700"
                >
                  {deletingId === wall.id ? <Loader2 className="animate-spin" /> : <Trash2 />}
                </Button>
              </div>
              <p className="-mt-2 px-4 pb-4 text-[12px] text-[#6B6589]">{ctr.toFixed(1)}% of views turn into clicks</p>
            </article>
          )
        })}

        {canCreate && (
          <Link
            href="/publisher/offerwall/new"
            className="pressable flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-[24px] border-2 border-dashed border-[#1C1442]/12 bg-white/40 p-6 text-center hover:border-[#6A4CFF]/50 hover:bg-white"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EDE7FF] text-[#5537EE]">
              <Plus className="h-6 w-6" />
            </span>
            <span className="text-[15px] font-semibold">Create another offerwall</span>
            <span className="text-[13px] text-[#6B6589]">
              {MAX_OFFERWALLS - offerwalls.length} of {MAX_OFFERWALLS} left
            </span>
          </Link>
        )}
      </div>

      {!canCreate && (
        <p className="px-1 text-[13px] text-[#6B6589]">You&apos;re using all {MAX_OFFERWALLS} offerwalls. Delete one to create another.</p>
      )}

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{confirm?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the offerwall and its embed link for good. Any app or site using it will stop showing offers.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel asChild>
              <Button variant="outline">Keep it</Button>
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button variant="destructive" onClick={() => confirm && handleDelete(confirm)}>
                Delete offerwall
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
