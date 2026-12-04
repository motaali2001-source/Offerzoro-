import { timingSafeEqual } from 'node:crypto'

/**
 * Admin invite codes. There is deliberately NO default: the old fallback
 * codes ("ADMIN2024", shown on the admin login page, and "ADMIN2024SECRET")
 * let anyone who signed up as a publisher make themselves an admin.
 * Set ADMIN_INVITE_CODE in Vercel only while you are adding a new admin.
 */
export function adminInvitesEnabled(): boolean {
  return (process.env.ADMIN_INVITE_CODE ?? '').trim().length >= 12
}

export function isValidAdminInviteCode(candidate: unknown): boolean {
  const expected = (process.env.ADMIN_INVITE_CODE ?? '').trim()
  if (expected.length < 12 || typeof candidate !== 'string') return false
  const a = Buffer.from(candidate.trim())
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}
