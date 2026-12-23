import localFont from "next/font/local"

/**
 * The Obsidian typeface (Geist, Latin subset) for the publisher panel and the
 * admin console. Only the layouts that import this file load the font.
 */
export const geist = localFont({
  src: "../../app/fonts/Geist-Latin.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-geist",
})

const FONT_ROOT = `:root{--font-geist:${geist.style.fontFamily}}`

/**
 * Names the typeface on the page root while an Obsidian screen is open, so
 * dialogs, menus and toasts (which render outside the frame) use it too.
 */
export function ObsidianFont() {
  return <style dangerouslySetInnerHTML={{ __html: FONT_ROOT }} />
}
