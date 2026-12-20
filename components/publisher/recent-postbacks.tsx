import { CheckCircle2, ChevronDown, Clock3, ExternalLink, XCircle } from "lucide-react"
import { getRecentPublisherPostbacks } from "@/app/actions/publisher"
import { EmptyNote, Label, StatusChip } from "@/components/publisher/studio"
import { LocalTime } from "@/components/shared/local-time"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

/** Delivery log: every call to the publisher's postback URL, newest first, grouped by day. */
export async function RecentPostbacks() {
  const postbacks = await getRecentPublisherPostbacks()
  const grouped = postbacks.reduce<Record<string, typeof postbacks>>((groups, postback) => {
    const key = new Date(postback.sentAt || postback.createdAt).toISOString().slice(0, 10)
    groups[key] = groups[key] || []
    groups[key].push(postback)
    return groups
  }, {})
  const days = Object.entries(grouped).sort(([a], [b]) => b.localeCompare(a))
  const dayLabel = (value: string) =>
    new Date(`${value}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })

  return (
    <section aria-label="Delivery log">
      <div className="mb-3">
        <Label>Delivery log</Label>
        <p className="mt-1.5 text-[17px] font-semibold tracking-[-0.015em] text-oz-ink">Every call we made to your URL</p>
        <p className="mt-0.5 text-[14px] text-oz-faint">Tap a call to see the exact URL and your server&apos;s reply. Days are in UTC.</p>
      </div>
      {postbacks.length === 0 ? (
        <div className="rounded-[22px] border border-dashed border-oz-ink/10">
          <EmptyNote icon={Clock3} title="No postbacks yet" text="Once a conversion is approved, every call to your URL shows up here." />
        </div>
      ) : (
        <div className="space-y-6">
          {days.map(([day, entries]) => (
            <div key={day}>
              <div className="mb-2 flex items-center gap-3">
                <h3 className="text-[14px] font-medium text-oz-muted">{dayLabel(day)}</h3>
                <span className="h-px flex-1 bg-oz-ink/[0.06]" />
                <span className="text-[13px] text-oz-faint">
                  {entries.length} call{entries.length === 1 ? "" : "s"}
                </span>
              </div>
              <ul className="overflow-hidden rounded-[20px] pz-card">
                {entries.map((postback, i) => {
                  const status = postback.status || "pending"
                  const Icon = status === "sent" ? CheckCircle2 : status === "failed" ? XCircle : Clock3
                  return (
                    <li key={postback.id} className={cn(i > 0 && "border-t border-oz-ink/[0.06]")}>
                      <details className="group">
                        <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 sm:px-5 [&::-webkit-details-marker]:hidden">
                          <span
                            className={cn(
                              "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                              status === "sent" ? "bg-oz-good/15 text-oz-good" : status === "failed" ? "bg-oz-bad/15 text-oz-bad" : "bg-oz-warn/15 text-oz-warn",
                            )}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[15px] font-medium text-oz-ink">{postback.offerName || "Offer conversion"}</p>
                            <p className="truncate text-[13.5px] text-oz-faint">
                              <LocalTime value={postback.sentAt || postback.createdAt} mode="time" /> · {formatMoney(postback.payout)} · click {postback.clickId || "—"}
                            </p>
                          </div>
                          <StatusChip status={status} />
                          <ChevronDown className="h-4 w-4 shrink-0 text-oz-faint transition-transform group-open:rotate-180" />
                        </summary>
                        <div className="space-y-2 px-4 pb-4 sm:px-5">
                          <div className="rounded-2xl bg-oz-canvas p-3">
                            <p className="text-[14px] font-medium text-oz-muted">Resolved URL</p>
                            <p className="mt-1 break-all font-mono text-[13px] leading-5 text-oz-body">{postback.url || "No resolved URL recorded"}</p>
                          </div>
                          <p className="break-words text-[13.5px] text-oz-muted">
                            <span className="text-oz-faint">Your server replied:</span> {postback.response || "—"}
                          </p>
                          {postback.url && (
                            <a href={postback.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[14px] font-medium text-pz-soft hover:text-oz-ink">
                              <ExternalLink className="h-3.5 w-3.5" /> Open URL
                            </a>
                          )}
                        </div>
                      </details>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
