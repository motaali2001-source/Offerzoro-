import { NextRequest, NextResponse } from "next/server"
import { hasValidInboundToken } from "@/lib/postback-utils"
import { logRejectedPostback, processPostback, type PostbackSource } from "@/lib/postback/inbound"
import { requestIp } from "@/lib/tracking"

/**
 * Query params plus, for POST callbacks, a form or JSON body. Some networks
 * POST their postback instead of using the query string.
 */
export async function readCallbackParams(request: NextRequest): Promise<URLSearchParams> {
  const sp = new URLSearchParams(request.nextUrl.searchParams)
  if (request.method !== "POST") return sp
  try {
    const type = request.headers.get("content-type") || ""
    if (type.includes("application/json")) {
      const body = (await request.json()) as Record<string, unknown>
      for (const [k, v] of Object.entries(body ?? {})) {
        if (!sp.has(k) && v !== null && v !== undefined && typeof v !== "object") sp.set(k, String(v))
      }
    } else if (type.includes("form")) {
      const form = await request.formData()
      for (const [k, v] of form.entries()) if (!sp.has(k) && typeof v === "string") sp.set(k, v)
    }
  } catch {
    /* no usable body */
  }
  return sp
}

/** Handle a postback that authenticates with the global inbound token. */
export async function handleGlobalTokenPostback(request: NextRequest, source: PostbackSource) {
  const sp = await readCallbackParams(request)
  const callerIp = requestIp(request.headers)
  if (!(await hasValidInboundToken(sp))) {
    await logRejectedPostback(sp, { source, callerIp }, 401, "Invalid or missing token")
    return NextResponse.json({ error: "Invalid or missing token" }, { status: 401 })
  }
  const result = await processPostback(sp, { source, callerIp })
  return NextResponse.json(result.body, { status: result.httpStatus })
}
