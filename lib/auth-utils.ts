'use server'

import { getRequestRole, getRequestSession } from '@/lib/session'
import { db } from '@/lib/db'
import { user } from '@/lib/db/schema'
import { headers } from 'next/headers'
import { eq, count } from 'drizzle-orm'

export async function getSession() {
  return getRequestSession()
}

export async function getUserRole(): Promise<'admin' | 'publisher' | null> {
  return getRequestRole()
}

export async function isAdmin(): Promise<boolean> {
  const role = await getUserRole()
  return role === 'admin'
}

export async function isPublisher(): Promise<boolean> {
  const role = await getUserRole()
  return role === 'publisher'
}

export async function isFirstUser(): Promise<boolean> {
  const [result] = await db.select({ total: count() }).from(user)
  return (result?.total ?? 0) === 0
}

export async function makeUserAdmin(userId: string) {
  // Server actions are public endpoints: only an existing admin may promote.
  if (!(await isAdmin())) throw new Error('Unauthorized')
  await db.update(user).set({ role: 'admin' }).where(eq(user.id, userId))
}
