import { redirect } from "next/navigation"
import localFont from "next/font/local"
import Link from "next/link"
import { getRequestRole, getRequestSession } from "@/lib/session"
import { PublisherNav } from "@/components/publisher/publisher-nav"
import { SignOutButton } from "@/components/publisher/sign-out-button"
import { BrandLockup } from "@/components/home/brand"
import { getPublisherProfile } from "@/app/actions/publisher"
import { ensureAdbreakOnly, ensureNumericPublisherIds } from "@/lib/db/ensure-schema"
import { kickOutboundQueue } from "@/lib/postback/outbound"
import { SupportWidget } from "@/components/publisher/support-widget"
import { ensurePanelIndexes } from "@/lib/db/ensure-indexes"
import { background } from "@/lib/ops/background"
import type { Viewport } from "next"
import "./obsidian.css"

// The panel's typeface (Obsidian look). Loaded here, not in the root layout,
// so only panel pages download it.
const geist = localFont({
  src: "../fonts/Geist-Latin.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-geist",
})

// Near-black browser chrome to match the panel.
export const viewport: Viewport = { themeColor: "#060609", colorScheme: "dark" }

// Dialogs, menus and toasts render outside the panel frame, so the typeface
// is also named on the page root while the panel is open.
const FONT_ROOT = `:root{--font-geist:${geist.style.fontFamily}}`

function PanelFont() {
  return <style dangerouslySetInnerHTML={{ __html: FONT_ROOT }} />
}

export default async function PublisherRootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Independent steps run side by side; the one-time checks are instant
  // after the first request.
  const [, session, role, profile] = await Promise.all([
    Promise.all([ensureNumericPublisherIds(), ensureAdbreakOnly()]),
    getRequestSession(),
    getRequestRole(),
    getPublisherProfile().catch(() => null),
  ])
  if (!session?.user) redirect("/sign-in")
  // Panel views also send any postbacks that are due for a retry (after the page is sent).
  kickOutboundQueue()
  // Adds the lookup indexes the panel relies on, once per server (after the page is sent).
  background(ensurePanelIndexes)

  // Admins should use admin dashboard, not publisher portal
  if (role === "admin") {
    redirect("/dashboard")
  }

  // People who haven't been approved yet get a simple frame without the
  // panel navigation (those pages would only send them back here).
  if (!profile || profile.status !== "active") {
    return (
      <div className={`portal-shell midnight obsidian ${geist.variable} min-h-screen bg-canvas text-ink`}>
        <PanelFont />
        <header className="border-b border-white/[0.06] bg-[#05060A]/70 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
            <Link href="/" aria-label="OfferZoro home">
              <BrandLockup tone="light" />
            </Link>
            <SignOutButton
              showLabel
              className="h-9 rounded-full border border-white/10 bg-white/[0.04] px-4 text-[13.5px] font-medium text-white/70 hover:bg-[#EF4444]/10 hover:text-[#FF8080]"
            />
          </div>
        </header>
        <main className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-5xl items-start justify-center px-4 py-10 sm:items-center sm:py-16">
          {children}
        </main>
        {profile && <SupportWidget />}
      </div>
    )
  }

  // The navigation lives in the layout, so it stays put (no reload or jump)
  // while pages change; only the content area below swaps.
  const name = profile.name || session.user.name || "Publisher"
  return (
    <div className={`portal-shell midnight obsidian ${geist.variable} min-h-screen bg-canvas text-ink lg:pl-[76px]`}>
      <PanelFont />
      <PublisherNav
        name={name}
        email={profile.email || session.user.email}
        publisherId={String(profile.visibleAffId || profile.id)}
        balance={parseFloat(profile.balance?.toString() || "0")}
      />
      <main className="mx-auto w-full max-w-[1480px] px-4 pb-28 pt-5 sm:px-6 sm:pt-6 lg:px-7 lg:pb-16">{children}</main>
      <SupportWidget />
    </div>
  )
}
