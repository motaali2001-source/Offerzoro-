import { pool } from '@/lib/db'

/**
 * The first admin. Put your email in ADMIN_EMAILS (comma-separated) in Vercel
 * and sign up with it: that account starts as an admin, but only while the
 * platform has no admin yet. After that, more admins are added with an invite
 * code (ADMIN_INVITE_CODE) on /admin/login, never by email alone.
 */
export function listedAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? '')
    .split(/[\s,;]+/)
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
}

export async function shouldStartAsAdmin(email: string | null | undefined): Promise<boolean> {
  if (!email) return false
  if (!listedAdminEmails().includes(email.trim().toLowerCase())) return false
  const result = await pool.query(`SELECT EXISTS (SELECT 1 FROM "user" WHERE role = 'admin') AS has_admin`)
  return !result.rows[0]?.has_admin
}
