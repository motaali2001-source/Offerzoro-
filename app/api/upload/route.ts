import { put } from '@vercel/blob'
import { getRequestSession } from '@/lib/session'
import { isAdminRequest } from '@/lib/cron-auth'
import { type NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'

export async function POST(request: NextRequest) {
  try {
    // Check authentication
    const session = await getRequestSession()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    // Only the admin offer screens upload images.
    if (!(await isAdminRequest())) {
      return NextResponse.json({ error: 'Admins only' }, { status: 403 })
    }

    // A body that isn't a file upload (e.g. JSON) is a bad request, not a server error.
    const formData = await request.formData().catch(() => null)
    const file = formData?.get('file')

    if (!file || typeof file === 'string') {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ error: 'Invalid file type. Only JPEG, PNG, WebP, and GIF are allowed.' }, { status: 400 })
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: 'File too large. Maximum size is 5MB.' }, { status: 400 })
    }

    // Upload to Vercel Blob (private store)
    const blob = await put(`offers/${Date.now()}-${file.name}`, file, {
      access: 'public',
    })

    return NextResponse.json({ url: blob.url })
  } catch (error) {
    console.error('Upload error:', error)
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 })
  }
}
