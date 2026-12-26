// Every postback OfferZoro SENDS goes through this queue:
//   - "publisher": the publisher's own postback URL (their tracker), with
//     their payout after your margin, fired when a conversion is approved.
//   - "reward":    an offerwall's reward URL (the publisher's app), telling
//     it how many points to give (or take back from) its user.
//
// Exactly once in, at least once out:
//   - A job is unique per (kind, conversion, event), so a network retry, a
//     double click on Approve or a replay can never queue a second one.
//   - A job is only finished when the receiver answers 2xx. Anything else
//     (timeout, DNS, 4xx, 5xx, a crash half way) is tried again later:
//     1 min, 5 min, 15 min, 1 h, 3 h, 8 h, 24 h, then marked failed for an
//     admin (Postbacks page) to retry once the receiver is fixed.
//   - Jobs are claimed with a lease (FOR UPDATE SKIP LOCKED), so two servers
//     never send the same job at once, and a job whose sender died is picked
//     up again a few minutes later.
//
// What runs the queue: the request that queued a job (right after the
// response, so the network gets its 200 at once), a sweep piggybacked on
// normal traffic (postbacks, clicks, panel views; at most every 30 s per
// server), the daily cron (/api/cron/postbacks), and the admin's Retry.

import { after } from "next/server"
import { eq, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { affiliate, conversion, offer, offerwall } from "@/lib/db/schema"
import { ensureConversionColumns } from "@/lib/db/ensure-schema"
import { buildPostbackUrl, publisherMacros } from "@/lib/publisher-postback"
import { buildOfferwallPostbackUrl, type OfferwallPostbackMacros } from "@/lib/offerwall-postback"
import { logRewardPostback } from "@/lib/offerwall-admin/store"
import { getPublisherSecret, postbackSignature } from "@/lib/postback/signing"
import { guardedFetch } from "@/lib/postback/url-guard"

export type OutboundKind = "publisher" | "reward"
export type OutboundStatus = "queued" | "sending" | "retry" | "sent" | "failed" | "skipped"

/** Minutes to wait after attempt n (1-based) before the next one. */
const RETRY_DELAYS_MIN = [1, 5, 15, 60, 180, 480, 1440]
export const MAX_ATTEMPTS = RETRY_DELAYS_MIN.length + 1
/** A claimed job is due again after this, in case its sender died mid-send. */
const LEASE_MIN = 3
const TIMEOUT_MS = 10_000
const USER_AGENT = "OfferZoro-Postback/2.0"

export interface OutboundJob {
  id: number
  kind: OutboundKind
  conversion_id: number
  event: string
  offerwall_id: number | null
  payload: Partial<OfferwallPostbackMacros> | null
  status: OutboundStatus
  attempts: number
  next_attempt_at: string | Date
  last_url: string | null
  last_http_status: number | null
  last_response: string | null
  sent_at: string | Date | null
  created_at: string | Date
}

export interface DeliveryOutcome {
  jobId: number
  kind: OutboundKind
  conversionId: number
  status: "sent" | "retry" | "failed" | "skipped"
  url: string | null
  response: string
  attempts: number
}

// ---------------------------------------------------------------- table --

let ready: Promise<void> | null = null

export function ensureOutboundTable(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await db.execute(sql`
        create table if not exists "outbound_postback" (
          "id" serial primary key,
          "kind" text not null,
          "conversion_id" integer not null,
          "event" text not null,
          "offerwall_id" integer,
          "payload" jsonb,
          "status" text not null default 'queued',
          "attempts" integer not null default 0,
          "next_attempt_at" timestamptz not null default now(),
          "last_url" text,
          "last_http_status" integer,
          "last_response" text,
          "sent_at" timestamptz,
          "created_at" timestamptz not null default now(),
          "updated_at" timestamptz not null default now(),
          unique ("kind", "conversion_id", "event")
        )
      `)
      await db.execute(sql`
        create index if not exists "outbound_postback_due_idx" on "outbound_postback" ("next_attempt_at")
        where "status" in ('queued', 'sending', 'retry')
      `)
      await db.execute(sql`create index if not exists "outbound_postback_conv_idx" on "outbound_postback" ("conversion_id")`)
      // Never let the one-time backfill stop the queue from working.
      await backfillOnce().catch((error) => console.error("[postback] outbound backfill skipped:", error))
    })().catch((error) => {
      ready = null
      throw error
    })
  }
  return ready
}

/**
 * Once, when the queue first exists: approved conversions from the last 7
 * days whose publisher postback failed (or never went out) under the old
 * one-shot sender are queued, so they get the retries they never had.
 */
async function backfillOnce(): Promise<void> {
  await db.execute(sql`
    create table if not exists "app_migration" ("name" text primary key, "ran_at" timestamptz not null default now())
  `)
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('offerzoro:migration:outbound-backfill'))`)
    const done = await tx.execute(sql`select 1 from "app_migration" where "name" = 'outbound-backfill'`)
    if (done.rows.length) return
    await tx.execute(sql`
      insert into "outbound_postback" ("kind", "conversion_id", "event")
      select 'publisher', c."id", 'approved'
      from "conversion" c
      join "affiliate" a on a."id" = c."affiliateId"
      where c."status" = 'approved'
        and coalesce(c."postbackStatus", 'pending') in ('failed', 'pending')
        and c."createdAt" > now() - interval '7 days'
        and coalesce(trim(a."postbackUrl"), '') <> ''
      on conflict ("kind", "conversion_id", "event") do nothing
    `)
    await tx.execute(sql`insert into "app_migration" ("name") values ('outbound-backfill')`)
  })
}

// ---------------------------------------------------------------- queue --

/**
 * Queue one postback. Returns the job ID, also when the same job (kind,
 * conversion, event) was queued before, so callers can always deliver it.
 */
type Executor = Pick<typeof db, "execute">

export async function queuePostback(job: {
  kind: OutboundKind
  conversionId: number
  event: string
  offerwallId?: number | null
  payload?: Partial<OfferwallPostbackMacros> | null
  /**
   * A new reason to send (an admin approved the conversion): an earlier job
   * for the same event that was skipped (e.g. it was pending then) or gave
   * up is put back in line. A job already sent is never sent twice.
   */
  requeue?: boolean
}, exec: Executor = db): Promise<number> {
  // Inside a transaction (exec = tx) the table must already exist: callers
  // run ensureOutboundTable() first, as DDL can't share their transaction.
  if (exec === db) await ensureOutboundTable()
  const payload = job.payload ? JSON.stringify(job.payload) : null
  const inserted = await exec.execute(sql`
    insert into "outbound_postback" ("kind", "conversion_id", "event", "offerwall_id", "payload")
    values (${job.kind}, ${job.conversionId}, ${job.event}, ${job.offerwallId ?? null}, ${payload}::jsonb)
    on conflict ("kind", "conversion_id", "event") do nothing
    returning "id"
  `)
  const row = inserted.rows[0] as { id: number } | undefined
  if (row) return row.id
  const existing = await exec.execute(sql`
    select "id", "status" from "outbound_postback"
    where "kind" = ${job.kind} and "conversion_id" = ${job.conversionId} and "event" = ${job.event}
    limit 1
  `)
  const found = existing.rows[0] as { id: number; status: OutboundStatus }
  if (job.requeue && (found.status === "skipped" || found.status === "failed")) {
    await exec.execute(sql`
      update "outbound_postback"
      set "status" = 'queued', "attempts" = 0, "next_attempt_at" = now(), "updated_at" = now()
      where "id" = ${found.id} and "status" in ('skipped', 'failed')
    `)
  }
  return found.id
}

/** Claim due jobs (all due ones, or only `ids`), marking them as being sent. */
async function claim(limit: number, ids?: number[]): Promise<OutboundJob[]> {
  await ensureOutboundTable()
  if (ids && ids.length === 0) return []
  const only = ids ? sql`and "id" in (${sql.join(ids.map((id) => sql`${id}`), sql`, `)})` : sql``
  const result = await db.execute(sql`
    update "outbound_postback" o
    set "status" = 'sending',
        "attempts" = o."attempts" + 1,
        "next_attempt_at" = now() + make_interval(mins => ${LEASE_MIN}::int),
        "updated_at" = now()
    where o."id" in (
      select "id" from "outbound_postback"
      where "status" in ('queued', 'retry', 'sending') and "next_attempt_at" <= now() ${only}
      order by "next_attempt_at"
      limit ${limit}
      for update skip locked
    )
    returning o.*
  `)
  return result.rows as unknown as OutboundJob[]
}

// ---------------------------------------------------------------- sending --

interface Prepared {
  url: string | null
  /** Set when there is nothing to send, with the reason. */
  skip?: string
  /** Fired when the job's outcome is known (mirror it where people look). */
  mirror?: (outcome: DeliveryOutcome) => Promise<void>
}

async function preparePublisher(job: OutboundJob): Promise<Prepared> {
  await ensureConversionColumns()
  const [conv] = await db.select().from(conversion).where(eq(conversion.id, job.conversion_id)).limit(1)
  if (!conv) return { url: null, skip: "Conversion not found" }

  const mirror = async (o: DeliveryOutcome) => {
    await db
      .update(conversion)
      .set({
        postbackStatus: o.status === "retry" ? "retrying" : o.status,
        postbackUrl: o.url,
        postbackResponse: o.response.slice(0, 500),
        postbackSentAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(conversion.id, job.conversion_id))
  }

  // Never tell a publisher "approved" for a conversion that was reversed
  // or rejected while this postback was still waiting.
  if (job.event === "approved" && conv.status !== "approved") {
    return { url: null, skip: `Not sent: the conversion is now ${conv.status}`, mirror }
  }
  const [aff] = await db.select().from(affiliate).where(eq(affiliate.id, conv.affiliateId)).limit(1)
  const template = aff?.postbackUrl?.trim()
  if (!template) return { url: null, skip: "Publisher has no postback URL", mirror }
  const [off] = conv.offerId ? await db.select({ name: offer.name }).from(offer).where(eq(offer.id, conv.offerId)).limit(1) : []
  // Built when sent, from the publisher's URL as it is now: fixing a broken
  // URL fixes the retries too.
  const macros = publisherMacros({ ...conv, status: job.event }, aff, off?.name)
  macros.signature = postbackSignature(String(macros.user_id ?? ""), String(macros.payout ?? ""), String(macros.transaction_id ?? ""), await getPublisherSecret(aff.id))
  const url = buildPostbackUrl(template, macros)
  return { url, mirror }
}

async function prepareReward(job: OutboundJob): Promise<Prepared> {
  const wallId = job.offerwall_id
  const [wall] = wallId ? await db.select().from(offerwall).where(eq(offerwall.id, wallId)).limit(1) : []
  const payload = job.payload ?? {}
  const mirror = async (o: DeliveryOutcome) => {
    if (!wallId) return
    await logRewardPostback({
      offerwallId: wallId,
      conversionId: job.conversion_id,
      clickId: payload.click_id ? String(payload.click_id) : null,
      userId: payload.user_id ? String(payload.user_id) : null,
      url: o.url,
      status: o.status === "retry" ? "retrying" : o.status,
      response: `${job.event === "rejected" ? "Reversal · " : ""}${o.response}`,
    })
  }
  const template = wall?.postbackUrl?.trim()
  if (!template) return { url: null, skip: "Offerwall has no postback URL" }

  const [conv] = await db
    .select({ status: conversion.status, ip: conversion.ipAddress, country: conversion.country, createdAt: conversion.createdAt })
    .from(conversion)
    .where(eq(conversion.id, job.conversion_id))
    .limit(1)
  if (job.event === "confirmed" && conv && (conv.status === "rejected" || conv.status === "chargeback")) {
    return { url: null, skip: `Not sent: the conversion is now ${conv.status}`, mirror }
  }
  if (job.event === "confirmed" && conv?.status === "pending") {
    // Credited when OfferZoro approves it (an admin approval puts this back in line).
    return { url: null, skip: "Not sent yet: the conversion is waiting for approval", mirror }
  }
  if (job.event === "rejected") {
    // Only take points back that the app was actually told to give.
    const credit = await db.execute(sql`
      select "id", "status" from "outbound_postback"
      where "kind" = 'reward' and "conversion_id" = ${job.conversion_id} and "event" = 'confirmed'
      limit 1
    `)
    const confirmed = credit.rows[0] as { id: number; status: OutboundStatus } | undefined
    // Never credited (e.g. rejected while it waited for approval): nothing to take back.
    if (!confirmed) return { url: null, skip: "Not sent: the user was never credited for this conversion", mirror }
    if (confirmed.status !== "sent") {
      if (confirmed.status === "queued" || confirmed.status === "retry") {
        // Not delivered yet: cancel it, so the points are never given.
        const cancelled = await db.execute(sql`
          update "outbound_postback"
          set "status" = 'skipped', "last_response" = 'Not sent: the conversion was reversed first', "updated_at" = now()
          where "id" = ${confirmed.id} and "status" in ('queued', 'retry')
          returning "id"
        `)
        if (!cancelled.rows.length) throw new Error("The reward postback is being sent right now; trying again shortly")
      } else if (confirmed.status === "sending") {
        throw new Error("The reward postback is being sent right now; trying again shortly")
      }
      return { url: null, skip: "Not sent: the reward was never delivered, so there is nothing to take back", mirror }
    }
  }
  // Filled when sent: values the conversion has, and the signature with the
  // publisher's current secret key.
  const values: Partial<OfferwallPostbackMacros> = {
    ...payload,
    conversion_id: job.conversion_id,
    timestamp: Math.floor((conv?.createdAt ? new Date(conv.createdAt).getTime() : Date.now()) / 1000),
    ip: payload.ip ?? conv?.ip ?? "",
    country: payload.country ?? conv?.country ?? "",
    subid: payload.subid ?? payload.sub1 ?? "",
    sub4: payload.sub4 ?? "",
    sub5: payload.sub5 ?? "",
    event_id: payload.event_id ?? "",
    event_name: payload.event_name ?? "",
  }
  values.signature = wall?.affiliateId
    ? postbackSignature(String(values.user_id ?? ""), String(values.payout ?? ""), String(values.transaction_id ?? ""), await getPublisherSecret(wall.affiliateId))
    : ""
  return { url: buildOfferwallPostbackUrl(template, values), mirror }
}

async function send(url: string): Promise<{ ok: boolean; response: string; httpStatus: number | null }> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await guardedFetch(url, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT, Accept: "*/*" },
    })
    let body = ""
    try {
      body = (await res.text()).replace(/\s+/g, " ").trim().slice(0, 200)
    } catch {
      /* body unreadable: the status is what counts */
    }
    return { ok: res.ok, httpStatus: res.status, response: `HTTP ${res.status}${body ? ` · ${body}` : ""}` }
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError"
    const cause = (error as { cause?: { code?: string; message?: string } })?.cause
    const message = aborted
      ? `No answer within ${TIMEOUT_MS / 1000} s`
      : cause?.code || cause?.message || (error instanceof Error ? error.message : "Request failed")
    return { ok: false, httpStatus: null, response: message }
  } finally {
    clearTimeout(timer)
  }
}

function retryNote(attempts: number): string {
  const wait = RETRY_DELAYS_MIN[attempts - 1]
  const when = wait < 60 ? `${wait} min` : `${Math.round(wait / 60)} h`
  return `attempt ${attempts} of ${MAX_ATTEMPTS}, next try in ${when}`
}

async function deliver(job: OutboundJob): Promise<DeliveryOutcome> {
  let prepared: Prepared
  try {
    prepared = job.kind === "publisher" ? await preparePublisher(job) : await prepareReward(job)
  } catch (error) {
    // Could not even build the request (database hiccup): try again later.
    return finish(job, { ok: false, httpStatus: null, response: error instanceof Error ? error.message : "Could not prepare" }, null)
  }

  if (prepared.skip !== undefined || !prepared.url) {
    const outcome: DeliveryOutcome = {
      jobId: job.id,
      kind: job.kind,
      conversionId: job.conversion_id,
      status: "skipped",
      url: null,
      response: prepared.skip ?? "Nothing to send",
      attempts: job.attempts,
    }
    await db.execute(sql`
      update "outbound_postback"
      set "status" = 'skipped', "last_response" = ${outcome.response}, "last_url" = null, "updated_at" = now()
      where "id" = ${job.id}
    `)
    await prepared.mirror?.(outcome).catch((e) => console.error("[postback] mirror failed:", e))
    return outcome
  }

  const result = await send(prepared.url)
  const outcome = await finish(job, result, prepared.url)
  await prepared.mirror?.(outcome).catch((e) => console.error("[postback] mirror failed:", e))
  return outcome
}

async function finish(
  job: OutboundJob,
  result: { ok: boolean; response: string; httpStatus: number | null },
  url: string | null,
): Promise<DeliveryOutcome> {
  let status: DeliveryOutcome["status"]
  let response = result.response
  if (result.ok) {
    status = "sent"
    await db.execute(sql`
      update "outbound_postback"
      set "status" = 'sent', "sent_at" = now(), "last_url" = ${url}, "last_http_status" = ${result.httpStatus},
          "last_response" = ${response.slice(0, 500)}, "updated_at" = now()
      where "id" = ${job.id}
    `)
  } else if (job.attempts >= MAX_ATTEMPTS) {
    status = "failed"
    response = `${response} · gave up after ${job.attempts} attempts`
    await db.execute(sql`
      update "outbound_postback"
      set "status" = 'failed', "last_url" = ${url}, "last_http_status" = ${result.httpStatus},
          "last_response" = ${response.slice(0, 500)}, "updated_at" = now()
      where "id" = ${job.id}
    `)
  } else {
    status = "retry"
    response = `${response} · ${retryNote(job.attempts)}`
    const wait = RETRY_DELAYS_MIN[job.attempts - 1]
    await db.execute(sql`
      update "outbound_postback"
      set "status" = 'retry', "next_attempt_at" = now() + make_interval(mins => ${wait}::int),
          "last_url" = ${url}, "last_http_status" = ${result.httpStatus},
          "last_response" = ${response.slice(0, 500)}, "updated_at" = now()
      where "id" = ${job.id}
    `)
  }
  return { jobId: job.id, kind: job.kind, conversionId: job.conversion_id, status, url, response, attempts: job.attempts }
}

/**
 * Send due postbacks (or only `jobIds`). Sends a few at a time and stops
 * claiming new ones when the time budget is used. Never throws.
 */
export async function runOutboundQueue(opts: { jobIds?: number[]; limit?: number; budgetMs?: number } = {}): Promise<DeliveryOutcome[]> {
  const started = Date.now()
  const budget = opts.budgetMs ?? 25_000
  const outcomes: DeliveryOutcome[] = []
  try {
    while (Date.now() - started < budget - TIMEOUT_MS) {
      const batch = await claim(Math.min(opts.limit ?? 25, 25), opts.jobIds)
      if (!batch.length) break
      for (let i = 0; i < batch.length; i += 5) {
        outcomes.push(...(await Promise.all(batch.slice(i, i + 5).map((job) => deliver(job)))))
      }
      if (opts.jobIds) break
      if (opts.limit && outcomes.length >= opts.limit) break
    }
  } catch (error) {
    console.error("[postback] outbound queue error:", error)
  }
  return outcomes
}

// ---------------------------------------------------------------- triggers --

/** Run a task after the response is sent (or right away outside a request). */
function runLater(task: () => Promise<unknown>) {
  const safe = () => task().catch((error) => console.error("[postback] background delivery failed:", error))
  try {
    after(safe)
  } catch {
    void safe()
  }
}

/** Deliver these jobs as soon as the current response is out. */
export function deliverSoon(jobIds: number[]) {
  if (jobIds.length) runLater(() => runOutboundQueue({ jobIds, budgetMs: 40_000 }))
}

let lastSweep = 0

/**
 * Piggyback on normal traffic: send any postbacks that are due. Cheap (one
 * indexed query when nothing is due) and at most every 30 s per server.
 */
export function kickOutboundQueue() {
  const now = Date.now()
  if (now - lastSweep < 30_000) return
  lastSweep = now
  runLater(() => runOutboundQueue({ limit: 20, budgetMs: 30_000 }))
}

/**
 * Queue the publisher's postback for an approved conversion and send it now.
 * Used by admin approval; the inbound postback uses queuePostback + deliverSoon.
 */
export async function deliverPublisherPostback(conversionId: number): Promise<{ status: "sent" | "failed" | "skipped" | "retrying"; url: string | null; response: string }> {
  try {
    const jobId = await queuePostback({ kind: "publisher", conversionId, event: "approved", requeue: true })
    const [outcome] = await runOutboundQueue({ jobIds: [jobId], budgetMs: 20_000 })
    if (!outcome) return { status: "retrying", url: null, response: "Queued; it will be sent shortly" }
    return { status: outcome.status === "retry" ? "retrying" : outcome.status, url: outcome.url, response: outcome.response }
  } catch (error) {
    console.error("[postback] could not queue publisher postback:", error)
    return { status: "failed", url: null, response: error instanceof Error ? error.message : "Could not queue" }
  }
}

// ---------------------------------------------------------------- admin --

export interface OutboundSummary {
  waiting: number
  retrying: number
  failed: number
  sent24h: number
  rows: Array<{
    id: number
    kind: OutboundKind
    conversionId: number
    event: string
    status: OutboundStatus
    attempts: number
    nextAttemptAt: string | null
    lastResponse: string | null
    lastUrl: string | null
    updatedAt: string
    publisher: string | null
    offerName: string | null
    payout: string | null
  }>
}

export async function outboundSummary(): Promise<OutboundSummary> {
  await ensureOutboundTable()
  const [counts, rows] = await Promise.all([
    // Each count reads only its own rows through an index (not the whole
    // table): unsent rows are few, and a row sent in the last day was also
    // updated in the last day.
    db.execute(sql`
      select
        (select count(*) from "outbound_postback" where "status" in ('queued', 'sending'))::int as waiting,
        (select count(*) from "outbound_postback" where "status" = 'retry')::int as retrying,
        (select count(*) from "outbound_postback" where "status" = 'failed')::int as failed,
        (select count(*) from "outbound_postback"
          where "status" = 'sent' and "sent_at" > now() - interval '24 hours' and "updated_at" > now() - interval '24 hours')::int as sent24h
    `),
    // Unsent first, then the rest, newest first: the 40 newest of each, merged.
    db.execute(sql`
      select o."id", o."kind", o."conversion_id", o."event", o."status", o."attempts", o."next_attempt_at",
             o."last_response", o."last_url", o."updated_at",
             coalesce(a."visibleAffId", a."id"::text) as publisher, c."offerName" as offer_name, c."payout"
      from (
        (select * from "outbound_postback" where "status" in ('failed', 'retry', 'queued', 'sending') order by "updated_at" desc limit 40)
        union all
        (select * from "outbound_postback" where "status" not in ('failed', 'retry', 'queued', 'sending') order by "updated_at" desc limit 40)
      ) o
      left join "conversion" c on c."id" = o."conversion_id"
      left join "affiliate" a on a."id" = c."affiliateId"
      order by (o."status" in ('failed', 'retry', 'queued', 'sending')) desc, o."updated_at" desc
      limit 40
    `),
  ])
  const c = counts.rows[0] as { waiting: number; retrying: number; failed: number; sent24h: number }
  const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null)
  return {
    waiting: c?.waiting ?? 0,
    retrying: c?.retrying ?? 0,
    failed: c?.failed ?? 0,
    sent24h: c?.sent24h ?? 0,
    rows: (rows.rows as Record<string, unknown>[]).map((r) => ({
      id: Number(r.id),
      kind: r.kind as OutboundKind,
      conversionId: Number(r.conversion_id),
      event: String(r.event),
      status: r.status as OutboundStatus,
      attempts: Number(r.attempts),
      nextAttemptAt: iso(r.next_attempt_at),
      lastResponse: (r.last_response as string | null) ?? null,
      lastUrl: (r.last_url as string | null) ?? null,
      updatedAt: iso(r.updated_at) ?? new Date().toISOString(),
      publisher: (r.publisher as string | null) ?? null,
      offerName: (r.offer_name as string | null) ?? null,
      payout: r.payout === null || r.payout === undefined ? null : String(r.payout),
    })),
  }
}

/**
 * Send again now with fresh attempts: the given jobs (failed, waiting or
 * skipped), or every failed and waiting one.
 */
export async function retryOutbound(jobIds?: number[]): Promise<DeliveryOutcome[]> {
  await ensureOutboundTable()
  const which = jobIds?.length
    ? sql`"status" in ('failed', 'retry', 'skipped') and "id" in (${sql.join(jobIds.map((id) => sql`${id}`), sql`, `)})`
    : sql`"status" in ('failed', 'retry')`
  const reset = await db.execute(sql`
    update "outbound_postback"
    set "status" = 'queued', "attempts" = 0, "next_attempt_at" = now(), "updated_at" = now()
    where ${which}
    returning "id"
  `)
  const ids = (reset.rows as { id: number }[]).map((r) => r.id)
  if (!ids.length) return []
  return runOutboundQueue({ jobIds: ids, budgetMs: 40_000 })
}

/** Job IDs for a conversion, newest first (used by tests and the conversion view). */
export async function jobsForConversion(conversionId: number): Promise<OutboundJob[]> {
  await ensureOutboundTable()
  const r = await db.execute(sql`select * from "outbound_postback" where "conversion_id" = ${conversionId} order by "id" desc`)
  return r.rows as unknown as OutboundJob[]
}
