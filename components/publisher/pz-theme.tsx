"use client"

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react"
import { flushSync } from "react-dom"
import { Moon, Sun } from "lucide-react"
import { cn } from "@/lib/utils"
import { PZ_BAR_COLOR, PZ_THEME_COOKIE, type PzTheme } from "@/lib/panel/theme"

/*
 * The publisher panel's light and dark themes. The choice is kept in a cookie
 * so the server draws the right theme on the first paint (no flash), and the
 * shell owns it, so switching recolours the panel, its menus and dialogs.
 */


type ThemeApi = { theme: PzTheme; setTheme: (next: PzTheme, from?: { x: number; y: number }) => void }
const ThemeContext = createContext<ThemeApi>({ theme: "dark", setTheme: () => {} })

type TransitionDoc = Document & { startViewTransition?: (update: () => void) => { finished: Promise<void> } }

export function PzShell({ theme: initial, className, children }: { theme: PzTheme; className?: string; children: ReactNode }) {
  const [theme, setThemeState] = useState<PzTheme>(initial)

  const setTheme = useCallback(
    (next: PzTheme, from?: { x: number; y: number }) => {
      if (next === theme) return
      document.cookie = `${PZ_THEME_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", PZ_BAR_COLOR[next])
      const apply = () => flushSync(() => setThemeState(next))
      const doc = document as TransitionDoc
      if (!doc.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        apply()
        return
      }
      // The new theme opens as a circle from wherever the switch was pressed.
      const x = from?.x ?? window.innerWidth - 48
      const y = from?.y ?? 32
      const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
      const root = document.documentElement
      root.style.setProperty("--pz-vt-x", `${x}px`)
      root.style.setProperty("--pz-vt-y", `${y}px`)
      root.style.setProperty("--pz-vt-r", `${r}px`)
      root.classList.add("pz-vt")
      doc.startViewTransition(apply).finished.finally(() => root.classList.remove("pz-vt"))
    },
    [theme],
  )

  const api = useMemo(() => ({ theme, setTheme }), [theme, setTheme])
  return (
    <ThemeContext.Provider value={api}>
      <div className={cn(className, theme === "light" && "pz-light")} data-theme={theme}>
        {children}
      </div>
    </ThemeContext.Provider>
  )
}

export function usePzTheme() {
  return useContext(ThemeContext)
}

/** Round sun/moon switch for the top bar. */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = usePzTheme()
  const light = theme === "light"
  const label = light ? "Switch to dark theme" : "Switch to light theme"
  return (
    <button
      type="button"
      onClick={(e) => setTheme(light ? "dark" : "light", { x: e.clientX, y: e.clientY })}
      aria-label={label}
      title={label}
      className={cn(
        "pz-press relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-oz-ink/[0.09] bg-oz-ink/[0.04] text-oz-muted hover:border-oz-ink/[0.16] hover:text-oz-ink",
        className,
      )}
    >
      <Sun
        aria-hidden="true"
        className={cn(
          "absolute h-[17px] w-[17px] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
          light ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0",
        )}
      />
      <Moon
        aria-hidden="true"
        className={cn(
          "absolute h-[17px] w-[17px] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
          light ? "rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100",
        )}
      />
    </button>
  )
}

/** Two cards to pick the look, for Profile. */
export function ThemePicker() {
  const { theme, setTheme } = usePzTheme()
  const options: { id: PzTheme; name: string; note: string }[] = [
    { id: "dark", name: "Dark", note: "Black with champagne" },
    { id: "light", name: "Light", note: "White with bronze" },
  ]
  return (
    <div role="radiogroup" aria-label="Theme" className="grid grid-cols-2 gap-3">
      {options.map((o) => {
        const on = theme === o.id
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={(e) => setTheme(o.id, { x: e.clientX, y: e.clientY })}
            className={cn(
              "pz-press group rounded-2xl border p-2.5 text-left",
              on ? "border-pz-text/60 bg-oz-ink/[0.04] shadow-[0_0_0_3px_color-mix(in_srgb,var(--pz)_22%,transparent)]" : "border-oz-ink/10 hover:border-oz-ink/20",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "relative block h-[74px] overflow-hidden rounded-xl border",
                o.id === "dark" ? "border-white/10 bg-[#0B0B0D]" : "border-black/[0.08] bg-[#F1F1ED]",
              )}
            >
              <span className={cn("absolute left-3 top-3 h-2 w-12 rounded-full", o.id === "dark" ? "bg-white/70" : "bg-[#16140F]/80")} />
              <span className={cn("absolute left-3 top-7 h-1.5 w-20 rounded-full", o.id === "dark" ? "bg-white/20" : "bg-[#16140F]/20")} />
              <span
                className={cn(
                  "absolute bottom-3 left-3 right-3 h-6 rounded-lg",
                  o.id === "dark" ? "bg-[linear-gradient(155deg,#26262C,#0D0D10)] ring-1 ring-white/10" : "bg-white shadow-[0_6px_14px_-8px_rgba(22,20,15,0.35)] ring-1 ring-black/[0.06]",
                )}
              />
              <span className={cn("absolute bottom-[19px] right-5 h-2 w-2 rounded-full", o.id === "dark" ? "bg-[#D9C29A]" : "bg-[#85653A]")} />
            </span>
            <span className="mt-2.5 flex items-center justify-between gap-2 px-1">
              <span>
                <span className="block text-[15px] font-semibold text-oz-ink">{o.name}</span>
                <span className="block text-[13px] text-oz-muted">{o.note}</span>
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                  on ? "border-transparent bg-[var(--pz-cta)]" : "border-oz-ink/25",
                )}
              >
                {on && <span className="pz-pop h-2 w-2 rounded-full bg-[var(--pz-on-cta)]" />}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
