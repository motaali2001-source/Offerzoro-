import { NextResponse } from 'next/server'
import { isValidAdminInviteCode } from '@/lib/admin-invite'
import { db } from '@/lib/db'
import { user } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'

// This endpoint allows upgrading a user to admin with a secret invite code
// POST /api/admin/create { email: string, inviteCode: string }
export async function POST(request: Request) {
  try {
    const { email, inviteCode } = await request.json()
    
    // No default code: the endpoint only works while ADMIN_INVITE_CODE is set.
    if (!isValidAdminInviteCode(inviteCode)) {
      return NextResponse.json(
        { error: 'Invalid invite code' },
        { status: 403 }
      )
    }
    
    // Find the user by email
    const [existingUser] = await db
      .select()
      .from(user)
      .where(eq(user.email, email))
    
    if (!existingUser) {
      return NextResponse.json(
        { error: 'User not found. Please sign up first.' },
        { status: 404 }
      )
    }
    
    // Update user role to admin
    await db
      .update(user)
      .set({ role: 'admin' })
      .where(eq(user.id, existingUser.id))
    
    return NextResponse.json({ 
      success: true, 
      message: `User ${email} has been upgraded to admin` 
    })
  } catch (error) {
    console.error('Admin creation error:', error)
    return NextResponse.json(
      { error: 'Failed to create admin' },
      { status: 500 }
    )
  }
}
