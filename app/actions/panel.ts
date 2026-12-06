"use server"

import { revalidatePath } from "next/cache"
import { currentPublisher } from "@/lib/panel/current"
import { goalOverview, saveGoal, type GoalOverview } from "@/lib/panel/goals"

// The panel's one write that runs as a server action: the monthly goal.
// Reads (notifications, quick search, smart link preview) are API routes
// under /api/publisher so polling never holds up navigation.

/** Set the signed-in publisher's monthly earnings goal; null or 0 removes it. */
export async function setEarningsGoal(amount: number | null): Promise<GoalOverview> {
  const pub = await currentPublisher()
  const value = amount === null ? 0 : Number(amount)
  if (!Number.isFinite(value) || (value !== 0 && (value < 1 || value > 10_000_000))) {
    throw new Error("Enter an amount between $1 and $10,000,000")
  }
  await saveGoal(pub.id, value || null)
  revalidatePath("/publisher")
  return goalOverview(pub.id)
}
