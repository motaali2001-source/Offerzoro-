import { NextResponse } from 'next/server'
import { pool } from '@/lib/db'

// One-time, idempotent migration that ensures the Better Auth admin-plugin
// columns exist on the production "user" table. Safe to run multiple times.
export async function POST() {
  try {
    await pool.query(`
      ALTER TABLE "user"
        ADD COLUMN IF NOT EXISTS "banned" boolean DEFAULT false,
        ADD COLUMN IF NOT EXISTS "banReason" text,
        ADD COLUMN IF NOT EXISTS "banExpires" timestamp,
        ADD COLUMN IF NOT EXISTS "role" text NOT NULL DEFAULT 'publisher',
        ADD COLUMN IF NOT EXISTS "image" text,
        ADD COLUMN IF NOT EXISTS "emailVerified" boolean NOT NULL DEFAULT false;
    `)

    await pool.query(`
      ALTER TABLE "session"
        ADD COLUMN IF NOT EXISTS "impersonatedBy" text,
        ADD COLUMN IF NOT EXISTS "ipAddress" text,
        ADD COLUMN IF NOT EXISTS "userAgent" text;
    `)

    const result = await pool.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'user' ORDER BY column_name;
    `)

    return NextResponse.json({
      success: true,
      message: 'Auth columns ensured on user and session tables',
      userColumns: result.rows.map((r) => r.column_name),
    })
  } catch (error) {
    console.error('[v0] Auth migration error:', error)
    const detail = error instanceof Error ? error.message : 'Unknown error'
    return NextResponse.json({ success: false, error: detail }, { status: 500 })
  }
}
