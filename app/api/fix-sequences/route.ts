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
    // Fix conversion sequence
    await db.execute(sql`
      SELECT setval(pg_get_serial_sequence('conversion', 'id'), COALESCE((SELECT MAX(id) FROM conversion), 0) + 1, false)
    `)
    
    // Fix other sequences if needed
    await db.execute(sql`
      SELECT setval(pg_get_serial_sequence('click', 'id'), COALESCE((SELECT MAX(id) FROM click), 0) + 1, false)
    `)
    
    await db.execute(sql`
      SELECT setval(pg_get_serial_sequence('offer', 'id'), COALESCE((SELECT MAX(id) FROM offer), 0) + 1, false)
    `)
    
    await db.execute(sql`
      SELECT setval(pg_get_serial_sequence('affiliate', 'id'), COALESCE((SELECT MAX(id) FROM affiliate), 0) + 1, false)
    `)
    
    await db.execute(sql`
      SELECT setval(pg_get_serial_sequence('offerwall', 'id'), COALESCE((SELECT MAX(id) FROM offerwall), 0) + 1, false)
    `)
    
    await db.execute(sql`
      SELECT setval(pg_get_serial_sequence('offerwall_click', 'id'), COALESCE((SELECT MAX(id) FROM offerwall_click), 0) + 1, false)
    `)
    
    return NextResponse.json({ 
      success: true, 
      message: 'All database sequences have been reset to their correct values'
    })
  } catch (error) {
    console.error('Error fixing sequences:', error)
    return NextResponse.json({ 
      success: false, 
      error: String(error) 
    }, { status: 500 })
  }
}
