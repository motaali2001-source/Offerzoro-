"use server"

import { revalidatePath } from "next/cache"
import { and, eq, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { offer } from "@/lib/db/schema"
import { requirePermission } from "@/lib/ops/access"
import { logAudit } from "@/lib/ops/audit"
import { ensureMoneyPrecision } from "@/lib/db/ensure-schema"
import { TRAFFICICON } from "@/lib/networks/trafficicon"
import { OFFER_CATEGORIES } from "@/lib/networks/labels"


export interface TrafficIconOfferInput {
  /** Tracking link from Traffic Icon, e.g. https://…/click?pid=123&offer_id=456 */
  url: string
  /** Traffic Icon's offer ID (taken from the link when blank). */
  externalId?: string
  name: string
  description?: string
  image?: string
  previewUrl?: string
  category?: string
  payoutType?: string
  /** What Traffic Icon pays you, in USD (ignored when goals are given: their sum is used). */
  payout?: string | number
  /** Per-goal payouts, for offers that pay per step. id = Traffic Icon's goal value. */
  goals?: { id: string; name: string; payout: string | number }[]
  /** Country codes, blank = everywhere. */
  countries?: string
  devices?: string[]
  status?: "active" | "paused"
}

export interface TrafficIconOfferData extends Required<Omit<TrafficIconOfferInput, "goals" | "payout">> {
  id: number
  payout: string
  goals: { id: string; name: string; payout: string }[]
}

const clean = (v: unknown, max = 500) => String(v ?? "").trim().slice(0, max)
const money = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/[^0-9.]/g, ""))
  return Number.isFinite(n) && n > 0 ? Math.round(n * 10000) / 10000 : 0
}

function validate(input: TrafficIconOfferInput) {
  const url = clean(input.url, 2000)
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return { error: "Paste the offer's tracking link from Traffic Icon (it starts with https://)." }
  }
  if (!/^https?:$/.test(parsed.protocol)) return { error: "The tracking link must start with https://" }
  const fromLink = parsed.searchParams.get("offer_id") ?? parsed.searchParams.get("offerid")
  const externalId = clean(input.externalId, 40) || clean(fromLink, 40)
  if (!externalId || !/^[\w-]{1,40}$/.test(externalId)) return { error: "Enter Traffic Icon's offer ID (it's the offer_id in the tracking link)." }
  const name = clean(input.name, 200)
  if (name.length < 2) return { error: "Give the offer a name." }

  const goals = (input.goals ?? [])
    .map((g, i) => ({ id: clean(g.id, 60) || String(i + 1), action: clean(g.name, 200), payout: money(g.payout) }))
    .filter((g) => g.action || g.payout > 0)
  if (goals.some((g) => !g.action)) return { error: "Name every goal (what the user has to do)." }
  if (goals.some((g) => g.payout <= 0)) return { error: "Every goal needs a payout above $0." }
  if (new Set(goals.map((g) => g.id)).size !== goals.length) return { error: "Two goals have the same goal ID." }
  const multi = goals.length > 1
  const payout = multi ? Math.round(goals.reduce((t, g) => t + g.payout, 0) * 10000) / 10000 : goals[0]?.payout || money(input.payout)
  if (payout <= 0) return { error: "Enter what Traffic Icon pays you for this offer, in USD." }
  if (payout > 5000) return { error: "That payout looks too high. Enter it in USD, e.g. 2.50." }

  const countries = [...new Set(clean(input.countries, 1000).toUpperCase().split(/[\s,;]+/).filter(Boolean))]
  const badCountry = countries.find((c) => !/^[A-Z]{2}$/.test(c))
  if (badCountry) return { error: `"${badCountry}" isn't a 2-letter country code (e.g. US, IN, GB).` }
  const devices = (input.devices ?? []).filter((d) => ["android", "ios", "desktop"].includes(d))
  const image = clean(input.image, 1000)
  if (image && !/^(https?:\/\/|\/)/i.test(image)) return { error: "The image must be a web link (https://…) or an uploaded image." }
  const previewUrl = clean(input.previewUrl, 1000)
  if (previewUrl && !/^https?:\/\//i.test(previewUrl)) return { error: "The preview link must start with https://" }
  const category = (OFFER_CATEGORIES as readonly string[]).includes(String(input.category)) ? String(input.category) : "Other"
  const payoutType = ["cpa", "cpi", "cpl", "cpe", "cps"].includes(String(input.payoutType)) ? String(input.payoutType) : multi ? "cpe" : "cpa"

  return {
    value: {
      url,
      externalId,
      name,
      description: clean(input.description, 4000),
      image: image || null,
      previewUrl: previewUrl || null,
      category,
      payoutType,
      payoutAmount: payout.toFixed(4),
      conversionEvents: multi ? goals : [],
      countries,
      devices,
      status: input.status === "paused" ? "paused" : "active",
    },
  }
}

/** Add (or, with an id, update) a Traffic Icon offer by hand. It goes live on publishers' offer lists and walls. */
export async function saveTrafficIconOffer(input: TrafficIconOfferInput, id?: number): Promise<{ ok: true; id: number; message: string } | { ok: false; message: string }> {
  const me = await requirePermission("offers.manage")
  const v = validate(input)
  if ("error" in v) return { ok: false, message: v.error! }
  const o = v.value
  await ensureMoneyPrecision()

  const dupe = await db
    .select({ id: offer.id, name: offer.name })
    .from(offer)
    .where(and(eq(offer.externalSource, TRAFFICICON), eq(offer.externalId, o.externalId)))
    .limit(1)
  if (dupe[0] && dupe[0].id !== id) return { ok: false, message: `Traffic Icon offer ${o.externalId} is already added: "${dupe[0].name}" (#${dupe[0].id}). Edit that one instead.` }

  const values = {
    name: o.name,
    description: o.description || null,
    url: o.url,
    previewUrl: o.previewUrl,
    image: o.image,
    category: o.category,
    payoutType: o.payoutType,
    payoutAmount: o.payoutAmount,
    conversionEvents: o.conversionEvents,
    countries: o.countries,
    devices: o.devices,
    status: o.status,
    externalId: o.externalId,
    updatedAt: new Date(),
  }

  let savedId: number
  if (id) {
    const res = await db
      .update(offer)
      .set(values)
      .where(and(eq(offer.id, id), eq(offer.externalSource, TRAFFICICON)))
      .returning({ id: offer.id })
    if (!res[0]) return { ok: false, message: "That offer wasn't found." }
    savedId = res[0].id
    await logAudit(me, "offer.update", `Edited Traffic Icon offer ${o.externalId}: ${o.name} ($${Number(o.payoutAmount).toFixed(2)})`, { type: "offer", id: savedId })
  } else {
    const res = await db
      .insert(offer)
      .values({ ...values, externalSource: TRAFFICICON, userId: me.userId, requiresApproval: false, createdAt: new Date() })
      .returning({ id: offer.id })
    savedId = res[0].id
    await logAudit(me, "offer.create", `Added Traffic Icon offer ${o.externalId}: ${o.name} ($${Number(o.payoutAmount).toFixed(2)})`, { type: "offer", id: savedId })
  }
  revalidatePath("/dashboard/offers")
  revalidatePath("/dashboard/networks")
  return {
    ok: true,
    id: savedId,
    message: id ? "Offer saved." : o.status === "active" ? "Offer added. It's live for publishers now." : "Offer added (paused).",
  }
}

/** A Traffic Icon offer in the shape the form uses. */
export async function getTrafficIconOffer(id: number): Promise<TrafficIconOfferData | null> {
  await requirePermission("offers.manage")
  const r = (
    await db.execute(sql`
      select "id", "externalId", "name", "description", "url", "previewUrl", "image", "category", "payoutType", "payoutAmount",
        "conversionEvents", "countries", "devices", "status"
      from "offer" where "id" = ${id} and "externalSource" = ${TRAFFICICON}
    `)
  ).rows[0] as Record<string, unknown> | undefined
  if (!r) return null
  const events = Array.isArray(r.conversionEvents) ? (r.conversionEvents as { id?: string; action?: string; payout?: number }[]) : []
  return {
    id: Number(r.id),
    url: String(r.url ?? ""),
    externalId: String(r.externalId ?? ""),
    name: String(r.name ?? ""),
    description: String(r.description ?? ""),
    image: String(r.image ?? ""),
    previewUrl: String(r.previewUrl ?? ""),
    category: String(r.category ?? "Other"),
    payoutType: String(r.payoutType ?? "cpa"),
    payout: Number(r.payoutAmount ?? 0).toFixed(2),
    goals: events.map((e, i) => ({ id: String(e.id ?? i + 1), name: String(e.action ?? ""), payout: Number(e.payout ?? 0).toFixed(2) })),
    countries: (Array.isArray(r.countries) ? (r.countries as string[]) : []).join(", "),
    devices: Array.isArray(r.devices) ? (r.devices as string[]) : [],
    status: r.status === "paused" ? "paused" : "active",
  }
}
