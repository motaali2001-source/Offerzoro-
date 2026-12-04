import { NextRequest, NextResponse } from "next/server"

interface IPAPIResponse {
  proxy?: boolean
  hosting?: boolean
  vpn?: boolean
  tor?: boolean
  relay?: boolean
  status?: string
  message?: string
}

export async function GET(request: NextRequest) {
  try {
    // Get user's IP address
    const forwarded = request.headers.get("x-forwarded-for")
    const ip = forwarded ? forwarded.split(",")[0].trim() : request.headers.get("x-real-ip") || ""
    
    // Skip check for localhost/development/Vercel preview
    if (!ip || ip === "127.0.0.1" || ip === "::1" || ip.startsWith("192.168.") || ip.startsWith("10.") || ip.startsWith("100.64.")) {
      return NextResponse.json({ isProxy: false, ip, reason: "local" })
    }
    
    // Use AbortController for timeout
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 5000) // 5 second timeout
    
    try {
      // Use ip-api.com (free tier - 45 requests/minute)
      const response = await fetch(
        `http://ip-api.com/json/${ip}?fields=status,message,proxy,hosting`,
        { 
          signal: controller.signal,
          cache: 'no-store'
        }
      )
      
      clearTimeout(timeoutId)
      
      if (!response.ok) {
        return NextResponse.json({ isProxy: false, ip, reason: "api_error" })
      }
      
      const data: IPAPIResponse = await response.json()
      
      if (data.status === "fail") {
        return NextResponse.json({ isProxy: false, ip, reason: "invalid_ip" })
      }
      
      // Check if proxy or hosting/datacenter IP (likely VPN)
      const isProxy = data.proxy === true || data.hosting === true
      
      return NextResponse.json({
        isProxy,
        ip,
        details: {
          proxy: data.proxy,
          hosting: data.hosting,
        },
      })
    } catch (fetchError) {
      clearTimeout(timeoutId)
      // Fail open - if API times out or fails, allow the request
      return NextResponse.json({ isProxy: false, ip, reason: "timeout" })
    }
  } catch (error) {
    // Fail open - if we can't check, allow the request
    return NextResponse.json({ isProxy: false, reason: "error" })
  }
}
