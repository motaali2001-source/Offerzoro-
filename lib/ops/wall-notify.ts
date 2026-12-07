import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { sendBrandedEmail } from "@/lib/email"
import { siteUrl } from "@/lib/panel/current"
import type { WallReviewStatus } from "@/lib/ops/wall-rules"

const COPY: Record<Exclude<WallReviewStatus, "pending">, { subject: (w: string) => string; heading: string; line: (w: string) => string }> = {
  approved: { subject: (w) => `Your offerwall “${w}” is live`, heading: "Your offerwall is approved", line: (w) => `Good news: “${w}” was approved and is now live for your users.` },
  rejected: { subject: (w) => `Your offerwall “${w}” needs changes`, heading: "Your offerwall wasn't approved", line: (w) => `Our team couldn't approve “${w}” yet. Here's why:` },
  suspended: { subject: (w) => `Your offerwall “${w}” was paused`, heading: "Your offerwall was paused", line: (w) => `Our team paused “${w}”, so it isn't showing offers right now. Reply in Support if you have questions.` },
}

/** Emails a publisher about an admin decision on one of their walls (respects their email settings). */
export async function emailWallDecision(offerwallId: number, status: WallReviewStatus, note?: string | null) {
  if (status === "pending") return
  try {
    const r = ((await db.execute(sql`
      select w."name" as wall, a."email", a."name",
        coalesce((select pm."notify"->>'walls' from "publisher_meta" pm where pm."affiliate_id" = a."id"), 'true') as pref
      from "offerwall" w join "affiliate" a on a."id" = w."affiliate_id" where w."id" = ${offerwallId}
    `)) as { rows?: Record<string, unknown>[] }).rows?.[0]
    if (!r?.email || r.pref === "false") return
    const c = COPY[status]
    const wall = String(r.wall)
    await sendBrandedEmail({
      to: String(r.email),
      subject: c.subject(wall),
      heading: c.heading,
      paragraphs: [`Hi ${r.name},`, c.line(wall)],
      quote: note?.trim() ? note.trim().slice(0, 600) : undefined,
      cta: { label: "Open your offerwall", url: `${siteUrl()}/publisher/offerwall/${offerwallId}` },
    })
  } catch (error) {
    console.error("[walls] could not email decision", error)
  }
}
