import { db } from '@/lib/db'
import { sql } from 'drizzle-orm'
import { NextResponse } from 'next/server'

export async function GET() {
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
