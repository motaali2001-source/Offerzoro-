/**
 * "Continue with Google" switches on once GOOGLE_CLIENT_ID is set in Vercel:
 * the Client ID of an OAuth client of type "Web application" whose authorized
 * JavaScript origin is https://offerzoro.com. The button is Google's own, so
 * no client secret is needed (Google hands the page a signed ID token that the
 * server checks against this Client ID).
 */
export function googleClientId(): string | null {
  const id = (process.env.GOOGLE_CLIENT_ID || '').trim()
  return id || null
}
