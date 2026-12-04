import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { user, account } from '@/lib/db/schema'
import { eq, and } from 'drizzle-orm'

/**
 * Verifies a user's email + password WITHOUT creating a session.
 * Used as the first factor in the OTP-based 2FA login flow.
 */
export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json()

    if (!email || !password) {
      return NextResponse.json({ valid: false, error: 'Email and password are required' }, { status: 400 })
    }

    // Find the user by email
    const [userRow] = await db
      .select()
      .from(user)
      .where(eq(user.email, email.toLowerCase()))

    if (!userRow) {
      return NextResponse.json({ valid: false, error: 'Invalid email or password' }, { status: 401 })
    }

    // Find the credential account (email/password provider)
    const [credentialAccount] = await db
      .select()
      .from(account)
      .where(and(eq(account.userId, userRow.id), eq(account.providerId, 'credential')))

    if (!credentialAccount?.password) {
      return NextResponse.json({ valid: false, error: 'Invalid email or password' }, { status: 401 })
    }

    // Use Better Auth's password verifier (matches its hashing scheme)
    const ctx = await auth.$context
    const isValid = await ctx.password.verify({
      hash: credentialAccount.password,
      password,
    })

    if (!isValid) {
      return NextResponse.json({ valid: false, error: 'Invalid email or password' }, { status: 401 })
    }

    return NextResponse.json({
      valid: true,
      requiresVerification: !userRow.emailVerified,
    })
  } catch (error) {
    console.error('[v0] Password verify error:', error)
    const detail = error instanceof Error ? error.message : 'Unknown error'
    return NextResponse.json({ valid: false, error: `Verification failed: ${detail}` }, { status: 500 })
  }
}
