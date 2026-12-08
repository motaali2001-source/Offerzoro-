"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { AlertTriangle, Loader2, ShieldCheck, Trophy } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Panel } from "@/components/shared/ui-kit"
import { pinLevel, setReferralBlocked, setReferrer, type PublisherPrograms } from "@/app/actions/programs-admin"
import { GRADE } from "@/lib/programs/quality-grade"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

const money = (n: number) => formatMoney(n)

/** Admin publisher page: level (pin), referrals (link, block) and traffic quality. */
export function PublisherProgramsPanel({ affiliateId, data }: { affiliateId: number; data: PublisherPrograms }) {
  const router = useRouter()
  const [busy, start] = useTransition()
  const [refCode, setRefCode] = useState("")
  const { level, quality } = data
  const g = GRADE[quality.grade]
  const run = (fn: () => Promise<{ ok: true; message?: string } | { error: string }>, done: string) =>
    start(async () => {
      const r = await fn()
      if ("error" in r) return void toast.error(r.error)
      toast.success(r.message ?? done)
      router.refresh()
    })

  return (
    <Panel icon={Trophy} title="Level, referrals & quality" description="What this publisher sees under Rewards and Traffic quality.">
      <div className="space-y-4">
        {/* Level */}
        <div className="rounded-xl bg-[#F7F5FF] p-3.5 ring-1 ring-inset ring-[#0F1222]/[0.05]">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-oz-ink">
                {level.current.name}
                <span className="ml-1.5 font-normal text-oz-muted">{level.current.bonus > 0 ? `+${level.current.bonus}% bonus` : "no bonus"}</span>
              </p>
              <p className="text-[12.5px] text-oz-muted">
                {level.basis === "pinned"
                  ? "Pinned by an admin"
                  : level.basis === "last-month"
                    ? `From last month (${money(level.lastMonth)})`
                    : `This month ${money(level.thisMonth)}`}
                {level.next && level.basis !== "pinned" ? ` · ${money(level.toNext)} to ${level.next.name}` : ""}
                {!level.enabled ? " · levels are off" : ""}
              </p>
            </div>
            {data.canManage && (
              <select
                value={level.pinned ?? ""}
                disabled={busy}
                onChange={(e) => run(() => pinLevel(affiliateId, e.target.value || null), e.target.value ? "Level pinned" : "Level follows earnings again")}
                className="h-9 shrink-0 rounded-lg border border-oz-line bg-white px-2 text-[13px] text-oz-ink"
                aria-label="Pin level"
              >
                <option value="">By earnings</option>
                {level.levels.map((l) => (
                  <option key={l.key} value={l.key}>
                    Pin: {l.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          {level.bonusThisMonth > 0 && <p className="mt-1.5 text-[12.5px] text-oz-muted">Level bonus earned this month: {money(level.bonusThisMonth)}</p>}
        </div>

        {/* Referrals */}
        <div className="rounded-xl p-3.5 ring-1 ring-inset ring-[#0F1222]/[0.06]">
          <p className="text-[13px] text-oz-muted">
            Referred by{" "}
            {data.referredBy ? (
              <>
                <Link href={`/dashboard/affiliates/${data.referredBy.id}`} className="font-semibold text-oz-ink hover:underline">
                  {data.referredBy.name}
                </Link>{" "}
                ({data.referredBy.rate}%{data.referredBy.status !== "active" ? ", stopped" : ""}, paid {money(data.referredBy.earned)})
              </>
            ) : (
              <span className="text-oz-ink">no one</span>
            )}
          </p>
          {data.canManage && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {data.referredBy ? (
                <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => setReferrer(affiliateId, null), "Referrer removed")}>
                  Remove referrer
                </Button>
              ) : (
                <>
                  <Input value={refCode} onChange={(e) => setRefCode(e.target.value.trim())} placeholder="Referrer's publisher ID" className="h-9 w-48" />
                  <Button size="sm" variant="outline" disabled={busy || !refCode} onClick={() => run(() => setReferrer(affiliateId, refCode), "Referrer set")}>
                    Set referrer
                  </Button>
                </>
              )}
            </div>
          )}
          <p className="mt-3 text-[13px] text-oz-muted">
            Invited <b className="font-semibold text-oz-ink">{data.referrals.count}</b> publisher{data.referrals.count === 1 ? "" : "s"} (
            {data.referrals.active} active) · earned <b className="font-semibold text-oz-ink">{money(data.referrals.earnedTotal)}</b> from referrals
            {data.referrals.blocked ? " · blocked from the program" : ""}
          </p>
          {data.canManage && (
            <Button
              size="sm"
              variant="outline"
              className="mt-2"
              disabled={busy}
              onClick={() =>
                run(
                  () => setReferralBlocked(affiliateId, !data.referrals.blocked),
                  data.referrals.blocked ? "Invite link turned back on" : "Blocked from referrals",
                )
              }
            >
              {busy && <Loader2 className="animate-spin" />}
              {data.referrals.blocked ? "Allow referrals again" : "Block from referrals"}
            </Button>
          )}
        </div>

        {/* Quality */}
        <div className="rounded-xl p-3.5 ring-1 ring-inset ring-[#0F1222]/[0.06]">
          <div className="flex items-center gap-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[3px] text-[14px] font-semibold tabular-nums text-oz-ink"
              style={{ borderColor: g.color }}
            >
              {quality.early ? "—" : quality.score}
            </span>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-oz-ink">Traffic quality: {g.label}</p>
              <p className="text-[12.5px] text-oz-muted">
                {quality.metrics.approvalRate === null ? "No settled conversions" : `${Math.round(quality.metrics.approvalRate * 100)}% approved`} ·{" "}
                {quality.metrics.clicks.toLocaleString("en-US")} clicks, 30 days
              </p>
            </div>
            <Link href="/dashboard/fraud" className="ml-auto shrink-0 text-[12.5px] font-semibold text-[#4C2EE6] hover:underline">
              Fraud &amp; risk
            </Link>
          </div>
          {quality.issues.length > 0 ? (
            <ul className="mt-2.5 space-y-1">
              {quality.issues.slice(0, 3).map((i) => (
                <li key={i.key} className={cn("flex items-start gap-1.5 text-[12.5px]", i.severity === "high" ? "text-oz-bad" : "text-oz-warn")}>
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    {i.title} <span className="text-oz-muted">({i.detail})</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-oz-good">
              <ShieldCheck className="h-3.5 w-3.5" /> {quality.early ? "Not enough traffic to judge yet" : "No problems found"}
            </p>
          )}
        </div>
      </div>
    </Panel>
  )
}
