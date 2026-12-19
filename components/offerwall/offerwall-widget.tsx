"use client"

import { useState, useEffect, useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  Search, X, Gift, Star, Zap, TrendingUp, LayoutGrid,
  Smartphone, Monitor, Globe, Clock, ChevronDown, ChevronRight,
  ExternalLink, CheckCircle2, AlertCircle, TabletSmartphone, Check,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { OfferwallRewardsTracker } from "./offerwall-rewards-tracker"
import { CurrencyToken, accentInk, textOn, tint } from "./wall-theme"

interface ConversionStep {
  id?: string
  action?: string
  name?: string
  details?: string
  payout?: number
  userReward?: number
  // Reward for reaching this step, already converted to the offerwall's own
  // currency/points by the server (getOfferwallOffers).
  points?: number
}

interface Offer {
  id: number
  name: string
  description: string | null
  image: string | null
  category: string
  points: number
  payoutAmount: string
  countries: string[] | null
  devices: string[] | null
  epc: string | null
  popularity: number | null
  featured?: boolean
  conversionEvents?: ConversionStep[] | null
}

function OfferArt({
  offer,
  className = "",
  rounded = "rounded-xl",
  textClass = "text-base",
}: {
  offer: Pick<Offer, "name" | "image">
  className?: string
  rounded?: string
  textClass?: string
}) {
  const [failed, setFailed] = useState(false)
  const initials =
    offer.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase())
      .join("") || "OF"
  const hue = Array.from(offer.name).reduce((total, char) => total + char.charCodeAt(0), 0) % 360
  if (!offer.image || failed) {
    return (
      <div
        aria-hidden="true"
        className={`flex items-center justify-center font-semibold text-white ${rounded} ${textClass} ${className}`}
        style={{ background: `linear-gradient(140deg, hsl(${hue} 68% 56%), hsl(${(hue + 24) % 360} 66% 42%))` }}
      >
        {initials}
      </div>
    )
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={offer.image}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ring-1 ring-inset ring-black/5 ${rounded} ${className}`}
    />
  )
}

function categoryLabel(offer: Pick<Offer, "category" | "name">): string {
  const cat = (offer.category || "").toLowerCase()
  const name = offer.name.toLowerCase()
  for (const c of categories) {
    if (c.id !== "all" && c.keywords.some((k) => cat.includes(k) || name.includes(k))) return c.name
  }
  if (cat === "app" || cat === "apps") return "Apps"
  if (cat === "web") return "Web"
  return cat ? cat.charAt(0).toUpperCase() + cat.slice(1) : "Offer"
}

function matchesCategory(offer: Pick<Offer, "category" | "name">, categoryId: string): boolean {
  if (categoryId === "all") return true
  const config = categories.find((c) => c.id === categoryId)
  if (!config || config.keywords.length === 0) return false
  const offerCategory = (offer.category || "").toLowerCase()
  const offerName = offer.name.toLowerCase()
  return config.keywords.some((keyword) => offerCategory.includes(keyword) || offerName.includes(keyword))
}

function DeviceIcons({ devices }: { devices: string[] | null }) {
  const list = (devices || []).map((d) => d.toLowerCase())
  const mobile = list.some((d) => d.includes("android") || d.includes("ios") || d.includes("mobile"))
  const desktop = list.some((d) => d.includes("desktop") || d.includes("web"))
  if (!mobile && !desktop) return null
  return (
    <span className="flex items-center gap-1 text-[color:var(--ow-faint)]">
      {mobile && <Smartphone className="h-3 w-3" aria-label="Mobile" />}
      {desktop && <Monitor className="h-3 w-3" aria-label="Desktop" />}
    </span>
  )
}

/** The reward for an offer, shown in the publisher's accent colour. */
function RewardPill({
  points,
  accent,
  onAccent,
  size = "md",
}: {
  points: number
  accent: string
  onAccent: string
  size?: "sm" | "md"
}) {
  return (
    <span
      className={cn(
        "ow-reward ow-stub inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[7px] font-[family-name:var(--font-zoro-display)] font-extrabold tabular-nums",
        size === "sm" ? "h-7 px-2.5 text-[16px]" : "h-9 px-3 text-[19px]",
      )}
      style={{ background: accent, color: onAccent }}
    >
      <CurrencyToken className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />+{points.toLocaleString("en-US")}
    </span>
  )
}

interface OfferwallWidgetProps {
  apiKey: string
  userId: string
  subId?: string
  sub2?: string
  sub3?: string
  sub4?: string
  sub5?: string
  country?: string
  isIframe?: boolean
  onPostMessage?: (data: any) => void
  /** The wall's theme and color, read on the server so the first paint already matches. */
  initialTheme?: string | null
  initialAccent?: string | null
}

// Country flag helper
function getFlag(code: string | null): string {
  if (!code || code.length !== 2) return ""
  try {
    return String.fromCodePoint(...code.toUpperCase().split('').map(c => 127397 + c.charCodeAt(0)))
  } catch { return "" }
}

// Turn raw AdBreak action keys (e.g. "s_0005_reach_level", "s_purchase_all")
// into a friendly human-readable label.
function formatStepAction(raw?: string | null, idx = 0): string {
  if (!raw) return `Step ${idx + 1}`
  // Strip a leading short prefix segment like "s_" / "e_" / "g_"
  let s = raw.replace(/^[a-z]{1,3}_/i, "")
  // Match a "reach level NNNN" style pattern
  const levelMatch = s.match(/0*(\d+)[_\s]*reach[_\s]*level/i) || s.match(/reach[_\s]*level[_\s]*0*(\d+)/i)
  if (levelMatch) {
    return `Reach Level ${parseInt(levelMatch[1], 10)}`
  }
  // Generic cleanup: drop leading zeros in numeric chunks, underscores -> spaces, title case
  s = s
    .replace(/_/g, " ")
    .replace(/\b0+(\d)/g, "$1")
    .trim()
  if (!s) return `Step ${idx + 1}`
  return s.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
}

// Detect device / browser / OS from the user agent and read the referrer,
// so every offer click carries full attribution to the server. Runs only in
// the browser; returns empty strings during SSR.
function getClientEnv() {
  if (typeof navigator === "undefined") {
    return { device: "", browser: "", os: "", referrer: "" }
  }
  const ua = navigator.userAgent || ""

  // Device type
  let device = "desktop"
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) {
    device = "tablet"
  } else if (/Mobi|iPhone|iPod|Android.*Mobile|Windows Phone|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
    device = "mobile"
  }

  // Browser (order matters: Edge/Opera/Brave masquerade as Chrome)
  let browser = "unknown"
  if (/Edg\//i.test(ua)) browser = "Edge"
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera"
  else if (/SamsungBrowser/i.test(ua)) browser = "Samsung Internet"
  else if (/Chrome\//i.test(ua)) browser = "Chrome"
  else if (/CriOS/i.test(ua)) browser = "Chrome"
  else if (/Firefox\/|FxiOS/i.test(ua)) browser = "Firefox"
  else if (/Safari\//i.test(ua)) browser = "Safari"

  // Operating system
  let os = "unknown"
  if (/Windows NT/i.test(ua)) os = "Windows"
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS"
  else if (/Mac OS X/i.test(ua)) os = "macOS"
  else if (/Android/i.test(ua)) os = "Android"
  else if (/Linux/i.test(ua)) os = "Linux"

  let referrer = ""
  try {
    referrer = document.referrer || ""
  } catch {
    /* ignore */
  }

  return { device, browser, os, referrer }
}

// Lightweight haptic feedback for touch devices (no-op where unsupported).
function haptic(pattern: number | number[] = 10) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(pattern)
    }
  } catch {
    /* ignore */
  }
}

// ------------------------------------------------------------ devices --
// The user picks the device they are on (we preselect the one we detect), and
// the wall shows only offers that work on it, with offers made for exactly
// that device first. An offer with no device list works everywhere.

type DeviceChoice = "android" | "ios" | "desktop" | "all"

const DEVICE_CHOICES: { id: DeviceChoice; name: string; short: string; icon: typeof Smartphone }[] = [
  { id: "android", name: "Android", short: "Android", icon: Smartphone },
  { id: "ios", name: "iPhone or iPad", short: "iPhone/iPad", icon: TabletSmartphone },
  { id: "desktop", name: "Computer", short: "Computer", icon: Monitor },
  { id: "all", name: "Show all offers", short: "All", icon: LayoutGrid },
]

function offerDevices(devices: string[] | null): Set<Exclude<DeviceChoice, "all">> {
  const out = new Set<Exclude<DeviceChoice, "all">>()
  for (const raw of devices || []) {
    const d = String(raw).toLowerCase()
    if (d.includes("android")) out.add("android")
    if (/ios|iphone|ipad|apple/.test(d)) out.add("ios")
    if (d.includes("mobile") || (d.includes("phone") && !d.includes("iphone"))) {
      out.add("android")
      out.add("ios")
    }
    if (d.includes("tablet")) {
      out.add("android")
      out.add("ios")
    }
    if (/desktop|web|windows|mac|computer|pc/.test(d)) out.add("desktop")
  }
  return out
}

function fitsDevice(offer: Pick<Offer, "devices">, device: DeviceChoice): boolean {
  if (device === "all") return true
  const set = offerDevices(offer.devices)
  return set.size === 0 || set.has(device)
}

/** Made for exactly this device (not "works everywhere"). */
function madeForDevice(offer: Pick<Offer, "devices">, device: DeviceChoice): boolean {
  if (device === "all") return false
  const set = offerDevices(offer.devices)
  return set.size > 0 && set.size < 3 && set.has(device)
}

function detectDevice(): Exclude<DeviceChoice, "all"> {
  if (typeof navigator === "undefined") return "desktop"
  const ua = navigator.userAgent || ""
  if (/android/i.test(ua)) return "android"
  if (/iphone|ipad|ipod/i.test(ua)) return "ios"
  // iPadOS reports itself as a Mac; a touch screen gives it away.
  if (/macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1) return "ios"
  return "desktop"
}

// Sort options for the offer list
const sortOptions = [
  { id: "popular", name: "Most popular" },
  { id: "reward", name: "Highest reward" },
  { id: "quick", name: "Fewest steps" },
] as const

// Category config with keywords for matching
const categories = [
  { id: "all", name: "All", icon: LayoutGrid, keywords: [] },
  { id: "gaming", name: "Games", icon: Zap, keywords: ["gaming", "game", "casino", "betting", "slots", "poker"] },
  { id: "finance", name: "Finance", icon: TrendingUp, keywords: ["finance", "crypto", "trading", "investment", "bank", "credit", "loan", "insurance"] },
  { id: "shopping", name: "Shopping", icon: Gift, keywords: ["shopping", "shop", "retail", "ecommerce", "store", "buy", "deal"] },
  { id: "survey", name: "Surveys", icon: Star, keywords: ["survey", "opinion", "poll", "research", "questionnaire"] },
]

export function OfferwallWidget({
  apiKey,
  userId,
  subId,
  sub2,
  sub3,
  sub4,
  sub5,
  country,
  initialTheme,
  initialAccent,
}: OfferwallWidgetProps) {
  // Check if widget is embedded in an iframe
  const isIframe = typeof window !== 'undefined' && window.self !== window.parent

  const [activeTab, setActiveTab] = useState<"offers" | "rewards">("offers")
  const [offers, setOffers] = useState<Offer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [selectedCategory, setSelectedCategory] = useState("all")
  const [sortBy, setSortBy] = useState<"popular" | "reward" | "quick">("popular")
  const [selectedOffer, setSelectedOffer] = useState<Offer | null>(null)
  // Asked every time the wall opens; the detected device is preselected.
  const [device, setDevice] = useState<DeviceChoice>("all")
  const [detected, setDetected] = useState<Exclude<DeviceChoice, "all">>("desktop")
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerChoice, setPickerChoice] = useState<DeviceChoice>("all")
  useEffect(() => {
    const d = detectDevice()
    setDetected(d)
    setDevice(d)
    setPickerChoice(d)
    setPickerOpen(true)
  }, [])
  const [userBalance, setUserBalance] = useState(0)
  const [pendingPoints, setPendingPoints] = useState(0)
  const [config, setConfig] = useState<{
    primaryColor: string
    theme: string
    pointsPerDollar: number
    name: string
    currencyName?: string
    boost?: { multiplier: number; label: string | null; endsAt: string } | null
  } | null>(null)

  // The publisher's accent color and Light/Dark theme
  const accent = config?.primaryColor || initialAccent || "#5B3DF5"
  const dark = (config?.theme || initialTheme || "light") === "dark"
  const onAccent = textOn(accent)
  const ink = accentInk(accent, dark)
  const soft = tint(accent, dark ? 20 : 11)

  // Custom reward unit name set by the publisher (e.g. Points, Coins, Gems)
  const currency = config?.currencyName || 'Points'

  // Esc closes the device question too (keeping the preselected device).
  useEffect(() => {
    if (!pickerOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPickerOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [pickerOpen])

  // While an offer is open: stop the page behind it from scrolling, and let Esc close it.
  useEffect(() => {
    if (!selectedOffer) return
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedOffer(null)
    }
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener("keydown", onKey)
    }
  }, [selectedOffer])

  // Fetch offers and config
  useEffect(() => {
    async function fetchOffers() {
      try {
        const params = new URLSearchParams({ api_key: apiKey, user_id: userId })
        if (country) params.append('country', country)

        const res = await fetch(`/api/offerwall/offers?${params}`)
        const data = await res.json()

        if (data.error) {
          setError(data.error)
        } else {
          setOffers(data.offers || [])
          if (data.config) {
            setConfig(data.config)
          }
        }
      } catch {
        setError("Failed to load offers")
      } finally {
        setLoading(false)
      }
    }
    fetchOffers()
  }, [apiKey, userId, country])

  // Fetch user balance
  useEffect(() => {
    async function fetchBalance() {
      try {
        const res = await fetch(`/api/offerwall/balance?api_key=${apiKey}&user_id=${userId}`)
        const data = await res.json()
        if (!data.error) {
          setUserBalance(data.balance || 0)
          setPendingPoints(data.pending || 0)
        }
      } catch {
        // Ignore balance errors
      }
    }
    fetchBalance()
  }, [apiKey, userId])

  // How many offers sit in each category (before searching), for the filter chips.
  // Offers that work on the chosen device.
  const deviceOffers = useMemo(() => offers.filter((o) => fitsDevice(o, device)), [offers, device])
  const deviceCounts = useMemo(() => {
    const counts = {} as Record<DeviceChoice, number>
    for (const d of DEVICE_CHOICES) counts[d.id] = offers.filter((o) => fitsDevice(o, d.id)).length
    return counts
  }, [offers])

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const c of categories) counts[c.id] = deviceOffers.filter((o) => matchesCategory(o, c.id)).length
    return counts
  }, [deviceOffers])

  // Filter + sort offers
  const filteredOffers = useMemo(() => {
    const query = search.trim().toLowerCase()
    const list = deviceOffers.filter(
      (offer) => offer.name.toLowerCase().includes(query) && matchesCategory(offer, selectedCategory),
    )

    const stepCount = (o: Offer) => o.conversionEvents?.length || 1
    return list.sort((a, b) => {
      if (sortBy === "reward") return b.points - a.points
      if (sortBy === "quick") return stepCount(a) - stepCount(b) || b.points - a.points
      // popular: made for this device first, then featured, then highest EPC, then popularity
      return (
        Number(madeForDevice(b, device)) - Number(madeForDevice(a, device)) ||
        Number(!!b.featured) - Number(!!a.featured) ||
        parseFloat(b.epc || "0") - parseFloat(a.epc || "0") ||
        (b.popularity || 0) - (a.popularity || 0)
      )
    })
  }, [deviceOffers, search, selectedCategory, sortBy, device])

  // Top offers: the ones the admin featured, otherwise highest EPC.
  const hasFeatured = useMemo(() => deviceOffers.some((o) => o.featured), [deviceOffers])
  const topOffers = useMemo(() => {
    if (hasFeatured) return deviceOffers.filter((o) => o.featured).slice(0, 8)
    return [...deviceOffers]
      .sort(
        (a, b) =>
          Number(madeForDevice(b, device)) - Number(madeForDevice(a, device)) ||
          parseFloat(b.epc || '0') - parseFloat(a.epc || '0'),
      )
      .slice(0, 3)
  }, [deviceOffers, hasFeatured, device])

  const chooseDevice = (d: DeviceChoice) => {
    haptic(8)
    setDevice(d)
    setSelectedCategory("all")
  }

  // Handle offer click
  const handleOfferClick = async (offer: Offer) => {
    haptic(10)
    setSelectedOffer(offer)
  }

  // Open the offer destination reliably. Offer landing pages (App Store, Play
  // Store, and most advertisers) send X-Frame-Options / frame-ancestors and
  // REFUSE to load inside an iframe, so navigating the iframe in place shows a
  // blank screen ("offer doesn't open"). Always open a new TOP-LEVEL tab; if a
  // popup blocker stops it, break out of the iframe; only then fall back to
  // same-frame navigation.
  const openOffer = (url: string) => {
    try {
      const win = window.open(url, '_blank', 'noopener,noreferrer')
      if (win) return
    } catch {
      /* ignore and try breakout */
    }
    try {
      if (isIframe && window.top) {
        window.top.location.href = url
        return
      }
    } catch {
      /* cross-origin top access blocked — fall through */
    }
    window.location.href = url
  }

  // Handle start offer - track the click, then open the destination
  const handleStartOffer = async () => {
    if (!selectedOffer) return

    // Store offer data before clearing state
    const offer = selectedOffer
    setSelectedOffer(null)

    // Open a placeholder tab NOW (synchronously, still in the user gesture) so
    // the browser treats it as user-initiated and doesn't block it. We redirect
    // this tab once the click is tracked and we have the real URL.
    let placeholder: Window | null = null
    try {
      placeholder = window.open('about:blank', '_blank')
      if (placeholder) placeholder.opener = null
    } catch {
      placeholder = null
    }

    try {
      // Capture full click attribution (device/browser/os/referrer) and forward
      // the publisher's sub IDs so tracking survives to the conversion + postback.
      const env = getClientEnv()
      const res = await fetch('/api/offerwall/click', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: apiKey,
          user_id: userId,
          offer_id: offer.id,
          device: env.device,
          browser: env.browser,
          os: env.os,
          referrer: env.referrer,
          sub1: subId,
          sub2,
          sub3,
          sub4,
          sub5,
        }),
      })
      const data = await res.json()

      // Let any listening parent page know (for publishers with custom handling).
      if (isIframe && window.parent !== window) {
        window.parent.postMessage({
          type: 'offerwall:offer_clicked',
          offer: {
            id: offer.id,
            name: offer.name,
            points: offer.points,
            payout: offer.payoutAmount,
          },
          clickId: data.clickId,
          redirectUrl: data.redirectUrl,
        }, '*')
      }

      if (data?.redirectUrl) {
        // Prefer the placeholder tab we already opened; otherwise open normally.
        if (placeholder && !placeholder.closed) {
          placeholder.location.href = data.redirectUrl
        } else {
          openOffer(data.redirectUrl)
        }
      } else if (placeholder && !placeholder.closed) {
        // No URL to go to — don't leave an empty tab hanging.
        placeholder.close()
      }
    } catch (e) {
      if (placeholder && !placeholder.closed) placeholder.close()
      if (isIframe && window.parent !== window) {
        window.parent.postMessage({
          type: 'offerwall:error',
          message: 'Failed to track offer click',
        }, '*')
      }
    }
  }

  const themeClass = dark ? "ow-dark" : "ow-light"
  const rootStyle = { ["--ow-accent" as string]: accent }

  if (loading) {
    return <OfferwallSkeleton dark={dark} />
  }

  if (error) {
    return (
      <div className={cn(themeClass, "flex min-h-screen items-center justify-center bg-[color:var(--ow-bg)] p-4 font-sans text-[color:var(--ow-text)]")}>
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-sm rounded-2xl border border-[color:var(--ow-border)] bg-[color:var(--ow-card)] p-7 text-center shadow-[var(--ow-shadow)]"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[color:var(--ow-bad-bg)] text-[color:var(--ow-bad-text)]">
            <AlertCircle className="h-6 w-6" />
          </div>
          <p className="mt-4 text-[17px] font-semibold">Couldn&apos;t load offers</p>
          <p className="mt-1 text-[14px] text-[color:var(--ow-muted)]">{error}</p>
        </motion.div>
      </div>
    )
  }

  const showTop = !search && selectedCategory === "all" && topOffers.length > 0
  const selectedSteps = selectedOffer?.conversionEvents?.length || 0

  return (
    <div
      className={cn(
        themeClass,
        "relative min-h-screen overflow-x-clip bg-[color:var(--ow-bg)] font-sans text-[color:var(--ow-text)] antialiased [--font-brand-sans:var(--font-zoro-sans)]",
      )}
      style={rootStyle}
    >
      <div aria-hidden="true" className="ow-glow pointer-events-none absolute inset-x-0 top-0 h-[360px]" />
      {/* Top bar: wall name, balance and the two tabs */}
      <header className="sticky top-0 z-30 border-b border-[color:var(--ow-border)] bg-[color:var(--ow-header)] backdrop-blur-md">
        <div className="mx-auto w-full max-w-[720px] px-4 sm:px-6">
          <div className="flex h-[60px] items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
                style={{ background: accent, color: onAccent }}
              >
                <Gift className="h-[18px] w-[18px]" />
              </span>
              <div className="min-w-0">
                <p className="truncate font-[family-name:var(--font-zoro-display)] text-[21px] font-extrabold leading-none">{config?.name || "Rewards"}</p>
                <p className="truncate text-[12px] leading-tight text-[color:var(--ow-muted)]">Complete offers, earn {currency}</p>
              </div>
            </div>
            <div
              className="flex shrink-0 items-center gap-1.5 rounded-full border border-[color:var(--ow-border)] bg-[color:var(--ow-card)] py-1 pl-1 pr-3 shadow-[var(--ow-shadow)]"
              aria-label={`Balance: ${userBalance.toLocaleString("en-US")} ${currency}`}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full" style={{ background: soft, color: ink }}>
                <CurrencyToken className="h-4 w-4" />
              </span>
              <span className="font-[family-name:var(--font-zoro-display)] text-[19px] font-extrabold leading-none tabular-nums">{userBalance.toLocaleString("en-US")}</span>
              <span className="hidden text-[12.5px] text-[color:var(--ow-muted)] min-[360px]:inline">{currency}</span>
            </div>
          </div>

          <div role="tablist" aria-label="Offerwall" className="flex gap-6">
            {(["offers", "rewards"] as const).map((tab) => {
              const active = activeTab === tab
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    haptic(8)
                    setActiveTab(tab)
                  }}
                  className={cn(
                    "relative flex h-11 select-none items-center text-[14px] font-medium transition-colors",
                    active ? "text-[color:var(--ow-text)]" : "text-[color:var(--ow-muted)] hover:text-[color:var(--ow-text)]",
                  )}
                >
                  {tab === "offers" ? "Earn" : "My rewards"}
                  {active && (
                    <motion.span
                      layoutId="ow-tab-underline"
                      className="absolute inset-x-0 -bottom-px h-[2px] rounded-full"
                      style={{ background: accent }}
                      transition={{ type: "spring", stiffness: 520, damping: 40 }}
                    />
                  )}
                </button>
              )
            })}
          </div>
        </div>
        {activeTab === "offers" && (
          <div className="border-t border-[color:var(--ow-border)]">
            <div
              role="radiogroup"
              aria-label="Show offers for"
              className="mx-auto flex w-full max-w-[720px] items-center gap-1.5 overflow-x-auto px-4 py-2 [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden"
            >
              <span className="mr-1 shrink-0 text-[12.5px] text-[color:var(--ow-muted)]">Offers for</span>
              {DEVICE_CHOICES.map((d) => {
                const Icon = d.icon
                const active = device === d.id
                return (
                  <button
                    key={d.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => chooseDevice(d.id)}
                    className={cn(
                      "flex h-8 shrink-0 select-none items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium transition-colors",
                      active ? "" : "text-[color:var(--ow-muted)] hover:bg-[color:var(--ow-soft)] hover:text-[color:var(--ow-text)]",
                    )}
                    style={active ? { background: soft, color: ink, boxShadow: `inset 0 0 0 1px ${tint(accent, 40)}` } : undefined}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {d.short}
                    <span className={cn("tabular-nums", active ? "opacity-70" : "text-[color:var(--ow-faint)]")}>{deviceCounts[d.id] ?? 0}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </header>

      <main className="relative mx-auto w-full max-w-[720px] px-4 pb-16 sm:px-6">
        {activeTab === "rewards" && (
          <div className="pt-5">
            <OfferwallRewardsTracker apiKey={apiKey} userId={userId} currency={currency} accentColor={accent} dark={dark} />
          </div>
        )}

        {activeTab === "offers" && (
          <>
            {pendingPoints > 0 && (
              <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-[color:var(--ow-border)] bg-[color:var(--ow-card)] px-3.5 py-2.5 text-[13px] shadow-[var(--ow-shadow)]">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[color:var(--ow-warn-bg)] text-[color:var(--ow-warn-text)]">
                  <Clock className="h-3.5 w-3.5" />
                </span>
                <p className="min-w-0 flex-1 truncate text-[color:var(--ow-muted)]">
                  <span className="font-semibold text-[color:var(--ow-text)]">
                    {pendingPoints.toLocaleString("en-US")} {currency}
                  </span>{" "}
                  pending confirmation
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("rewards")}
                  className="shrink-0 text-[13px] font-medium hover:underline"
                  style={{ color: ink }}
                >
                  View
                </button>
              </div>
            )}

            {config?.boost &&
              (/christmas/i.test(config.boost.label || "") ? (
                <div className="relative mt-4 overflow-hidden rounded-[14px] bg-[#0F3B2B] text-white">
                  <div aria-hidden className="h-1.5 bg-[repeating-linear-gradient(135deg,#C62833_0_12px,#F4FAF6_12px_24px)]" />
                  <div className="flex items-center gap-3 px-3.5 py-3">
                    <span className="font-[family-name:var(--font-zoro-display)] text-[34px] font-extrabold leading-none text-[#F5C33B]">{config.boost.multiplier}×</span>
                    <div className="min-w-0">
                      <p className="text-[14.5px] font-semibold leading-snug">Christmas boost is on</p>
                      <p className="text-[12.5px] leading-snug text-[#CFE2D6]">
                        Every offer pays {config.boost.multiplier}× {currency} until{" "}
                        {new Date(new Date(config.boost.endsAt).getTime() - 1).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}. Rewards below
                        include it.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className="mt-4 flex items-center gap-3 rounded-xl border px-3.5 py-3"
                  style={{ borderColor: tint(accent, 32), background: tint(accent, dark ? 14 : 7) }}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg" style={{ background: accent, color: onAccent }}>
                    <Zap className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold">
                      {config.boost.label || `${config.boost.multiplier}x ${currency} on every offer`}
                    </p>
                    <p className="truncate text-[12.5px] text-[color:var(--ow-muted)]">
                      Ends {new Date(config.boost.endsAt).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })}. Rewards below include the boost.
                    </p>
                  </div>
                </div>
              ))}

            {/* Search and categories */}
            <div className="relative mt-4">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--ow-faint)]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search offers"
                aria-label="Search offers"
                type="search"
                className="h-11 w-full rounded-xl border border-[color:var(--ow-border)] bg-[color:var(--ow-card)] pl-10 pr-10 text-[14.5px] text-[color:var(--ow-text)] shadow-[var(--ow-shadow)] outline-none transition-[border-color,box-shadow] placeholder:text-[color:var(--ow-faint)] focus:border-[color:var(--ow-accent)] focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--ow-accent)_18%,transparent)] [&::-webkit-search-cancel-button]:hidden"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-[color:var(--ow-faint)] hover:bg-[color:var(--ow-soft)] hover:text-[color:var(--ow-text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] sm:-mx-6 sm:px-6 [&::-webkit-scrollbar]:hidden">
              {categories.map((cat) => {
                const Icon = cat.icon
                const active = selectedCategory === cat.id
                const count = categoryCounts[cat.id] || 0
                if (cat.id !== "all" && count === 0) return null
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      haptic(6)
                      setSelectedCategory(cat.id)
                    }}
                    className={cn(
                      "flex h-9 shrink-0 select-none items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-colors",
                      active
                        ? "border-transparent bg-[color:var(--ow-invert-bg)] text-[color:var(--ow-invert-text)]"
                        : "border-[color:var(--ow-border)] bg-[color:var(--ow-card)] text-[color:var(--ow-muted)] hover:text-[color:var(--ow-text)]",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {cat.name}
                    <span className={cn("tabular-nums", active ? "opacity-60" : "text-[color:var(--ow-faint)]")}>{count}</span>
                  </button>
                )
              })}
            </div>

            {showTop && (
              <section className="mt-6" aria-label={hasFeatured ? "Featured offers" : "Top offers"}>
                <h2 className="font-[family-name:var(--font-zoro-display)] text-[26px] font-extrabold leading-none">{hasFeatured ? "Featured" : "Top offers"}</h2>
                <p className="text-[12.5px] text-[color:var(--ow-muted)]">
                  {hasFeatured ? "Hand-picked offers worth a look" : "The best-earning offers right now"}
                </p>
                <div className="-mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden">
                  {topOffers.map((offer) => {
                    const steps = offer.conversionEvents?.length || 0
                    return (
                      <button
                        key={offer.id}
                        type="button"
                        onClick={() => handleOfferClick(offer)}
                        className="flex w-[252px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-[color:var(--ow-border)] bg-[color:var(--ow-card)] text-left shadow-[var(--ow-shadow)] outline-none transition-[border-color] hover:border-[color:var(--ow-faint)] focus-visible:border-[color:var(--ow-accent)] sm:w-auto"
                      >
                        <div className="relative h-[108px] w-full overflow-hidden bg-[color:var(--ow-soft)]">
                          <OfferArt offer={offer} rounded="" className="absolute inset-0 h-full w-full scale-150 opacity-75 blur-2xl" />
                          <div aria-hidden="true" className="absolute inset-0 bg-black/10" />
                          <div className="absolute inset-0 flex items-center justify-center">
                            <OfferArt
                              offer={offer}
                              rounded="rounded-[18px]"
                              textClass="text-xl"
                              className="h-[68px] w-[68px] shadow-[0_14px_28px_-12px_rgba(0,0,0,0.55)] ring-1 ring-white/25"
                            />
                          </div>
                          {steps > 1 && (
                            <span className="absolute left-2.5 top-2.5 rounded-md bg-black/45 px-1.5 py-0.5 text-[10.5px] font-medium text-white backdrop-blur-sm">
                              {steps} steps
                            </span>
                          )}
                        </div>
                        <div className="flex flex-1 flex-col p-3.5">
                          <p className="truncate text-[14.5px] font-semibold">{offer.name}</p>
                          <p className="flex items-center gap-1.5 truncate text-[12px] text-[color:var(--ow-muted)]">
                            {categoryLabel(offer)}
                            <DeviceIcons devices={offer.devices} />
                          </p>
                          <p className="mt-2 line-clamp-2 min-h-[36px] text-[12.5px] leading-[18px] text-[color:var(--ow-muted)]">
                            {offer.description?.trim() ||
                              (steps > 1
                                ? `Complete ${steps} steps to earn up to ${offer.points.toLocaleString("en-US")} ${currency}.`
                                : `Complete this offer to earn ${offer.points.toLocaleString("en-US")} ${currency}.`)}
                          </p>
                          <div className="mt-3 flex items-center justify-between gap-2">
                            <RewardPill points={offer.points} accent={accent} onAccent={onAccent} />
                            <span className="flex items-center gap-0.5 text-[12.5px] font-medium" style={{ color: ink }}>
                              Details <ChevronRight className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </section>
            )}

            <section className="mt-7" aria-label="All offers">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-[family-name:var(--font-zoro-display)] text-[26px] font-extrabold leading-none">
                  {search ? "Results" : "All offers"}{" "}
                  <span className="font-normal text-[color:var(--ow-faint)]">{filteredOffers.length}</span>
                </h2>
                <div className="relative">
                  <label htmlFor="ow-sort" className="sr-only">
                    Sort offers
                  </label>
                  <select
                    id="ow-sort"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    className="h-8 cursor-pointer appearance-none rounded-lg border border-[color:var(--ow-border)] bg-[color:var(--ow-card)] pl-2.5 pr-7 text-[12.5px] font-medium text-[color:var(--ow-text)] outline-none focus:border-[color:var(--ow-accent)]"
                  >
                    {sortOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[color:var(--ow-faint)]" />
                </div>
              </div>

              {filteredOffers.length === 0 ? (
                <div className="mt-3 flex flex-col items-center rounded-2xl border border-[color:var(--ow-border)] bg-[color:var(--ow-card)] px-6 py-12 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[color:var(--ow-soft)] text-[color:var(--ow-faint)]">
                    <Search className="h-5 w-5" />
                  </span>
                  <p className="mt-4 text-[16px] font-semibold">No offers found</p>
                  <p className="mt-1 max-w-[280px] text-[13.5px] text-[color:var(--ow-muted)]">
                    {offers.length === 0
                      ? "There are no offers for your country right now. Check back soon."
                      : deviceOffers.length === 0
                        ? `No offers work on ${DEVICE_CHOICES.find((d) => d.id === device)?.name ?? "this device"} right now.`
                        : "Try another search or category."}
                  </p>
                  {offers.length > 0 && deviceOffers.length === 0 && (
                    <button
                      type="button"
                      onClick={() => chooseDevice("all")}
                      className="mt-4 h-10 rounded-full px-4 text-[13.5px] font-semibold"
                      style={{ background: accent, color: onAccent }}
                    >
                      Show all {offers.length} offers
                    </button>
                  )}
                </div>
              ) : (
                <ul className="mt-3 space-y-2">
                  {filteredOffers.map((offer) => {
                    const steps = offer.conversionEvents?.length || 0
                    return (
                      <li key={offer.id} className="[content-visibility:auto] [contain-intrinsic-size:auto_72px]">
                        <button
                          type="button"
                          onClick={() => handleOfferClick(offer)}
                          className="z-ticket flex w-full items-stretch rounded-[14px] bg-[color:var(--ow-card)] text-left shadow-[inset_0_0_0_1px_var(--ow-border)] outline-none transition-colors [--z-stub:92px] [--z-notch:7px] hover:bg-[color:var(--ow-soft)] focus-visible:bg-[color:var(--ow-soft)]"
                        >
                          <span className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-3 pr-3">
                            <OfferArt offer={offer} className="h-12 w-12 shrink-0" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[14.5px] font-semibold">{offer.name}</span>
                              <span className="mt-0.5 flex items-center gap-1.5 truncate text-[12.5px] text-[color:var(--ow-muted)]">
                                <span>
                                  {categoryLabel(offer)}
                                  {steps > 1 ? `, ${steps} steps` : ""}
                                </span>
                                <DeviceIcons devices={offer.devices} />
                              </span>
                            </span>
                          </span>
                          <span
                            className="flex w-[92px] shrink-0 flex-col items-center justify-center border-l-2 border-dashed px-1.5 tabular-nums"
                            style={{ background: accent, color: onAccent, borderColor: "var(--ow-bg)" }}
                          >
                            <span className="font-[family-name:var(--font-zoro-display)] text-[22px] font-extrabold leading-none">+{offer.points.toLocaleString("en-US")}</span>
                            <span className="mt-0.5 max-w-full truncate text-[11px] font-semibold opacity-85">{currency}</span>
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>

            <p className="mx-auto mt-8 max-w-[360px] text-center text-[12px] leading-relaxed text-[color:var(--ow-faint)]">
              Rewards are credited once the advertiser confirms you completed the offer.
            </p>
          </>
        )}
      </main>

      {/* Offer details */}
      <AnimatePresence>
        {pickerOpen && !loading && !error && (
          <motion.div
            className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--ow-overlay)] backdrop-blur-[2px] sm:items-center sm:p-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPickerOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="ow-device-title"
              onClick={(e) => e.stopPropagation()}
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ type: "spring", damping: 32, stiffness: 340 }}
              className="w-full max-w-[420px] rounded-t-[20px] border border-b-0 border-[color:var(--ow-border)] bg-[color:var(--ow-sheet)] px-5 pb-[calc(20px+env(safe-area-inset-bottom))] pt-3 shadow-[0_24px_64px_-24px_rgba(0,0,0,0.45)] sm:rounded-[20px] sm:border-b sm:pt-5"
            >
              <div className="flex justify-center pb-2 sm:hidden" aria-hidden="true">
                <span className="h-1 w-9 rounded-full bg-[color:var(--ow-border)]" />
              </div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 id="ow-device-title" className="text-[18px] font-semibold tracking-[-0.01em]">Which device are you using?</h2>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-[color:var(--ow-muted)]">
                    Offers only pay out on the device they were made for, so we&apos;ll show the ones that work on yours.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setPickerOpen(false)}
                  className="-mr-1.5 -mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[color:var(--ow-muted)] transition-colors hover:bg-[color:var(--ow-soft)] hover:text-[color:var(--ow-text)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div role="radiogroup" aria-labelledby="ow-device-title" className="mt-4 space-y-2">
                {DEVICE_CHOICES.map((d) => {
                  const Icon = d.icon
                  const active = pickerChoice === d.id
                  return (
                    <button
                      key={d.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        haptic(6)
                        setPickerChoice(d.id)
                      }}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors",
                        active ? "" : "border-[color:var(--ow-border)] bg-[color:var(--ow-card)] hover:bg-[color:var(--ow-soft)]",
                      )}
                      style={active ? { borderColor: accent, background: tint(accent, dark ? 14 : 6) } : undefined}
                    >
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
                        style={active ? { background: accent, color: onAccent } : { background: soft, color: ink }}
                      >
                        <Icon className="h-[18px] w-[18px]" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="text-[14.5px] font-semibold">{d.name}</span>
                          {d.id === detected && (
                            <span className="rounded-md bg-[color:var(--ow-soft)] px-1.5 py-0.5 text-[11px] font-medium text-[color:var(--ow-muted)]">
                              This device
                            </span>
                          )}
                        </span>
                        <span className="block text-[12.5px] text-[color:var(--ow-muted)]">
                          {(deviceCounts[d.id] ?? 0).toLocaleString("en-US")} {deviceCounts[d.id] === 1 ? "offer" : "offers"}
                        </span>
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-full border", active ? "border-transparent" : "border-[color:var(--ow-border)]")}
                        style={active ? { background: accent, color: onAccent } : undefined}
                      >
                        {active && <Check className="h-3 w-3" strokeWidth={3} />}
                      </span>
                    </button>
                  )
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  chooseDevice(pickerChoice)
                  setPickerOpen(false)
                }}
                className="mt-4 h-12 w-full rounded-xl text-[15px] font-semibold transition-[filter] hover:brightness-105"
                style={{ background: accent, color: onAccent }}
              >
                Show {(deviceCounts[pickerChoice] ?? 0).toLocaleString("en-US")} offers
              </button>
              <p className="mt-2.5 text-center text-[12px] text-[color:var(--ow-faint)]">You can switch any time from the bar at the top.</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedOffer && (
          <motion.div
            className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--ow-overlay)] backdrop-blur-[2px] sm:items-center sm:p-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedOffer(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={selectedOffer.name}
              onClick={(e) => e.stopPropagation()}
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ type: "spring", damping: 32, stiffness: 340 }}
              className="flex max-h-[92dvh] w-full max-w-[460px] flex-col overflow-hidden rounded-t-[20px] border border-b-0 border-[color:var(--ow-border)] bg-[color:var(--ow-sheet)] pb-[env(safe-area-inset-bottom)] shadow-[0_24px_64px_-24px_rgba(0,0,0,0.45)] sm:rounded-[20px] sm:border-b"
            >
              <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
                <span className="h-1 w-9 rounded-full bg-[color:var(--ow-border)]" />
              </div>
              <div className="flex items-start gap-3.5 px-5 pb-4 pt-3 sm:pt-5">
                <OfferArt offer={selectedOffer} rounded="rounded-2xl" textClass="text-xl" className="h-16 w-16 shrink-0" />
                <div className="min-w-0 flex-1 pt-1">
                  <h3 className="text-[18px] font-semibold leading-snug tracking-[-0.01em]">{selectedOffer.name}</h3>
                  <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-[color:var(--ow-muted)]">
                    <span>{categoryLabel(selectedOffer)}</span>
                    {selectedSteps > 1 && <span>· {selectedSteps} steps</span>}
                    <DeviceIcons devices={selectedOffer.devices} />
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setSelectedOffer(null)}
                  className="-mr-1.5 -mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[color:var(--ow-muted)] transition-colors hover:bg-[color:var(--ow-soft)] hover:text-[color:var(--ow-text)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-5">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[color:var(--ow-border)] bg-[color:var(--ow-soft)] px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="text-[12.5px] text-[color:var(--ow-muted)]">{selectedSteps > 1 ? "Earn up to" : "You'll earn"}</p>
                    <p className="mt-0.5 truncate text-[24px] font-semibold leading-tight tracking-[-0.02em] tabular-nums">
                      {selectedOffer.points.toLocaleString("en-US")}{" "}
                      <span className="text-[14px] font-medium tracking-normal text-[color:var(--ow-muted)]">{currency}</span>
                    </p>
                  </div>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full" style={{ background: soft, color: ink }}>
                    <CurrencyToken className="h-6 w-6" />
                  </span>
                </div>

                {selectedSteps > 0 && (
                  <div className="mt-5">
                    <p className="text-[13.5px] font-semibold">How to earn</p>
                    <ol className="mt-3">
                      {selectedOffer.conversionEvents!.map((step, idx) => {
                        const reward = step.points ?? step.userReward
                        const last = idx === selectedSteps - 1
                        return (
                          <li key={step.id || idx} className={cn("relative flex gap-3", !last && "pb-4")}>
                            {!last && (
                              <span aria-hidden="true" className="absolute bottom-0 left-[13.5px] top-8 w-px bg-[color:var(--ow-border)]" />
                            )}
                            <span
                              className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[12.5px] font-semibold tabular-nums"
                              style={{ borderColor: tint(accent, 40), background: soft, color: ink }}
                            >
                              {idx + 1}
                            </span>
                            <div className="min-w-0 flex-1 pt-[3px]">
                              <p className="text-[14px] font-medium leading-snug">{formatStepAction(step.action || step.name, idx)}</p>
                              {step.details && step.details !== step.action && (
                                <p className="mt-0.5 text-[12.5px] leading-relaxed text-[color:var(--ow-muted)]">{step.details}</p>
                              )}
                            </div>
                            {typeof reward === "number" && reward > 0 && (
                              <span className="shrink-0 pt-[3px] text-[13.5px] font-semibold tabular-nums" style={{ color: ink }}>
                                +{reward.toLocaleString("en-US")}
                              </span>
                            )}
                          </li>
                        )
                      })}
                    </ol>
                  </div>
                )}

                {selectedOffer.description && (
                  <div className="mt-5">
                    <p className="text-[13.5px] font-semibold">About this offer</p>
                    <p className="mt-1.5 whitespace-pre-line text-[13.5px] leading-relaxed text-[color:var(--ow-muted)]">{selectedOffer.description}</p>
                  </div>
                )}

                {selectedOffer.countries && selectedOffer.countries.length > 0 && (
                  <div className="mt-5">
                    <p className="flex items-center gap-1.5 text-[13.5px] font-semibold">
                      <Globe className="h-4 w-4 text-[color:var(--ow-faint)]" />
                      Available in
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {selectedOffer.countries.slice(0, 12).map((code) => (
                        <span key={code} className="rounded-md bg-[color:var(--ow-soft)] px-2 py-1 text-[12px] font-medium text-[color:var(--ow-muted)]">
                          {getFlag(code)} {code.toUpperCase()}
                        </span>
                      ))}
                      {selectedOffer.countries.length > 12 && (
                        <span className="rounded-md bg-[color:var(--ow-soft)] px-2 py-1 text-[12px] font-medium text-[color:var(--ow-faint)]">
                          +{selectedOffer.countries.length - 12}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <ul className="mt-5 space-y-2 rounded-xl border border-[color:var(--ow-border)] px-3.5 py-3 text-[12.5px] text-[color:var(--ow-muted)]">
                  <li className="flex items-start gap-2">
                    <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[color:var(--ow-faint)]" />
                    Opens in a new tab.
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[color:var(--ow-faint)]" />
                    Finish every step to get credited.
                  </li>
                  <li className="flex items-start gap-2">
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[color:var(--ow-faint)]" />
                    {currency} are added once the advertiser confirms your completion.
                  </li>
                </ul>
              </div>

              <div className="border-t border-[color:var(--ow-border)] bg-[color:var(--ow-sheet)] px-5 pb-4 pt-3">
                <button
                  type="button"
                  onClick={handleStartOffer}
                  className="ow-reward flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[15.5px] font-semibold transition-[filter] hover:brightness-110 active:brightness-95"
                  style={{ background: accent, color: onAccent }}
                >
                  Start offer
                  <span aria-hidden="true" className="opacity-50">·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <CurrencyToken className="h-4 w-4" />+{selectedOffer.points.toLocaleString("en-US")}
                  </span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function OfferwallSkeleton({ dark }: { dark: boolean }) {
  const shimmer = dark ? "portal-shimmer-dark" : "portal-shimmer"
  return (
    <div
      className={cn(dark ? "ow-dark" : "ow-light", "min-h-screen bg-[color:var(--ow-bg)]")}
      aria-busy="true"
      aria-label="Loading offers"
    >
      <div className="border-b border-[color:var(--ow-border)]">
        <div className="mx-auto max-w-[720px] px-4 sm:px-6">
          <div className="flex h-[60px] items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className={cn(shimmer, "h-9 w-9 rounded-[10px]")} />
              <div className="space-y-1.5">
                <div className={cn(shimmer, "h-3.5 w-28 rounded-full")} />
                <div className={cn(shimmer, "h-3 w-36 rounded-full")} />
              </div>
            </div>
            <div className={cn(shimmer, "h-9 w-24 rounded-full")} />
          </div>
          <div className="flex h-11 items-center gap-6">
            <div className={cn(shimmer, "h-3.5 w-10 rounded-full")} />
            <div className={cn(shimmer, "h-3.5 w-20 rounded-full")} />
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-[720px] px-4 sm:px-6">
        <div className={cn(shimmer, "mt-4 h-11 rounded-xl")} />
        <div className="mt-3 flex gap-2 overflow-hidden">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className={cn(shimmer, "h-9 w-20 shrink-0 rounded-full")} />
          ))}
        </div>
        <div className={cn(shimmer, "mt-6 h-4 w-24 rounded-full")} />
        <div className="mt-3 flex gap-3 overflow-hidden">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className={cn(shimmer, "h-[164px] w-[252px] shrink-0 rounded-2xl")} />
          ))}
        </div>
        <div className={cn(shimmer, "mt-7 h-4 w-28 rounded-full")} />
        <div className="mt-3 space-y-px overflow-hidden rounded-2xl">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className={cn(shimmer, "h-[74px]")} />
          ))}
        </div>
      </div>
    </div>
  )
}
