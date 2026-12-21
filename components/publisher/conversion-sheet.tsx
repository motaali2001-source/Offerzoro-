"use client"

import { formatMoney } from "@/lib/money"
import { toast } from "sonner"
import { Clock3, Copy, Globe, MousePointerClick, Send } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { StatusChip } from "@/components/publisher/studio"
import { OfferIcon } from "@/components/home/offer-icon"
import { LocalTime } from "@/components/shared/local-time"
import { cn } from "@/lib/utils"

export interface SheetConversion {
  id: number
  clickId: string
  transactionId: string | null
  status: string
  payout: string | null
  ipAddress: string | null
  country: string | null
  createdAt: Date | string
  offerId?: number
  offerName: string
  offerImage?: string | null
  sub1?: string | null
  sub2?: string | null
  postbackStatus?: string | null
  postbackUrl?: string | null
  postbackResponse?: string | null
  postbackSentAt?: Date | string | null
}

const STATUS_NOTE: Record<string, string> = {
  pending: "Awaiting review. This amount is excluded from approved earnings.",
  approved: "Approved. Check your wallet for the hold period and payout date.",
  chargeback: "This previously approved payout was reversed. See Chargebacks for details.",
  rejected: "Rejected by the advertiser or our review, so it doesn't count towards your balance.",
}

function copy(text: string, label: string) {
  navigator.clipboard.writeText(text).then(
    () => toast.success(`${label} copied`),
    () => toast.error("Couldn't copy"),
  )
}

function Row({ label, value, mono, copyable }: { label: string; value: React.ReactNode; mono?: boolean; copyable?: string | null }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <dt className="shrink-0 text-[13px] text-oz-muted">{label}</dt>
      <dd className={cn("flex min-w-0 items-center gap-1.5 text-right text-[13.5px] font-medium", mono && "font-mono text-[12.5px]")}>
        <span className="min-w-0 truncate">{value || "—"}</span>
        {copyable && (
          <button type="button" onClick={() => copy(copyable, label)} className="shrink-0 rounded-md p-1 text-oz-ink/35 hover:bg-oz-ink/[0.06] hover:text-oz-ink" aria-label={`Copy ${label}`}>
            <Copy className="h-3.5 w-3.5" />
          </button>
        )}
      </dd>
    </div>
  )
}

function Block({ icon: Icon, title, children }: { icon: typeof Globe; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3">
      <h3 className="flex items-center gap-2 pb-1 pt-1 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-white/45">
        <Icon className="h-3.5 w-3.5 text-[#B2A4FF]" /> {title}
      </h3>
      <dl className="divide-y divide-oz-ink/[0.05]">{children}</dl>
    </section>
  )
}

/** Tap-to-open details for one of a publisher's own conversions. */
export function ConversionSheet({ conversion, onOpenChange }: { conversion: SheetConversion | null; onOpenChange: (open: boolean) => void }) {
  const c = conversion
  const amount = parseFloat(String(c?.payout ?? 0)) || 0
  const maskedIp = c?.ipAddress ? (c.ipAddress.includes(".") ? c.ipAddress.split(".").slice(0, 3).join(".") + ".*" : c.ipAddress.split(":").slice(0, 3).join(":") + ":*") : null
  return (
    <Dialog open={!!c} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden rounded-[26px] border border-white/10 bg-[#05060A] p-0 sm:max-w-md">
        {c && (
          <>
            <div className="relative shrink-0 overflow-hidden px-5 pb-5 pt-7">
              <OfferIcon src={c.offerImage} name={c.offerName} className="pointer-events-none absolute inset-0 h-full w-full scale-150 opacity-30 blur-3xl" />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-[#05060A]/20 to-[#05060A]" />
              <div className="relative flex flex-col items-center text-center">
                <OfferIcon src={c.offerImage} name={c.offerName} className="h-16 w-16 rounded-[20px] text-lg shadow-[0_16px_36px_-14px_rgba(0,0,0,0.9)] ring-1 ring-white/20" />
                <DialogTitle className="mt-3 max-w-full truncate text-[18px] text-white">{c.offerName}</DialogTitle>
                <DialogDescription className="mt-0.5 text-[13px] text-white/50">
                  <LocalTime value={c.createdAt} mode="datetime" />
                </DialogDescription>
                <p className={cn("mt-4 font-display text-[36px] font-semibold leading-none tracking-[-0.045em] tabular-nums text-white", c.status === "rejected" && "text-white/50 line-through", c.status === "chargeback" && "text-oz-bad")}>
                  {formatMoney(amount)}
                </p>
                <StatusChip status={c.status} className="mt-3" />
                {STATUS_NOTE[c.status] && <p className="mt-3 max-w-[320px] text-[12.5px] leading-relaxed text-white/50">{STATUS_NOTE[c.status]}</p>}
              </div>
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3">
              <Block icon={MousePointerClick} title="Tracking">
                <Row label="Click ID" value={c.clickId} mono copyable={c.clickId} />
                <Row label="Transaction ID" value={c.transactionId} mono copyable={c.transactionId} />
                <Row label="Offer" value={c.offerId ? `#${c.offerId}` : null} mono />
                <Row label="Sub ID 1" value={c.sub1} mono copyable={c.sub1} />
                <Row label="Sub ID 2" value={c.sub2} mono copyable={c.sub2} />
              </Block>

              <Block icon={Globe} title="Traffic">
                <Row label="Country" value={c.country} />
                <Row label="IP address" value={maskedIp} mono />
              </Block>

              <Block icon={Send} title="Your postback">
                <Row
                  label="Status"
                  value={
                    <Badge variant={c.postbackStatus === "sent" ? "success" : c.postbackStatus === "failed" ? "destructive" : "secondary"} className="capitalize">
                      {c.postbackStatus || "not sent"}
                    </Badge>
                  }
                />
                <Row label="Sent" value={c.postbackSentAt ? <LocalTime value={c.postbackSentAt} mode="short" /> : null} />
                {c.postbackUrl && (
                  <div className="py-2.5">
                    <dt className="text-[13px] text-oz-muted">URL we called</dt>
                    <dd className="mt-1.5 break-all rounded-xl bg-oz-soft px-3 py-2 font-mono text-[11.5px] leading-relaxed">{c.postbackUrl}</dd>
                  </div>
                )}
                {c.postbackResponse && (
                  <div className="py-2.5">
                    <dt className="text-[13px] text-oz-muted">Your server replied</dt>
                    <dd className="mt-1.5 break-all font-mono text-[12px] text-oz-ink/75">{c.postbackResponse}</dd>
                  </div>
                )}
              </Block>

              <p className="flex items-center justify-center gap-1.5 px-2 pb-1 text-center text-[12px] text-oz-muted">
                <Clock3 className="h-3.5 w-3.5" /> Conversion #{c.id}
              </p>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
