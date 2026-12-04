import { betterAuth } from 'better-auth'
import { emailOTP, admin } from 'better-auth/plugins'
import { pool } from '@/lib/db'
import { sendOtpEmail } from '@/lib/email'
import { emailDeliveryConfigured } from '@/lib/email-config'
import { shouldStartAsAdmin } from '@/lib/admin-bootstrap'

// With SMTP set up, new accounts verify their email and every sign-in gets an
// emailed code. Without it, email + password is enough (see lib/email-config.ts).
const EMAIL_CODES = emailDeliveryConfigured()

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
      async sendVerificationOTP({ email, otp, type }) {
        const purpose =
          type === 'sign-in'
            ? 'login'
            : type === 'forget-password'
              ? 'reset'
              : 'verify'
        const result = await sendOtpEmail(email, otp, purpose)
        if (!result.success) {
          throw new Error(typeof result.error === 'string' ? result.error : 'Unable to send verification email')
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
