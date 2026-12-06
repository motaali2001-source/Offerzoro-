import { getRequestRole } from "@/lib/session"

/** Throws unless the signed-in user is an admin. Use at the top of every admin action. */
export async function requireAdminRole(): Promise<void> {
  if ((await getRequestRole()) !== "admin") throw new Error("Unauthorized")
}

/**
 * For /api/admin/* route handlers: returns a 401/403 response unless the
 * caller is an admin, or null when they are.
 */
export async function adminApiGuard(): Promise<Response | null> {
  const role = await getRequestRole()
  if (role === "admin") return null
  return Response.json({ error: role ? "Admins only" : "Unauthorized" }, { status: role ? 403 : 401 })
}
