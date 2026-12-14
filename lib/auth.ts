import { betterAuth } from 'better-auth'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import { emailOTP, admin } from 'better-auth/plugins'
import { pool } from '@/lib/db'
import { sendBrandedEmail, sendOtpEmail } from '@/lib/email'
import { emailDeliveryConfigured } from '@/lib/email-config'
import { googleClientId } from '@/lib/google-config'
import { shouldStartAsAdmin } from '@/lib/admin-bootstrap'
import { isValidAdminInviteCode } from '@/lib/admin-invite'
import { isPendingTeamInvite } from '@/lib/ops/invites'

// With SMTP set up, new accounts verify their email and every publisher
// sign-in needs an emailed code. Without it, email + password is enough (see
// lib/email-config.ts). Google sign-in is on once GOOGLE_CLIENT_ID is set.
const EMAIL_CODES = emailDeliveryConfigured()
const GOOGLE_CLIENT_ID = googleClientId()

export const auth = betterAuth({
  database: pool,
  baseURL:
    process.env.BETTER_AUTH_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : process.env.V0_RUNTIME_URL ?? 'https://offerzoro.com'),
  emailAndPassword: {
    enabled: true,
    autoSignIn: !EMAIL_CODES,
    requireEmailVerification: EMAIL_CODES,
  },
  // Entering the emailed code signs a new account straight in.
  emailVerification: {
    autoSignInAfterVerification: true,
  },
  ...(GOOGLE_CLIENT_ID
    ? {
        socialProviders: {
          google: {
            clientId: GOOGLE_CLIENT_ID,
            // Only needed for the redirect flow; the Google button sends an ID token.
            clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
            prompt: 'select_account' as const,
          },
        },
      }
    : {}),
  account: {
    // Google proves the person owns the address, so "Continue with Google"
    // opens the existing account with that email instead of making a second one.
    accountLinking: { enabled: true, trustedProviders: ['google'] },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      // With email codes on, a publisher signs in with password + emailed code
      // (the sign-in page) or with Google. The bare password endpoint stays
      // open for admins only, so a leaked password alone can't open an account.
      if (!EMAIL_CODES || ctx.path !== '/sign-in/email') return
      const email = typeof ctx.body?.email === 'string' ? ctx.body.email.trim().toLowerCase() : ''
      if (!email) return
      const found = await ctx.context.internalAdapter.findUserByEmail(email)
      // A publisher becoming an admin brings the invite code (see /admin/login).
      if (isValidAdminInviteCode(ctx.headers?.get('x-admin-invite'))) return
      // Someone accepting an admin team invite signs in with their password.
      if (await isPendingTeamInvite(ctx.headers?.get('x-team-invite'), email)) return
      if (found && (found.user as { role?: string | null }).role !== 'admin') {
        throw new APIError('FORBIDDEN', {
          message: 'Sign in at offerzoro.com/sign-in to get your login code.',
          code: 'LOGIN_CODE_REQUIRED',
        })
      }
    }),
  },
  databaseHooks: {
    user: {
      create: {
        // The first admin: an ADMIN_EMAILS address signing up while there is
        // no admin yet (see lib/admin-bootstrap.ts).
        async before(newUser) {
          if (await shouldStartAsAdmin(newUser.email)) {
            return { data: { ...newUser, role: 'admin' } }
          }
          return { data: newUser }
        },
      },
    },
  },
  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: 300,
      allowedAttempts: 5,
      // Codes sign people in or verify them; new accounts come from the sign-up form or Google.
      disableSignUp: true,
      async sendVerificationOTP({ email, otp, type }) {
        // Someone signed up with an email that already has a verified account.
        // The sign-up screen looks the same either way (so it doesn't reveal who
        // has an account), but the owner gets a "you already have an account"
        // note instead of a code they never asked for.
        if (type === 'email-verification') {
          const existing = await pool
            .query('select "emailVerified" from "user" where lower("email") = lower($1) limit 1', [email])
            .catch(() => null)
          if (existing?.rows[0]?.emailVerified) {
            const base = (process.env.BETTER_AUTH_URL || 'https://offerzoro.com').replace(/\/$/, '')
            await sendBrandedEmail({
              to: email,
              subject: 'You already have an OfferZoro account',
              heading: 'You already have an account',
              paragraphs: [
                'Someone, maybe you, tried to create a new OfferZoro account with this email address. You already have one, so nothing was created.',
                'Sign in with your password. If you forgot it, use "Forgot password" on the sign-in page. If this wasn\u2019t you, you can ignore this email.',
              ],
              cta: { label: 'Sign in', url: `${base}/sign-in` },
            }).catch(() => {})
            return
          }
        }
        const purpose =
          type === 'sign-in'
            ? 'login'
            : type === 'forget-password'
              ? 'reset'
              : 'verify'
        const result = await sendOtpEmail(email, otp, purpose)
        if (!result.success) {
          // The real reason is in the logs; visitors get a plain message.
          console.error('[auth] code email failed:', purpose, result.error)
          throw new APIError('SERVICE_UNAVAILABLE', {
            message: "We couldn't send the email right now. Please try again in a minute.",
          })
        }
      },
    }),
    admin({
      // This app uses 'admin' and 'publisher' roles (see user.role default).
      adminRoles: ['admin'],
      defaultRole: 'publisher',
      // Impersonation sessions last up to 1 hour before reverting.
      impersonationSessionDuration: 60 * 60,
    }),
  ],
  trustedOrigins: [
    'https://offerzoro.com',
    ...(process.env.V0_RUNTIME_URL ? [process.env.V0_RUNTIME_URL] : []),
    ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
    ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]
      : []),
  ],
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // 1 day
    // Keep a signed copy of the session in a cookie for 5 minutes, so most
    // page loads don't need a database round trip just to know who you are.
    // Sign-out clears it at once; a role change applies within 5 minutes.
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  ...(process.env.NODE_ENV === 'development'
    ? {
        advanced: {
          defaultCookieAttributes: {
            sameSite: 'none' as const,
            secure: true,
          },
        },
      }
    : {}),
})
