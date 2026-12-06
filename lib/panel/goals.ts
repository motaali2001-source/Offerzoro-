import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { readAppSetting, writeAppSetting } from "@/lib/app-settings"
import { COUNTED_CONVERSION_SQL } from "@/lib/metrics"

// Monthly earnings goal, streak and a calendar of daily earnings. Days are
// UTC, like every other report in the panel.

export interface GoalOverview {
  goal: number | null
  monthEarned: number
  monthConversions: number
  projected: number
  daysLeft: number
  daysInMonth: number
  dayOfMonth: number
  lastMonthEarned: number
  streak: number
  bestDay: { date: string; earnings: number } | null
  /** 16 weeks of days, oldest first; each week starts on Monday. */
  calendar: { date: string; earnings: number; conversions: number }[]
}

const goalKey = (affiliateId: number) => `goal:${affiliateId}`

export async function goalOverview(affiliateId: number): Promise<GoalOverview> {
  const now = new Date()
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  // Start on the Monday 15 weeks before this week's Monday: 16 full columns.
  const weekday = (today.getUTCDay() + 6) % 7
  const start = new Date(today.getTime() - (weekday + 15 * 7) * 86_400_000)
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const lastMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1))
  const daysInMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate()
  const dayOfMonth = now.getUTCDate()

  const [rows, months, goalRaw] = await Promise.all([
    db.execute(sql`
      select to_char(("createdAt" at time zone 'UTC')::date, 'YYYY-MM-DD') as day,
             count(*)::int as conversions, coalesce(sum(payout), 0)::float as earnings
      from conversion
      where "affiliateId" = ${affiliateId} and "createdAt" >= ${start} and ${COUNTED_CONVERSION_SQL}
      group by 1
    `),
    db.execute(sql`
      select coalesce(sum(payout) filter (where "createdAt" >= ${monthStart}), 0)::float as month,
             count(*) filter (where "createdAt" >= ${monthStart})::int as month_conversions,
             coalesce(sum(payout) filter (where "createdAt" >= ${lastMonthStart} and "createdAt" < ${monthStart}), 0)::float as last_month
      from conversion
      where "affiliateId" = ${affiliateId} and "createdAt" >= ${lastMonthStart} and ${COUNTED_CONVERSION_SQL}
    `),
    readAppSetting(goalKey(affiliateId)).catch(() => null),
  ])

  const byDay = new Map((rows.rows as { day: string; conversions: number; earnings: number }[]).map((r) => [r.day, r]))
  const calendar: GoalOverview["calendar"] = []
  for (let t = start.getTime(); t <= today.getTime(); t += 86_400_000) {
    const date = new Date(t).toISOString().slice(0, 10)
    const hit = byDay.get(date)
    calendar.push({ date, earnings: hit ? Number(hit.earnings) : 0, conversions: hit ? Number(hit.conversions) : 0 })
  }

  // Days in a row with at least one conversion, up to today (or yesterday,
  // so the streak doesn't look broken before today's first conversion).
  let streak = 0
  let i = calendar.length - 1
  if (i >= 0 && calendar[i].conversions === 0) i--
  for (; i >= 0 && calendar[i].conversions > 0; i--) streak++

  const best = calendar.reduce<GoalOverview["bestDay"]>((top, d) => (d.earnings > 0 && (!top || d.earnings > top.earnings) ? { date: d.date, earnings: d.earnings } : top), null)
  const m = months.rows[0] as { month: number; month_conversions: number; last_month: number } | undefined
  const monthEarned = Number(m?.month ?? 0)
  const goal = goalRaw !== null && Number(goalRaw) > 0 ? Number(goalRaw) : null
  return {
    goal,
    monthEarned,
    monthConversions: Number(m?.month_conversions ?? 0),
    projected: dayOfMonth > 0 ? (monthEarned / dayOfMonth) * daysInMonth : monthEarned,
    daysLeft: daysInMonth - dayOfMonth,
    daysInMonth,
    dayOfMonth,
    lastMonthEarned: Number(m?.last_month ?? 0),
    streak,
    bestDay: best,
    calendar,
  }
}

export async function saveGoal(affiliateId: number, amount: number | null): Promise<void> {
  await writeAppSetting(goalKey(affiliateId), amount && amount > 0 ? String(Math.round(amount * 100) / 100) : "0")
}
