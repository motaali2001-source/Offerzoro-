import { db } from '@/lib/db'
import { sql } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { isAdminRequest } from '@/lib/cron-auth'

export async function GET() {
  // Admin only.
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  try {
    // Add new columns if they don't exist
    await db.execute(sql`
      ALTER TABLE affiliate 
      ADD COLUMN IF NOT EXISTS "visibleAffId" TEXT,
      ADD COLUMN IF NOT EXISTS "pendingBalance" DECIMAL(12,2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS "approvedBalance" DECIMAL(12,2) DEFAULT 0
    `)
    
    // Generate visible affiliate IDs for existing affiliates
    await db.execute(sql`
      UPDATE affiliate 
      SET "visibleAffId" = 'AFF-' || (10000 + id)::TEXT
      WHERE "visibleAffId" IS NULL
    `)
    
    // Copy existing balance to approvedBalance for existing affiliates
    await db.execute(sql`
      UPDATE affiliate 
      SET "approvedBalance" = balance
      WHERE "approvedBalance" = 0 AND balance > 0
    `)
    
    return NextResponse.json({ 
      success: true, 
      message: 'Migration completed - added pendingBalance, approvedBalance, and visibleAffId columns' 
    })
  } catch (error) {
    console.error('Migration error:', error)
    return NextResponse.json({ success: false, error: String(error) }, { status: 500 })
  }
}
