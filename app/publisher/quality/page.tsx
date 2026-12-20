import type { CSSProperties } from "react"
import { redirect } from "next/navigation"
import { AlertTriangle, CheckCircle2, Info, ShieldCheck } from "lucide-react"
import { getPublisherProfile } from "@/app/actions/publisher"
import { qualityReport } from "@/lib/programs/quality"
import { GRADE } from "@/lib/programs/quality-grade"
import { ReportsHeader } from "@/components/publisher/reports-header"
import { Label, MetricStrip, Screen, Surface } from "@/components/publisher/studio"
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"

const pct = (n: number | null) => (n === null ? "—" : `${(n * 100).toLocaleString("en-US", { maximumFractionDigits: n < 0.1 ? 1 : 0 })}%`)

function ScoreRing({ score, color, early }: { score: number; color: string; early: boolean }) {
  const size = 132
  const r = (size - 12) / 2
  const c = 2 * Math.PI * r
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" />
        {!early && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${c * (score / 100)} ${c}`}
          />
        )}
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="num text-[36px] font-semibold leading-none tracking-[-0.015em] tabular-nums text-oz-ink">{early ? "—" : score}</span>
        <span className="mt-1 text-[12.5px] text-oz-faint">out of 100</span>
      </span>
    </span>
  )
}

export default async function QualityPage() {
  const profile = await getPublisherProfile().catch(() => null)
  if (!profile || profile.status !== "active") redirect("/publisher")
  const q = await qualityReport(profile.id)
  const g = GRADE[q.grade]
  const m = q.metrics

  return (
    <Screen>
      <ReportsHeader active="/publisher/quality" />

      <section className="mn-edge relative overflow-hidden rounded-[26px] bg-oz-surface p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-28 -top-36 h-[400px] w-[500px] rounded-full"
          style={{
            background: `radial-gradient(closest-side, ${g.color}33, transparent)`,
          }}
        />
        <div aria-hidden="true" className="mn-grain" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          <ScoreRing score={q.score} color={g.color} early={q.early} />
          <div className="min-w-0">
            <Label>Traffic quality · last 30 days</Label>
            <p className="pz-tone mt-1.5 text-[32px] font-semibold tracking-[-0.015em]" style={{ "--tone": g.color } as CSSProperties}>
              {g.label}
            </p>
            <p className="mt-1 max-w-xl text-[15.5px] leading-relaxed text-oz-body">{g.text}</p>
          </div>
        </div>
      </section>

      <MetricStrip
        items={[
          {
            label: "Approved",
            value: pct(m.approvalRate),
            note: `${m.approved} of ${m.approved + m.reversed + m.rejected} settled`,
            tone: m.approvalRate !== null && m.approvalRate >= 0.85 ? "good" : m.approvalRate !== null && m.approvalRate < 0.6 ? "bad" : undefined,
          },
          {
            label: "Reversed by advertisers",
            value: pct(m.reversalRate),
            note: `${m.reversed} conversion${m.reversed === 1 ? "" : "s"}`,
            tone: m.reversalRate !== null && m.reversalRate > 0.1 ? "warn" : undefined,
          },
          {
            label: "Conversion rate",
            value: pct(m.cr),
            note: `network ${pct(m.networkCr)}`,
          },
          {
            label: "Different IPs",
            value: pct(m.uniqueIpShare),
            note: `of ${m.clicks.toLocaleString("en-US")} clicks`,
          },
        ]}
      />

      <Surface className="p-5 sm:p-6">
        <Label>{q.issues.length ? "What to improve" : "Checks"}</Label>
        {q.issues.length === 0 ? (
          <p className="mt-4 flex items-start gap-3 text-[15px] text-oz-body">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-oz-good" />
            {q.early
              ? "Nothing to flag yet. As your traffic grows, we check click patterns, conversion speed and reversals for you here."
              : "No problems found: clicks come from many different people, conversions take a normal amount of time, and advertisers rarely reverse them."}
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {q.issues.map((i) => (
              <li
                key={i.key}
                className={cn(
                  "rounded-2xl border p-4",
                  i.severity === "high" ? "border-oz-bad/25 bg-oz-bad/[0.06]" : "border-oz-warn/25 bg-oz-warn/[0.06]",
                )}
              >
                <p className="flex items-center gap-2 text-[15.5px] font-semibold text-oz-ink">
                  <AlertTriangle className={cn("h-4 w-4", i.severity === "high" ? "text-oz-bad" : "text-oz-warn")} /> {i.title}
                </p>
                <p className="mt-1 text-[14px] text-oz-muted">{i.detail}</p>
                {i.tip && <p className="mt-2 text-[14.5px] leading-relaxed text-oz-body">{i.tip}</p>}
              </li>
            ))}
          </ul>
        )}
      </Surface>

      {(q.problemOffers.length > 0 || q.problemSubs.length > 0) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {[
            {
              title: "Offers with reversals or rejections",
              rows: q.problemOffers,
            },
            {
              title: "Sub IDs with reversals or rejections",
              rows: q.problemSubs.map((r) => ({
                name: r.sub,
                reversed: r.reversed,
                rejected: r.rejected,
                total: r.total,
              })),
            },
          ].map((t) => (
            <Surface key={t.title} className="overflow-hidden">
              <p className="px-5 pb-3 pt-5 text-[15px] font-semibold text-oz-ink sm:px-6">{t.title}</p>
              {t.rows.length === 0 ? (
                <p className="border-t border-oz-ink/[0.06] px-5 py-4 text-[14px] text-oz-faint sm:px-6">None.</p>
              ) : (
                <table className="w-full border-t border-oz-ink/[0.06] text-[14px]">
                  <thead>
                    <tr className="text-left text-oz-faint">
                      <th className="px-5 py-2 font-medium sm:px-6">Name</th>
                      <th className="px-2 py-2 text-right font-medium">Reversed</th>
                      <th className="px-2 py-2 text-right font-medium">Rejected</th>
                      <th className="px-5 py-2 text-right font-medium sm:px-6">Of</th>
                    </tr>
                  </thead>
                  <tbody>
                    {t.rows.map((r) => (
                      <tr key={r.name} className="border-t border-oz-ink/[0.05] text-oz-body">
                        <td className="max-w-[180px] truncate px-5 py-2.5 sm:px-6">{r.name}</td>
                        <td className="px-2 py-2.5 text-right tabular-nums">{r.reversed}</td>
                        <td className="px-2 py-2.5 text-right tabular-nums">{r.rejected}</td>
                        <td className="px-5 py-2.5 text-right tabular-nums text-oz-muted sm:px-6">{r.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Surface>
          ))}
        </div>
      )}

      <Surface className="p-5 sm:p-6">
        <p className="flex items-start gap-3 text-[14.5px] leading-relaxed text-oz-muted">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-pz-soft" />
          <span>
            Advertisers pay for real people who really complete offers. Clean traffic keeps your conversions approved, helps you reach higher levels, and gets
            you better offers. Median time from click to conversion: <b className="font-semibold text-oz-ink">{m.medianSeconds}</b>.
          </span>
        </p>
        <p className="mt-2 flex items-start gap-3 text-[13.5px] text-oz-faint">
          <Info className="mt-0.5 h-4 w-4 shrink-0" /> Updated live from your last 30 days of clicks and conversions.
        </p>
      </Surface>
    </Screen>
  )
}
