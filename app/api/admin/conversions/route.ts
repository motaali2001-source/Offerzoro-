import { adminApiGuard } from "@/lib/admin/guard"
import { NextRequest, NextResponse } from "next/server"
import { getRequestSession } from '@/lib/session'
import { db } from "@/lib/db"
import { conversion, affiliate, offer } from "@/lib/db/schema"
import { eq, desc } from "drizzle-orm"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const denied = await adminApiGuard("conversions")
  if (denied) return denied

  try {
    const session = await getRequestSession()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const status = request.nextUrl.searchParams.get("status")

    const query = db
      .select({
        id: conversion.id,
        clickId: conversion.clickId,
        affiliateId: conversion.affiliateId,
        affiliateName: affiliate.name,
        offerId: conversion.offerId,
        offerName: offer.name,
        revenue: conversion.revenue,
        payout: conversion.payout,
        status: conversion.status,
        ipAddress: conversion.ipAddress,
        createdAt: conversion.createdAt,
      })
      .from(conversion)
      .innerJoin(affiliate, eq(conversion.affiliateId, affiliate.id))
      .innerJoin(offer, eq(conversion.offerId, offer.id))
      .orderBy(desc(conversion.createdAt))
      .limit(500)

    let conversions
    if (status) {
      conversions = await query.where(eq(conversion.status, status))
    } else {
      conversions = await query
    }

    return NextResponse.json({ conversions })
  } catch (error) {
    console.error("Failed to fetch conversions:", error)
    return NextResponse.json({ error: "Failed to fetch conversions" }, { status: 500 })
  }
}
