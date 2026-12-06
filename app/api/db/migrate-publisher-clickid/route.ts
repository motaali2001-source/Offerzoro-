import { db } from '@/lib/db'
import { sql } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { isAdminRequest } from '@/lib/cron-auth'

// One-off migration: add the publisher's own click_id column to click and
// conversion so it can round-trip from the tracking link to the postback.
export async function GET() {
  // Admin only.
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  try {
    await db.execute(sql`ALTER TABLE "click" ADD COLUMN IF NOT EXISTS "publisherClickId" text`)
    await db.execute(sql`ALTER TABLE "conversion" ADD COLUMN IF NOT EXISTS "publisherClickId" text`)
    return NextResponse.json({ success: true, message: 'publisherClickId columns ready' })
  } catch (error) {
    console.error('migrate-publisher-clickid error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Migration failed' },
      { status: 500 },
    )
  }
}
