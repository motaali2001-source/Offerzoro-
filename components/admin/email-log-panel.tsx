import { Mail } from "lucide-react"
import { Panel } from "@/components/shared/ui-kit"
import { LocalTime } from "@/components/shared/local-time"
import type { EmailLogRow, EmailLogSummary } from "@/lib/email-log"
import { cn } from "@/lib/utils"

const duration = (ms: number | null) => (ms === null ? "—" : ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`)

/** Hostinger's reference for the message ("queued as ..." or "id=..."), handy for a support ticket; otherwise its reply. */
function serverNote(reply: string | null) {
  if (!reply) return null
  const ref = reply.match(/(?:queued as|\bid=)\s*([A-Za-z0-9._-]+)/i)
  return ref ? `Ref ${ref[1]}` : reply.slice(0, 60)
}

function Result({ row }: { row: EmailLogRow }) {
  const note = row.ok ? serverNote(row.reply) : row.error || "The mail server refused it."
  return (
    <span className="block min-w-0">
      <span className={row.ok ? "text-[#4BE3B0]" : "text-[#FF8A80]"}>{row.ok ? "Accepted by Hostinger" : "Not sent"}</span>
      {note && (
        <span className={cn("block text-[12px] text-[#A3A1B5]", row.ok && "truncate")} title={row.reply ?? undefined}>
          {note}
        </span>
      )}
    </span>
  )
}

const CELL = "border-t border-white/[0.06] px-3 py-2.5 align-top"

export function EmailLogPanel({ log }: { log: EmailLogSummary | null }) {
  return (
    <Panel
      icon={Mail}
      title="Email delivery"
      description="Every email OfferZoro sends and how long Hostinger took to accept it. If an email lands in the inbox long after the time shown here, the wait was inside Hostinger or the recipient's mail service, not OfferZoro."
      bodyClassName="px-0 pb-0"
    >
      {!log ? (
        <p className="px-5 pb-5 text-[13.5px] text-[#A3A1B5]">The email log couldn&apos;t be loaded just now. Refresh the page to try again.</p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 px-5 sm:grid-cols-4">
            {[
              {
                label: "Sent, last 24 hours",
                value: log.day.toLocaleString("en-US"),
              },
              {
                label: "Failed, last 24 hours",
                value: log.failedDay.toLocaleString("en-US"),
                bad: log.failedDay > 0,
              },
              { label: "Usual send time", value: duration(log.medianMs) },
              { label: "Slowest send time", value: duration(log.slowestMs) },
            ].map((s) => (
              <div key={s.label} className="min-w-0 rounded-[12px] border border-white/[0.09] bg-white/[0.02] px-3.5 py-3">
                <dt className="truncate text-[12.5px] text-[#A3A1B5]">{s.label}</dt>
                <dd className={cn("mt-1 text-[20px] font-semibold tabular-nums tracking-[-0.02em]", s.bad ? "text-[#FF8A80]" : "text-white")}>{s.value}</dd>
              </div>
            ))}
          </dl>
          <p className="px-5 pt-3 text-[12.5px] text-[#A3A1B5]">
            Send time is how long Hostinger took to accept an email, over the last 50 emails. Emails stay on this list for 14 days.
          </p>
          {log.rows.length === 0 ? (
            <p className="mt-4 border-t border-white/[0.06] px-5 py-6 text-center text-[13.5px] text-[#A3A1B5]">
              No emails yet. Each email OfferZoro sends from now on shows up here.
            </p>
          ) : (
            <>
              {/* Phones: one block per email. */}
              <ul className="mt-4 sm:hidden">
                {log.rows.map((r) => (
                  <li key={r.id} className="border-t border-white/[0.06] px-5 py-3 text-[13px]">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate font-medium text-[#ECEBF5]">{r.subject}</span>
                      <span className={cn("shrink-0 tabular-nums", r.ms >= 10_000 ? "text-[#FFC857]" : "text-white")}>{duration(r.ms)}</span>
                    </div>
                    <p className="truncate text-[#A3A1B5]">{r.recipient}</p>
                    <div className="mt-1 flex items-start justify-between gap-3">
                      <LocalTime value={r.createdAt} mode="seconds" className="shrink-0 text-[12px] text-[#A3A1B5] tabular-nums" />
                      <span className="min-w-0 text-right">
                        <Result row={r} />
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-4 hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[760px] border-collapse text-left text-[13px] tabular-nums">
                  <thead>
                    <tr className="text-[#A3A1B5]">
                      <th scope="col" className="w-[19%] border-t border-white/[0.08] px-3 py-2 pl-5 font-medium">
                        Sent
                      </th>
                      <th scope="col" className="w-[24%] border-t border-white/[0.08] px-3 py-2 font-medium">
                        To
                      </th>
                      <th scope="col" className="w-[25%] border-t border-white/[0.08] px-3 py-2 font-medium">
                        Email
                      </th>
                      <th scope="col" className="w-[10%] border-t border-white/[0.08] px-3 py-2 text-right font-medium">
                        Send time
                      </th>
                      <th scope="col" className="w-[22%] border-t border-white/[0.08] px-3 py-2 pr-5 font-medium">
                        Result
                      </th>
                    </tr>
                  </thead>
                  <tbody className="text-[#CFCDE0]">
                    {log.rows.map((r) => (
                      <tr key={r.id}>
                        <td className={cn(CELL, "pl-5 whitespace-nowrap")}>
                          <LocalTime value={r.createdAt} mode="seconds" />
                        </td>
                        <td className={cn(CELL, "max-w-0 truncate")} title={r.recipient}>
                          {r.recipient}
                        </td>
                        <td className={cn(CELL, "max-w-0 truncate")} title={r.subject}>
                          {r.subject}
                        </td>
                        <td className={cn(CELL, "text-right", r.ms >= 10_000 ? "text-[#FFC857]" : "text-white")}>{duration(r.ms)}</td>
                        <td className={cn(CELL, "max-w-0 pr-5")}>
                          <Result row={r} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </Panel>
  )
}
