// Runs once when a server instance starts (Next.js skips it during builds).
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    if (!process.env.DATABASE_URL) return
    try {
      const { ensureConversionColumns } = await import('./lib/db/ensure-schema')
      // Background repair of missing conversion columns, so admin pages work
      // even before the first postback arrives. Not awaited: a slow or
      // unreachable database must never delay or crash server startup.
      // (Postback and approval paths also call it and do wait for it.)
      void ensureConversionColumns()
    } catch (error) {
      console.error('[schema] instrumentation setup failed:', error)
    }
  }
}
