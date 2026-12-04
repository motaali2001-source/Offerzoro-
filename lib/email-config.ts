/**
 * Whether the app can send email (verification codes, login codes, password
 * resets). It can once SMTP_HOST, SMTP_USER and SMTP_PASS are set in Vercel.
 *
 * Without email, accounts are created and signed in with email + password
 * only. Add the SMTP variables and redeploy to switch on email verification
 * and emailed login codes automatically.
 */
export function emailDeliveryConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS)
}
