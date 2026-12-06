import { NextResponse } from "next/server"
import { isAdminRequest } from "@/lib/cron-auth"
import { db } from "@/lib/db"
import { sql } from "drizzle-orm"

// Fix the conversion sequence to avoid duplicate key errors
export async function GET() {
  // Admin only.
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  try {
    // Reset the conversion table sequence to the max id + 1
    await db.execute(sql`
      SELECT setval('conversion_id_seq', COALESCE((SELECT MAX(id) FROM conversion), 0) + 1, false)
    `)
    
    return NextResponse.json({
      success: true,
      message: "Database sequence fixed"
    })
  } catch (error) {
    console.error("Fix sequence error:", error)
    return NextResponse.json({ 
      success: false, 
      error: error instanceof Error ? error.message : "Unknown error" 
    }, { status: 500 })
  }
}
