"use client"

import { formatMoney } from "@/lib/money"
import { useCallback, useEffect, useState, useTransition } from "react"
import Link from "next/link"
import { toast } from "sonner"
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Globe,
  Info,
  Loader2,
  MousePointerClick,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  User,
  X,
  XCircle,
  Undo2,
} from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { OfferIcon } from "@/components/home/offer-icon"
import { LocalTime } from "@/components/shared/local-time"
import { Shimmer } from "@/components/shared/ui-kit"
import { getConversionDetails, getConversionIpQuality, type ConversionDetails } from "@/app/actions/conversion-details"
import { approveConversion, rejectConversion } from "@/app/actions/admin"
import { reverseConversion } from "@/app/actions/reversals"
import type { IpIntel } from "@/lib/ip-quality"
import { assessConversion, formatDuration, type Tone } from "@/lib/ip-assessment"
import { cn } from "@/lib/utils"

const money = (n: number | null | undefined) => (n === null || n === undefined ? "—" : formatMoney(n))

const STATUS_VARIANT: Record<string, "success" | "warning" | "destructive" | "secondary"> = {
  approved: "success",
  pending: "warning",
  rejected: "destructive",
  chargeback: "destructive",
}

function copy(text: string, label: string) {
  navigator.clipboard.writeText(text).then(
    () => toast.success(`${label} copied`),
    () => toast.error("Couldn't copy"),
  )
}

function Section({ icon: Icon, title, action, children }: { icon: typeof User; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-xl bg-[#0C0C12] p-4 ring-1 ring-white/[0.09] sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-[14.5px] font-semibold tracking-[-0.01em]">
          <Icon className="h-4 w-4 text-[#B9A9FF]" />
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  )
}

function Field({ label, value, mono, copyable }: { label: string; value: React.ReactNode; mono?: boolean; copyable?: string | null }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11.5px] font-medium text-[#A3A1B5]">{label}</dt>
      <dd className={cn("mt-0.5 flex min-w-0 items-center gap-1.5 text-[13.5px] text-[#ECEBF5]", mono && "font-mono text-[12.5px]")}>
        <span className="min-w-0 truncate">{value ?? "—"}</span>
        {copyable && (
          <button type="button" onClick={() => copy(copyable, label)} className="shrink-0 rounded-md p-1 text-[#A3A1B5] hover:bg-white/[0.06] hover:text-[#ECEBF5]" aria-label={`Copy ${label}`}>
            <Copy className="h-3.5 w-3.5" />
          </button>
        )}
      </dd>
    </div>
  )
}

const TONE: Record<Tone, { icon: typeof Check; cls: string }> = {
  bad: { icon: XCircle, cls: "text-[#FF8A80]" },
  warn: { icon: AlertTriangle, cls: "text-[#FFC857]" },
  info: { icon: Info, cls: "text-[#6CCBFF]" },
  good: { icon: CheckCircle2, cls: "text-[#4BE3B0]" },
}

function ScoreRing({ score, verdict }: { score: number; verdict: "good" | "review" | "risky" }) {
  const r = 30
  const c = 2 * Math.PI * r
  const color = verdict === "good" ? "#10B981" : verdict === "review" ? "#F59E0B" : "#F43F5E"
  return (
    <div className="relative h-[76px] w-[76px] shrink-0">
      <svg viewBox="0 0 76 76" className="h-full w-full -rotate-90">
        <circle cx="38" cy="38" r={r} fill="none" stroke="#0F1222" strokeOpacity="0.07" strokeWidth="7" />
        <circle cx="38" cy="38" r={r} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[20px] font-semibold leading-none tabular-nums">{score}</span>
        <span className="mt-0.5 text-[12.5px] font-medium text-[#A3A1B5]">/100</span>
      </span>
    </div>
  )
}

function FlagChip({ on, label }: { on: boolean | null; label: string }) {
  if (on === null) return null
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold",
        on ? "bg-[#FF8A80]/[0.12] text-[#FF8A80] ring-1 ring-inset ring-[#FF8A80]/30" : "bg-[#4BE3B0]/[0.12] text-[#4BE3B0]",
      )}
    >
      {on ? <X className="h-3 w-3" /> : <Check className="h-3 w-3" />}
      {on ? label : `No ${label.toLowerCase()}`}
    </span>
  )
}

function IpQuality({ details, intel, loading, onRecheck }: { details: ConversionDetails; intel: IpIntel | null; loading: boolean; onRecheck: () => void }) {
  const a = assessConversion(intel, details.signals)
  const s = details.signals
  const ip = s.conversionIp || s.clickIp
  return (
    <Section
      icon={a.verdict === "good" ? ShieldCheck : ShieldAlert}
      title="IP quality"
      action={
        ip ? (
          <Button variant="ghost" size="sm" onClick={onRecheck} disabled={loading} className="h-8">
            <RefreshCw className={loading ? "animate-spin" : ""} /> Re-check
          </Button>
        ) : undefined
      }
    >
      <div className="flex items-center gap-4">
        <ScoreRing score={a.score} verdict={a.verdict} />
        <div className="min-w-0">
          <p
            className={cn(
              "text-[18px] font-semibold tracking-[-0.02em]",
              a.verdict === "good" ? "text-[#4BE3B0]" : a.verdict === "review" ? "text-[#FFC857]" : "text-[#FF8A80]",
            )}
          >
            {a.label}
          </p>
          <p className="mt-0.5 text-[12.5px] text-[#A3A1B5]">
            {loading ? (
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking this IP…
              </span>
            ) : intel?.ok ? (
              <>
                Checked with {intel.provider} · <LocalTime value={intel.checkedAt} mode="short" />
              </>
            ) : intel?.error ? (
              intel.error
            ) : ip ? (
              "Based on our own traffic data only"
            ) : (
              "No IP was recorded for this conversion"
            )}
          </p>
        </div>
      </div>

      {intel?.ok && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          <FlagChip on={intel.flags.vpn} label="VPN" />
          <FlagChip on={intel.flags.proxy} label="Proxy" />
          <FlagChip on={intel.flags.tor} label="Tor" />
          <FlagChip on={intel.flags.hosting} label="Data center" />
          <FlagChip on={intel.flags.abuser} label="Abuse reports" />
          <FlagChip on={intel.flags.crawler} label="Bot" />
          {intel.flags.mobile && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#6CCBFF]/[0.12] px-2.5 py-1 text-[12px] font-semibold text-[#6CCBFF]">
              <Smartphone className="h-3 w-3" /> Mobile network
            </span>
          )}
        </div>
      )}

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        <Field label="IP address" value={ip} mono copyable={ip} />
        <Field label="ISP / network" value={intel?.isp || intel?.org} />
        <Field label="ASN" value={intel?.asn} mono />
        <Field label="Connection" value={intel?.connectionType} />
        <Field label="IP location" value={[intel?.city, intel?.region, intel?.countryCode || intel?.country].filter(Boolean).join(", ") || null} />
        <Field label="IP time zone" value={intel?.timezone} />
      </dl>

      <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-white/[0.03] p-3 text-center sm:grid-cols-6">
        {[
          ["Conv. today", s.sameIp24h],
          ["Conv. 7 days", s.sameIp7d],
          ["Clicks today", s.clicksFromIp24h],
          ["User IDs", s.ipUsers],
          ["Publishers", s.ipPublishers],
          ["Time to convert", s.ctitSeconds === null ? "—" : formatDuration(s.ctitSeconds)],
        ].map(([k, v]) => (
          <div key={k as string} className="min-w-0">
            <p className="truncate text-[15px] font-semibold tabular-nums">{v}</p>
            <p className="truncate text-[10.5px] font-medium text-[#A3A1B5]">{k}</p>
          </div>
        ))}
      </div>
      <p className="mt-1.5 text-[11px] text-[#A3A1B5]">Counts are for this IP across all of OfferZoro.</p>

      {a.reasons.length > 0 && (
        <ul className="mt-4 space-y-2">
          {a.reasons.map((r) => {
            const t = TONE[r.tone]
            return (
              <li key={r.label} className="flex gap-2.5">
                <t.icon className={cn("mt-0.5 h-4 w-4 shrink-0", t.cls)} />
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-semibold">{r.label}</span>
                  <span className="block text-[12.5px] leading-relaxed text-[#A3A1B5]">{r.detail}</span>
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </Section>
  )
}

function Body({ d, intel, ipLoading, onRecheck }: { d: ConversionDetails; intel: IpIntel | null; ipLoading: boolean; onRecheck: () => void }) {
  const c = d.conversion
  const subs = c.subs.map((v, i) => v || d.click?.subs[i] || null)
  const ctit = d.signals.ctitSeconds
  return (
    <div className="space-y-3">
      <IpQuality details={d} intel={intel} loading={ipLoading} onRecheck={onRecheck} />

      <Section
        icon={User}
        title="Publisher"
        action={
          d.publisher ? (
            <Button asChild variant="ghost" size="sm" className="h-8">
              <Link href={`/dashboard/affiliates/${d.publisher.id}`}>
                Open <ArrowUpRight />
              </Link>
            </Button>
          ) : undefined
        }
      >
        {d.publisher ? (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
            <Field label="Name" value={d.publisher.name} />
            <Field label="Publisher ID" value={d.publisher.visibleAffId || d.publisher.id} mono />
            <Field label="Status" value={<span className="capitalize">{d.publisher.status}</span>} />
            <Field label="Email" value={d.publisher.email} copyable={d.publisher.email} />
            <Field label="Company" value={d.publisher.company} />
            <Field
              label="Website"
              value={
                d.publisher.website ? (
                  <a href={d.publisher.website} target="_blank" rel="noopener noreferrer" className="text-[#B9A9FF] hover:underline">
                    {d.publisher.website.replace(/^https?:\/\//, "")}
                  </a>
                ) : null
              }
            />
            <Field label="Country" value={d.publisher.country} />
            <Field label="Joined" value={d.publisher.createdAt ? <LocalTime value={d.publisher.createdAt} /> : null} />
            <Field label="Conversions" value={d.publisher.totalConversions.toLocaleString("en-US")} />
          </dl>
        ) : (
          <p className="text-[13.5px] text-[#A3A1B5]">Not matched to a publisher.</p>
        )}
      </Section>

      <Section icon={MousePointerClick} title="Tracking">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          <Field label="Click ID" value={c.clickId} mono copyable={c.clickId} />
          <Field label="Transaction ID" value={c.transactionId} mono copyable={c.transactionId} />
          <Field label="Publisher click ID" value={c.publisherClickId} mono copyable={c.publisherClickId} />
          <Field label="Network offer ID" value={c.externalOfferId} mono />
          <Field label="End user ID" value={c.externalUserId} mono copyable={c.externalUserId} />
          <Field label="Source" value={d.click ? (d.click.source === "offerwall" ? `Offerwall${d.click.wallName ? ` · ${d.click.wallName}` : ""}` : "Tracking link") : "No click found"} />
          {subs.map((v, i) => (
            <Field key={i} label={`Sub ID ${i + 1}`} value={v} mono />
          ))}
        </dl>
      </Section>

      <Section icon={Globe} title="Device & location">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          <Field label="Country" value={c.country || d.click?.country} />
          <Field label="City" value={d.click?.city} />
          <Field label="Device" value={<span className="capitalize">{d.click?.device || "—"}</span>} />
          <Field label="OS" value={d.click?.os} />
          <Field label="Browser" value={d.click?.browser} />
          <Field label="Referrer" value={d.click?.referrer} />
        </dl>
        {d.click?.userAgent && (
          <p className="mt-3 break-all rounded-xl bg-white/[0.03] px-3 py-2 font-mono text-[11.5px] leading-relaxed text-[#CFCDE0]">{d.click.userAgent}</p>
        )}
      </Section>

      <Section icon={Clock3} title="Timeline">
        <ol className="relative space-y-3 pl-6 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-white/10">
          {[
            { label: "Clicked", at: d.click?.createdAt, extra: null, icon: MousePointerClick },
            { label: "Converted", at: c.createdAt, extra: ctit !== null ? `${formatDuration(ctit)} after the click` : null, icon: CheckCircle2 },
            {
              label: c.postbackSentAt ? `Postback ${c.postbackStatus || "sent"}` : `Postback ${c.postbackStatus || "not sent yet"}`,
              at: c.postbackSentAt,
              extra: null,
              icon: Send,
            },
          ].map((step) => (
            <li key={step.label} className="relative">
              <span className="absolute -left-6 top-0.5 flex h-[15px] w-[15px] items-center justify-center rounded-full bg-white ring-2 ring-[#8B6CFF]" />
              <p className="text-[13.5px] font-semibold">{step.label}</p>
              <p className="text-[12.5px] text-[#A3A1B5]">
                {step.at ? <LocalTime value={step.at} mode="datetime" /> : "—"}
                {step.extra ? ` · ${step.extra}` : ""}
              </p>
            </li>
          ))}
        </ol>
      </Section>

      <Section icon={Send} title="Publisher postback">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={c.postbackStatus === "sent" ? "success" : c.postbackStatus === "failed" ? "destructive" : "secondary"} className="capitalize">
            {c.postbackStatus || "not sent"}
          </Badge>
          {c.postbackSentAt && (
            <span className="text-[12.5px] text-[#A3A1B5]">
              <LocalTime value={c.postbackSentAt} mode="short" />
            </span>
          )}
        </div>
        {c.postbackUrl && <p className="mt-3 break-all rounded-xl bg-white/[0.03] px-3 py-2 font-mono text-[11.5px] leading-relaxed">{c.postbackUrl}</p>}
        {c.postbackResponse && <p className="mt-2 break-all text-[12.5px] text-[#A3A1B5]">Response: {c.postbackResponse}</p>}
        {c.rawPostback && (
          <details className="mt-3 rounded-xl bg-white/[0.03] px-3 py-2">
            <summary className="cursor-pointer select-none text-[12.5px] font-semibold text-[#CFCDE0]">Raw postback from the network</summary>
            <p className="mt-2 break-all font-mono text-[11.5px] leading-relaxed text-[#CFCDE0]">{c.rawPostback}</p>
          </details>
        )}
      </Section>
    </div>
  )
}

export function ConversionDetailsDialog({
  conversionId,
  onOpenChange,
  onStatusChange,
}: {
  conversionId: number | null
  onOpenChange: (open: boolean) => void
  onStatusChange?: (id: number, status: "approved" | "rejected") => void
}) {
  const [details, setDetails] = useState<ConversionDetails | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [intel, setIntel] = useState<IpIntel | null>(null)
  const [ipLoading, setIpLoading] = useState(false)
  const [busy, startBusy] = useTransition()
  // Reversing an approved conversion asks for a reason first.
  const [reversing, setReversing] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [rejectReason, setRejectReason] = useState("")
  const [reason, setReason] = useState("")

  const loadIp = useCallback(async (id: number, refresh = false) => {
    setIpLoading(true)
    try {
      setIntel(await getConversionIpQuality(id, refresh))
    } catch {
      setIntel(null)
    } finally {
      setIpLoading(false)
    }
  }, [])

  useEffect(() => {
    if (conversionId === null) return
    let cancelled = false
    setDetails(null)
    setError(null)
    setIntel(null)
    setRejecting(false)
    getConversionDetails(conversionId)
      .then((res) => {
        if (cancelled) return
        if ("error" in res) setError(res.error)
        else {
          setDetails(res)
          loadIp(conversionId)
        }
      })
      .catch(() => !cancelled && setError("Couldn't load this conversion."))
    return () => {
      cancelled = true
    }
  }, [conversionId, loadIp])

  const reverse = () => {
    if (!details) return
    const id = details.conversion.id
    startBusy(async () => {
      try {
        const res = await reverseConversion(id, reason)
        if ("error" in res) {
          toast.error(res.error)
          return
        }
        toast.success(`Reversed. ${formatMoney(res.amount)} taken back from the publisher.`)
        setDetails((d) => (d ? { ...d, conversion: { ...d.conversion, status: "chargeback" } } : d))
        setReversing(false)
        setReason("")
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "That didn't work")
      }
    })
  }

  const decide = (status: "approved" | "rejected") => {
    if (!details) return
    const id = details.conversion.id
    startBusy(async () => {
      try {
        if (status === "approved") await approveConversion(id)
        else await rejectConversion(id, rejectReason.trim() || undefined)
        setRejecting(false)
        toast.success(status === "approved" ? "Conversion approved" : "Conversion rejected")
        setDetails((d) => (d ? { ...d, conversion: { ...d.conversion, status } } : d))
        onStatusChange?.(id, status)
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "That didn't work")
      }
    })
  }

  const c = details?.conversion
  const margin = c ? c.revenue - c.payout : null

  return (
    <Dialog open={conversionId !== null} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[94dvh] flex-col gap-0 overflow-hidden bg-[#8B6CFF]/[0.12] p-0 sm:max-w-2xl">
        <div className="portal-glow shrink-0 px-5 pb-5 pt-6 text-white sm:px-6">
          <div className="flex items-start gap-3.5 pr-8">
            {details ? (
              <OfferIcon src={details.offer?.image} name={details.offer?.name || c?.offerName || "Offer"} className="h-14 w-14 shrink-0 rounded-xl text-lg ring-4 ring-white/10" />
            ) : (
              <span className="portal-shimmer-dark h-14 w-14 shrink-0 rounded-xl" />
            )}
            <div className="min-w-0 flex-1">
              <DialogTitle className="truncate text-[20px] text-white">
                {details ? details.offer?.name || c?.offerName || "Unknown offer" : "Loading conversion…"}
              </DialogTitle>
              <DialogDescription className="mt-0.5 text-[13px] text-white/55">
                {c ? (
                  <>
                    Conversion #{c.id} · <LocalTime value={c.createdAt} mode="short" />
                  </>
                ) : (
                  "Fetching every detail"
                )}
              </DialogDescription>
              {c && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <Badge variant={STATUS_VARIANT[c.status] || "secondary"} className="capitalize">
                    {c.status === "chargeback" ? "reversed" : c.status}
                  </Badge>
                  {details?.offer?.payoutType && <Badge variant="secondary" className="bg-white/10 uppercase text-white/75">{details.offer.payoutType}</Badge>}
                  {details?.offer?.source && <Badge variant="secondary" className="bg-white/10 capitalize text-white/75">{details.offer.source}</Badge>}
                </div>
              )}
            </div>
          </div>
          {c && (
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                ["Payout", money(c.payout)],
                ["Revenue", money(c.revenue)],
                ["Margin", money(margin)],
              ].map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-white/[0.07] px-3 py-2.5 ring-1 ring-inset ring-white/10">
                  <p className="text-[11.5px] text-white/50">{k}</p>
                  <p className="mt-0.5 text-[17px] font-semibold tabular-nums">{v}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-4 sm:py-4">
          {error ? (
            <p className="rounded-2xl bg-[#FF8A80]/[0.12] px-4 py-6 text-center text-[14px] text-[#FF8A80]">{error}</p>
          ) : details ? (
            <Body d={details} intel={intel} ipLoading={ipLoading} onRecheck={() => loadIp(details.conversion.id, true)} />
          ) : (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="rounded-xl bg-[#0C0C12] p-5 ring-1 ring-white/[0.09]">
                  <Shimmer className="h-4 w-32" />
                  <div className="mt-4 grid grid-cols-3 gap-3">
                    {[0, 1, 2, 3, 4, 5].map((j) => (
                      <Shimmer key={j} className="h-8" />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {c && c.status === "approved" && (
          <div className="shrink-0 space-y-2 border-t border-white/[0.06] bg-[#0C0C12] px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:px-5">
            {reversing ? (
              <>
                <p className="text-[12.5px] text-[#A3A1B5]">
                  Takes {formatMoney(Number(c.payout) || 0)} back off the publisher&apos;s balance (it can go below zero if they already withdrew it).
                </p>
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason (e.g. fraud, duplicate)"
                  maxLength={200}
                  className="h-10 w-full rounded-lg border border-white/[0.1] px-3 text-[13.5px] outline-none focus:border-[#8B6CFF]"
                />
                <div className="flex gap-2">
                  <Button className="flex-1 bg-rose-600 shadow-none hover:bg-rose-500" onClick={reverse} disabled={busy}>
                    {busy ? <Loader2 className="animate-spin" /> : <Undo2 />} Reverse and take back
                  </Button>
                  <Button variant="outline" onClick={() => setReversing(false)} disabled={busy}>
                    Cancel
                  </Button>
                </div>
              </>
            ) : (
              <Button variant="outline" className="w-full text-[#FF8A80]" onClick={() => setReversing(true)}>
                <Undo2 /> Reverse this conversion
              </Button>
            )}
          </div>
        )}

        {c && c.status === "pending" && rejecting && (
          <div className="shrink-0 space-y-2 border-t border-white/[0.06] bg-[#0C0C12] px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:px-5">
            <p className="text-[13px] text-[#A3A1B5]">The publisher won&apos;t be paid for it, and this can&apos;t be undone. They see your reason.</p>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={2}
              maxLength={300}
              placeholder="Reason (optional), e.g. duplicate or fraud"
              className="w-full resize-none rounded-xl border border-white/[0.1] bg-white/[0.03] px-3 py-2 text-[14px] outline-none focus:border-[#8B6CFF]"
            />
            <div className="flex gap-2">
              <Button className="flex-1 bg-rose-600 shadow-none hover:bg-rose-500" onClick={() => decide("rejected")} disabled={busy}>
                {busy ? <Loader2 className="animate-spin" /> : <X />} Reject conversion
              </Button>
              <Button variant="outline" onClick={() => setRejecting(false)} disabled={busy}>
                Keep it
              </Button>
            </div>
          </div>
        )}

        {c && c.status === "pending" && !rejecting && (
          <div className="flex shrink-0 gap-2 border-t border-white/[0.06] bg-[#0C0C12] px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:px-5">
            <Button className="flex-1 bg-emerald-600 shadow-none hover:bg-emerald-500" onClick={() => decide("approved")} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <Check />} Approve
            </Button>
            <Button
              variant="outline"
              className="flex-1 text-[#FF8A80]"
              onClick={() => {
                setRejectReason("")
                setRejecting(true)
              }}
              disabled={busy}
            >
              <X /> Reject
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
