import { syncAdBreakOffers } from "@/lib/adbreak"
import { getToroxSettings, syncToroxOffers } from "@/lib/networks/torox"
import { getTrafficIconSettings, syncTrafficIconOffers } from "@/lib/networks/trafficicon"
import { getLootablySettings, syncLootablyOffers } from "@/lib/networks/lootably"
import { getGemiAdSettings, syncGemiAdOffers } from "@/lib/networks/gemiad"

/** The networks OfferZoro pulls offers from. Their offers are the live ones. */
export interface BuiltInNetwork {
  key: string
  name: string
  /** Environment variables it needs (AdBreak). */
  env: string[]
  /** Connected from the Networks page instead (Torox). */
  connect?: "torox" | "trafficicon" | "lootably" | "gemiad"
  isConfigured: () => Promise<boolean>
  sync: () => Promise<unknown>
}

export const BUILT_IN_NETWORKS: BuiltInNetwork[] = [
  {
    key: "adbreak",
    name: "AdBreak Media",
    env: ["ADBREAK_PUBLISHER_KEY", "ADBREAK_PLACEMENT_IDENTIFIER"],
    isConfigured: async () => !!(process.env.ADBREAK_PUBLISHER_KEY && process.env.ADBREAK_PLACEMENT_IDENTIFIER),
    sync: syncAdBreakOffers,
  },
  {
    key: "torox",
    name: "Torox",
    env: [],
    connect: "torox",
    isConfigured: async () => !!(await getToroxSettings()),
    sync: syncToroxOffers,
  },
  {
    key: "trafficicon",
    name: "Traffic Icon",
    env: [],
    connect: "trafficicon",
    isConfigured: async () => !!(await getTrafficIconSettings()),
    sync: syncTrafficIconOffers,
  },
  {
    key: "lootably",
    name: "Lootably",
    env: [],
    connect: "lootably",
    isConfigured: async () => !!(await getLootablySettings()),
    sync: syncLootablyOffers,
  },
  {
    key: "gemiad",
    name: "GemiAd",
    env: [],
    connect: "gemiad",
    isConfigured: async () => !!(await getGemiAdSettings()),
    sync: syncGemiAdOffers,
  },
]

/** Sync every connected, unpaused network (the daily cron and "Sync offers"). */
export async function syncAllNetworks(paused: Set<string>) {
  const results: { key: string; name: string; ok: boolean; skipped?: string; result?: unknown; error?: string }[] = []
  for (const n of BUILT_IN_NETWORKS) {
    if (paused.has(n.key)) {
      results.push({ key: n.key, name: n.name, ok: true, skipped: "paused by an admin" })
      continue
    }
    if (!(await n.isConfigured())) {
      results.push({ key: n.key, name: n.name, ok: true, skipped: "not connected" })
      continue
    }
    try {
      results.push({ key: n.key, name: n.name, ok: true, result: await n.sync() })
    } catch (error) {
      console.error(`[sync] ${n.name}:`, error)
      results.push({ key: n.key, name: n.name, ok: false, error: error instanceof Error ? error.message : "Sync failed" })
    }
  }
  return results
}
