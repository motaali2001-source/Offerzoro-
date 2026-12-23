"use client"

import { useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { toast } from "sonner"
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  FlaskConical,
  Link2,
  RotateCcw,
  SearchCheck,
  ShieldX,
  Webhook,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/money"
import { PostbackRepair } from "@/components/admin/postback-repair"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Panel, StatTile, EmptyState } from "@/components/shared/ui-kit"
import { LocalTime } from "@/components/shared/local-time"
import { rotateGlobalPostbackToken } from "@/app/actions/admin"
import {
  getPostbackLog,
  testPostbackUrl,
  type PostbackOverview,
  type PostbackTestResult,
} from "@/app/actions/postbacks"
import type { PostbackLogRow } from "@/lib/postback/log"

type Macros = { click: string; payout: string; txid: string; status: string; rate: string; extra: string }

const PRESETS: { label: string; macros: Macros }[] = [
  { label: "Most networks", macros: { click: "{sub1}", payout: "{payout}", txid: "{transaction_id}", status: "{status}", rate: "", extra: "" } },
  {
    label: "AdBreak Media",
    macros: {
      click: "[SUB1]",
      payout: "[PAYOUT]",
      txid: "[TXID]",
      status: "[STATUS]",
      rate: "1",
      extra:
        "network=adbreak&user_id=[YOUR_USER_ID]&end_user_id=[SUB2]&offer_id=[OFFER_ID]&offer_name=[OFFER_NAME]&reward=[REWARD_VALUE]&is_multi=[MULTI_EVENT]&event_id=[EVENT_ID]&event_name=[EVENT_NAME]&ip=[USER_IP]&country=[COUNTRY]&hash=[HASH]",
    },
  },
  { label: "Tune / HasOffers", macros: { click: "{aff_sub}", payout: "{payout}", txid: "{transaction_id}", status: "", rate: "", extra: "offer_id={offer_id}" } },
  { label: "Our click_id only", macros: { click: "{click_id}", payout: "{payout}", txid: "{txid}", status: "{status}", rate: "", extra: "" } },
]

const OUTCOME: Record<string, { label: string; className: string }> = {
  recorded: { label: "Recorded", className: "bg-[#4BE3B0]/[0.12] text-[#4BE3B0] ring-[#4BE3B0]/30" },
  reversed: { label: "Reversed", className: "bg-[#6CCBFF]/[0.12] text-[#6CCBFF] ring-[#6CCBFF]/30" },
  duplicate: { label: "Duplicate", className: "bg-[#8B6CFF]/[0.12] text-[#A3A1B5] ring-white/10" },
  "affiliate-only": { label: "No click ID", className: "bg-[#FFC857]/[0.12] text-[#FFC857] ring-[#FFC857]/30" },
  unmatched: { label: "Unmatched", className: "bg-[#FFB37A]/[0.12] text-[#FFB37A] ring-[#FFB37A]/30" },
  blocked: { label: "Blocked user", className: "bg-[#FF8A80]/[0.12] text-[#FF8A80] ring-[#FF8A80]/30" },
  repaired: { label: "Repaired", className: "bg-[#6CCBFF]/[0.12] text-[#6CCBFF] ring-[#6CCBFF]/30" },
  approved: { label: "Approved", className: "bg-[#8B6CFF]/[0.12] text-[#CBC0FF] ring-[#8B6CFF]/30" },
  resent: { label: "Re-sent", className: "bg-[#6CCBFF]/[0.12] text-[#6CCBFF] ring-[#6CCBFF]/30" },
  ignored: { label: "Ignored", className: "bg-[#8B6CFF]/[0.12] text-[#A3A1B5] ring-white/10" },
  "auth-failed": { label: "Wrong token", className: "bg-[#FF8A80]/[0.12] text-[#FF8A80] ring-[#FF8A80]/30" },
  invalid: { label: "Rejected", className: "bg-[#FF8A80]/[0.12] text-[#FF8A80] ring-[#FF8A80]/30" },
  error: { label: "Error", className: "bg-[#FF8A80]/[0.12] text-[#FF8A80] ring-[#FF8A80]/30" },
}

const FILTERS: { key: string | null; label: string }[] = [
  { key: null, label: "All" },
  { key: "recorded", label: "Recorded" },
  { key: "affiliate-only", label: "No click ID" },
  { key: "unmatched", label: "Unmatched" },
  { key: "duplicate", label: "Duplicates" },
  { key: "auth-failed", label: "Wrong token" },
  { key: "error", label: "Errors" },
]

function OutcomeBadge({ outcome }: { outcome: string }) {
  const o = OUTCOME[outcome] ?? { label: outcome, className: "bg-[#8B6CFF]/[0.12] text-[#A3A1B5] ring-white/10" }
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold ring-1 ring-inset ${o.className}`}>{o.label}</span>
}

function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [done, setDone] = useState(false)
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          setDone(true)
          toast.success("Copied")
          setTimeout(() => setDone(false), 1500)
        } catch {
          toast.error("Couldn't copy")
        }
      }}
      className="shrink-0 gap-1.5"
    >
      {done ? <Check className="h-4 w-4 text-[#4BE3B0]" /> : <Copy className="h-4 w-4" />}
      {label}
    </Button>
  )
}

function buildUrl(site: string, token: string, m: Macros) {
  const parts = [`token=${token}`]
  if (m.click.trim()) parts.push(`click_id=${m.click.trim()}`)
  if (m.payout.trim()) parts.push(`payout=${m.payout.trim()}`)
  if (m.txid.trim()) parts.push(`txid=${m.txid.trim()}`)
  if (m.status.trim()) parts.push(`status=${m.status.trim()}`)
  if (m.extra.trim()) parts.push(m.extra.trim().replace(/^&+/, ""))
  if (m.rate.trim()) parts.push(`points_per_usd=${m.rate.trim()}`)
  return `${site}/api/postback?${parts.join("&")}`
}

function Field({ label, value, mono = true }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="min-w-0 rounded-2xl bg-white/[0.03] px-3.5 py-2.5">
      <p className="text-[12.5px] font-medium text-[#A3A1B5]">{label}</p>
      <p className={`mt-0.5 break-all text-[13.5px] text-[#ECEBF5] ${mono ? "font-mono" : "font-medium"}`}>{value || "—"}</p>
    </div>
  )
}

export function PostbackCenter({ initial }: { initial: PostbackOverview }) {
  const [token, setToken] = useState(initial.token)
  const [macros, setMacros] = useState<Macros>(PRESETS[0].macros)
  const [preset, setPreset] = useState(0)
  const url = useMemo(() => buildUrl(initial.site, token, macros), [initial.site, token, macros])
  const [rotating, setRotating] = useState(false)
  const [confirmRotate, setConfirmRotate] = useState(false)

  const [testInput, setTestInput] = useState("")
  const [test, setTest] = useState<PostbackTestResult | null>(null)
  const [testing, startTest] = useTransition()

  const [log, setLog] = useState<PostbackLogRow[]>(initial.log)
  const [filter, setFilter] = useState<string | null>(null)
  const [loadingLog, startLog] = useTransition()
  const [openRow, setOpenRow] = useState<number | null>(null)

  const s = initial.stats

  async function rotate() {
    if (!confirmRotate) {
      setConfirmRotate(true)
      setTimeout(() => setConfirmRotate(false), 4000)
      return
    }
    setRotating(true)
    try {
      const res = await rotateGlobalPostbackToken()
      setToken(res.token)
      setConfirmRotate(false)
      toast.success("New token made. Update the URL in every network.")
    } catch {
      toast.error("Couldn't change the token")
    } finally {
      setRotating(false)
    }
  }

  function runTest(value = testInput) {
    startTest(async () => {
      try {
        setTest(await testPostbackUrl(value))
      } catch {
        toast.error("Couldn't check that URL")
      }
    })
  }

  function tryClick(clickId: string) {
    const sample = url
      .replace(macros.click.trim() || "\u0000", clickId)
      .replace(macros.payout.trim() || "\u0000", "1.00")
      .replace(macros.txid.trim() || "\u0000", `test${Date.now().toString(36)}`)
      .replace(macros.status.trim() || "\u0000", "approved")
    setTestInput(sample)
    runTest(sample)
  }

  function changeFilter(key: string | null) {
    setFilter(key)
    startLog(async () => {
      try {
        setLog(await getPostbackLog(key))
      } catch {
        toast.error("Couldn't load the log")
      }
    })
  }

  const plan = test?.plan

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={Activity} label="Postbacks today" value={s.total24h.toLocaleString("en-US")} hint={s.lastAt ? <>Last <LocalTime value={s.lastAt} mode="short" /></> : "None yet"} highlight />
        <StatTile icon={CheckCircle2} tone="green" label="Recorded" value={s.recorded24h.toLocaleString("en-US")} hint="Matched to a click" />
        <StatTile icon={AlertTriangle} tone="amber" label="No click ID" value={s.unmatched24h.toLocaleString("en-US")} hint="Check the network's macro" />
        <StatTile icon={ShieldX} tone="rose" label="Failed" value={s.failed24h.toLocaleString("en-US")} hint="Wrong token or errors" />
      </div>

      <Panel
        icon={Webhook}
        title="Your one postback URL"
        description="Give this same URL to every network. Only the macro names change from network to network."
      >
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div className="min-w-0 space-y-4">
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p, i) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setPreset(i)
                    setMacros(p.macros)
                  }}
                  className={`pressable rounded-full px-3.5 py-1.5 text-[13px] font-semibold ring-1 ring-inset transition ${
                    preset === i ? "bg-[#8B6CFF] text-white ring-white/30" : "bg-[#0C0C12] text-[#ECEBF5] ring-white/10 hover:bg-white/[0.03]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ["click", "Network macro for sub1 (our click ID)", "{sub1}"],
                  ["payout", "Payout macro", "{payout}"],
                  ["txid", "Transaction ID macro", "{transaction_id}"],
                  ["status", "Status macro (optional)", "{status}"],
                ] as const
              ).map(([key, label, ph]) => (
                <label key={key} className="block">
                  <span className="text-[12.5px] font-medium text-[#A3A1B5]">{label}</span>
                  <Input
                    value={macros[key]}
                    placeholder={ph}
                    onChange={(e) => {
                      setPreset(-1)
                      setMacros((m) => ({ ...m, [key]: e.target.value }))
                    }}
                    className="mt-1 font-mono text-[13px]"
                  />
                </label>
              ))}
              <label className="block sm:col-span-2">
                <span className="text-[12.5px] font-medium text-[#A3A1B5]">
                  Network points per $1 (only for networks that send a reward in points, like AdBreak&apos;s Reward Value)
                </span>
                <Input
                  value={macros.rate}
                  inputMode="decimal"
                  placeholder="e.g. 1 if your AdBreak ratio is 1 point = $1"
                  onChange={(e) => {
                    setPreset(-1)
                    setMacros((m) => ({ ...m, rate: e.target.value.replace(/[^0-9.]/g, "") }))
                  }}
                  className="mt-1 font-mono text-[13px]"
                />
                <span className="mt-1 block text-[12px] text-[#A3A1B5]">
                  Must match the currency ratio in your AdBreak placement. Used only when a postback has no payout, like AdBreak&apos;s test tool.
                </span>
              </label>
              <label className="block sm:col-span-2">
                <span className="text-[12.5px] font-medium text-[#A3A1B5]">Extra parameters (optional)</span>
                <Input
                  value={macros.extra}
                  placeholder="offer_id={offer_id}&offer_name={offer_name}"
                  onChange={(e) => {
                    setPreset(-1)
                    setMacros((m) => ({ ...m, extra: e.target.value }))
                  }}
                  className="mt-1 font-mono text-[13px]"
                />
              </label>
            </div>

            <div className="rounded-[12px] bg-[#8B6CFF]/[0.14] p-4 text-white ring-1 ring-[#8B6CFF]/35">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[12.5px] font-medium text-white/50">Postback URL</p>
                <div className="flex gap-2">
                  <CopyButton value={url} />
                </div>
              </div>
              <p className="mt-2 break-all font-mono text-[12.5px] leading-relaxed text-[#E5DDFF]">{url}</p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12.5px] text-[#A3A1B5]">The token proves the call came from a network you trust. Keep it private.</p>
              <Button type="button" variant="outline" size="sm" onClick={rotate} disabled={rotating} className="gap-1.5">
                <RotateCcw className="h-4 w-4" />
                {rotating ? "Changing…" : confirmRotate ? "Tap again: old URL stops working" : "New token"}
              </Button>
            </div>
          </div>

          <div className="min-w-0 rounded-xl bg-white/[0.03] p-5">
            <p className="text-[14px] font-semibold text-[#ECEBF5]">How a conversion is matched</p>
            <ol className="mt-3 space-y-3 text-[13.5px] leading-relaxed text-[#CBC0FF]">
              <li className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#8B6CFF] text-[12px] font-semibold text-white">1</span>
                <span>
                  Every click gets an OfferZoro click ID. We send it to the network in <code className="font-mono">sub1</code>, <code className="font-mono">click_id</code> and any
                  slot in the offer link like <code className="font-mono">{"{subid}"}</code> or <code className="font-mono">[YOUR_USER_ID]</code>.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#8B6CFF] text-[12px] font-semibold text-white">2</span>
                <span>The network sends it back in its postback. We look for it in every parameter, so the name doesn&apos;t matter.</span>
              </li>
              <li className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#8B6CFF] text-[12px] font-semibold text-white">3</span>
                <span>
                  The click gives us the publisher, their own click ID and their Sub IDs 1–5. Those go back to the publisher&apos;s postback when you approve.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#8B6CFF] text-[12px] font-semibold text-white">!</span>
                <span>
                  A status like <code className="font-mono">reversed</code> or <code className="font-mono">chargeback</code> undoes the conversion instead of adding one.
                </span>
              </li>
            </ol>
          </div>
        </div>

        {initial.networks.length > 0 && (
          <div className="mt-5 border-t border-white/[0.06] pt-4">
            <p className="text-[13px] font-semibold text-[#ECEBF5]">Networks with their own token</p>
            <div className="mt-2 space-y-2">
              {initial.networks.map((n) => (
                <div key={n.slug} className="flex items-center gap-3 rounded-2xl bg-white/[0.03] px-3.5 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-semibold text-[#ECEBF5]">
                      {n.name} {!n.active && <span className="ml-1 text-[12px] font-medium text-[#A3A1B5]">(paused)</span>}
                    </p>
                    <p className="truncate font-mono text-[12px] text-[#A3A1B5]">{n.url}</p>
                  </div>
                  <CopyButton value={n.url} />
                </div>
              ))}
            </div>
          </div>
        )}
      </Panel>

      <Panel
        icon={FlaskConical}
        title="Test a postback"
        description="Paste the URL a network fired (or will fire). We show who it would credit. Nothing is saved and nothing is sent."
      >
        <div className="space-y-3">
          <Textarea
            value={testInput}
            onChange={(e) => setTestInput(e.target.value)}
            placeholder={`${initial.site}/api/postback?token=…&click_id=…&payout=…`}
            className="min-h-[84px] font-mono text-[12.5px]"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" onClick={() => runTest()} disabled={testing || !testInput.trim()} className="gap-1.5">
              {testing ? <span className="h-4 w-4 animate-spin rounded-full border border-white/30 border-t-white" /> : <SearchCheck className="h-4 w-4" />}
              Check
            </Button>
            {initial.recentClicks.length > 0 && (
              <details className="group relative">
                <summary className="pressable flex cursor-pointer list-none items-center gap-1.5 rounded-full bg-[#0C0C12] px-4 py-2 text-[13.5px] font-semibold text-[#ECEBF5] ring-1 ring-inset ring-white/10">
                  Try with a recent click <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
                </summary>
                <div className="absolute left-0 z-20 mt-2 max-h-80 w-[min(92vw,420px)] overflow-y-auto rounded-2xl bg-[#0C0C12] p-1.5 shadow-xl ring-1 ring-white/10">
                  {initial.recentClicks.map((c) => (
                    <button
                      key={c.clickId}
                      type="button"
                      onClick={(e) => {
                        ;(e.currentTarget.closest("details") as HTMLDetailsElement | null)?.removeAttribute("open")
                        tryClick(c.clickId)
                      }}
                      className="block w-full rounded-xl px-3 py-2 text-left hover:bg-white/[0.03]"
                    >
                      <p className="truncate text-[13.5px] font-semibold text-[#ECEBF5]">{c.offer}</p>
                      <p className="truncate text-[12px] text-[#A3A1B5]">
                        {c.kind === "offerwall" ? "Offerwall" : "Link"} · {c.publisher} · <LocalTime value={c.createdAt} mode="short" />
                      </p>
                    </button>
                  ))}
                </div>
              </details>
            )}
          </div>

          {test && !test.ok && (
            <div className="rounded-2xl bg-[#FF8A80]/[0.12] px-4 py-3 text-[13.5px] text-[#FF8A80] ring-1 ring-inset ring-[#FF8A80]/30">{test.error}</div>
          )}

          {test?.ok && plan && (
            <div className="space-y-3 rounded-xl p-4 ring-1 ring-inset ring-white/[0.08] sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <OutcomeBadge outcome={test.outcome ?? "ignored"} />
                {test.tokenOk === false && <OutcomeBadge outcome="auth-failed" />}
                {plan.intent === "reverse" && <Badge variant="warning">Reversal</Badge>}
                <p className="min-w-0 text-[13.5px] font-medium text-[#ECEBF5]">{test.summary}</p>
              </div>
              {test.tokenOk === false && (
                <p className="text-[13px] text-[#FF8A80]">The token in this URL is wrong, so a real call would be refused. Copy the URL above again.</p>
              )}
              {plan.match === "affiliate" && (
                <p className="text-[13px] text-[#FFC857]">
                  The network didn&apos;t send our click ID back, so the publisher&apos;s click ID and Sub IDs are missing. Put the network&apos;s macro for{" "}
                  <code className="font-mono">sub1</code> into <code className="font-mono">click_id=</code>.
                </p>
              )}
              {plan.match === "none" && (
                <p className="text-[13px] text-[#FFB37A]">
                  Nothing in this postback points to a click or a publisher. It would be saved as unmatched for you to look at.
                </p>
              )}
              {plan.existingConversion && (
                <p className="text-[13px] text-[#A3A1B5]">
                  {plan.intent === "reverse" ? "Would undo" : "Already recorded as"}{" "}
                  <Link href={`/dashboard/conversions?open=${plan.existingConversion.id}`} className="font-semibold text-[#B9A9FF] underline-offset-2 hover:underline">
                    conversion #{plan.existingConversion.id}
                  </Link>{" "}
                  ({plan.existingConversion.status}).
                </p>
              )}
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Publisher" mono={false} value={plan.affiliate ? `${plan.affiliate.name ?? ""} · ${plan.affiliate.visibleAffId ?? `#${plan.affiliate.id}`}` : null} />
                <Field label="Offer" mono={false} value={plan.offer ? `${plan.offer.name} (#${plan.offer.id})` : null} />
                <Field label="Payout" mono={false} value={`${formatMoney(plan.publisherPayout)} to publisher · ${formatMoney(plan.grossRevenue)} gross`} />
                <Field label="OfferZoro click ID" value={plan.clickId} />
                <Field label="Publisher's click ID" value={plan.publisherClickId} />
                <Field label="Transaction ID" value={plan.transactionId} />
                {plan.subs.map((v, i) => (
                  <Field key={i} label={`Sub ID ${i + 1}`} value={v} />
                ))}
                {plan.endUserId && <Field label="Offerwall user" value={plan.endUserId} />}
                <Field label="Status after recording" mono={false} value={plan.status === "approved" ? "Approved (offerwall auto-approve)" : plan.status === "rejected" ? `Rejected: ${plan.blocked}` : "Pending your approval"} />
              </div>
              <div className="rounded-2xl bg-white/[0.03] px-3.5 py-2.5">
                <p className="text-[12.5px] font-medium text-[#A3A1B5]">Publisher postback on approval</p>
                <p className="mt-0.5 break-all font-mono text-[12.5px] text-[#ECEBF5]">
                  {plan.publisherPostbackUrl || (plan.affiliate ? "This publisher has no postback URL" : "—")}
                </p>
              </div>
            </div>
          )}
        </div>
      </Panel>

      <PostbackRepair />

      <Panel
        icon={Link2}
        title="Recent postbacks"
        description="Every call networks made, what it matched and what happened. Kept for 60 days."
        bodyClassName="px-0 sm:px-0"
      >
        <div className="flex flex-wrap gap-1.5 px-5 pb-3 sm:px-6">
          {FILTERS.map((f) => (
            <button
              key={f.label}
              type="button"
              onClick={() => changeFilter(f.key)}
              className={`pressable rounded-full px-3 py-1 text-[12.5px] font-semibold ring-1 ring-inset ${
                filter === f.key ? "bg-[#8B6CFF] text-white ring-white/30" : "bg-[#0C0C12] text-[#ECEBF5] ring-white/10"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className={loadingLog ? "opacity-60 transition-opacity" : "transition-opacity"}>
          {log.length === 0 ? (
            <EmptyState icon={Webhook} title="No postbacks yet" description="When a network calls your postback URL, it shows up here right away." />
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {log.map((row) => (
                <li key={row.id} style={{ contentVisibility: "auto", containIntrinsicSize: "0 72px" }}>
                  <button
                    type="button"
                    onClick={() => setOpenRow((v) => (v === row.id ? null : row.id))}
                    className="flex w-full items-start gap-3 px-5 py-3.5 text-left hover:bg-[#8B6CFF]/[0.06] sm:px-6"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <OutcomeBadge outcome={row.outcome} />
                        <span className="text-[12px] font-medium text-[#A3A1B5]">
                          <LocalTime value={row.createdAt} mode="short" /> · {row.source}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-[13.5px] text-[#ECEBF5]">{row.matchedBy || row.message || "—"}</p>
                    </div>
                    {row.conversionId ? (
                      <Link
                        href={`/dashboard/conversions?open=${row.conversionId}`}
                        onClick={(e) => e.stopPropagation()}
                        className="mt-0.5 inline-flex shrink-0 items-center gap-1 text-[12.5px] font-semibold text-[#B9A9FF]"
                      >
                        #{row.conversionId} <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    ) : null}
                    <ChevronDown className={`mt-1 h-4 w-4 shrink-0 text-[#A3A1B5] transition ${openRow === row.id ? "rotate-180" : ""}`} />
                  </button>
                  {openRow === row.id && (
                    <div className="space-y-2 px-5 pb-4 sm:px-6">
                      {row.message && <p className="text-[13px] text-[#CBC0FF]">{row.message}</p>}
                      <div className="rounded-2xl bg-white/[0.03] px-3.5 py-2.5">
                        <p className="text-[12.5px] font-medium text-[#A3A1B5]">What the network sent (token hidden)</p>
                        <p className="mt-0.5 break-all font-mono text-[12.5px] text-[#ECEBF5]">{row.query || "(nothing)"}</p>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-[#A3A1B5]">
                        {row.clickId && <span>Click {row.clickId}</span>}
                        {row.ip && <span>From {row.ip}</span>}
                        {row.httpStatus !== null && <span>Answered HTTP {row.httpStatus}</span>}
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Panel>
    </div>
  )
}
