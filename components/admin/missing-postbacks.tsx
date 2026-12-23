"use client"

import { useEffect, useMemo, useRef, useState, type DragEvent } from "react"
import { toast } from "sonner"
import { AlertTriangle, BadgeCheck, CheckCircle2, Download, FileSpreadsheet, ListChecks, Search, SlidersHorizontal, UploadCloud } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Panel } from "@/components/shared/ui-kit"
import { cn } from "@/lib/utils"
import { formatMoney } from "@/lib/money"
import { readSheetFile, SheetError, type SheetTable } from "@/lib/sheet/read"
import { parseMoney } from "@/lib/postback/upload-money"
import {
  applyUploadRows,
  checkUploadRows,
  detectUploadColumns,
  getUploadRates,
  logMissingPostbackUpload,
  saveUploadLayout,
  type ColumnDetection,
  type ColumnMapping,
  type MissingPostbackSetup,
} from "@/app/actions/missing-postbacks"
import type { RowResult, RowState, UploadRow } from "@/lib/postback/missing-upload"

const MAX_ROWS = 5000
const CHUNK = 40
const PAGE = 100

type Group = "credit" | "resend" | "approve" | "reverse" | "same" | "skip"

const STATES: Record<RowState, { label: string; done?: string; group: Group; className: string }> = {
  credit: { label: "Credit", done: "Credited", group: "credit", className: "bg-[#4BE3B0]/[0.12] text-[#4BE3B0] ring-[#4BE3B0]/30" },
  resend: { label: "Re-send", done: "Re-sent", group: "resend", className: "bg-[#6CCBFF]/[0.12] text-[#6CCBFF] ring-[#6CCBFF]/30" },
  approve: { label: "Approve", done: "Approved", group: "approve", className: "bg-[#8B6CFF]/[0.12] text-[#CBC0FF] ring-[#8B6CFF]/30" },
  reverse: { label: "Reverse", done: "Reversed", group: "reverse", className: "bg-[#FF8A80]/[0.12] text-[#FF8A80] ring-[#FF8A80]/30" },
  pending: { label: "Pending", group: "same", className: "bg-[#FFC857]/[0.12] text-[#FFC857] ring-[#FFC857]/30" },
  delivered: { label: "Already done", group: "same", className: "bg-oz-soft-2 text-oz-muted ring-oz-line" },
  "rejected-before": { label: "Rejected earlier", group: "same", className: "bg-oz-soft-2 text-oz-muted ring-oz-line" },
  "reverse-skipped": { label: "Reversal off", group: "same", className: "bg-oz-soft-2 text-oz-muted ring-oz-line" },
  "nothing-to-reverse": { label: "Nothing to reverse", group: "same", className: "bg-oz-soft-2 text-oz-muted ring-oz-line" },
  repeat: { label: "Repeat row", group: "same", className: "bg-oz-soft-2 text-oz-muted ring-oz-line" },
  "network-pending": { label: "Pending at network", group: "same", className: "bg-[#FFC857]/[0.12] text-[#FFC857] ring-[#FFC857]/30" },
  blocked: { label: "Blocked", group: "skip", className: "bg-[#FF8A80]/[0.12] text-[#FF8A80] ring-[#FF8A80]/30" },
  "not-found": { label: "No click", group: "skip", className: "bg-[#FFB37A]/[0.12] text-[#FFB37A] ring-[#FFB37A]/30" },
  "wrong-wall": { label: "Other offerwall", group: "skip", className: "bg-[#FFB37A]/[0.12] text-[#FFB37A] ring-[#FFB37A]/30" },
  "wrong-network": { label: "Other network", group: "skip", className: "bg-[#FFB37A]/[0.12] text-[#FFB37A] ring-[#FFB37A]/30" },
  "offer-mismatch": { label: "Offer differs", group: "skip", className: "bg-[#FFB37A]/[0.12] text-[#FFB37A] ring-[#FFB37A]/30" },
  invalid: { label: "No ID", group: "skip", className: "bg-[#FFB37A]/[0.12] text-[#FFB37A] ring-[#FFB37A]/30" },
  ambiguous: { label: "Pick offerwall", group: "skip", className: "bg-[#FFB37A]/[0.12] text-[#FFB37A] ring-[#FFB37A]/30" },
  error: { label: "Error", group: "skip", className: "bg-[#FF8A80]/[0.12] text-[#FF8A80] ring-[#FF8A80]/30" },
}

const ACTIONABLE = new Set<RowState>(["credit", "resend", "approve", "reverse"])

const GROUPS: { key: Group; label: string; done: string }[] = [
  { key: "credit", label: "To credit", done: "Credited" },
  { key: "resend", label: "Postbacks to re-send", done: "Re-sent" },
  { key: "approve", label: "To approve", done: "Approved" },
  { key: "reverse", label: "To reverse", done: "Reversed" },
  { key: "same", label: "No change needed", done: "No change" },
  { key: "skip", label: "Not matched", done: "Not matched" },
]

const FIELDS: { key: keyof ColumnMapping; label: string; hint: string }[] = [
  { key: "click", label: "Click ID", hint: "OfferZoro's click ID. Networks call it Sub ID, User ID or Click ID." },
  { key: "user", label: "Offerwall user ID", hint: "Only needed when a row has no click ID. Used with the offer ID." },
  { key: "offer", label: "Offer ID", hint: "Rows whose click was on a different offer are skipped." },
  { key: "payout", label: "Your earnings", hint: "What the network pays you. Publishers get it minus your margin. Not in file: the offer's listed payout." },
  { key: "currency", label: "Currency", hint: "When the earnings column doesn't say it (\"10 EUR\" does). Not in file: US dollars." },
  { key: "txid", label: "Transaction ID", hint: "The network's ID for the conversion." },
  { key: "status", label: "Status", hint: "Pending rows wait; declined or reversed rows can reverse a conversion." },
  { key: "event", label: "Event or goal", hint: "For offers that pay per step." },
  { key: "note", label: "Network note", hint: "A comment column (\"Cap is reached\"), shown with each row." },
]

const EMPTY_MAPPING: ColumnMapping = { click: null, user: null, offer: null, payout: null, currency: null, txid: null, status: null, event: null, note: null }

type Phase = "pick" | "map" | "checking" | "checked" | "applying" | "done"

// ---------------------------------------------------------------- csv out --

function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v)
  // Never let a spreadsheet run a value from a network file as a formula.
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function download(name: string, rows: unknown[][]) {
  const text = "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n")
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }))
  const a = document.createElement("a")
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function downloadTemplate() {
  download("missing-postbacks-template.csv", [
    ["click_id", "payout", "transaction_id", "offer_id", "status", "user_id", "event_id"],
    ["paste-the-click-id", "0.50", "network-transaction-id", "network-offer-id", "approved", "", ""],
  ])
}

/** Later rows that are the same conversion as an earlier one do nothing. */
function markRepeats(rows: RowResult[]): RowResult[] {
  const seen = new Map<string, number>()
  return rows.map((r) => {
    if (!r.key || !ACTIONABLE.has(r.state)) return r
    const first = seen.get(r.key)
    if (first === undefined) {
      seen.set(r.key, r.line)
      return r
    }
    return { ...r, state: "repeat", message: `Same conversion as line ${first}` }
  })
}

// ---------------------------------------------------------------- page --

export function MissingPostbacks({ setup }: { setup: MissingPostbackSetup }) {
  const [phase, setPhase] = useState<Phase>("pick")
  const [reading, setReading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  const [fileName, setFileName] = useState("")
  const [table, setTable] = useState<SheetTable | null>(null)
  const [detection, setDetection] = useState<ColumnDetection | null>(null)
  const [mapping, setMapping] = useState<ColumnMapping>(EMPTY_MAPPING)
  const [network, setNetwork] = useState<string>("")
  const [wallId, setWallId] = useState<string>("")
  const [approve, setApprove] = useState(true)
  const [reverse, setReverse] = useState(false)
  const [rates, setRates] = useState<Record<string, string>>({})
  const [rateDate, setRateDate] = useState<string | null>(null)
  const [results, setResults] = useState<RowResult[] | null>(null)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [filter, setFilter] = useState<Group | null>(null)
  const [query, setQuery] = useState("")
  const [shown, setShown] = useState(PAGE)
  const [confirming, setConfirming] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const stopRef = useRef(false)

  const busy = reading || phase === "checking" || phase === "applying"
  const usableRates = Object.fromEntries(
    Object.entries(rates)
      .map(([k, v]) => [k, Number(String(v).replace(",", "."))] as const)
      .filter(([, n]) => Number.isFinite(n) && n > 0),
  )
  const options = { network: network || null, offerwallId: wallId ? Number(wallId) : null, approve, reverse: reverse && mapping.status !== null, rates: usableRates }

  function resetResults() {
    setResults(null)
    setProgress(null)
    setFilter(null)
    setShown(PAGE)
    setConfirming(false)
    if (table) setPhase("map")
  }

  async function openFile(file: File | undefined) {
    if (!file || busy) return
    setReading(true)
    setFileError(null)
    setResults(null)
    setProgress(null)
    setFilter(null)
    setConfirming(false)
    try {
      const t = await readSheetFile(file)
      if (t.rows.length > MAX_ROWS) {
        throw new SheetError(`This file has ${t.rows.length.toLocaleString()} rows. Upload at most ${MAX_ROWS.toLocaleString()} at a time.`)
      }
      const det = await detectUploadColumns({
        headers: t.headers.slice(0, 80).map((h) => h.slice(0, 200)),
        sample: t.rows.slice(0, 300).map((r) => r.slice(0, 80).map((c) => c.slice(0, 300))),
      })
      setTable(t)
      setFileName(file.name)
      setDetection(det)
      setMapping(det.mapping)
      setReverse(false)
      setRates({})
      setRateDate(null)
      if (det.network && setup.networks.some((n) => n.key === det.network)) setNetwork(det.network)
      setPhase("map")
    } catch (error) {
      setFileError(error instanceof SheetError ? error.message : "Couldn't read this file. Upload an Excel (.xlsx) or CSV file.")
    } finally {
      setReading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    void openFile(e.dataTransfer.files?.[0])
  }

  const uploadRows = useMemo<UploadRow[]>(() => {
    if (!table) return []
    const at = (r: string[], i: number | null) => (i === null ? null : (r[i] ?? "").slice(0, 300) || null)
    return table.rows.map((r, idx) => ({
      line: table.lines[idx],
      click: at(r, mapping.click),
      user: at(r, mapping.user),
      offer: at(r, mapping.offer),
      payout: at(r, mapping.payout),
      txid: at(r, mapping.txid),
      status: at(r, mapping.status),
      event: at(r, mapping.event),
      currency: at(r, mapping.currency),
      note: at(r, mapping.note),
    }))
  }, [table, mapping])

  // Currencies other than US dollars in the earnings column: each needs a rate.
  const currencies = useMemo(() => {
    const found = new Map<string, number>()
    if (mapping.payout === null) return [] as { code: string; rows: number }[]
    for (const r of uploadRows) {
      const m = parseMoney(r.payout, r.currency)
      if (m.amount !== null && m.currency !== "USD") found.set(m.currency, (found.get(m.currency) ?? 0) + 1)
    }
    return [...found.entries()].map(([code, rows]) => ({ code, rows }))
  }, [uploadRows, mapping.payout])
  const currencyKey = currencies.map((c) => c.code).join(",")

  // Prefill today's rates; anything already typed is kept.
  useEffect(() => {
    if (!currencyKey) return
    let alive = true
    getUploadRates(currencyKey.split(","))
      .then((r) => {
        if (!alive) return
        setRateDate(r.date)
        setRates((prev) => {
          const next = { ...prev }
          for (const [code, v] of Object.entries(r.rates)) if (!next[code]) next[code] = String(v)
          return next
        })
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [currencyKey])

  const canCheck = !!table && (mapping.click !== null || (mapping.user !== null && mapping.offer !== null))

  // The chosen click column has no OfferZoro clicks at all: say why up front.
  const noClicks = useMemo(() => {
    if (!table || !detection || mapping.click === null || mapping.click !== detection.mapping.click) return null
    if (detection.clickHits.matched > 0 || detection.userHits.matched > 0) return null
    const samples = [...new Set(table.rows.map((r) => (r[mapping.click!] ?? "").trim()).filter((v) => v && v !== "-"))].slice(0, 3)
    return { samples }
  }, [table, detection, mapping.click])

  async function check() {
    if (!table || !canCheck) return
    stopRef.current = false
    setPhase("checking")
    setResults([])
    setFilter(null)
    setShown(PAGE)
    setConfirming(false)
    setProgress({ done: 0, total: uploadRows.length })
    const all: RowResult[] = []
    let failures = 0
    for (let i = 0; i < uploadRows.length; i += CHUNK) {
      if (stopRef.current) break
      const part = uploadRows.slice(i, i + CHUNK)
      try {
        all.push(...(await checkUploadRows({ rows: part, options })))
        failures = 0
      } catch (error) {
        failures++
        const message = error instanceof Error && /role|Unauthorized/.test(error.message) ? error.message : "Couldn't check this row. Check again."
        all.push(...part.map((r) => errorRow(r, message)))
        if (failures >= 3) {
          toast.error("Checking stopped: the server didn't answer. Try again in a moment.")
          break
        }
      }
      setResults(markRepeats(all))
      setProgress({ done: Math.min(i + CHUNK, uploadRows.length), total: uploadRows.length })
    }
    setPhase("checked")
  }

  async function apply() {
    if (!results) return
    const todo = results.filter((r) => ACTIONABLE.has(r.state))
    if (!todo.length) return
    if (!confirming) {
      setConfirming(true)
      return
    }
    setConfirming(false)
    stopRef.current = false
    setPhase("applying")
    setProgress({ done: 0, total: todo.length })
    const byLine = new Map(uploadRows.map((r) => [r.line, r]))
    const updated = new Map<number, RowResult>()
    let failures = 0
    for (let i = 0; i < todo.length; i += CHUNK) {
      const part = todo.slice(i, i + CHUNK).map((r) => byLine.get(r.line)).filter((r): r is UploadRow => !!r)
      try {
        for (const r of await applyUploadRows({ rows: part, options })) updated.set(r.line, r)
        failures = 0
      } catch (error) {
        failures++
        for (const r of part) updated.set(r.line, errorRow(r, error instanceof Error && /role/.test(error.message) ? error.message : "Couldn't apply this row. Try again."))
        if (failures >= 3) {
          toast.error("Stopped: the server didn't answer. Rows already done stay done; check the file again to finish.")
          break
        }
      }
      setResults((prev) => (prev ? prev.map((r) => updated.get(r.line) ?? r) : prev))
      setProgress({ done: Math.min(i + CHUNK, todo.length), total: todo.length })
    }

    const final = results.map((r) => updated.get(r.line) ?? r)
    const count = (s: RowState) => final.filter((r) => r.state === s && r.done).length
    const credited = count("credit")
    const approved = count("approve")
    const resent = count("resend")
    const reversed = count("reverse")
    const payout = final.filter((r) => r.state === "credit" && r.done).reduce((s, r) => s + (r.payout ?? 0), 0)
    setPhase("done")
    const parts = [
      credited && `${credited} credited`,
      approved && `${approved} approved`,
      resent && `${resent} re-sent`,
      reversed && `${reversed} reversed`,
    ].filter(Boolean)
    toast.success(parts.length ? `Done: ${parts.join(", ")}` : "Done. Nothing needed changing.")
    if (table) {
      saveUploadLayout({ headers: table.headers.slice(0, 80), mapping: { ...mapping }, network: options.network }).catch(() => {})
    }
    try {
      await logMissingPostbackUpload({
        fileName: fileName.slice(0, 200),
        rows: final.length,
        credited,
        approved,
        resent,
        reversed,
        unchanged: final.length - credited - approved - resent - reversed,
        payout: Math.round(payout * 100) / 100,
        network: options.network,
        offerwall: options.offerwallId ? setup.walls.find((w) => w.id === options.offerwallId)?.name ?? null : null,
      })
    } catch {
      /* the work is done; the activity line is a nice-to-have */
    }
  }

  function exportResults() {
    if (!results) return
    download(`${fileName.replace(/\.[^.]+$/, "") || "upload"}-results.csv`, [
      ["line", "result", "details", "network_note", "click_id", "offerwall_user", "publisher", "offerwall", "offer", "your_earnings_usd", "amount_in_file", "publisher_payout_usd", "points", "conversion_id"],
      ...results.map((r) => {
        const s = STATES[r.state]
        return [
          r.line,
          r.done ? s.done ?? s.label : s.label,
          r.message,
          r.note ?? "",
          r.clickId ?? "",
          r.endUser ?? "",
          r.publisher ?? "",
          r.wall ?? "",
          r.offer ?? "",
          r.revenue ?? "",
          r.original ?? "",
          r.payout ?? "",
          r.points ?? "",
          r.conversionId ?? "",
        ]
      }),
    ])
  }

  // ---------------------------------------------------------------- derived --

  const counts = useMemo(() => {
    const c: Record<Group, { n: number; payout: number; revenue: number }> = {
      credit: { n: 0, payout: 0, revenue: 0 },
      resend: { n: 0, payout: 0, revenue: 0 },
      approve: { n: 0, payout: 0, revenue: 0 },
      reverse: { n: 0, payout: 0, revenue: 0 },
      same: { n: 0, payout: 0, revenue: 0 },
      skip: { n: 0, payout: 0, revenue: 0 },
    }
    for (const r of results ?? []) {
      const g = STATES[r.state].group
      c[g].n++
      c[g].payout += r.payout ?? 0
      c[g].revenue += r.revenue ?? 0
    }
    return c
  }, [results])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (results ?? []).filter((r) => {
      if (filter && STATES[r.state].group !== filter) return false
      if (!q) return true
      return [r.clickId, r.endUser, r.publisher, r.wall, r.offer, r.message, String(r.line)].some((v) => v && v.toLowerCase().includes(q))
    })
  }, [results, filter, query])

  const actionable = counts.credit.n + counts.resend.n + counts.approve.n + counts.reverse.n
  const finished = phase === "done"
  const headers = table?.headers ?? []
  const sampleOf = (col: number) => table?.rows.find((r) => (r[col] ?? "").trim())?.[col]?.trim() ?? ""

  const willDo = [
    counts.credit.n && `credit ${counts.credit.n} (you earn ${formatMoney(counts.credit.revenue)}, publishers get ${formatMoney(counts.credit.payout)})`,
    counts.approve.n && `approve ${counts.approve.n}`,
    counts.resend.n && `re-send postbacks for ${counts.resend.n}`,
    counts.reverse.n && `reverse ${counts.reverse.n}`,
  ].filter(Boolean) as string[]

  // ---------------------------------------------------------------- render --

  return (
    <div className="space-y-5">
      <Panel
        icon={UploadCloud}
        title="Upload the network's report"
        description="Export the conversions or transactions report from the network and upload it as it is. Every row is matched to its exact click on any offerwall or tracking link; nothing is credited on a guess."
        action={
          <Button type="button" variant="outline" size="sm" onClick={downloadTemplate} className="gap-1.5">
            <Download className="h-4 w-4" /> Template
          </Button>
        }
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.tsv,.txt,.xlsx,.xlsm,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="peer sr-only"
          aria-label="Choose a report file"
          onChange={(e) => openFile(e.target.files?.[0])}
          disabled={busy}
          id="missing-postbacks-file"
        />
        {table ? (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-oz-line bg-oz-soft px-4 py-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-oz-good-soft text-oz-good">
              <FileSpreadsheet className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold text-oz-ink">{fileName}</p>
              <p className="text-[12.5px] text-oz-muted">
                {table.rows.length.toLocaleString()} rows, {table.headers.length} columns, {table.kind === "xlsx" ? "Excel" : "CSV"}
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => inputRef.current?.click()}>
              Choose another file
            </Button>
          </div>
        ) : (
          <label
            htmlFor="missing-postbacks-file"
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-oz-brand/40",
              dragging ? "border-oz-brand bg-oz-brand-soft" : "border-oz-line bg-oz-soft hover:border-oz-brand-line",
            )}
          >
            {reading ? (
              <span className="h-7 w-7 animate-spin rounded-full border-2 border-oz-brand/25 border-t-oz-brand" aria-hidden />
            ) : (
              <UploadCloud className="h-7 w-7 text-oz-brand" aria-hidden />
            )}
            <span className="text-[14.5px] font-semibold text-oz-ink">
              {reading ? "Reading the file…" : (
                <>
                  Drop an Excel or CSV file here, or <span className="text-oz-brand underline underline-offset-2">choose a file</span>
                </>
              )}
            </span>
            <span className="text-[12.5px] text-oz-muted">.xlsx or .csv, up to {MAX_ROWS.toLocaleString()} rows a file</span>
          </label>
        )}
        {fileError && (
          <p role="alert" className="mt-3 flex items-start gap-2 rounded-xl bg-oz-bad-soft px-3.5 py-2.5 text-[13.5px] text-oz-bad">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {fileError}
          </p>
        )}
      </Panel>

      {table && (
        <Panel
          icon={SlidersHorizontal}
          title="Match the columns"
          description="Filled in from your file. Change any that are wrong; a column that isn't in the report stays on Not in file."
        >
          {detection?.layout && (
            <p className="mb-3 flex items-start gap-2 rounded-xl bg-oz-good-soft px-3.5 py-2.5 text-[13px] text-oz-ink">
              <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-oz-good" aria-hidden />
              <span>
                Recognised as <b>{detection.layout.name}</b>
                {detection.layout.kind === "saved"
                  ? `, with the columns you used before${detection.layout.savedAt ? ` (${new Date(detection.layout.savedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })})` : ""}.`
                  : "."}
                {detection.network && setup.networks.some((n) => n.key === detection.network) && (
                  <> Network set to {setup.networks.find((n) => n.key === detection.network)?.name} from the offers in the file.</>
                )}
              </span>
            </p>
          )}
          {noClicks && (
            <p role="status" className="mb-3 flex items-start gap-2 rounded-xl bg-oz-warn-soft px-3.5 py-2.5 text-[13px] text-oz-ink">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-oz-warn" aria-hidden />
              <span>
                None of the IDs in <b>{headers[mapping.click!]}</b> are OfferZoro clicks
                {noClicks.samples.length ? ` (it has ${noClicks.samples.join(", ")})` : ""}. OfferZoro click IDs are about 20 letters and numbers
                {detection?.layout?.kind === "builtin" ? ", sent to the network in sub1, with the offerwall user in sub2" : ""}. Conversions tracked
                outside OfferZoro can&apos;t be credited here; check the column, or use a report of traffic sent through OfferZoro.
              </span>
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {FIELDS.map((f) => {
              const value = mapping[f.key]
              const hits = f.key === "click" ? detection?.clickHits : f.key === "user" ? detection?.userHits : null
              const showHits = hits && value !== null && value === detection?.mapping[f.key] && hits.checked > 0
              return (
                <div key={f.key} className="rounded-xl border border-oz-line p-3.5">
                  <label htmlFor={`col-${f.key}`} className="text-[13.5px] font-semibold text-oz-ink">
                    {f.label}
                  </label>
                  <select
                    id={`col-${f.key}`}
                    value={value === null ? "" : String(value)}
                    disabled={busy}
                    onChange={(e) => {
                      setMapping((m) => ({ ...m, [f.key]: e.target.value === "" ? null : Number(e.target.value) }))
                      resetResults()
                    }}
                    className={cn(
                      "mt-1.5 h-9 w-full rounded-lg border bg-oz-surface px-2.5 text-[13px]",
                      value !== null ? "border-oz-brand-line font-medium text-oz-ink" : "border-oz-line text-oz-muted",
                    )}
                  >
                    <option value="">Not in file</option>
                    {headers.slice(0, 80).map((h, i) => {
                      const sample = sampleOf(i)
                      return (
                        <option key={i} value={i}>
                          {h}
                          {sample ? ` (${sample.length > 24 ? `${sample.slice(0, 24)}…` : sample})` : ""}
                        </option>
                      )
                    })}
                  </select>
                  {showHits ? (
                    <p className={cn("mt-1.5 text-[12.5px] font-medium", hits.matched ? "text-oz-good" : "text-oz-warn")}>
                      {hits.matched
                        ? `${hits.matched} of ${hits.checked} sampled IDs found on OfferZoro`
                        : "None of the sampled IDs were found on OfferZoro"}
                    </p>
                  ) : (
                    <p className="mt-1.5 text-[12.5px] leading-snug text-oz-muted">{f.hint}</p>
                  )}
                </div>
              )
            })}
          </div>

          {currencies.length > 0 && (
            <div className="mt-5 rounded-xl border border-oz-line p-4">
              <p className="text-[13.5px] font-semibold text-oz-ink">Exchange rate</p>
              <p className="mt-0.5 text-[12.5px] text-oz-muted">
                Your earnings in this file aren&apos;t in US dollars. OfferZoro pays in dollars, so each amount is converted at this rate before your margin is taken.
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                {currencies.map((c) => (
                  <label key={c.code} className="flex items-center gap-2 text-[13.5px] text-oz-ink">
                    <span className="tabular-nums">1 {c.code} =</span>
                    <input
                      inputMode="decimal"
                      value={rates[c.code] ?? ""}
                      disabled={busy}
                      onChange={(e) => {
                        setRates((r) => ({ ...r, [c.code]: e.target.value }))
                        resetResults()
                      }}
                      placeholder="rate"
                      aria-label={`US dollars per ${c.code}`}
                      className="h-9 w-28 rounded-lg border border-oz-line bg-oz-surface px-2.5 text-right text-[13px] tabular-nums"
                    />
                    <span>USD</span>
                    <span className="text-[12px] text-oz-muted">({c.rows.toLocaleString()} rows)</span>
                  </label>
                ))}
              </div>
              <p className="mt-2 text-[12px] text-oz-muted">
                {rateDate
                  ? `European Central Bank rate for ${rateDate}. Change it to the rate your network actually pays you at.`
                  : "Couldn't fetch today's rate. Type it in, or leave it empty to use each offer's listed US dollar payout."}
              </p>
            </div>
          )}

          <div className="mt-5 grid gap-4 border-t border-oz-line pt-5 lg:grid-cols-2">
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="mp-network" className="text-[13px] font-semibold text-oz-ink">
                    Network
                  </label>
                  <select
                    id="mp-network"
                    value={network}
                    disabled={busy}
                    onChange={(e) => {
                      setNetwork(e.target.value)
                      resetResults()
                    }}
                    className="mt-1.5 h-9 w-full rounded-lg border border-oz-line bg-oz-surface px-2.5 text-[13px] text-oz-ink"
                  >
                    <option value="">Any network</option>
                    {setup.networks.map((n) => (
                      <option key={n.key} value={n.key}>
                        {n.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="mp-wall" className="text-[13px] font-semibold text-oz-ink">
                    Offerwall
                  </label>
                  <select
                    id="mp-wall"
                    value={wallId}
                    disabled={busy}
                    onChange={(e) => {
                      setWallId(e.target.value)
                      resetResults()
                    }}
                    className="mt-1.5 h-9 w-full rounded-lg border border-oz-line bg-oz-surface px-2.5 text-[13px] text-oz-ink"
                  >
                    <option value="">All offerwalls and links</option>
                    {setup.walls.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                        {w.publisher ? ` (${w.publisher})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <p className="text-[12.5px] leading-snug text-oz-muted">
                Pick the network the report came from so a row can only credit a click on that network&apos;s offers. Pick one offerwall to fix a single publisher&apos;s missing credits.
              </p>
            </div>

            <fieldset className="space-y-2">
              <legend className="text-[13px] font-semibold text-oz-ink">Conversions this file credits</legend>
              {[
                { value: true, title: "Approve and send postbacks now", body: "Publishers are paid and their users get their points straight away." },
                { value: false, title: "Keep pending for review", body: "They wait in Conversions until you approve them." },
              ].map((o) => (
                <label
                  key={String(o.value)}
                  className={cn(
                    "flex cursor-pointer items-start gap-2.5 rounded-xl border px-3.5 py-2.5",
                    approve === o.value ? "border-oz-brand-line bg-oz-brand-soft" : "border-oz-line",
                  )}
                >
                  <input
                    type="radio"
                    name="mp-approve"
                    checked={approve === o.value}
                    disabled={busy}
                    onChange={() => {
                      setApprove(o.value)
                      resetResults()
                    }}
                    className="mt-0.5 h-4 w-4 accent-[#B9A9FF]"
                  />
                  <span>
                    <span className="block text-[13.5px] font-semibold text-oz-ink">{o.title}</span>
                    <span className="block text-[12.5px] text-oz-muted">{o.body}</span>
                  </span>
                </label>
              ))}
              <label className={cn("flex items-start gap-2.5 px-1 pt-1 text-[13px]", mapping.status === null ? "text-oz-ghost" : "text-oz-ink")}>
                <input
                  type="checkbox"
                  checked={reverse && mapping.status !== null}
                  disabled={busy || mapping.status === null}
                  onChange={(e) => {
                    setReverse(e.target.checked)
                    resetResults()
                  }}
                  className="mt-0.5 h-4 w-4 accent-[#B9A9FF]"
                />
                <span>
                  Also reverse conversions the file marks as reversed or rejected
                  {mapping.status === null && <span className="block text-[12px] text-oz-muted">Needs a Status column.</span>}
                </span>
              </label>
            </fieldset>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[12.5px] text-oz-muted">
              {canCheck
                ? "Checking changes nothing. You'll see what each row would do first."
                : "Choose the Click ID column, or both the Offerwall user ID and Offer ID columns."}
            </p>
            <Button type="button" onClick={check} disabled={!canCheck || busy} className="gap-1.5">
              {phase === "checking" ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden />
              ) : (
                <ListChecks className="h-4 w-4" />
              )}
              {phase === "checking" ? "Checking…" : results ? "Check again" : `Check ${table.rows.length.toLocaleString()} rows`}
            </Button>
          </div>
        </Panel>
      )}

      {results && (
        <Panel
          icon={finished ? CheckCircle2 : ListChecks}
          title={finished ? "Done" : phase === "applying" ? "Applying…" : "What will happen"}
          description={
            finished
              ? "Postbacks go out in the background. Any that fail keep retrying on their own; you can follow them on the Postbacks page."
              : "Nothing has changed yet. Review the rows, then apply."
          }
          action={
            (finished || phase === "checked") && (
              <Button type="button" variant="outline" size="sm" onClick={exportResults} className="gap-1.5">
                <Download className="h-4 w-4" /> Results CSV
              </Button>
            )
          }
        >
          {progress && (phase === "checking" || phase === "applying") && (
            <div className="mb-4" aria-live="polite">
              <div className="flex items-center justify-between text-[12.5px] text-oz-muted">
                <span>
                  {phase === "checking" ? "Checked" : "Applied"} {progress.done.toLocaleString()} of {progress.total.toLocaleString()} rows. Keep this tab open.
                </span>
                {phase === "checking" && (
                  <button type="button" className="font-medium text-oz-ink underline-offset-2 hover:underline" onClick={() => (stopRef.current = true)}>
                    Stop
                  </button>
                )}
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-oz-soft-2">
                <div className="h-full rounded-full bg-oz-brand transition-[width] duration-300" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
            {GROUPS.map((g) => {
              const c = counts[g.key]
              const active = filter === g.key
              const money = (g.key === "credit" || g.key === "approve" || g.key === "reverse") && c.payout > 0
              return (
                <button
                  key={g.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setFilter(active ? null : g.key)
                    setShown(PAGE)
                  }}
                  className={cn(
                    "rounded-xl border px-3.5 py-3 text-left transition-colors",
                    active ? "border-oz-brand bg-oz-brand-soft" : "border-oz-line bg-oz-surface hover:border-oz-brand-line",
                  )}
                >
                  <span className="block text-[12.5px] font-medium text-oz-muted">{finished ? g.done : g.label}</span>
                  <span className="mt-0.5 block text-[22px] font-semibold leading-tight tabular-nums text-oz-ink">{c.n.toLocaleString()}</span>
                  <span className="block min-h-4 text-[12px] leading-snug tabular-nums text-oz-muted">
                    {money ? (g.key === "credit" ? `You ${formatMoney(c.revenue)} · publishers ${formatMoney(c.payout)}` : `${formatMoney(c.payout)} to publishers`) : ""}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-oz-ghost" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setShown(PAGE)
                }}
                placeholder="Find a click ID, user, publisher or offer"
                aria-label="Find rows"
                className="h-9 w-full rounded-lg border border-oz-line bg-oz-surface pl-8 pr-3 text-[13px] text-oz-ink placeholder:text-oz-ghost"
              />
            </div>
            {filter && (
              <button type="button" onClick={() => setFilter(null)} className="h-9 rounded-lg px-3 text-[13px] font-medium text-oz-muted hover:bg-oz-soft hover:text-oz-ink">
                Show all rows
              </button>
            )}
          </div>

          <div className="mt-3 overflow-hidden rounded-xl border border-oz-line">
            <div className="hidden grid-cols-[48px_minmax(0,1.2fr)_minmax(0,1.1fr)_minmax(0,1fr)_88px_96px_minmax(0,1.6fr)] gap-3 bg-oz-soft px-3.5 py-2 text-[12px] font-semibold text-oz-muted md:grid">
              <span>Line</span>
              <span>Click or user</span>
              <span>Publisher and offerwall</span>
              <span>Offer</span>
              <span className="text-right">You earn</span>
              <span className="text-right">Publisher gets</span>
              <span>Result</span>
            </div>
            {visible.length === 0 ? (
              <p className="px-4 py-8 text-center text-[13.5px] text-oz-muted">{phase === "checking" ? "Checking the first rows…" : "No rows here."}</p>
            ) : (
              <ul className="divide-y divide-oz-line">
                {visible.slice(0, shown).map((r) => {
                  const s = STATES[r.state]
                  return (
                    <li
                      key={r.line}
                      className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 px-3.5 py-2.5 text-[13px] md:grid-cols-[48px_minmax(0,1.2fr)_minmax(0,1.1fr)_minmax(0,1fr)_88px_96px_minmax(0,1.6fr)] md:items-center"
                    >
                      <span className="tabular-nums text-oz-muted">{r.line}</span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-oz-ink">{r.clickId ?? uploadRows.find((u) => u.line === r.line)?.click ?? "No click ID"}</span>
                        {r.endUser && <span className="block truncate text-[12px] text-oz-muted">User {r.endUser}</span>}
                      </span>
                      <span className="col-start-2 min-w-0 md:col-start-auto">
                        <span className="block truncate text-oz-ink">{r.publisher ?? "—"}</span>
                        {r.wall && <span className="block truncate text-[12px] text-oz-muted">{r.wall}</span>}
                      </span>
                      <span className="col-start-2 min-w-0 truncate text-oz-body md:col-start-auto">{r.offer ?? "—"}</span>
                      <span className="col-start-2 tabular-nums text-oz-ink md:col-start-auto md:text-right">
                        <span className="text-[12px] text-oz-muted md:hidden">You earn </span>
                        {r.revenue !== null ? formatMoney(r.revenue) : "—"}
                        {r.original && <span className="block text-[12px] text-oz-muted">{r.original}</span>}
                      </span>
                      <span className="col-start-2 tabular-nums text-oz-ink md:col-start-auto md:text-right">
                        <span className="text-[12px] text-oz-muted md:hidden">Publisher gets </span>
                        {r.payout !== null ? formatMoney(r.payout) : "—"}
                        {r.points !== null && r.points > 0 && <span className="block text-[12px] text-oz-muted">{r.points.toLocaleString()} pts</span>}
                      </span>
                      <span className="col-start-2 min-w-0 md:col-start-auto">
                        <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold ring-1 ring-inset", s.className)}>
                          {r.done && <CheckCircle2 className="h-3 w-3" aria-hidden />}
                          {r.done ? s.done ?? s.label : s.label}
                        </span>
                        <span className="mt-0.5 block text-[12.5px] leading-snug text-oz-muted">{r.message}</span>
                        {r.note && <span className="mt-0.5 block text-[12px] leading-snug text-oz-body">Network: {r.note}</span>}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
          {visible.length > shown && (
            <div className="mt-3 text-center">
              <Button type="button" variant="outline" size="sm" onClick={() => setShown((n) => n + PAGE * 2)}>
                Show more ({(visible.length - shown).toLocaleString()} left)
              </Button>
            </div>
          )}

          {phase === "checked" && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-oz-soft px-4 py-3">
              <p className="min-w-0 flex-1 text-[13.5px] text-oz-ink">
                {actionable === 0
                  ? "Nothing to do: every matched row is already credited and its postbacks delivered."
                  : confirming
                    ? `This will ${willDo.join(", ")}. Balances change at once and can't be undone from here.`
                    : `Ready to ${willDo.join(", ")}.`}
                {!setup.canApply && actionable > 0 && (
                  <span className="mt-0.5 block text-[12.5px] text-oz-muted">Only owners and the offers team can apply this. Share the results CSV with them.</span>
                )}
              </p>
              {setup.canApply && actionable > 0 && (
                <div className="flex shrink-0 items-center gap-2">
                  {confirming && (
                    <Button type="button" variant="outline" onClick={() => setConfirming(false)}>
                      Cancel
                    </Button>
                  )}
                  <Button type="button" onClick={apply} className="gap-1.5">
                    <CheckCircle2 className="h-4 w-4" />
                    {confirming ? `Yes, apply to ${actionable.toLocaleString()} rows` : `Apply to ${actionable.toLocaleString()} rows`}
                  </Button>
                </div>
              )}
            </div>
          )}

          {finished && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-oz-good-soft px-4 py-3">
              <p className="text-[13.5px] text-oz-ink">
                {counts.credit.n || counts.approve.n || counts.resend.n || counts.reverse.n
                  ? "Applied. The results CSV lists what happened to every row."
                  : "Nothing needed changing."}
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setTable(null)
                  setResults(null)
                  setProgress(null)
                  setDetection(null)
                  setMapping(EMPTY_MAPPING)
                  setPhase("pick")
                  setFileName("")
                }}
              >
                Upload another file
              </Button>
            </div>
          )}
        </Panel>
      )}
    </div>
  )
}

function errorRow(r: UploadRow, message: string): RowResult {
  return {
    line: r.line,
    state: "error",
    message,
    clickId: r.click ?? null,
    conversionId: null,
    publisher: null,
    wall: null,
    endUser: r.user ?? null,
    offer: r.offer ?? null,
    payout: null,
    revenue: null,
    original: null,
    note: r.note ?? null,
    points: null,
    key: null,
  }
}
