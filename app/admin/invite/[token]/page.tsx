import { AuthShell } from "@/components/auth/auth-shell"
import { InviteAccept } from "@/components/auth/invite-accept"
import { getInvite } from "@/app/actions/invite-accept"
import { MIDNIGHT_VIEWPORT } from "@/lib/midnight"

export const viewport = MIDNIGHT_VIEWPORT
export const dynamic = "force-dynamic"

export default async function AdminInvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const invite = await getInvite(token)
  return (
    <AuthShell variant="admin">
      <InviteAccept token={token} invite={invite} />
    </AuthShell>
  )
}
