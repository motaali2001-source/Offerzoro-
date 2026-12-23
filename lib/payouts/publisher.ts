import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { ensureOpsSchema } from "@/lib/ops/schema"
import {
  feeFor,
  maskDetails,
  METHOD_INFO,
  METHODS,
  methodMinimum,
  nextRunDate,
  normalizeMethod,
  parseDetails,
  scheduleLabel,
  type MethodKey,
  type PayoutSettings,
} from "@/lib/payouts/config"
import { getPayoutSettings, METHOD_CHANGE_WAIT_HOURS } from "@/lib/payouts/store"

const rows = (r: unknown) => ((r as { rows?: Record<string, unknown>[] }).rows ?? []) as Record<string, unknown>[]
const num = (v: unknown) => {
  const x = typeof v === "number" ? v : Number.parseFloat(String(v ?? 0))
  return Number.isFinite(x) ? x : 0
}
const iso = (v: unknown) => (v ? new Date(String(v)).toISOString() : null)

export interface WalletPayout {
  id: number
  amount: number
  fee: number
  net: number
  status: string
  method: string
  destination: string
  reference: string | null
  reason: string | null
  createdAt: string
  processedAt: string | null
}

export interface WalletMethodOption {
  key: MethodKey
  label: string
  blurb: string
  minimum: number
  feeFixed: number
  feePercent: number
}

export interface SavedMethod {
  /** null for the default method when it isn't in the saved list yet. */
  id: number | null
  key: MethodKey
  label: string
  destination: string
  isDefault: boolean
  /** Turned off by OfferZoro for now. */
  enabled: boolean
}

export interface PublisherWallet {
  affiliateId: number
  visibleAffId: string | null
  name: string
  email: string
  status: string
  /** Money on the balance (not yet paid out). */
  balance: number
  /** Part of the balance still in the hold period. */
  maturing: number
  /** What would be paid on the next run. */
  payable: number
  pendingApproval: number
  paidOut: number
  lifetime: number
  inPayout: number
  hold: { on: boolean; reason: string | null }
  method: { key: MethodKey; label: string; destination: string; details: Record<string, string>; changedAt: string | null; waiting: boolean } | null
  methods: WalletMethodOption[]
  schedule: { label: string; nextRun: string; holdDays: number; autoCreate: boolean }
  minimum: number
  estimate: { amount: number; fee: number; net: number; ready: boolean; reason: string | null }
  maturingSoon: { date: string; amount: number }[]
  payouts: WalletPayout[]
  /** The publisher's own payout rules. */
  prefs: { autoPayout: boolean; minimum: number | null; emails: boolean }
  /** "Withdraw now": what can go out today, and why not when it can't. */
  early: { enabled: boolean; feePercent: number; feeFixed: number; minimum: number; available: number; blocked: string | null }
  savedMethods: SavedMethod[]
}

export async function loadPublisherWallet(userId: string): Promise<PublisherWallet | null> {
  await ensureOpsSchema()
  // The settings and the publisher's row don't depend on each other: read both at once.
  const [settings, found] = await Promise.all([
    getPayoutSettings(),
    db.execute(sql`
      select a."id", a."visibleAffId", a."name", a."email", a."status", a."balance", a."payoutMethod", a."payoutDetails",
        coalesce(pm."payout_hold", false) as hold, pm."hold_reason", pm."method_changed_at",
        coalesce(pm."auto_payout", true) as auto_payout, pm."payout_minimum", pm."notify"
      from "affiliate" a left join "publisher_meta" pm on pm."affiliate_id" = a."id"
      where a."userId" = ${userId} limit 1
    `),
  ])
  const a = rows(found)[0]
  if (!a) return null
  const affiliateId = Number(a.id)
  const [money, maturing, payouts, saved] = await Promise.all([
    db.execute(sql`
      select
        coalesce(sum("payout"::numeric) filter (where "status" = 'pending'), 0) as pending,
        coalesce(sum("payout"::numeric) filter (where "status" = 'approved'), 0) as lifetime
      from "conversion" where "affiliateId" = ${affiliateId} and coalesce("externalOfferId", '') <> 'publisher-postback-test'
    `),
    db.execute(sql`
      select ("createdAt" + make_interval(days => ${settings.holdDays}))::date as ready_on, sum("payout"::numeric) as amount
      from "conversion"
      where "affiliateId" = ${affiliateId} and "status" = 'approved'
        and "createdAt" > now() - make_interval(days => ${settings.holdDays})
        and coalesce("externalOfferId", '') <> 'publisher-postback-test'
      group by 1 order by 1
    `),
    db.execute(sql`
      select "id", "amount", "fee", "status", "method", "payoutDetails", "reference", "transactionId", "reject_reason", "createdAt", "processedAt"
      from "payout" where "affiliateId" = ${affiliateId} order by "createdAt" desc limit 50
    `),
    db.execute(sql`select "id", "method", "details" from "payout_method_saved" where "affiliate_id" = ${affiliateId} order by "id"`),
  ])

  const balance = num(a.balance)
  const maturingRows = rows(maturing).map((r) => ({ date: String(r.ready_on).slice(0, 10), amount: num(r.amount) }))
  const maturingTotal = Math.min(balance, maturingRows.reduce((t, r) => t + r.amount, 0))
  const payable = Math.max(0, balance - maturingTotal)
  const key = normalizeMethod(a.payoutMethod as string | null)
  const details = key ? parseDetails(key, a.payoutDetails as string | null) : {}
  const hasMethod = Boolean(key && Object.values(details).some(Boolean))
  const changedAt = iso(a.method_changed_at)
  const waiting = Boolean(changedAt && Date.now() - new Date(changedAt).getTime() < METHOD_CHANGE_WAIT_HOURS * 3600000)
  const list = rows(payouts).map((r) => {
    const m = normalizeMethod(r.method as string)
    const raw = typeof r.payoutDetails === "string" ? r.payoutDetails : r.payoutDetails ? JSON.stringify(r.payoutDetails) : null
    const amount = num(r.amount)
    const fee = num(r.fee)
    return {
      id: Number(r.id),
      amount,
      fee,
      net: Math.max(0, amount - fee),
      status: String(r.status),
      method: m ? METHOD_INFO[m].label : String(r.method),
      destination: m ? maskDetails(m, parseDetails(m, raw)) : "",
      reference: (r.reference as string | null) ?? (r.transactionId as string | null) ?? null,
      reason: (r.reject_reason as string | null) ?? null,
      createdAt: iso(r.createdAt)!,
      processedAt: iso(r.processedAt),
    }
  })
  const inPayout = list.filter((p) => ["pending", "approved", "processing"].includes(p.status)).reduce((t, p) => t + p.amount, 0)
  const paidOut = list.filter((p) => p.status === "completed").reduce((t, p) => t + p.amount, 0)
  const platformMinimum = key ? methodMinimum(settings, key) : Math.max(settings.minimum, Math.min(...METHODS.filter((k) => settings.methods[k].enabled).map((k) => settings.methods[k].minimum)))
  const ownMinimum = a.payout_minimum == null ? null : num(a.payout_minimum)
  const minimum = Math.max(platformMinimum, ownMinimum ?? 0)
  const autoPayout = a.auto_payout !== false
  const amount = Math.floor(payable * 100) / 100
  const fee = key ? Math.min(amount, feeFor(settings, key, amount)) : 0

  // Anything here stops both the scheduled payout and Withdraw now.
  let blocked: string | null = null
  if (a.status !== "active") blocked = "Your account isn't active yet."
  else if (a.hold) blocked = "Your payouts are on hold. Contact support to find out why."
  else if (!hasMethod) blocked = "Add a payout method to get paid."
  else if (key && !settings.methods[key].enabled) blocked = `${METHOD_INFO[key].label} isn't available right now. Pick another method.`
  else if (waiting) blocked = "Your new payout details are in a 24-hour security wait."
  else if (inPayout > 0) blocked = "Your last payout is being sent."
  let reason = blocked
  if (!reason && !autoPayout) reason = "You turned automatic payouts off. Withdraw whenever you like."
  else if (!reason && amount < minimum) reason = `You need $${(minimum - amount).toFixed(2)} more in earnings older than ${settings.holdDays} days.`
  const earlyMinimum = Math.max(settings.early.minimum, key ? methodMinimum(settings, key) : settings.early.minimum)
  let earlyBlocked = blocked
  if (!earlyBlocked && !settings.early.enabled) earlyBlocked = "Withdrawing early isn't available right now."
  else if (!earlyBlocked && amount < earlyMinimum) earlyBlocked = `You can withdraw once $${earlyMinimum.toFixed(2)} is unlocked. You have $${amount.toFixed(2)} so far.`
  const notify = (a.notify ?? {}) as Record<string, unknown>
  // The default method first, then the others kept on file.
  const savedMethods: SavedMethod[] = []
  if (key && hasMethod) {
    savedMethods.push({ id: null, key, label: METHOD_INFO[key].label, destination: maskDetails(key, details), isDefault: true, enabled: settings.methods[key].enabled })
  }
  for (const r of rows(saved)) {
    const k = normalizeMethod(r.method as string)
    if (!k) continue
    const d = parseDetails(k, r.details as string)
    const same = key === k && JSON.stringify(d) === JSON.stringify(details)
    if (same) {
      if (savedMethods[0]) savedMethods[0].id = Number(r.id)
      continue
    }
    savedMethods.push({ id: Number(r.id), key: k, label: METHOD_INFO[k].label, destination: maskDetails(k, d), isDefault: false, enabled: settings.methods[k].enabled })
  }

  return {
    affiliateId,
    visibleAffId: (a.visibleAffId as string | null) ?? null,
    name: String(a.name || ""),
    email: String(a.email || ""),
    status: String(a.status),
    balance,
    maturing: maturingTotal,
    payable,
    pendingApproval: num(rows(money)[0]?.pending),
    paidOut,
    lifetime: num(rows(money)[0]?.lifetime),
    inPayout,
    hold: { on: Boolean(a.hold), reason: (a.hold_reason as string | null) ?? null },
    method: key && hasMethod ? { key, label: METHOD_INFO[key].label, destination: maskDetails(key, details), details, changedAt, waiting } : null,
    methods: METHODS.filter((k) => settings.methods[k].enabled || k === key).map((k) => ({
      key: k,
      label: METHOD_INFO[k].label,
      blurb: METHOD_INFO[k].blurb,
      minimum: methodMinimum(settings, k),
      feeFixed: settings.methods[k].feeFixed,
      feePercent: settings.methods[k].feePercent,
    })),
    schedule: { label: scheduleLabel(settings), nextRun: nextRunDate(settings), holdDays: settings.holdDays, autoCreate: settings.autoCreate },
    minimum,
    estimate: { amount, fee, net: Math.max(0, amount - fee), ready: reason === null, reason },
    maturingSoon: maturingRows,
    payouts: list,
    prefs: { autoPayout, minimum: ownMinimum, emails: notify.payouts !== false },
    early: {
      enabled: settings.early.enabled,
      feePercent: settings.early.feePercent,
      feeFixed: settings.early.feeFixed,
      minimum: earlyMinimum,
      available: amount,
      blocked: earlyBlocked,
    },
    savedMethods,
  }
}

export type { PayoutSettings }
