"use server"

import { requirePermission } from "@/lib/ops/access"
import { getRequestRole, getRequestSession } from "@/lib/session"
import { checkEmailConnection, senderAddress, sendTestEmail } from "@/lib/email"
import { emailDeliveryConfigured } from "@/lib/email-config"
import { googleClientId } from "@/lib/google-config"

// Admin Settings → "Sign-in and email": what's switched on, plus a way to
// prove sending works. Never returns passwords or secrets.

async function requireAdmin() {
  if ((await getRequestRole()) !== "admin") throw new Error("Unauthorized")
}

export interface SignInSetup {
  email: { on: boolean; from: string; host: string | null; port: number; missing: string[] }
  google: { on: boolean; clientIdEnd: string | null; origin: string }
}

export async function getSignInSetup(): Promise<SignInSetup> {
  await requireAdmin()
  const missing = ["SMTP_HOST", "SMTP_USER", "SMTP_PASS"].filter((key) => !process.env[key])
  const clientId = googleClientId()
  return {
    email: {
      on: emailDeliveryConfigured(),
      from: senderAddress(),
      host: process.env.SMTP_HOST || null,
      port: parseInt(process.env.SMTP_PORT || "465", 10) || 465,
      missing,
    },
    google: {
      on: Boolean(clientId),
      // Enough to recognise which client is in use, not the whole ID.
      clientIdEnd: clientId ? `…${clientId.replace(/\.apps\.googleusercontent\.com$/, "").slice(-6)}` : null,
      origin: "https://offerzoro.com",
    },
  }
}

/** Logs in to the mail server without sending anything. */
export async function checkEmailServer(): Promise<{ ok: boolean; error?: string }> {
  await requirePermission("settings.manage")
  await requireAdmin()
  const result = await checkEmailConnection()
  return { ok: result.success, error: result.error }
}

/** Sends a short test email to the signed-in admin. */
export async function sendMeATestEmail(): Promise<{ ok: boolean; to?: string; error?: string; ms?: number }> {
  await requirePermission("settings.manage")
  await requireAdmin()
  const session = await getRequestSession()
  const to = session?.user?.email
  if (!to) return { ok: false, error: "No email on your account." }
  const result = await sendTestEmail(to)
  return result.success ? { ok: true, to, ms: result.ms } : { ok: false, to, error: result.error, ms: result.ms }
}
