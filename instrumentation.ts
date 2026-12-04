// Runs once when a server instance starts (Next.js skips it during builds).
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { hasDatabase } = await import('./lib/db/url')
    if (!hasDatabase()) return
    try {
      const { ensureBaseSchema } = await import('./lib/db/bootstrap')
      const { ensureConversionColumns } = await import('./lib/db/ensure-schema')
      // An empty database (e.g. a freshly connected Neon database) gets all
      // OfferZoro tables; on an existing one this is a single quick check.
      void ensureBaseSchema()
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
