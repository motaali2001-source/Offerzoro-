import { redirect } from 'next/navigation'
import { getRequestRole, getRequestSession } from '@/lib/session'
import { AppLayout } from '@/components/layout/app-layout'
import { getAdminCounts } from '@/app/actions/admin-console'
import { ensureAdbreakOnly, ensureNumericPublisherIds } from '@/lib/db/ensure-schema'
import { kickOutboundQueue } from '@/lib/postback/outbound'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Independent steps run side by side: the one-time checks (instant after
  // the first request), the session and the admin badge counts.
  const [, session, role, counts] = await Promise.all([
    Promise.all([ensureNumericPublisherIds(), ensureAdbreakOnly()]),
    getRequestSession(),
    getRequestRole(),
    getAdminCounts().catch(() => null),
  ])

  if (!session?.user) {
    redirect('/admin/login')
  }
  // Panel views also send any postbacks that are due for a retry (after the page is sent).
  kickOutboundQueue()

  // Only admins can access dashboard
  if (role !== 'admin') {
    redirect('/publisher')
  }

  return (
    <AppLayout user={session.user} counts={counts}>
      {children}
    </AppLayout>
  )
}
