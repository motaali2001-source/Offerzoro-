import { db } from '@/lib/db'
import { sql } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { isAdminRequest } from '@/lib/cron-auth'
import { ensureConversionColumns } from '@/lib/db/ensure-schema'

export async function GET() {
  // Admin only.
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  try {
    // Conversion columns the schema expects (sub3/sub4/sub5 were missing).
    await ensureConversionColumns()

    // Add new columns if they don't exist
    await db.execute(sql`
      DO $$ 
      BEGIN
        -- Add visibleAffId column
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'affiliate' AND column_name = 'visibleAffId') THEN
          ALTER TABLE affiliate ADD COLUMN "visibleAffId" TEXT;
        END IF;
        
        -- Add pendingBalance column
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'affiliate' AND column_name = 'pendingBalance') THEN
          ALTER TABLE affiliate ADD COLUMN "pendingBalance" DECIMAL(12, 2) NOT NULL DEFAULT 0;
        END IF;
        
        -- Add approvedBalance column
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'affiliate' AND column_name = 'approvedBalance') THEN
          ALTER TABLE affiliate ADD COLUMN "approvedBalance" DECIMAL(12, 2) NOT NULL DEFAULT 0;
        END IF;

        -- Add currencyName column to offerwall (custom reward unit)
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'offerwall' AND column_name = 'currencyName') THEN
          ALTER TABLE offerwall ADD COLUMN "currencyName" TEXT NOT NULL DEFAULT 'Points';
        END IF;

        -- Add payoutDetails column to payout (payment destination captured at pay time)
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'payout' AND column_name = 'payoutDetails') THEN
          ALTER TABLE payout ADD COLUMN "payoutDetails" JSONB;
        END IF;

        -- Add country column to conversion (for geo statistics)
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'conversion' AND column_name = 'country') THEN
          ALTER TABLE conversion ADD COLUMN "country" TEXT;
        END IF;

        -- Add country column to click (for geo statistics)
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'click' AND column_name = 'country') THEN
          ALTER TABLE click ADD COLUMN "country" TEXT;
        END IF;

        -- Add publisher profile columns to affiliate
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'affiliate' AND column_name = 'phone') THEN
          ALTER TABLE affiliate ADD COLUMN "phone" TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'affiliate' AND column_name = 'addressLine1') THEN
          ALTER TABLE affiliate ADD COLUMN "addressLine1" TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'affiliate' AND column_name = 'addressLine2') THEN
          ALTER TABLE affiliate ADD COLUMN "addressLine2" TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'affiliate' AND column_name = 'city') THEN
          ALTER TABLE affiliate ADD COLUMN "city" TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'affiliate' AND column_name = 'state') THEN
          ALTER TABLE affiliate ADD COLUMN "state" TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'affiliate' AND column_name = 'postalCode') THEN
          ALTER TABLE affiliate ADD COLUMN "postalCode" TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'affiliate' AND column_name = 'country') THEN
          ALTER TABLE affiliate ADD COLUMN "country" TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'affiliate' AND column_name = 'taxId') THEN
          ALTER TABLE affiliate ADD COLUMN "taxId" TEXT;
        END IF;
      END $$;
    `)
    
    // Generate unique visibleAffId for existing affiliates that don't have one
    await db.execute(sql`
      UPDATE affiliate 
      SET "visibleAffId" = 'AFF-' || LPAD(id::TEXT, 5, '0')
      WHERE "visibleAffId" IS NULL;
    `)
    
    // Make visibleAffId unique and not null after populating
    await db.execute(sql`
      DO $$ 
      BEGIN
        -- Add unique constraint if not exists
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'affiliate_visibleAffId_unique') THEN
          ALTER TABLE affiliate ADD CONSTRAINT affiliate_visibleAffId_unique UNIQUE ("visibleAffId");
        END IF;
      END $$;
    `)
    
    // Reset conversion sequence to avoid conflicts
    await db.execute(sql`
      SELECT setval('conversion_id_seq', COALESCE((SELECT MAX(id) FROM conversion), 0) + 1, false)
    `)
    
    return NextResponse.json({ 
      success: true, 
      message: 'Migration completed successfully',
      changes: [
        'Added visibleAffId column to affiliate',
        'Added pendingBalance column to affiliate', 
        'Added approvedBalance column to affiliate',
        'Generated visibleAffId for existing affiliates',
        'Added currencyName column to offerwall',
        'Added payoutDetails column to payout',
        'Added country column to conversion',
        'Added country column to click',
        'Added publisher profile columns to affiliate',
        'Reset conversion sequence'
      ]
    })
  } catch (error) {
    console.error('Migration error:', error)
    return NextResponse.json({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Migration failed' 
    }, { status: 500 })
  }
}
