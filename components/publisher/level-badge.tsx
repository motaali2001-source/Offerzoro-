import { Crown, Gem, Medal, Sparkles, Star, Trophy } from "lucide-react"
import { cn } from "@/lib/utils"

/** Colours by position on the ladder (Starter, Bronze, Silver, Gold, Platinum, then more). */
export const LEVEL_THEMES = [
  { from: "#A9B1C4", to: "#5B6378", glow: "rgba(169,177,196,0.35)", text: "#D9DEE8", icon: Star },
  { from: "#F1B37E", to: "#9A5B2E", glow: "rgba(241,179,126,0.4)", text: "#FFD2AE", icon: Medal },
  { from: "#EEF2F8", to: "#8792A8", glow: "rgba(222,229,240,0.4)", text: "#EEF2F8", icon: Medal },
  { from: "#FFE08A", to: "#C98A00", glow: "rgba(255,214,107,0.45)", text: "#FFE08A", icon: Trophy },
  { from: "#C9F3FF", to: "#D9C29A", glow: "rgba(140,112,255,0.5)", text: "#F3E6C8", icon: Crown },
  { from: "#B6FFE4", to: "#0EA5A0", glow: "rgba(61,220,151,0.45)", text: "#B6FFE4", icon: Gem },
  { from: "#FFC2E2", to: "#D6336C", glow: "rgba(255,128,180,0.45)", text: "#FFC2E2", icon: Sparkles },
  { from: "#FFFFFF", to: "#D9C29A", glow: "rgba(255,255,255,0.4)", text: "#FFFFFF", icon: Gem },
]

export const levelTheme = (index: number) => LEVEL_THEMES[Math.max(0, Math.min(LEVEL_THEMES.length - 1, index))]

export function LevelBadge({ index, size = 56, dim = false, className }: { index: number; size?: number; dim?: boolean; className?: string }) {
  const t = levelTheme(index)
  const Icon = t.icon
  return (
    <span
      aria-hidden="true"
      className={cn("relative inline-flex shrink-0 items-center justify-center rounded-full", dim && "opacity-40 grayscale", className)}
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 30% 25%, ${t.from}, ${t.to} 72%)`,
        boxShadow: dim ? undefined : `0 10px 30px -10px ${t.glow}, inset 0 2px 0 rgba(255,255,255,0.45), inset 0 -3px 6px rgba(0,0,0,0.25)`,
      }}
    >
      <span className="absolute inset-[12%] rounded-full border border-oz-ink/35" />
      <Icon className="relative text-[#0E0E11]/75" style={{ width: size * 0.42, height: size * 0.42 }} strokeWidth={2.2} />
    </span>
  )
}
