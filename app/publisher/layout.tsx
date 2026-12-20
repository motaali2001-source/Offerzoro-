import type { Viewport } from "next"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import Link from "next/link"
import { getRequestRole, getRequestSession } from "@/lib/session"
import { PublisherNav } from "@/components/publisher/publisher-nav"
import { SignOutButton } from "@/components/publisher/sign-out-button"
import { BrandLockup } from "@/components/home/brand"
import { getPublisherProfile } from "@/app/actions/publisher"
import { ensureAdbreakOnly, ensureNumericPublisherIds } from "@/lib/db/ensure-schema"
import { PzShell, ThemeToggle } from "@/components/publisher/pz-theme"
import { PZ_BAR_COLOR, PZ_THEME_COOKIE, type PzTheme } from "@/lib/panel/theme"
import { kickOutboundQueue } from "@/lib/postback/outbound"
import { SupportWidget } from "@/components/publisher/support-chat"

async function readTheme(): Promise<PzTheme> {
  const jar = await cookies()
  return jar.get(PZ_THEME_COOKIE)?.value === "light" ? "light" : "dark"
}

/** Browser chrome matches the publisher's theme: black bar in dark, light bar in light. */
export async function generateViewport(): Promise<Viewport> {
  const theme = await readTheme()
  return { themeColor: PZ_BAR_COLOR[theme], colorScheme: theme }
}

export default async function PublisherRootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Independent steps run side by side; the one-time checks are instant
  // after the first request.
  const [, session, role, profile, theme] = await Promise.all([
    Promise.all([ensureNumericPublisherIds(), ensureAdbreakOnly()]),
    getRequestSession(),
    getRequestRole(),
    getPublisherProfile().catch(() => null),
    readTheme(),
  ])
  if (!session?.user) redirect("/sign-in")
  // Panel views also send any postbacks that are due for a retry (after the page is sent).
  kickOutboundQueue()

  // Admins should use admin dashboard, not publisher portal
  if (role === "admin") {
    redirect("/dashboard")
  }

  // People who haven't been approved yet get a simple frame without the
  // panel navigation (those pages would only send them back here).
  if (!profile || profile.status !== "active") {
    return (
      <PzShell theme={theme} className="portal-shell midnight pz min-h-screen bg-canvas text-ink">
        <header className="sticky top-0 z-50 border-b border-oz-ink/[0.06] bg-oz-canvas/75 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 px-4 sm:px-6">
            <Link href="/" aria-label="OfferZoro home" className="mr-auto">
              <BrandLockup tone={theme === "light" ? "dark" : "light"} />
            </Link>
            <ThemeToggle />
            <SignOutButton
              showLabel
              className="h-9 rounded-full border border-oz-ink/10 bg-oz-ink/[0.04] px-4 text-[14.5px] font-medium text-oz-body hover:bg-oz-bad/10 hover:text-oz-bad"
            />
          </div>
        </header>
        <main className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-5xl items-start justify-center px-4 py-10 sm:items-center sm:py-16">
          {children}
        </main>
        {profile && <SupportWidget />}
      </PzShell>
    )
  }

  // The navigation lives in the layout, so it stays put (no reload or jump)
  // while pages change; only the content area below swaps.
  const name = profile.name || session.user.name || "Publisher"
  return (
    <PzShell theme={theme} className="portal-shell midnight pz min-h-screen bg-canvas text-ink">
      <PublisherNav
        name={name}
        email={profile.email || session.user.email}
        publisherId={String(profile.visibleAffId || profile.id)}
        balance={parseFloat(profile.balance?.toString() || "0")}
      />
      <main className="mx-auto w-full max-w-[1180px] px-4 pb-36 pt-6 sm:px-6 sm:pt-8 lg:pb-20">{children}</main>
      <SupportWidget />
    </PzShell>
  )
}
