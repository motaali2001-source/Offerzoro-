import { getDefaultPointsPerDollar } from "@/lib/settings"

/** Public defaults a publisher's new wall starts from (no admin check). */
export async function getOfferwallDefaults(): Promise<{ defaultPointsPerDollar: number }> {
  const defaultPointsPerDollar = await getDefaultPointsPerDollar().catch(() => 100)
  return { defaultPointsPerDollar: Number(defaultPointsPerDollar) || 100 }
}
