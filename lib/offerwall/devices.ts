// Which devices an offer runs on, from the network's free-form device list.
// The same reading as the offerwall's device picker: no list = everywhere.

export type DeviceChoice = "android" | "ios" | "desktop" | "all"

export function offerDevices(devices: unknown): Set<Exclude<DeviceChoice, "all">> {
  const out = new Set<Exclude<DeviceChoice, "all">>()
  for (const raw of Array.isArray(devices) ? devices : []) {
    const d = String(raw).toLowerCase()
    if (d.includes("android")) out.add("android")
    if (/ios|iphone|ipad|apple/.test(d)) out.add("ios")
    if (d.includes("mobile") || (d.includes("phone") && !d.includes("iphone")) || d.includes("tablet")) {
      out.add("android")
      out.add("ios")
    }
    if (/desktop|web|windows|mac|computer|pc/.test(d)) out.add("desktop")
  }
  return out
}

export function fitsDevice(devices: unknown, device: DeviceChoice): boolean {
  if (device === "all") return true
  const set = offerDevices(devices)
  return set.size === 0 || set.has(device)
}

/** "android", "iPhone", "ios", "desktop", "pc" ... -> a device choice. */
export function readDevice(v: string | null | undefined): DeviceChoice {
  const d = (v || "").trim().toLowerCase()
  if (!d || d === "all") return "all"
  if (d.includes("android")) return "android"
  if (/ios|iphone|ipad/.test(d)) return "ios"
  if (/desktop|web|windows|mac|computer|pc/.test(d)) return "desktop"
  return "all"
}
