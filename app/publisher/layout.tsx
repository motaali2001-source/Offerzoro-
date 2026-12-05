import { redirect } from "next/navigation"
import { getRequestRole, getRequestSession } from '@/lib/session'
import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import { PublisherHeader } from "@/components/publisher/publisher-header"
import { PublisherBottomNav } from "@/components/publisher/publisher-bottom-nav"
import { SignOutButton } from "@/components/publisher/sign-out-button"
import { BrandLockup } from "@/components/home/brand"
import { getPublisherProfile } from "@/app/actions/publisher"
import Link from "next/link"
import { ensureAdbreakOnly, ensureNumericPublisherIds } from '@/lib/db/ensure-schema'
import { MIDNIGHT_VIEWPORT } from "@/lib/midnight"

export const viewport = MIDNIGHT_VIEWPORT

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

  // Admins should use admin dashboard, not publisher portal
  if (role === 'admin') {
    redirect('/dashboard')
  }

  // People who haven't been approved yet get a simple shell without the
  // portal navigation (those pages would only send them back here).
  if (!profile || profile.status !== "active") {
    return (
      <div className="midnight min-h-screen bg-canvas text-ink">
        <header className="border-b border-oz-line bg-oz-surface/80 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
            <Link href="/" aria-label="OfferZoro home">
              <BrandLockup tone="dark" />
            </Link>
            <SignOutButton showLabel className="h-9 rounded-lg border border-oz-line px-3.5 text-[13.5px] font-medium text-oz-body hover:bg-oz-bad-soft hover:text-oz-bad" />
          </div>
        </header>
        <main className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-5xl items-start justify-center px-4 py-10 sm:items-center sm:py-16">
          {children}
        </main>
      </div>
    )
  }

  // The navigation lives in the layout, so it stays put (no reload or jump)
  // while pages change; only the content area below swaps.
  return (
    <div className="portal-shell midnight min-h-screen bg-canvas text-ink">
      <PublisherHeader />
      <div className="lg:pl-[256px]">
        <main className="mx-auto w-full max-w-[1280px] px-4 pb-28 pt-5 sm:px-6 sm:pt-6 lg:px-10 lg:pb-16 lg:pt-8">
          {children}
        </main>
      </div>
      <PublisherBottomNav />
    </div>
  )
}
