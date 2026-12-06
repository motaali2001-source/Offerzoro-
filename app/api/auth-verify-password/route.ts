import { NextRequest, NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { account, user } from '@/lib/db/schema'
import { clearFailures, recordFailure, tooManyFailures } from '@/lib/auth-attempts'

/**
 * Step one of the publisher sign-in when email codes are on: checks email +
 * password WITHOUT creating a session. The session only comes from the emailed
 * code (step two). Failed attempts are limited per email and per IP.
 */

const INVALID = 'Invalid email or password'

// Hashing a throwaway password for unknown emails keeps the response time the
// same, so timing doesn't reveal which emails have accounts.
let dummyHash: Promise<string> | null = null

function clientIp(req: NextRequest): string | null {
  const forwarded = req.headers.get('x-forwarded-for')
  return (forwarded?.split(',')[0] || req.headers.get('x-real-ip') || '').trim() || null
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as { email?: unknown; password?: unknown } | null
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
    const password = typeof body?.password === 'string' ? body.password : ''
    if (!email || !password || email.length > 254 || password.length > 256) {
      return NextResponse.json({ valid: false, error: 'Email and password are required' }, { status: 400 })
    }

    const ip = clientIp(req)
    if (await tooManyFailures(email, ip)) {
      return NextResponse.json(
        { valid: false, error: 'Too many attempts. Wait 15 minutes, or use "Forgot password".' },
        { status: 429 },
      )
    }

    const ctx = await auth.$context
    const [userRow] = await db.select().from(user).where(eq(user.email, email))
    const [credential] = userRow
      ? await db
          .select()
          .from(account)
          .where(and(eq(account.userId, userRow.id), eq(account.providerId, 'credential')))
      : []

    let valid = false
    if (credential?.password) {
      valid = await ctx.password.verify({ hash: credential.password, password })
    } else {
      dummyHash ??= ctx.password.hash('offerzoro-timing-guard')
      await ctx.password.verify({ hash: await dummyHash, password })
    }

    if (!valid || !userRow) {
      await recordFailure(email, ip)
      // Google-only accounts have no password yet.
      const googleOnly = userRow && !credential
      return NextResponse.json(
        { valid: false, error: googleOnly ? 'This account uses Google. Use "Continue with Google", or reset your password to add one.' : INVALID },
        { status: 401 },
      )
    }

    await clearFailures(email)
    return NextResponse.json({ valid: true, requiresVerification: !userRow.emailVerified })
  } catch (error) {
    console.error('[auth-verify-password]', error)
    return NextResponse.json({ valid: false, error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}
