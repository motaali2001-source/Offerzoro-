import { cache } from "react"
import type { Viewport } from "next"
import { headers } from "next/headers"
import { getOfferwallByApiKey } from "@/app/actions/offerwall"
import { OfferwallWidget } from "@/components/offerwall/offerwall-widget"

// One lookup per request, shared by the viewport and the page.
const loadWall = cache((apiKey: string) => getOfferwallByApiKey(apiKey).catch(() => null))

const DARK_BG = "#07080D"
const LIGHT_BG = "#F6F7F9"

/** Browser chrome follows the wall's theme, so the status bar matches the page. */
export async function generateViewport({ params }: { params: Promise<{ apiKey: string }> }): Promise<Viewport> {
  const { apiKey } = await params
  const wall = await loadWall(apiKey)
  const dark = wall?.theme === "dark"
  return { themeColor: dark ? DARK_BG : LIGHT_BG, colorScheme: dark ? "dark" : "light" }
}

interface PageProps {
  params: Promise<{ apiKey: string; userId: string }>
  searchParams: Promise<{
    subid?: string
    sub1?: string
    sub2?: string
    sub3?: string
    sub4?: string
    sub5?: string
    country?: string
  }>
}

export default async function OfferwallPage({ params, searchParams }: PageProps) {
  const { apiKey, userId } = await params
  const { subid, sub1, sub2, sub3, sub4, sub5, country } = await searchParams

  // Detect the visitor's country from Vercel's geo IP header so offers are
  // geo-filtered even when no ?country= override is supplied.
  const [hdrs, wall] = await Promise.all([headers(), loadWall(apiKey)])
  const detectedCountry =
    country || hdrs.get("x-vercel-ip-country") || undefined

  // Accept either ?subid= (legacy) or ?sub1= for the primary sub ID.
  return (
    <>
      {/* Page background behind the wall (also shown when a phone over-scrolls). */}
      <style>{`html,body{background-color:${wall?.theme === "dark" ? DARK_BG : LIGHT_BG}}`}</style>
      <OfferwallWidget 
      apiKey={apiKey} 
      userId={userId} 
      subId={sub1 || subid}
      sub2={sub2}
      sub3={sub3}
      sub4={sub4}
      sub5={sub5}
      country={detectedCountry}
      initialTheme={wall?.theme}
      initialAccent={wall?.primaryColor}
    />
    </>
  )
}
