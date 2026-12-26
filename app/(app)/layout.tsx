import { redirect } from 'next/navigation'
import { getRequestRole, getRequestSession } from '@/lib/session'
import { AppLayout } from '@/components/layout/app-layout'
import { getAdminCounts } from '@/app/actions/admin-console'
import { ensureAdbreakOnly, ensureNumericPublisherIds } from '@/lib/db/ensure-schema'
import { kickOutboundQueue } from '@/lib/postback/outbound'
import { ensurePanelIndexes } from '@/lib/db/ensure-indexes'
import { background } from '@/lib/ops/background'
import { areaForPath, canArea, getAdminIdentity } from '@/lib/ops/access'
import { headers } from 'next/headers'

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
  // Adds the lookup indexes the reports and badge counts rely on, once per server (after the page is sent).
  background(ensurePanelIndexes)

  const me = await getAdminIdentity()
  if (!me) redirect('/admin/login')
  // Full page loads: check the role before anything streams (section layouts
  // repeat this for in-app navigation).
  const path = (await headers()).get('x-oz-path') || ''
  const area = path ? areaForPath(path) : 'overview'
  if (!canArea(me.team, area)) redirect(`/dashboard?denied=${area}`)

  return (
    <AppLayout user={session.user} counts={counts} me={{ team: me.team, available: me.available }} features={{ support: true, announcements: true }}>
      {children}
    </AppLayout>
  )
}
