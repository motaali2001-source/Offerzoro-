import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { sendBrandedEmail } from "@/lib/email"
import { logAudit } from "@/lib/ops/audit"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { TEAM_INFO, topicInfo, type Team } from "@/lib/ops/teams"
import { siteUrl } from "@/lib/panel/current"
import { background } from "@/lib/ops/background"
import { SUPPORT_TEAM_LABEL } from "@/lib/ops/support-names"

/*
 * Support chat between publishers and the admin team.
 *
 * Routing: each topic belongs to a team (Payments → Finance, Tracking →
 * Offers, the rest → Support). A new chat goes to the admin of that team who
 * is online and available with the fewest open chats (ties: whoever got a
 * chat least recently). No one online: the least busy available teammate,
 * who is emailed. No one in the team: Support, then owners.
 */

const rows = (r: unknown) => ((r as { rows?: Record<string, unknown>[] }).rows ?? []) as Record<string, unknown>[]
const iso = (v: unknown) => (v ? new Date(String(v)).toISOString() : null)
const ONLINE = "interval '5 minutes'"

export interface Agent {
  userId: string
  name: string
  email: string
  team: Team
  online: boolean
  /** What publishers see instead of the real name. */
  publicName: string
}

/** The line publishers see when someone from the team picks up their chat. */
const joined = (alias: string) => `${alias} from ${SUPPORT_TEAM_LABEL} joined the chat`

export interface ConversationSummary {
  id: number
  affiliateId: number
  publisherName: string
  publisherEmail: string
  topic: string
  topicLabel: string
  subject: string
  status: "open" | "waiting" | "resolved"
  team: Team
  assignedTo: string | null
  assigneeName: string | null
  assigneePublicName: string | null
  lastMessageAt: string
  lastMessageBy: string
  preview: string
  adminUnread: number
  publisherUnread: number
  createdAt: string
  firstResponseAt: string | null
  rating: number | null
}

export interface MessageRow {
  id: number
  sender: "publisher" | "admin" | "system"
  senderName: string | null
  /** For admin messages: the support name the publisher saw. */
  publicName: string | null
  body: string
  internal: boolean
  createdAt: string
}

/** A message as the publisher sees it: support names only, no internal routing. */
export interface PublicMessage {
  id: number
  sender: "publisher" | "admin" | "system"
  senderName: string | null
  body: string
  createdAt: string
}

/** A chat summary as the publisher sees it. */
export interface PublicConversation {
  id: number
  topic: string
  topicLabel: string
  subject: string
  status: ConversationSummary["status"]
  assigneeName: string | null
  lastMessageAt: string
  lastMessageBy: string
  preview: string
  publisherUnread: number
  createdAt: string
  rating: number | null
}

export function forPublisher(c: ConversationSummary): PublicConversation {
  return {
    id: c.id,
    topic: c.topic,
    topicLabel: c.topicLabel,
    subject: c.subject,
    status: c.status,
    assigneeName: c.assignedTo ? c.assigneePublicName || "Support" : null,
    lastMessageAt: c.lastMessageAt,
    lastMessageBy: c.lastMessageBy,
    preview: c.preview,
    publisherUnread: c.publisherUnread,
    createdAt: c.createdAt,
    rating: c.rating,
  }
}

function toSummary(r: Record<string, unknown>): ConversationSummary {
  return {
    id: Number(r.id),
    affiliateId: Number(r.affiliate_id),
    publisherName: String(r.pub_name ?? r.pub_email ?? "Publisher"),
    publisherEmail: String(r.pub_email ?? ""),
    topic: String(r.topic),
    topicLabel: topicInfo(String(r.topic)).label,
    subject: String(r.subject),
    status: (["open", "waiting", "resolved"].includes(String(r.status)) ? r.status : "open") as ConversationSummary["status"],
    team: String(r.team) as Team,
    assignedTo: (r.assigned_to as string | null) ?? null,
    assigneeName: (r.assignee_name as string | null) ?? null,
    assigneePublicName: (r.assignee_public as string | null) ?? null,
    lastMessageAt: iso(r.last_message_at)!,
    lastMessageBy: String(r.last_message_by),
    preview: String(r.preview ?? "").slice(0, 140),
    adminUnread: Number(r.admin_unread ?? 0),
    publisherUnread: Number(r.publisher_unread ?? 0),
    createdAt: iso(r.created_at)!,
    firstResponseAt: iso(r.first_response_at),
    rating: r.rating === null || r.rating === undefined ? null : Number(r.rating),
  }
}

const SUMMARY_SELECT = sql`
  select c.*, a."name" as pub_name, a."email" as pub_email, u."name" as assignee_name, am."support_name" as assignee_public,
    (select m."body" from "support_message" m where m."conversation_id" = c."id" and m."internal" = false and m."sender" <> 'system' order by m."id" desc limit 1) as preview
  from "support_conversation" c
  join "affiliate" a on a."id" = c."affiliate_id"
  left join "user" u on u."id" = c."assigned_to"
  left join "admin_member" am on am."user_id" = c."assigned_to"
`

// ----------------------------------------------------------------- agents --

export async function listAgents(): Promise<Agent[]> {
  await ensureOpsSchema()
  const res = await db.execute(sql`
    select u."id", u."name", u."email", m."team", m."support_name", (m."available" and m."last_seen_at" > now() - ${sql.raw(ONLINE)}) as online
    from "admin_member" m join "user" u on u."id" = m."user_id" where u."role" = 'admin' order by u."name"
  `)
  return rows(res).map((r) => ({
    userId: String(r.id),
    name: String(r.name || r.email),
    email: String(r.email),
    team: String(r.team) as Team,
    online: Boolean(r.online),
    publicName: String(r.support_name || "Support"),
  }))
}

/** The best admin for a team right now (see the routing note at the top). */
export async function pickAssignee(team: Team, exclude?: string): Promise<Agent | null> {
  await ensureOpsSchema()
  for (const t of [team, "support", "owner"] as Team[]) {
    const res = await db.execute(sql`
      select u."id", u."name", u."email", m."team", m."support_name",
        (m."available" and m."last_seen_at" > now() - ${sql.raw(ONLINE)}) as online,
        m."available",
        (select count(*) from "support_conversation" c where c."assigned_to" = u."id" and c."status" <> 'resolved') as open_chats,
        (select max(c."assigned_at") from "support_conversation" c where c."assigned_to" = u."id") as last_assigned
      from "admin_member" m join "user" u on u."id" = m."user_id"
      where u."role" = 'admin' and m."team" = ${t} and u."id" <> ${exclude ?? ""}
      order by online desc, m."available" desc,
        (select count(*) from "support_conversation" c where c."assigned_to" = u."id" and c."status" <> 'resolved')::float / greatest(m."max_open_chats", 1) asc,
        last_assigned asc nulls first
      limit 1
    `)
    const r = rows(res)[0]
    if (r)
      return {
        userId: String(r.id),
        name: String(r.name || r.email),
        email: String(r.email),
        team: String(r.team) as Team,
        online: Boolean(r.online),
        publicName: String(r.support_name || "Support"),
      }
  }
  return null
}

/**
 * Adds a message. System lines carry two texts: `body` for admins (real
 * names, teams) and `publicBody` for the publisher (support names only;
 * null hides the line from them). Admin messages carry the support name.
 */
async function addMessage(
  conversationId: number,
  sender: MessageRow["sender"],
  body: string,
  who?: { id?: string | null; name?: string | null; publicName?: string | null },
  internal = false,
  publicBody: string | null = null,
) {
  const res = await db.execute(sql`
    insert into "support_message" ("conversation_id", "sender", "sender_id", "sender_name", "public_name", "body", "public_body", "internal")
    values (${conversationId}, ${sender}, ${who?.id ?? null}, ${who?.name ?? null}, ${who?.publicName ?? null}, ${body}, ${publicBody}, ${internal})
    returning "id"
  `)
  return Number(rows(res)[0]?.id ?? 0)
}

async function notifyAdmin(conversationId: number, kind: "new" | "reply") {
  const c = rows(await db.execute(sql`
    select c."subject", c."admin_notified_at", u."email", u."name", m."last_seen_at", a."name" as pub_name,
      (m."last_seen_at" > now() - ${sql.raw(ONLINE)}) as online
    from "support_conversation" c
    join "user" u on u."id" = c."assigned_to"
    join "admin_member" m on m."user_id" = c."assigned_to"
    join "affiliate" a on a."id" = c."affiliate_id"
    where c."id" = ${conversationId}
  `))[0]
  if (!c || c.online) return
  if (c.admin_notified_at && Date.now() - new Date(String(c.admin_notified_at)).getTime() < 15 * 60000) return
  await db.execute(sql`update "support_conversation" set "admin_notified_at" = now() where "id" = ${conversationId}`)
  background(() => sendBrandedEmail({
    to: String(c.email),
    subject: kind === "new" ? `New support chat: ${c.subject}` : `${c.pub_name} replied: ${c.subject}`,
    heading: kind === "new" ? "A publisher needs help" : "New reply in your chat",
    paragraphs: [`${c.pub_name} ${kind === "new" ? "started a chat that was assigned to you" : "replied in a chat assigned to you"}: “${c.subject}”.`],
    cta: { label: "Open the chat", url: `${siteUrl()}/dashboard/support?c=${conversationId}` },
  }))
}

async function notifyPublisher(conversationId: number, body: string) {
  const c = rows(await db.execute(sql`
    select c."subject", c."publisher_seen_at", c."publisher_notified_at", a."id" as aff, a."email", a."name",
      coalesce((select pm."notify"->>'support' from "publisher_meta" pm where pm."affiliate_id" = a."id"), 'true') as pref
    from "support_conversation" c join "affiliate" a on a."id" = c."affiliate_id" where c."id" = ${conversationId}
  `))[0]
  if (!c || c.pref === "false") return
  const seen = c.publisher_seen_at ? new Date(String(c.publisher_seen_at)).getTime() : 0
  if (Date.now() - seen < 3 * 60000) return // they're looking at it
  if (c.publisher_notified_at && Date.now() - new Date(String(c.publisher_notified_at)).getTime() < 15 * 60000) return
  await db.execute(sql`update "support_conversation" set "publisher_notified_at" = now() where "id" = ${conversationId}`)
  background(() => sendBrandedEmail({
    to: String(c.email),
    subject: `OfferZoro support replied: ${c.subject}`,
    heading: "You have a reply",
    paragraphs: [`Hi ${c.name}, our team answered your chat “${c.subject}”.`],
    quote: body.slice(0, 600),
    cta: { label: "Open the chat", url: `${siteUrl()}/publisher/support?c=${conversationId}` },
  }))
}

/** Gives a chat to the best admin of a team and notes it in the thread. */
export async function assignToTeam(conversationId: number, team: Team, note?: string, exclude?: string): Promise<Agent | null> {
  const agent = await pickAssignee(team, exclude)
  await db.execute(sql`
    update "support_conversation" set "team" = ${team}, "assigned_to" = ${agent?.userId ?? null}, "assigned_at" = now(), "admin_unread" = greatest("admin_unread", 1)
    where "id" = ${conversationId}
  `)
  await addMessage(
    conversationId,
    "system",
    note ?? (agent ? `Assigned to ${agent.name} (${TEAM_INFO[agent.team].label}), shown as ${agent.publicName}` : `Waiting for the ${TEAM_INFO[team].label} team`),
    undefined,
    false,
    agent ? joined(agent.publicName) : null,
  )
  if (agent) await notifyAdmin(conversationId, "new")
  return agent
}

// --------------------------------------------------------------- publisher --

export async function startConversation(
  pub: { affiliateId: number; userId: string; name: string },
  topicKey: string,
  subjectInput: string,
  bodyInput: string,
): Promise<{ id: number; assignee: Agent | null }> {
  await ensureOpsSchema()
  const topic = topicInfo(topicKey)
  const subject = subjectInput.trim().slice(0, 140) || topic.label
  const body = bodyInput.trim().slice(0, 5000)
  const res = await db.execute(sql`
    insert into "support_conversation" ("affiliate_id", "topic", "subject", "team", "created_by", "last_message_by", "admin_unread")
    values (${pub.affiliateId}, ${topic.key}, ${subject}, ${topic.team}, 'publisher', 'publisher', 1)
    returning "id"
  `)
  const id = Number(rows(res)[0].id)
  await addMessage(id, "publisher", body, { id: pub.userId, name: pub.name })
  const assignee = await assignToTeam(id, topic.team)
  return { id, assignee }
}

export async function publisherConversations(affiliateId: number): Promise<ConversationSummary[]> {
  await ensureOpsSchema()
  const res = await db.execute(sql`${SUMMARY_SELECT} where c."affiliate_id" = ${affiliateId} order by c."status" = 'resolved', c."last_message_at" desc limit 50`)
  return rows(res).map(toSummary)
}

export async function ownsConversation(affiliateId: number, conversationId: number): Promise<boolean> {
  const r = await db.execute(sql`select 1 from "support_conversation" where "id" = ${conversationId} and "affiliate_id" = ${affiliateId}`)
  return rows(r).length > 0
}

export async function threadMessages(conversationId: number, afterId = 0, includeInternal = false): Promise<MessageRow[]> {
  const res = await db.execute(sql`
    select m."id", m."sender", m."sender_name", coalesce(m."public_name", am."support_name") as public_name, m."body", m."internal", m."created_at"
    from "support_message" m left join "admin_member" am on am."user_id" = m."sender_id"
    where m."conversation_id" = ${conversationId} and m."id" > ${afterId} ${includeInternal ? sql`` : sql`and m."internal" = false`}
    order by m."id" asc limit 300
  `)
  return rows(res).map((r) => ({
    id: Number(r.id),
    sender: String(r.sender) as MessageRow["sender"],
    senderName: (r.sender_name as string | null) ?? null,
    publicName: r.sender === "admin" ? ((r.public_name as string | null) ?? null) : null,
    body: String(r.body),
    internal: Boolean(r.internal),
    createdAt: iso(r.created_at)!,
  }))
}

/**
 * The thread as the publisher sees it: admins appear under their support
 * name, system lines in their publisher wording (older lines, written before
 * support names, are left out because they may name an admin).
 */
export async function publisherThread(conversationId: number, afterId = 0): Promise<PublicMessage[]> {
  const res = await db.execute(sql`
    select m."id", m."sender", m."sender_name", coalesce(m."public_name", am."support_name") as public_name, m."body", m."public_body", m."created_at"
    from "support_message" m left join "admin_member" am on am."user_id" = m."sender_id"
    where m."conversation_id" = ${conversationId} and m."id" > ${afterId} and m."internal" = false
      and (m."sender" <> 'system' or m."public_body" is not null)
    order by m."id" asc limit 300
  `)
  return rows(res).map((r) => {
    const sender = String(r.sender) as PublicMessage["sender"]
    return {
      id: Number(r.id),
      sender,
      senderName: sender === "admin" ? String(r.public_name || "Support") : sender === "publisher" ? ((r.sender_name as string | null) ?? null) : null,
      body: String(sender === "system" ? r.public_body : r.body),
      createdAt: iso(r.created_at)!,
    }
  })
}

export async function markSeenByPublisher(conversationId: number) {
  await db.execute(sql`update "support_conversation" set "publisher_unread" = 0, "publisher_seen_at" = now() where "id" = ${conversationId}`)
}

export async function publisherReply(pub: { userId: string; name: string }, conversationId: number, bodyInput: string): Promise<void> {
  const body = bodyInput.trim().slice(0, 5000)
  if (!body) throw new Error("Write a message first.")
  await addMessage(conversationId, "publisher", body, { id: pub.userId, name: pub.name })
  const before = rows(await db.execute(sql`
    update "support_conversation" set "last_message_at" = now(), "last_message_by" = 'publisher', "admin_unread" = "admin_unread" + 1,
      "publisher_seen_at" = now(), "status" = 'open', "resolved_at" = null
    where "id" = ${conversationId} returning "assigned_to", "team"
  `))[0]
  // Reopened chat whose admin has left the team: route it again.
  if (before && !before.assigned_to) await assignToTeam(conversationId, String(before.team) as Team)
  else await notifyAdmin(conversationId, "reply")
}

export async function publisherResolve(conversationId: number, rating: number | null) {
  await db.execute(sql`
    update "support_conversation" set "status" = 'resolved', "resolved_at" = now(),
      "rating" = ${rating === null ? null : Math.max(1, Math.min(5, Math.round(rating)))}
    where "id" = ${conversationId}
  `)
  await addMessage(
    conversationId,
    "system",
    rating ? `Publisher closed the chat and rated it ${rating}/5` : "Publisher closed the chat",
    undefined,
    false,
    rating ? `You closed the chat and rated it ${rating}/5` : "You closed the chat",
  )
}

export async function publisherUnread(affiliateId: number): Promise<number> {
  await ensureOpsSchema()
  const r = rows(await db.execute(sql`select coalesce(sum("publisher_unread"), 0)::int as n from "support_conversation" where "affiliate_id" = ${affiliateId}`))[0]
  return Number(r?.n ?? 0)
}

// ------------------------------------------------------------------- admin --

export type InboxFilter = "mine" | "team" | "all" | "resolved"

export async function adminInbox(me: { userId: string; team: Team }, filter: InboxFilter, q?: string): Promise<ConversationSummary[]> {
  await ensureOpsSchema()
  const search = q?.trim() ? `%${q.trim()}%` : null
  const seesAll = me.team === "owner" || me.team === "support"
  const where =
    filter === "mine"
      ? sql`c."assigned_to" = ${me.userId} and c."status" <> 'resolved'`
      : filter === "team"
        ? sql`c."status" <> 'resolved' and (${me.team} = 'owner' or c."team" = ${me.team})`
        : filter === "resolved"
          ? seesAll
            ? sql`c."status" = 'resolved'`
            : sql`c."status" = 'resolved' and (c."team" = ${me.team} or c."assigned_to" = ${me.userId})`
          : seesAll
            ? sql`c."status" <> 'resolved'`
            : sql`c."status" <> 'resolved' and (c."team" = ${me.team} or c."assigned_to" = ${me.userId})`
  const res = await db.execute(sql`
    ${SUMMARY_SELECT}
    where ${where} and (${search}::text is null or a."name" ilike ${search} or a."email" ilike ${search} or c."subject" ilike ${search} or c."id"::text = ${q?.trim() ?? ""})
    order by (c."assigned_to" = ${me.userId} and c."admin_unread" > 0) desc, c."last_message_at" desc
    limit 150
  `)
  return rows(res).map(toSummary)
}

export async function canSeeConversation(me: { userId: string; team: Team }, conversationId: number): Promise<boolean> {
  if (me.team === "owner" || me.team === "support") return true
  const r = rows(await db.execute(sql`select "team", "assigned_to" from "support_conversation" where "id" = ${conversationId}`))[0]
  return Boolean(r && (r.team === me.team || r.assigned_to === me.userId))
}

export async function getConversation(conversationId: number): Promise<ConversationSummary | null> {
  const res = await db.execute(sql`${SUMMARY_SELECT} where c."id" = ${conversationId}`)
  const r = rows(res)[0]
  return r ? toSummary(r) : null
}

export async function markSeenByAdmin(me: { userId: string }, conversationId: number) {
  await db.execute(sql`update "support_conversation" set "admin_unread" = 0 where "id" = ${conversationId} and ("assigned_to" = ${me.userId} or "assigned_to" is null)`)
}

export async function adminReply(me: { userId: string; name: string; team: Team; supportName?: string }, conversationId: number, bodyInput: string, internal: boolean) {
  const body = bodyInput.trim().slice(0, 5000)
  if (!body) throw new Error("Write a message first.")
  await addMessage(conversationId, "admin", body, { id: me.userId, name: me.name, publicName: me.supportName ?? "Support" }, internal)
  if (internal) return
  const r = rows(await db.execute(sql`
    update "support_conversation" set "last_message_at" = now(), "last_message_by" = 'admin', "publisher_unread" = "publisher_unread" + 1,
      "status" = 'waiting', "first_response_at" = coalesce("first_response_at", now()), "admin_unread" = 0,
      "assigned_to" = coalesce("assigned_to", ${me.userId}), "assigned_at" = coalesce("assigned_at", now())
    where "id" = ${conversationId} returning "id"
  `))[0]
  if (r) await notifyPublisher(conversationId, body)
}

export async function setStatus(me: { userId: string; name: string }, conversationId: number, status: "open" | "resolved") {
  await db.execute(sql`
    update "support_conversation" set "status" = ${status}, "resolved_at" = ${status === "resolved" ? sql`now()` : sql`null`} where "id" = ${conversationId}
  `)
  await addMessage(
    conversationId,
    "system",
    status === "resolved" ? `${me.name} marked this resolved` : `${me.name} reopened the chat`,
    undefined,
    false,
    status === "resolved" ? "Our team marked this chat as solved. Reply anytime to reopen it." : "The chat was reopened",
  )
  await logAudit(me, "support.status", `${status === "resolved" ? "Resolved" : "Reopened"} support chat #${conversationId}`, { type: "conversation", id: conversationId })
}

export async function assignTo(me: { userId: string; name: string }, conversationId: number, target: { userId: string } | { team: Team }) {
  if ("team" in target) {
    const agent = await assignToTeam(conversationId, target.team, undefined, me.userId)
    await logAudit(me, "support.assign", `Moved support chat #${conversationId} to ${TEAM_INFO[target.team].label}${agent ? ` (${agent.name})` : ""}`, { type: "conversation", id: conversationId })
    return
  }
  const u = rows(await db.execute(sql`
    select u."name", m."team", m."support_name" from "user" u join "admin_member" m on m."user_id" = u."id" where u."id" = ${target.userId} and u."role" = 'admin'
  `))[0]
  if (!u) throw new Error("That admin isn't on the team.")
  await db.execute(sql`
    update "support_conversation" set "assigned_to" = ${target.userId}, "assigned_at" = now(), "team" = ${String(u.team)}, "admin_unread" = greatest("admin_unread", 1)
    where "id" = ${conversationId}
  `)
  await addMessage(
    conversationId,
    "system",
    target.userId === me.userId ? `${me.name} took this chat` : `${me.name} assigned this to ${u.name}`,
    undefined,
    false,
    joined(String(u.support_name || "Support")),
  )
  if (target.userId !== me.userId) await notifyAdmin(conversationId, "new")
  await logAudit(me, "support.assign", `Assigned support chat #${conversationId} to ${u.name}`, { type: "conversation", id: conversationId })
}

/** Admin starts a chat with a publisher (e.g. from the publisher page). */
export async function adminStart(me: { userId: string; name: string; team: Team; supportName?: string }, affiliateId: number, subjectInput: string, bodyInput: string): Promise<number> {
  await ensureOpsSchema()
  const subject = subjectInput.trim().slice(0, 140) || "Message from OfferZoro"
  const body = bodyInput.trim().slice(0, 5000)
  if (!body) throw new Error("Write a message first.")
  const team: Team = me.team === "owner" ? "support" : me.team
  const topic = team === "finance" ? "payments" : team === "offers" ? "tracking" : "account"
  const res = await db.execute(sql`
    insert into "support_conversation" ("affiliate_id", "topic", "subject", "team", "assigned_to", "assigned_at", "created_by", "last_message_by", "status", "first_response_at", "publisher_unread")
    values (${affiliateId}, ${topic}, ${subject}, ${team}, ${me.userId}, now(), 'admin', 'admin', 'waiting', now(), 1)
    returning "id"
  `)
  const id = Number(rows(res)[0].id)
  await addMessage(id, "admin", body, { id: me.userId, name: me.name, publicName: me.supportName ?? "Support" })
  await notifyPublisher(id, body)
  await logAudit(me, "support.start", `Messaged a publisher: ${subject}`, { type: "conversation", id })
  return id
}

/**
 * Chats nobody has answered for 15 minutes whose admin went offline move to
 * an online teammate. Cheap; runs whenever an admin opens the inbox.
 */
export async function rebalanceStale(): Promise<number> {
  await ensureOpsSchema()
  const stale = rows(await db.execute(sql`
    select c."id", c."team", c."assigned_to" from "support_conversation" c
    left join "admin_member" m on m."user_id" = c."assigned_to"
    where c."status" = 'open' and c."last_message_by" = 'publisher' and c."last_message_at" < now() - interval '15 minutes'
      and (c."assigned_to" is null or not (m."available" and m."last_seen_at" > now() - interval '15 minutes'))
    limit 20
  `))
  let moved = 0
  for (const s of stale) {
    const agent = await pickAssignee(String(s.team) as Team, String(s.assigned_to ?? ""))
    if (agent?.online && agent.userId !== s.assigned_to) {
      await db.execute(sql`update "support_conversation" set "assigned_to" = ${agent.userId}, "assigned_at" = now() where "id" = ${Number(s.id)}`)
      await addMessage(Number(s.id), "system", `Reassigned to ${agent.name}: the chat was waiting`, undefined, false, joined(agent.publicName))
      moved++
    }
  }
  return moved
}

// ---------------------------------------------------------- saved replies --

export interface SavedReply {
  id: number
  title: string
  body: string
}

export async function listSavedReplies(): Promise<SavedReply[]> {
  await ensureOpsSchema()
  const res = await db.execute(sql`select "id", "title", "body" from "support_saved_reply" order by "title"`)
  return rows(res).map((r) => ({ id: Number(r.id), title: String(r.title), body: String(r.body) }))
}

export async function addSavedReply(me: { userId: string }, title: string, body: string) {
  await db.execute(sql`insert into "support_saved_reply" ("title", "body", "created_by") values (${title.trim().slice(0, 80)}, ${body.trim().slice(0, 3000)}, ${me.userId})`)
}

export async function deleteSavedReply(id: number) {
  await db.execute(sql`delete from "support_saved_reply" where "id" = ${id}`)
}
