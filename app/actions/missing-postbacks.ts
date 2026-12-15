"use server"

import { z } from "zod"
import { inArray, isNotNull, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { click, offer, offerwallClick } from "@/lib/db/schema"
import { can, canArea, getAdminIdentity, type AdminIdentity } from "@/lib/ops/access"
import { logAudit } from "@/lib/ops/audit"
import { networkName } from "@/lib/networks/labels"
import { getConversionApprovalMode } from "@/lib/app-settings"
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
  txid: number | null
  status: number | null
  event: number | null
}

export interface ColumnDetection {
  mapping: ColumnMapping
  /** How many sampled IDs in the chosen columns OfferZoro recognised. */
  clickHits: { matched: number; checked: number }
  userHits: { matched: number; checked: number }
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

const detectInput = z.object({
  headers: z.array(z.string().max(200)).min(1).max(80),
  sample: z.array(z.array(z.string().max(300)).max(80)).max(300),
})

/**
 * Guess which column is which. The click ID column is found by its values
 * (the one whose IDs OfferZoro actually has), since networks call it Sub ID,
 * User ID, Click ID or anything else; the rest by their names.
 */
export async function detectUploadColumns(input: { headers: string[]; sample: string[][] }): Promise<ColumnDetection> {
  await requireViewer()
  const { headers, sample } = detectInput.parse(input)
  const taken = new Set<number>()
  const values = (col: number) => [...new Set(sample.map((r) => (r[col] ?? "").trim()).filter(Boolean))].slice(0, 300)

  // Click ID: the column whose values are clicks OfferZoro has.
  let click_: number | null = null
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
      click_ = col
      clickHits = { matched, checked: vals.length }
    }
  }
  if (click_ === null) {
    click_ = byHeader(headers, taken, ["clickid", "offerzoroclickid", "subid", "sub1", "subid1", "affsub", "affsub1", "s1", "trackingid", "userid"], ["clickid", "subid"])
    if (click_ !== null) clickHits = { matched: 0, checked: values(click_).length }
  }
  if (click_ !== null) taken.add(click_)

  const txid = byHeader(
    headers,
    taken,
    ["transactionid", "txid", "txnid", "transid", "tid", "conversionid", "leadid", "orderid", "id"],
    ["transaction", "txid", "conversionid"],
  )
  if (txid !== null) taken.add(txid)
  const payout = byHeader(
    headers,
    taken,
    ["payout", "payoutusd", "revenue", "revenueusd", "publisherpayout", "commission", "earnings", "earning", "amount", "amountusd", "sum", "usd"],
    ["payout", "revenue", "commission", "earning", "amount"],
    /point|currency|reward|coin|virtual|count/,
  )
  if (payout !== null) taken.add(payout)
  const status = byHeader(headers, taken, ["status", "conversionstatus", "state"], ["status"])
  if (status !== null) taken.add(status)
  const event = byHeader(headers, taken, ["eventid", "goalid", "event", "goal", "eventname", "goalname", "milestone"], ["event", "goal", "milestone"])
  if (event !== null) taken.add(event)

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
  if (offerCol !== null) taken.add(offerCol)

  // Offerwall end user: the column whose values are users who clicked a wall.
  let user: number | null = null
  let userHits = { matched: 0, checked: 0 }
  const userHint = new Set(
    headers.map((h, i) => (/user|player|member|uid|customer/.test(norm(h)) ? i : -1)).filter((i) => i >= 0),
  )
  for (let col = 0; col < headers.length; col++) {
    if (taken.has(col)) continue
    const vals = values(col)
    if (!vals.length) continue
    const rows = await db
      .selectDistinct({ id: offerwallClick.externalUserId })
      .from(offerwallClick)
      .where(inArray(offerwallClick.externalUserId, vals))
    const matched = rows.length
    const enough = userHint.has(col) ? matched > 0 : matched >= Math.max(2, vals.length * 0.5)
    const better = matched > userHits.matched || (matched === userHits.matched && matched > 0 && userHint.has(col) && !userHint.has(user ?? -1))
    if (enough && better) {
      user = col
      userHits = { matched, checked: vals.length }
    }
  }

  return {
    mapping: { click: click_, user, offer: offerCol, payout, txid, status, event },
    clickHits,
    userHits,
  }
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
      }),
    )
    .min(1)
    .max(100),
  options: z.object({
    network: z.string().max(60).nullable(),
    offerwallId: z.number().int().positive().nullable(),
    approve: z.boolean(),
    reverse: z.boolean(),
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
