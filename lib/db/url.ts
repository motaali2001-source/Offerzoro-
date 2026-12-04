/**
 * The Postgres connection string.
 *
 * Vercel's Neon integration normally adds DATABASE_URL. When a custom prefix
 * is chosen while connecting the database (e.g. "MY_PREFIX"), the same value
 * arrives as MY_PREFIX_DATABASE_URL instead, so look for that too.
 */
export function databaseUrl(): string | undefined {
  return withExplicitSsl(findDatabaseUrl())
}

function findDatabaseUrl(): string | undefined {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL
  const prefixed = Object.keys(process.env)
    .filter((key) => key.endsWith('_DATABASE_URL') && process.env[key])
    .sort()
  if (prefixed.length > 0) return process.env[prefixed[0]]
  return process.env.POSTGRES_URL || undefined
}

/**
 * The pg driver already treats sslmode=require as verify-full (certificate and
 * hostname checked) but prints a warning on every start. Saying verify-full
 * explicitly keeps exactly that behaviour without the warning.
 */
function withExplicitSsl(url: string | undefined): string | undefined {
  return url?.replace(/([?&])sslmode=(?:require|prefer|verify-ca)(?=&|$)/, '$1sslmode=verify-full')
}

export function hasDatabase(): boolean {
  return Boolean(databaseUrl())
}
