"use server"

import { createHash } from "crypto"
import { z } from "zod"
import { inArray, isNotNull, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { click, offer, offerwallClick } from "@/lib/db/schema"
import { can, canArea, getAdminIdentity, type AdminIdentity } from "@/lib/ops/access"
import { logAudit } from "@/lib/ops/audit"
import { networkName } from "@/lib/networks/labels"
import { getConversionApprovalMode, readAppSetting, writeAppSetting } from "@/lib/app-settings"
import { usdRates } from "@/lib/fx"
import { looksLikeClickId } from "@/lib/tracking"
import { applyRows, checkRows, type RowResult, type UploadOptions } from "@/lib/postback/missing-upload"

async function requireViewer(): Promise<AdminIdentity> {
  const me = await getAdminIdentity()
  if (!me || !canArea(me.team, "postbacks")) throw new Error("Unauthorized")
  return me
}

async function requireApplier(): Promise<AdminIdentity> {
  const me = await requireViewer()
  if (!can(me.team, "offers.manage")) throw new Error("Your role can't credit conversions. Ask an owner.")
  return me
}

// ---------------------------------------------------------------- setup --

export interface MissingPostbackSetup {
  networks: { key: string; name: string }[]
  walls: { id: number; name: string; publisher: string }[]
  approvalMode: "auto" | "manual"
  canApply: boolean
}

export async function getMissingPostbackSetup(): Promise<MissingPostbackSetup> {
  const me = await requireViewer()
  const [sources, walls, approvalMode] = await Promise.all([
    db.selectDistinct({ source: offer.externalSource }).from(offer).where(isNotNull(offer.externalSource)),
    db.execute(sql`
      select w."id", w."name", coalesce(nullif(trim(a."name"), ''), a."email", '') as "publisher", a."visibleAffId" as "code"
      from "offerwall" w left join "affiliate" a on a."id" = w."affiliateId"
      order by w."name", w."id"
    `),
    getConversionApprovalMode(),
  ])
  const networks = sources
    .map((s) => (s.source ?? "").trim())
    .filter((k) => k && k !== "internal" && k !== "direct")
    .map((key) => ({ key, name: networkName(key) }))
    .sort((a, b) => a.name.localeCompare(b.name))
  return {
    networks,
    walls: (walls.rows as { id: number; name: string; publisher: string; code: string | null }[]).map((w) => ({
      id: Number(w.id),
      name: w.name,
      publisher: [w.publisher, w.code].filter(Boolean).join(" · "),
    })),
    approvalMode,
    canApply: can(me.team, "offers.manage"),
  }
}

// ---------------------------------------------------------------- columns --

export interface ColumnMapping {
  click: number | null
  user: number | null
  offer: number | null
  payout: number | null
  currency: number | null
  txid: number | null
  status: number | null
  event: number | null
  note: number | null
}

const FIELD_KEYS = ["click", "user", "offer", "payout", "currency", "txid", "status", "event", "note"] as const

export interface ColumnDetection {
  mapping: ColumnMapping
  /** How many sampled IDs in the chosen columns OfferZoro recognised. */
  clickHits: { matched: number; checked: number }
  userHits: { matched: number; checked: number }
  /** The layout this file was recognised as, if any. */
  layout: { kind: "saved" | "builtin"; name: string; savedAt?: string } | null
  /** The network the file's clicks or offer IDs belong to, when clear. */
  network: string | null
}

const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, "")

function byHeader(headers: string[], taken: Set<number>, exact: string[], contains: string[] = [], avoid?: RegExp): number | null {
  const n = headers.map(norm)
  for (const name of exact) {
    const i = n.findIndex((h, idx) => !taken.has(idx) && h === name)
    if (i >= 0) return i
  }
  for (const part of contains) {
    const i = n.findIndex((h, idx) => !taken.has(idx) && h.includes(part) && !avoid?.test(h))
    if (i >= 0) return i
  }
  return null
}

const at = (headers: string[], name: string) => {
  const i = headers.map(norm).indexOf(name)
  return i >= 0 ? i : null
}

/**
 * Built-in layouts of networks' own report exports. Affise powers Traffic
 * Icon and CloudTraffic; its export has actionId, offer_id, revenue ("10
 * EUR": what the network pays you), status, goal and sub1-sub8. OfferZoro
 * sends its click ID in sub1 and the offerwall user in sub2.
 */
const BUILTIN: { name: string; match: (n: Set<string>) => boolean; map: (h: string[]) => Partial<ColumnMapping> }[] = [
  {
    name: "Affise report (Traffic Icon, CloudTraffic)",
    match: (n) => n.has("actionid") && n.has("offerid") && n.has("sub1") && (n.has("revenue") || n.has("afprice")),
    map: (h) => ({
      click: at(h, "sub1"),
      user: at(h, "sub2"),
      offer: at(h, "offerid"),
      payout: at(h, "revenue"),
      currency: at(h, "currency"),
      txid: at(h, "actionid"),
      status: at(h, "status"),
      event: at(h, "goal"),
      note: at(h, "comment"),
    }),
  },
]

// Saved layouts: the columns an admin confirmed for a file layout (its
// header row), so the same network's next report is recognised at once.
const LAYOUTS_KEY = "missing_postback_layouts"

interface SavedLayout {
  name: string
  network: string | null
  /** Field -> header name. */
  columns: Partial<Record<(typeof FIELD_KEYS)[number], string>>
  savedAt: string
}

function signature(headers: string[]): string {
  return createHash("sha1").update(headers.map(norm).join("|")).digest("hex").slice(0, 20)
}

async function readLayouts(): Promise<Record<string, SavedLayout>> {
  try {
    const raw = await readAppSetting(LAYOUTS_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === "object" ? parsed : {}
  } catch {
    return {}
  }
}

const detectInput = z.object({
  headers: z.array(z.string().max(200)).min(1).max(80),
  sample: z.array(z.array(z.string().max(300)).max(80)).max(300),
})

/**
 * Work out which column is which: a layout saved earlier for this exact
 * header row, else a built-in network layout, else by names. The click ID
 * column is checked against real clicks, since networks call it Sub ID,
 * User ID or Click ID; a column whose IDs OfferZoro has always wins.
 */
export async function detectUploadColumns(input: { headers: string[]; sample: string[][] }): Promise<ColumnDetection> {
  await requireViewer()
  const { headers, sample } = detectInput.parse(input)
  const values = (col: number | null) =>
    col === null ? [] : [...new Set(sample.map((r) => (r[col] ?? "").trim()).filter((v) => v && !/^(-|—|n\/?a|null|undefined)$/i.test(v)))].slice(0, 300)

  // Click ID: the column whose values are clicks OfferZoro has.
  let bestClick: number | null = null
  let clickHits = { matched: 0, checked: 0 }
  for (let col = 0; col < headers.length; col++) {
    const vals = values(col)
    const ids = vals.filter((v) => looksLikeClickId(v))
    if (!ids.length || ids.length < vals.length * 0.5) continue
    const [links, walls] = await Promise.all([
      db.select({ id: click.clickId }).from(click).where(inArray(click.clickId, ids)),
      db.select({ id: offerwallClick.clickId }).from(offerwallClick).where(inArray(offerwallClick.clickId, ids)),
    ])
    const matched = new Set([...links, ...walls].map((r) => r.id)).size
    if (matched > clickHits.matched) {
      bestClick = col
      clickHits = { matched, checked: vals.length }
    }
  }

  const countUsers = async (col: number | null) => {
    const vals = values(col)
    if (!vals.length) return { matched: 0, checked: 0 }
    const rows = await db.selectDistinct({ id: offerwallClick.externalUserId }).from(offerwallClick).where(inArray(offerwallClick.externalUserId, vals))
    return { matched: rows.length, checked: vals.length }
  }

  let mapping: ColumnMapping = { click: null, user: null, offer: null, payout: null, currency: null, txid: null, status: null, event: null, note: null }
  let layout: ColumnDetection["layout"] = null
  let network: string | null = null
  let userHits = { matched: 0, checked: 0 }

  const saved = (await readLayouts())[signature(headers)]
  const builtin = BUILTIN.find((b) => b.match(new Set(headers.map(norm))))

  if (saved) {
    const index = (name?: string) => (name ? headers.indexOf(name) : -1)
    for (const k of FIELD_KEYS) {
      const i = index(saved.columns[k])
      mapping[k] = i >= 0 ? i : null
    }
    layout = { kind: "saved", name: saved.name, savedAt: saved.savedAt }
    network = saved.network
  } else if (builtin) {
    mapping = { ...mapping, ...builtin.map(headers) }
    layout = { kind: "builtin", name: builtin.name }
  } else {
    const taken = new Set<number>()
    const take = (i: number | null) => {
      if (i !== null) taken.add(i)
      return i
    }
    mapping.click = take(
      bestClick ?? byHeader(headers, taken, ["clickid", "offerzoroclickid", "subid", "sub1", "subid1", "affsub", "affsub1", "s1", "trackingid", "userid"], ["clickid", "subid"]),
    )
    mapping.txid = take(
      byHeader(
        headers,
        taken,
        ["transactionid", "txid", "txnid", "transid", "tid", "actionid", "conversionid", "leadid", "orderid", "id"],
        ["transaction", "txid", "conversionid", "actionid"],
      ),
    )
    mapping.payout = take(
      byHeader(
        headers,
        taken,
        ["payout", "payoutusd", "revenue", "revenueusd", "publisherpayout", "commission", "earnings", "earning", "amount", "amountusd", "sum", "usd", "income"],
        ["payout", "revenue", "commission", "earning", "amount"],
        /point|currency|reward|coin|virtual|count|afprice/,
      ),
    )
    mapping.currency = take(byHeader(headers, taken, ["currency", "currencycode", "curr", "payoutcurrency", "revenuecurrency"]))
    mapping.status = take(byHeader(headers, taken, ["status", "conversionstatus", "state"], ["status"]))
    mapping.event = take(byHeader(headers, taken, ["eventid", "goalid", "event", "goal", "eventname", "goalname", "milestone"], ["event", "goal", "milestone"], /value/))
    mapping.note = take(byHeader(headers, taken, ["comment", "comments", "note", "notes", "reason", "declinereason", "rejectreason"], ["comment", "reason"]))

    // Offer: by name, else the column whose values are offer IDs OfferZoro has.
    let offerCol = byHeader(headers, taken, ["offerid", "oid", "campaignid", "networkofferid", "offerexternalid"], ["offerid", "campaignid"])
    if (offerCol === null) {
      let best = 0
      for (let col = 0; col < headers.length; col++) {
        if (taken.has(col)) continue
        const vals = values(col)
        if (!vals.length) continue
        const rows = await db.select({ id: offer.externalId }).from(offer).where(inArray(offer.externalId, vals))
        const hit = new Set(rows.map((r) => r.id)).size
        if (hit >= Math.max(1, vals.length * 0.5) && hit > best) {
          best = hit
          offerCol = col
        }
      }
      if (offerCol === null) offerCol = byHeader(headers, taken, ["offer", "campaign", "offername", "campaignname"], ["offer", "campaign"])
    }
    mapping.offer = take(offerCol)

    // Offerwall end user: the column whose values are users who clicked a wall.
    const userHint = new Set(headers.map((h, i) => (/user|player|member|uid|customer/.test(norm(h)) ? i : -1)).filter((i) => i >= 0))
    for (let col = 0; col < headers.length; col++) {
      if (taken.has(col)) continue
      const hits = await countUsers(col)
      const enough = userHint.has(col) ? hits.matched > 0 : hits.matched >= Math.max(2, hits.checked * 0.5)
      const better =
        hits.matched > userHits.matched || (hits.matched === userHits.matched && hits.matched > 0 && userHint.has(col) && !userHint.has(mapping.user ?? -1))
      if (enough && better) {
        mapping.user = col
        userHits = hits
      }
    }
  }

  // Whatever the layout says, a column whose IDs OfferZoro has is the click ID.
  if (bestClick !== null && clickHits.matched > 0 && mapping.click !== bestClick) {
    if (mapping.user === bestClick) mapping.user = null
    mapping.click = bestClick
  }
  if (mapping.click !== null && mapping.click !== bestClick) clickHits = { matched: 0, checked: values(mapping.click).length }
  if (mapping.user !== null && !userHits.checked) userHits = await countUsers(mapping.user)

  // The network: from the clicks found, else from the offer IDs.
  if (!network) {
    const sources = new Map<string, number>()
    const add = (src: string | null) => src && sources.set(src, (sources.get(src) ?? 0) + 1)
    const clickIds = values(mapping.click).filter((v) => looksLikeClickId(v))
    if (clickIds.length) {
      const r = await db.execute(sql`
        select o."externalSource" as src from "click" c join "offer" o on o."id" = c."offerId" where c."clickId" in (${sql.join(clickIds.map((v) => sql`${v}`), sql`, `)})
        union all
        select o."externalSource" from "offerwall_click" c join "offer" o on o."id" = c."offerId" where c."clickId" in (${sql.join(clickIds.map((v) => sql`${v}`), sql`, `)})
      `)
      for (const row of r.rows as { src: string | null }[]) add(row.src)
    }
    if (!sources.size) {
      const offerIds = values(mapping.offer)
      if (offerIds.length) {
        const rows = await db.select({ id: offer.externalId, src: offer.externalSource }).from(offer).where(inArray(offer.externalId, offerIds))
        for (const row of rows) add(row.src)
      }
    }
    const total = [...sources.values()].reduce((a, b) => a + b, 0)
    const [top] = [...sources.entries()].sort((a, b) => b[1] - a[1])
    // Only when every matched click or offer is on that network: a mixed
    // file must not have rows skipped by a guessed filter.
    if (top && top[1] === total) network = top[0]
  }

  return { mapping, clickHits, userHits, layout, network }
}

const layoutInput = z.object({
  headers: z.array(z.string().max(200)).min(1).max(80),
  mapping: z.record(z.string(), z.number().int().min(0).max(79).nullable()),
  network: z.string().max(60).nullable(),
})

/** Remember the columns the admin used for this layout of report. */
export async function saveUploadLayout(input: z.infer<typeof layoutInput>): Promise<void> {
  await requireApplier()
  const { headers, mapping, network } = layoutInput.parse(input)
  const columns: SavedLayout["columns"] = {}
  for (const k of FIELD_KEYS) {
    const i = mapping[k]
    if (typeof i === "number" && headers[i]) columns[k] = headers[i]
  }
  if (!columns.click && !(columns.user && columns.offer)) return
  const all = await readLayouts()
  all[signature(headers)] = {
    name: network ? `${networkName(network)} report` : "Saved report layout",
    network,
    columns,
    savedAt: new Date().toISOString(),
  }
  // Keep the 50 most recent.
  const kept = Object.entries(all)
    .sort((a, b) => b[1].savedAt.localeCompare(a[1].savedAt))
    .slice(0, 50)
  await writeAppSetting(LAYOUTS_KEY, JSON.stringify(Object.fromEntries(kept)))
}

/** Today's exchange rates (US dollars per unit), to prefill the upload's rates. */
export async function getUploadRates(codes: string[]): Promise<{ rates: Record<string, number>; date: string | null }> {
  await requireViewer()
  const wanted = [...new Set(codes.map((c) => String(c).toUpperCase()).filter((c) => /^[A-Z]{3}$/.test(c) && c !== "USD"))].slice(0, 20)
  if (!wanted.length) return { rates: {}, date: null }
  const all = await usdRates()
  return { rates: Object.fromEntries(wanted.filter((c) => all.rates[c]).map((c) => [c, all.rates[c]])), date: all.date }
}

// ---------------------------------------------------------------- rows --

const cell = z.string().max(300).nullable().optional()
const rowsInput = z.object({
  rows: z
    .array(
      z.object({
        line: z.number().int().min(0).max(10_000_000),
        click: cell,
        user: cell,
        offer: cell,
        payout: cell,
        txid: cell,
        status: cell,
        event: cell,
        currency: cell,
        note: cell,
      }),
    )
    .min(1)
    .max(100),
  options: z.object({
    network: z.string().max(60).nullable(),
    offerwallId: z.number().int().positive().nullable(),
    approve: z.boolean(),
    reverse: z.boolean(),
    rates: z.record(z.string().regex(/^[A-Z]{3}$/), z.number().positive().max(1_000_000)).optional(),
  }),
})

type RowsInput = z.infer<typeof rowsInput>

/** What each row would do. Nothing is written or sent. */
export async function checkUploadRows(input: RowsInput): Promise<RowResult[]> {
  await requireViewer()
  const { rows, options } = rowsInput.parse(input)
  return checkRows(rows, options as UploadOptions)
}

/** Credit, approve, re-send and (if asked) reverse, row by row. */
export async function applyUploadRows(input: RowsInput): Promise<RowResult[]> {
  await requireApplier()
  const { rows, options } = rowsInput.parse(input)
  return applyRows(rows, options as UploadOptions)
}

const summaryInput = z.object({
  fileName: z.string().max(200),
  rows: z.number().int().min(0),
  credited: z.number().int().min(0),
  approved: z.number().int().min(0),
  resent: z.number().int().min(0),
  reversed: z.number().int().min(0),
  unchanged: z.number().int().min(0),
  payout: z.number(),
  network: z.string().max(60).nullable(),
  offerwall: z.string().max(200).nullable(),
})

/** One Activity log line for the whole upload. */
export async function logMissingPostbackUpload(input: z.infer<typeof summaryInput>): Promise<void> {
  const me = await requireApplier()
  const s = summaryInput.parse(input)
  const parts = [
    s.credited && `${s.credited} credited ($${s.payout.toFixed(2)})`,
    s.approved && `${s.approved} approved`,
    s.resent && `${s.resent} postbacks re-sent`,
    s.reversed && `${s.reversed} reversed`,
    `${s.unchanged} unchanged`,
  ].filter(Boolean)
  const scope = [s.network && networkName(s.network), s.offerwall].filter(Boolean).join(", ")
  await logAudit(
    me,
    "postbacks.upload",
    `Missing-postback upload "${s.fileName}" (${s.rows} rows${scope ? `, ${scope}` : ""}): ${parts.join(", ")}`,
    undefined,
    s,
  )
}
