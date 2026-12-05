"use client"

import { useState, useEffect, useRef, useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { 
  Search, X, Gift, Star, Zap, TrendingUp, 
  Smartphone, Monitor, Globe, ChevronRight,
  Sparkles, Coins, Clock, ListChecks, Trophy
} from "lucide-react"
import { Coin } from "@/components/fun/coin"
import { cn } from "@/lib/utils"
import { OfferwallRewardsTracker } from "./offerwall-rewards-tracker"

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
  rounded = "rounded-2xl",
  textClass = "text-lg",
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
        className={`flex items-center justify-center font-bold text-white ${rounded} ${textClass} ${className}`}
        style={{ background: `linear-gradient(135deg, hsl(${hue} 70% 52%), hsl(${(hue + 40) % 360} 75% 32%))` }}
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
      className={`object-cover ${rounded} ${className}`}
    />
  )
}

// Readable text color on top of the publisher's accent color.
function textOn(color: string): string {
  const hex = color.trim().replace("#", "")
  const full = hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex
  if (!/^[0-9a-f]{6}$/i.test(full)) return "#ffffff"
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(full.slice(k, k + 2), 16) / 255)
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))
  const luminance = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
  return luminance > 0.45 ? "#1C1442" : "#ffffff"
}

const tint = (color: string, pct: number) => `color-mix(in srgb, ${color} ${pct}%, transparent)`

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

function DeviceIcons({ devices }: { devices: string[] | null }) {
  const list = (devices || []).map((d) => d.toLowerCase())
  const mobile = list.some((d) => d.includes("android") || d.includes("ios") || d.includes("mobile"))
  const desktop = list.some((d) => d.includes("desktop") || d.includes("web"))
  if (!mobile && !desktop) return null
  return (
    <span className="flex items-center gap-1 text-[color:var(--ow-faint)]">
      {mobile && <Smartphone className="h-3 w-3" />}
      {desktop && <Monitor className="h-3 w-3" />}
    </span>
  )
}

/** Gold coin reward, the same on every wall so rewards always read as "coins". */
function RewardPill({ points, size = "md" }: { points: number; size?: "sm" | "md" }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#FFC024] font-extrabold tabular-nums text-[#4A2E00] shadow-[0_3px_0_#D98E00]",
        size === "sm" ? "py-1 pl-1 pr-2.5 text-[12.5px]" : "py-1.5 pl-1.5 pr-3 text-[14px]",
      )}
    >
      <Coin className={size === "sm" ? "h-4 w-4" : "h-5 w-5"} />+{points.toLocaleString("en-US")}
    </span>
  )
}

/** Mix a color with another (for darker "ledges" and lighter tints of the publisher's color). */
const mix = (color: string, other: string, pct: number) => `color-mix(in srgb, ${color} ${pct}%, ${other})`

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

// Sort options for the offer list
const sortOptions = [
  { id: "popular", name: "Popular" },
  { id: "reward", name: "Top reward" },
  { id: "quick", name: "Fewest steps" },
] as const

// Category config with keywords for matching
const categories = [
  { id: "all", name: "All", icon: Sparkles, keywords: [] },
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
  const audioRef = useRef<HTMLAudioElement | null>(null)

  // The publisher's accent color and Light/Dark theme
  const accent = config?.primaryColor || initialAccent || "#6A4CFF"
  const dark = (config?.theme || initialTheme || "light") === "dark"
  const onAccent = textOn(accent)
  const accentLedge = mix(accent, "#000", 68)

  // Custom reward unit name set by the publisher (e.g. Points, Coins, Gems)
  const currency = config?.currencyName || 'Points'
  const currencyLower = currency.toLowerCase()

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

  // Initialize audio on mount
  useEffect(() => {
    // Create audio context for coin sound
    const AudioContext = window.AudioContext || (window as unknown as { webkitAudioContext: typeof window.AudioContext }).webkitAudioContext
    if (AudioContext) {
      audioRef.current = null // Will use Web Audio API instead
    }
  }, [])

  // Play coin sound using Web Audio API
  const playCoinSound = () => {
    try {
      const AudioContext = window.AudioContext || (window as unknown as { webkitAudioContext: typeof window.AudioContext }).webkitAudioContext
      const audioCtx = new AudioContext()
      
      // Create oscillator for "bling" sound
      const oscillator = audioCtx.createOscillator()
      const gainNode = audioCtx.createGain()
      
      oscillator.connect(gainNode)
      gainNode.connect(audioCtx.destination)
      
      oscillator.frequency.setValueAtTime(1200, audioCtx.currentTime)
      oscillator.frequency.exponentialRampToValueAtTime(1800, audioCtx.currentTime + 0.1)
      oscillator.frequency.exponentialRampToValueAtTime(2400, audioCtx.currentTime + 0.2)
      
      gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime)
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3)
      
      oscillator.start(audioCtx.currentTime)
      oscillator.stop(audioCtx.currentTime + 0.3)
    } catch (e) {
      console.log("Audio not available")
    }
  }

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

  // Filter + sort offers
  const filteredOffers = useMemo(() => {
    const list = offers.filter(offer => {
      const matchesSearch = offer.name.toLowerCase().includes(search.toLowerCase())
      
      // Category filter with keyword matching
      let matchesCategory = selectedCategory === "all"
      if (!matchesCategory) {
        const categoryConfig = categories.find(c => c.id === selectedCategory)
        if (categoryConfig && categoryConfig.keywords.length > 0) {
          const offerCategory = (offer.category || '').toLowerCase()
          const offerName = offer.name.toLowerCase()
          matchesCategory = categoryConfig.keywords.some(keyword => 
            offerCategory.includes(keyword) || offerName.includes(keyword)
          )
        }
      }
      
      return matchesSearch && matchesCategory
    })

    const stepCount = (o: Offer) => o.conversionEvents?.length || 1
    return list.sort((a, b) => {
      if (sortBy === "reward") return b.points - a.points
      if (sortBy === "quick") return stepCount(a) - stepCount(b) || b.points - a.points
      // popular: featured first, then highest EPC, then popularity
      return (
        Number(!!b.featured) - Number(!!a.featured) ||
        parseFloat(b.epc || "0") - parseFloat(a.epc || "0") ||
        (b.popularity || 0) - (a.popularity || 0)
      )
    })
  }, [offers, search, selectedCategory, sortBy])

  // Top offers: the ones the admin featured, otherwise highest EPC.
  const hasFeatured = useMemo(() => offers.some((o) => o.featured), [offers])
  const topOffers = useMemo(() => {
    if (hasFeatured) return offers.filter((o) => o.featured).slice(0, 8)
    return [...offers]
      .sort((a, b) => parseFloat(b.epc || '0') - parseFloat(a.epc || '0'))
      .slice(0, 3)
  }, [offers, hasFeatured])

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
    // Pre-opening a blank tab synchronously inside the click handler avoids
    // popup blockers, then we point it at the destination once we have the URL.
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
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-sm rounded-[28px] border-2 border-[color:var(--ow-border)] bg-[color:var(--ow-card)] p-8 text-center shadow-[0_5px_0_var(--ow-ledge)]"
        >
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#FF7A9A,#E11D48)] text-white shadow-[0_4px_0_#9F1239]">
            <X className="h-7 w-7" />
          </div>
          <p className="mb-1 font-display text-[19px] font-semibold">Couldn&apos;t load offers</p>
          <p className="text-[14px] font-semibold text-[color:var(--ow-muted)]">{error}</p>
        </motion.div>
      </div>
    )
  }

  const showTop = !search && selectedCategory === "all" && topOffers.length > 0
  const selectedSteps = selectedOffer?.conversionEvents?.length || 0

  return (
    <div
      className={cn(themeClass, "relative min-h-screen overflow-x-clip bg-[color:var(--ow-bg)] font-sans text-[color:var(--ow-text)] antialiased")}
      style={rootStyle}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[420px]"
        style={{ background: `radial-gradient(70% 60% at 50% 0%, ${tint(accent, dark ? 30 : 16)}, transparent 70%)` }}
      />

      <div className="relative mx-auto w-full max-w-[720px] pb-14">
        <header className="px-4 pt-4 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 truncate text-[13px] font-extrabold text-[color:var(--ow-muted)]">{config?.name || "Rewards"}</p>
            {pendingPoints > 0 && (
              <span className="flex shrink-0 items-center gap-1 rounded-full border-2 border-[color:var(--ow-border)] bg-[color:var(--ow-card)] px-2.5 py-0.5 text-[11.5px] font-extrabold text-[color:var(--ow-muted)]">
                <Clock className="h-3 w-3" />
                {pendingPoints.toLocaleString("en-US")} pending
              </span>
            )}
          </div>

          <div
            className="relative mt-3 overflow-hidden rounded-[26px] p-5"
            style={{
              background: `linear-gradient(135deg, ${mix(accent, "#000", 86)} 0%, ${accent} 50%, ${mix(accent, "#fff", 74)} 100%)`,
              color: onAccent,
              boxShadow: `0 5px 0 ${accentLedge}`,
            }}
          >
            <span aria-hidden="true" className="pointer-events-none absolute -right-8 -top-12 h-40 w-40 rounded-full bg-white/15" />
            <span aria-hidden="true" className="pointer-events-none absolute right-24 top-6 h-3 w-3 rotate-45 rounded-[3px] bg-white/40" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-5 right-10 h-2 w-2 rounded-full bg-white/50" />
            <p className="relative text-[12px] font-extrabold uppercase tracking-[0.08em] opacity-80">Your balance</p>
            <div className="relative mt-1.5 flex items-end justify-between gap-3">
              <p className="flex min-w-0 items-center gap-2.5 font-display text-[40px] font-semibold leading-none tabular-nums">
                <Coin className="h-10 w-10 shrink-0" />
                <span className="truncate">{userBalance.toLocaleString("en-US")}</span>
              </p>
              <span className="mb-1 shrink-0 rounded-full bg-white/20 px-3 py-1 text-[13px] font-extrabold">{currency}</span>
            </div>
          </div>

          {config?.boost && (
            <div className="mt-3 flex items-center gap-3 rounded-[20px] border-2 border-[#FFE29A] bg-[#FFF6D6] px-4 py-3 shadow-[0_3px_0_#FFE29A]">
              <span className="sun-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white shadow-[0_3px_0_#C2510F]">
                <Zap className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[14.5px] font-extrabold text-[#7A4B00]">
                  {config.boost.label || `${config.boost.multiplier}x ${currency}`} {!config.boost.label ? "on every offer" : ""}
                </p>
                <p className="text-[12px] font-semibold text-[#9A6A16]">
                  Ends {new Date(config.boost.endsAt).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })} · rewards below include the boost
                </p>
              </div>
            </div>
          )}

          <div role="tablist" className="mt-4 grid grid-cols-2 gap-1 rounded-2xl border-2 border-[color:var(--ow-border)] bg-[color:var(--ow-card)] p-1">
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
                    "flex select-none items-center justify-center gap-1.5 rounded-xl py-2.5 text-[14.5px] font-extrabold transition-[background-color,color,transform] duration-150 active:translate-y-[1px]",
                    !active && "text-[color:var(--ow-muted)] hover:text-[color:var(--ow-text)]",
                  )}
                  style={active ? { background: accent, color: onAccent, boxShadow: `0 3px 0 ${accentLedge}` } : undefined}
                >
                  {tab === "offers" ? <Coins className="h-4 w-4" /> : <Trophy className="h-4 w-4" />}
                  {tab === "offers" ? "Earn" : "My rewards"}
                </button>
              )
            })}
          </div>
        </header>

        {activeTab === "offers" && (
          <div className="sticky top-0 z-30 bg-[color:var(--ow-bg)] px-4 pb-3 pt-3 sm:px-6">
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--ow-faint)]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search offers"
                aria-label="Search offers"
                className="h-12 w-full rounded-2xl border-2 border-[color:var(--ow-border)] bg-[color:var(--ow-card)] pl-11 pr-10 text-[15px] font-semibold text-[color:var(--ow-text)] outline-none transition-[border-color,box-shadow] placeholder:text-[color:var(--ow-faint)] focus:border-[color:var(--ow-accent)] focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--ow-accent)_20%,transparent)]"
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
            <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 [&::-webkit-scrollbar]:hidden">
              {categories.map((cat) => {
                const Icon = cat.icon
                const active = selectedCategory === cat.id
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      haptic(6)
                      setSelectedCategory(cat.id)
                    }}
                    className={cn(
                      "flex shrink-0 select-none items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-extrabold transition-[transform,background-color] duration-150 active:translate-y-[2px]",
                      !active &&
                        "border-2 border-[color:var(--ow-border)] bg-[color:var(--ow-card)] text-[color:var(--ow-text)] shadow-[0_3px_0_var(--ow-ledge)]",
                    )}
                    style={active ? { background: accent, color: onAccent, boxShadow: `0 3px 0 ${accentLedge}`, border: "2px solid transparent" } : undefined}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {cat.name}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <main className="px-4 sm:px-6">
          {activeTab === "rewards" && (
            <div className="pt-4">
              <OfferwallRewardsTracker apiKey={apiKey} userId={userId} currency={currency} accentColor={accent} />
            </div>
          )}

          {activeTab === "offers" && (
            <>
              {showTop && (
                <section className="pt-2" aria-label="Top offers">
                  <h2 className="flex items-center gap-2 font-display text-[18px] font-semibold">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg sun-gradient text-white shadow-[0_2px_0_#C2510F]">
                      <Trophy className="h-4 w-4" />
                    </span>
                    {hasFeatured ? "Featured" : "Top offers"}
                  </h2>
                  <div className="-mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-3 [scrollbar-width:none] sm:-mx-6 sm:px-6 [&::-webkit-scrollbar]:hidden">
                    {topOffers.map((offer) => {
                      const steps = offer.conversionEvents?.length || 0
                      return (
                        <button
                          key={offer.id}
                          type="button"
                          onClick={() => handleOfferClick(offer)}
                          className="w-[160px] shrink-0 snap-start rounded-[24px] border-2 border-[color:var(--ow-border)] bg-[color:var(--ow-card)] p-2 text-left shadow-[0_4px_0_var(--ow-ledge)] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-[2px]"
                        >
                          <div className="relative aspect-square overflow-hidden rounded-[18px] bg-[color:var(--ow-soft)]">
                            <div aria-hidden="true" className="absolute inset-0" style={{ background: `radial-gradient(80% 80% at 50% 40%, ${tint(accent, 30)}, transparent 75%)` }} />
                            <div className="absolute inset-0 flex items-center justify-center">
                              <OfferArt
                                offer={offer}
                                rounded="rounded-[22%]"
                                textClass="text-2xl"
                                className="h-[64%] w-[64%] shadow-[0_10px_24px_-10px_rgba(28,20,66,0.6)]"
                              />
                            </div>
                            {steps > 1 && (
                              <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-extrabold text-[#1C1442]">
                                {steps} steps
                              </span>
                            )}
                          </div>
                          <p className="mt-2 truncate px-1 text-[14px] font-extrabold">{offer.name}</p>
                          <p className="truncate px-1 text-[11.5px] font-semibold text-[color:var(--ow-muted)]">{categoryLabel(offer)}</p>
                          <div className="mt-2 px-0.5">
                            <RewardPill points={offer.points} size="sm" />
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </section>
              )}

              <section className="pt-3" aria-label="All offers">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-[18px] font-semibold">
                    {search ? "Results" : "All offers"} <span className="text-[color:var(--ow-faint)]">· {filteredOffers.length}</span>
                  </h2>
                  <div className="flex rounded-xl border-2 border-[color:var(--ow-border)] bg-[color:var(--ow-card)] p-0.5">
                    {sortOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSortBy(opt.id)}
                        className={cn(
                          "rounded-lg px-2.5 py-1 text-[11.5px] font-extrabold transition",
                          sortBy === opt.id
                            ? "bg-[color:var(--ow-invert-bg)] text-[color:var(--ow-invert-text)]"
                            : "text-[color:var(--ow-muted)] hover:text-[color:var(--ow-text)]",
                        )}
                      >
                        {opt.name}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredOffers.length === 0 ? (
                  <div className="mt-6 flex flex-col items-center rounded-[26px] border-2 border-dashed border-[color:var(--ow-border)] px-6 py-12 text-center">
                    <span
                      className="flex h-16 w-16 items-center justify-center rounded-[22px]"
                      style={{ background: accent, color: onAccent, boxShadow: `0 4px 0 ${accentLedge}` }}
                    >
                      <Search className="h-7 w-7" />
                    </span>
                    <p className="mt-4 font-display text-[19px] font-semibold">No offers found</p>
                    <p className="mt-1 max-w-[280px] text-[13.5px] font-semibold text-[color:var(--ow-muted)]">
                      {offers.length === 0
                        ? "There are no offers for your country right now. Check back soon."
                        : "Try another search or category."}
                    </p>
                  </div>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {filteredOffers.map((offer) => {
                      const steps = offer.conversionEvents?.length || 0
                      return (
                        <li key={offer.id} className="[content-visibility:auto] [contain-intrinsic-size:auto_84px]">
                          <button
                            type="button"
                            onClick={() => handleOfferClick(offer)}
                            className="flex w-full items-center gap-3 rounded-[22px] border-2 border-[color:var(--ow-border)] bg-[color:var(--ow-card)] p-2.5 text-left shadow-[0_3px_0_var(--ow-ledge)] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-[2px]"
                          >
                            <OfferArt offer={offer} className="h-14 w-14 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[15px] font-extrabold">{offer.name}</p>
                              <p className="mt-1 flex items-center gap-1.5 truncate text-[12px] font-semibold text-[color:var(--ow-muted)]">
                                <span className="rounded-full bg-[color:var(--ow-soft)] px-2 py-0.5 font-extrabold">{categoryLabel(offer)}</span>
                                {steps > 1 && <span>{steps} steps</span>}
                                <DeviceIcons devices={offer.devices} />
                              </p>
                            </div>
                            <RewardPill points={offer.points} />
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>

              <p className="mt-10 text-center text-[11.5px] font-semibold leading-relaxed text-[color:var(--ow-faint)]">
                Rewards are credited once the advertiser confirms you completed the offer.
              </p>
            </>
          )}
        </main>
      </div>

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
              initial={{ y: 48, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 48, opacity: 0 }}
              transition={{ type: "spring", damping: 30, stiffness: 320 }}
              className="flex max-h-[92dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-[30px] border-2 border-b-0 border-[color:var(--ow-border)] bg-[color:var(--ow-sheet)] pb-[env(safe-area-inset-bottom)] sm:rounded-[30px] sm:border-b-2"
            >
              <div className="relative h-40 shrink-0 overflow-hidden">
                <OfferArt offer={selectedOffer} rounded="" className="absolute inset-0 h-full w-full scale-125 opacity-60 blur-2xl" />
                <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent,var(--ow-sheet))]" />
                <div className="absolute left-1/2 top-2.5 h-1.5 w-10 -translate-x-1/2 rounded-full bg-black/20 sm:hidden" />
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setSelectedOffer(null)}
                  className="absolute right-3 top-3 rounded-full bg-black/45 p-2 text-white transition hover:bg-black/60"
                >
                  <X className="h-4 w-4" />
                </button>
                <OfferArt
                  offer={selectedOffer}
                  rounded="rounded-[22px]"
                  textClass="text-2xl"
                  className="absolute bottom-0 left-5 h-20 w-20 border-4 border-[color:var(--ow-sheet)] shadow-[0_12px_30px_-12px_rgba(28,20,66,0.7)]"
                />
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-5">
                <h3 className="mt-3 font-display text-[24px] font-semibold leading-tight">{selectedOffer.name}</h3>
                <p className="mt-1.5 flex items-center gap-1.5 text-[13px] font-semibold text-[color:var(--ow-muted)]">
                  <span className="rounded-full bg-[color:var(--ow-soft)] px-2 py-0.5 font-extrabold">{categoryLabel(selectedOffer)}</span>
                  {selectedSteps > 1 && <span>{selectedSteps} steps</span>}
                  <DeviceIcons devices={selectedOffer.devices} />
                </p>

                <div className="mt-4 flex items-center justify-between gap-3 rounded-[22px] border-2 border-[#FFE29A] bg-[#FFF6D6] px-4 py-3.5 text-[#4A2E00] shadow-[0_4px_0_#FFE29A]">
                  <div className="min-w-0">
                    <p className="text-[12px] font-extrabold uppercase tracking-[0.06em] text-[#9A6A16]">{selectedSteps > 1 ? "Earn up to" : "You earn"}</p>
                    <p className="truncate font-display text-[28px] font-semibold leading-tight tabular-nums">
                      +{selectedOffer.points.toLocaleString("en-US")} <span className="text-[15px] font-bold text-[#9A6A16]">{currency}</span>
                    </p>
                  </div>
                  <Coin spin className="h-12 w-12 shrink-0" />
                </div>

                {selectedSteps > 0 && (
                  <div className="mt-5">
                    <p className="flex items-center gap-2 text-[14px] font-extrabold">
                      <ListChecks className="h-4 w-4" style={{ color: accent }} />
                      Your quest
                    </p>
                    <ol className="relative mt-3 space-y-2">
                      {selectedSteps > 1 && (
                        <span aria-hidden="true" className="absolute bottom-6 left-[29px] top-6 border-l-[3px] border-dashed border-[color:var(--ow-border)]" />
                      )}
                      {selectedOffer.conversionEvents!.map((step, idx) => {
                        const reward = step.points ?? step.userReward
                        return (
                          <li
                            key={step.id || idx}
                            className="relative flex items-center gap-3 rounded-2xl border-2 border-[color:var(--ow-border)] bg-[color:var(--ow-card)] px-3 py-2.5"
                          >
                            <span
                              className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-[14px] font-semibold"
                              style={{ background: accent, color: onAccent, boxShadow: `0 2px 0 ${accentLedge}` }}
                            >
                              {idx + 1}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[14px] font-extrabold">{formatStepAction(step.action || step.name, idx)}</span>
                              {step.details && step.details !== step.action && (
                                <span className="mt-0.5 block text-[12px] font-semibold leading-relaxed text-[color:var(--ow-muted)]">{step.details}</span>
                              )}
                            </span>
                            {typeof reward === "number" && reward > 0 && <RewardPill points={reward} size="sm" />}
                          </li>
                        )
                      })}
                    </ol>
                  </div>
                )}

                {selectedOffer.description && (
                  <div className="mt-5">
                    <p className="text-[14px] font-extrabold">About this offer</p>
                    <p className="mt-1.5 whitespace-pre-line text-[14px] font-semibold leading-relaxed text-[color:var(--ow-muted)]">{selectedOffer.description}</p>
                  </div>
                )}

                {selectedOffer.countries && selectedOffer.countries.length > 0 && (
                  <div className="mt-5">
                    <p className="flex items-center gap-2 text-[14px] font-extrabold">
                      <Globe className="h-4 w-4 text-[color:var(--ow-faint)]" />
                      Available in
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {selectedOffer.countries.slice(0, 12).map((code) => (
                        <span key={code} className="rounded-full bg-[color:var(--ow-soft)] px-2.5 py-1 text-[12px] font-bold text-[color:var(--ow-muted)]">
                          {getFlag(code)} {code.toUpperCase()}
                        </span>
                      ))}
                      {selectedOffer.countries.length > 12 && (
                        <span className="rounded-full bg-[color:var(--ow-soft)] px-2.5 py-1 text-[12px] font-bold text-[color:var(--ow-faint)]">
                          +{selectedOffer.countries.length - 12}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="border-t-2 border-[color:var(--ow-border)] bg-[color:var(--ow-sheet)] p-4">
                <button
                  type="button"
                  onClick={handleStartOffer}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-[17px] font-extrabold transition-[transform,filter] hover:brightness-105 active:translate-y-[3px]"
                  style={{ background: accent, color: onAccent, boxShadow: `0 5px 0 ${accentLedge}` }}
                >
                  <Zap className="h-5 w-5" />
                  Start offer
                  <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-[#FFC024] py-0.5 pl-0.5 pr-2.5 text-[14px] text-[#4A2E00] shadow-[0_2px_0_#D98E00]">
                    <Coin className="h-5 w-5" />+{selectedOffer.points.toLocaleString("en-US")}
                  </span>
                </button>
                <p className="mt-2.5 text-center text-[11.5px] font-semibold text-[color:var(--ow-faint)]">Opens in a new tab. Finish every step to get credited.</p>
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
      className={cn(dark ? "ow-dark" : "ow-light", "min-h-screen bg-[color:var(--ow-bg)] px-4 pt-4 sm:px-6")}
      aria-busy="true"
      aria-label="Loading offers"
    >
      <div className="mx-auto max-w-[720px]">
        <div className={cn(shimmer, "h-3.5 w-28 rounded-full")} />
        <div className={cn(shimmer, "mt-3 h-[118px] rounded-[26px]")} />
        <div className={cn(shimmer, "mt-4 h-[50px] rounded-2xl")} />
        <div className={cn(shimmer, "mt-3 h-12 rounded-2xl")} />
        <div className="mt-3 flex gap-2 overflow-hidden">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className={cn(shimmer, "h-9 w-20 shrink-0 rounded-full")} />
          ))}
        </div>
        <div className="mt-5 flex gap-3 overflow-hidden">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className={cn(shimmer, "h-[236px] w-[160px] shrink-0 rounded-[24px]")} />
          ))}
        </div>
        <div className="mt-5 space-y-2.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className={cn(shimmer, "h-[80px] rounded-[22px]")} />
          ))}
        </div>
      </div>
    </div>
  )
}
