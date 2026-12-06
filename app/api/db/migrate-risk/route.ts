import { db } from '@/lib/db'
import { sql } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { isAdminRequest } from '@/lib/cron-auth'

// Creates the publisher_risk_review table used by the review-only fraud workflow.
export async function GET() {
  // Admin only.
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  try {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS publisher_risk_review (
        id SERIAL PRIMARY KEY,
        "affiliateId" INTEGER NOT NULL UNIQUE,
        "lastScore" INTEGER DEFAULT 0,
        "lastLevel" TEXT DEFAULT 'low',
        status TEXT NOT NULL DEFAULT 'open',
        assignee TEXT,
        notes JSONB DEFAULT '[]'::jsonb,
        "reviewedBy" TEXT,
        "reviewedAt" TIMESTAMP,
        "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `)

    return NextResponse.json({
      success: true,
      message: 'Risk review migration completed',
      changes: ['Created publisher_risk_review table'],
    })
  } catch (error) {
    console.error('Risk migration error:', error)
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Migration failed' },
      { status: 500 },
    )
  }
}
