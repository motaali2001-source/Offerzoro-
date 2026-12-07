import Link from "next/link"
import { redirect } from "next/navigation"
import { CalendarClock, CheckCircle2, Clock3, FileText, Hourglass, PauseCircle, Receipt, Wallet } from "lucide-react"
import { EmptyNote, Label, MetricStrip, Screen, ScreenHeader, Surface, SurfaceHead } from "@/components/publisher/studio"
import { MethodCard } from "@/components/publisher/payout-method-editor"
import { loadPublisherWallet } from "@/lib/payouts/publisher"
import { formatRunDate } from "@/lib/payouts/config"
import { getRequestSession } from "@/lib/session"
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"
export const metadata = {
  title: "Payments | OfferZoro Publisher",
  description: "Your next payout, payout method and payout history",
}

const money = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })

const STATUS: Record<string, { label: string; tone: string }> = {
  pending: { label: "Being sent", tone: "bg-[#F6C454]/15 text-[#F6C454]" },
  approved: { label: "Being sent", tone: "bg-[#F6C454]/15 text-[#F6C454]" },
  processing: { label: "Being sent", tone: "bg-[#F6C454]/15 text-[#F6C454]" },
  completed: { label: "Paid", tone: "bg-[#3DDC97]/15 text-[#3DDC97]" },
  rejected: { label: "Returned", tone: "bg-[#FF8080]/15 text-[#FF8080]" },
  cancelled: { label: "Cancelled", tone: "bg-white/10 text-white/60" },
  failed: { label: "Failed", tone: "bg-[#FF8080]/15 text-[#FF8080]" },
}

export default async function PaymentsPage() {
  const session = await getRequestSession()
  if (!session?.user) redirect("/sign-in")
  const w = await loadPublisherWallet(session.user.id)
  if (!w) redirect("/publisher")

  const progress = w.minimum > 0 ? Math.min(100, (w.estimate.amount / w.minimum) * 100) : 100
  const soon = w.maturingSoon.slice(0, 6)

  return (
    <Screen>
      <ScreenHeader
        note="Payments"
        title="Your money"
        subtitle={`You're paid automatically: ${w.schedule.label.toLowerCase()}, for earnings older than ${w.schedule.holdDays} days. No need to request anything.`}
      />

      {w.hold.on && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#F6C454]/25 bg-[#F6C454]/[0.08] p-4">
          <PauseCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#F6C454]" />
          <div>
            <p className="text-[14.5px] font-semibold text-white">Your payouts are on hold</p>
            <p className="mt-0.5 text-[13.5px] text-white/60">{w.hold.reason ? `${w.hold.reason}. ` : ""}Your balance is safe. Message support and we'll sort it out.</p>
          </div>
        </div>
      )}

      <Surface className="overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(124,92,255,0.35),transparent)]" />
        <div className="relative grid gap-6 p-5 sm:p-7 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div>
            <Label>Next payout · {formatRunDate(w.schedule.nextRun)}</Label>
            <p className="mt-2 font-display text-[40px] font-semibold leading-none tracking-[-0.04em] text-white tabular-nums sm:text-[52px]">
              {money(w.estimate.ready ? w.estimate.net : w.estimate.amount)}
            </p>
            {w.estimate.ready ? (
              <p className="mt-3 flex items-center gap-2 text-[14px] text-[#3DDC97]">
                <CheckCircle2 className="h-4 w-4" /> On track: {w.method?.label} to {w.method?.destination}
              </p>
            ) : (
              <p className="mt-3 flex items-start gap-2 text-[14px] text-white/65">
                <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-[#F6C454]" /> {w.estimate.reason}
              </p>
            )}
            <div className="mt-5">
              <div className="flex justify-between text-[12.5px] text-white/45">
                <span>Ready to pay {money(w.estimate.amount)}</span>
                <span>Minimum {money(w.minimum)}</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/[0.07]">
                <div className="h-full rounded-full bg-[linear-gradient(90deg,#7C5CFF,#3DDC97)]" style={{ width: `${Math.max(progress, w.estimate.amount > 0 ? 4 : 0)}%` }} />
              </div>
            </div>
          </div>
          <dl className="space-y-2.5 rounded-2xl border border-white/[0.07] bg-black/20 p-4 text-[14px]">
            {[
              ["Balance", money(w.balance), "text-white"],
              [`Still in the ${w.schedule.holdDays}-day hold`, `− ${money(w.maturing)}`, "text-white/60"],
              ["Ready to pay", money(w.estimate.amount), "text-white"],
              [w.estimate.fee > 0 ? `${w.method?.label ?? "Method"} fee` : "Fee", w.estimate.fee > 0 ? `− ${money(w.estimate.fee)}` : "None", "text-white/60"],
            ].map(([k, v, tone]) => (
              <div key={k} className="flex items-center justify-between gap-3">
                <dt className="text-white/55">{k}</dt>
                <dd className={cn("font-medium tabular-nums", tone)}>{v}</dd>
              </div>
            ))}
            <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] pt-2.5">
              <dt className="font-semibold text-white">You get</dt>
              <dd className="font-display text-[18px] font-semibold tabular-nums text-[#C2B6FF]">{money(w.estimate.net)}</dd>
            </div>
          </dl>
        </div>
      </Surface>

      <MetricStrip
        items={[
          { label: "Paid out", value: money(w.paidOut), tone: "good", note: "All time" },
          { label: "Being sent", value: money(w.inPayout), note: w.inPayout > 0 ? "Arriving soon" : "Nothing right now" },
          { label: "Waiting for approval", value: money(w.pendingApproval), note: "Conversions in review" },
          { label: "Earned", value: money(w.lifetime), tone: "brand", note: "Approved, all time" },
        ]}
      />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Surface className="p-5 sm:p-6">
          <SurfaceHead label="Payout method" title={w.method ? "Where we send your money" : "Add where we should send your money"} className="mb-5" />
          <MethodCard methods={w.methods} current={w.method} />
        </Surface>

        <Surface className="p-5 sm:p-6">
          <SurfaceHead label="How payouts work" title={w.schedule.label} />
          <ul className="mt-4 space-y-3 text-[13.5px] text-white/65">
            <li className="flex gap-3">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-[#C2B6FF]" /> Payouts are created automatically on each payout day (India time) and usually arrive within 1–3 business days.
            </li>
            <li className="flex gap-3">
              <Hourglass className="mt-0.5 h-4 w-4 shrink-0 text-[#C2B6FF]" /> Earnings join a payout once their conversion is {w.schedule.holdDays} days old, so advertisers can confirm them.
            </li>
            <li className="flex gap-3">
              <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-[#C2B6FF]" /> Minimums: {w.methods.map((m) => `${m.label.split(" ")[0]} $${m.minimum}`).join(" · ")}.
            </li>
          </ul>
          {soon.length > 0 && (
            <div className="mt-5 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
              <Label>Becoming payable</Label>
              <ul className="mt-2.5 space-y-1.5 text-[13.5px]">
                {soon.map((m) => (
                  <li key={m.date} className="flex justify-between">
                    <span className="text-white/55">{formatRunDate(m.date)}</span>
                    <span className="font-medium tabular-nums text-white">{money(m.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Surface>
      </div>

      <Surface className="overflow-hidden">
        <div className="px-5 pt-5 sm:px-6">
          <SurfaceHead label="History" title="Your payouts" />
        </div>
        {w.payouts.length === 0 ? (
          <EmptyNote icon={Receipt} title="No payouts yet" text={`Your first payout is created on a payout day once you reach ${money(w.minimum)} in earnings older than ${w.schedule.holdDays} days.`} />
        ) : (
          <ul className="mt-4 divide-y divide-white/[0.06] border-t border-white/[0.06]">
            {w.payouts.map((p) => {
              const st = STATUS[p.status] ?? STATUS.cancelled
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 sm:px-6">
                  <span className="min-w-0 flex-1 basis-48">
                    <span className="block text-[14px] font-medium text-white">
                      {p.method} <span className="font-normal text-white/45">· {p.destination}</span>
                    </span>
                    <span className="block text-[12.5px] text-white/45">
                      #{p.id} · {day(p.processedAt ?? p.createdAt)}
                      {p.reference ? ` · Ref ${p.reference}` : ""}
                      {p.status === "rejected" && p.reason ? ` · ${p.reason}` : ""}
                    </span>
                  </span>
                  <span className={cn("rounded-full px-2.5 py-0.5 text-[12px] font-medium", st.tone)}>{st.label}</span>
                  <span className="w-28 text-right">
                    <span className="block font-display text-[16px] font-semibold tabular-nums text-white">{money(p.net)}</span>
                    {p.fee > 0 && <span className="block text-[11.5px] text-white/40">fee {money(p.fee)}</span>}
                  </span>
                  {p.status === "completed" ? (
                    <Link href={`/receipt/payout/${p.id}`} target="_blank" className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12.5px] font-medium text-[#C2B6FF] hover:bg-white/[0.05]">
                      <FileText className="h-3.5 w-3.5" /> Receipt
                    </Link>
                  ) : (
                    <span className="w-[74px]" />
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Surface>
    </Screen>
  )
}
