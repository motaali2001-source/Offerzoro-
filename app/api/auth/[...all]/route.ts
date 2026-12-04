import { auth } from '@/lib/auth'
import { toNextJsHandler } from 'better-auth/next-js'
import { ensureBaseSchema } from '@/lib/db/bootstrap'

const handler = toNextJsHandler(auth.handler)

// Sign-up and sign-in need the tables, so make sure they exist first
// (instant once they do).
export async function GET(request: Request) {
  await ensureBaseSchema()
  return handler.GET(request)
}

export async function POST(request: Request) {
  await ensureBaseSchema()
  return handler.POST(request)
}
