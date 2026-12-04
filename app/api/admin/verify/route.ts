import { NextResponse } from 'next/server'
import { getRequestSession } from '@/lib/session'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { user } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { isValidAdminInviteCode } from '@/lib/admin-invite'

// Verifies admin access and upgrades user to admin role if valid invite code
export async function POST(request: Request) {
  try {
    const session = await getRequestSession()
    
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      )
    }
    
    const { inviteCode } = await request.json().catch(() => ({ inviteCode: undefined }))

    // Check current role
    const [existingUser] = await db
      .select()
      .from(user)
      .where(eq(user.id, session.user.id))
    
    if (!existingUser) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }
    
    // Existing admins sign in without any code.
    if (existingUser.role === 'admin') {
      return NextResponse.json({ success: true, role: 'admin' })
    }

    // Becoming an admin needs a secret invite code that YOU set in Vercel
    // (ADMIN_INVITE_CODE). There is no built-in default any more: the old
    // default "ADMIN2024" was printed on the login page, so any publisher
    // could upgrade themselves to admin.
    if (!isValidAdminInviteCode(inviteCode)) {
      return NextResponse.json(
        { error: 'This account is not an admin' },
        { status: 403 }
      )
    }
    
    // Upgrade to admin
    await db
      .update(user)
      .set({ role: 'admin' })
      .where(eq(user.id, session.user.id))
    
    return NextResponse.json({ 
      success: true, 
      role: 'admin',
      message: 'Successfully upgraded to admin' 
    })
  } catch (error) {
    console.error('Admin verify error:', error)
    return NextResponse.json(
      { error: 'Verification failed' },
      { status: 500 }
    )
  }
}
