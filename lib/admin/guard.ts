import { getRequestRole } from "@/lib/session"
import { canArea, getAdminIdentity, requirePermission, type AdminIdentity, type Area, type Permission } from "@/lib/ops/access"

/**
 * Throws unless the signed-in user is an admin. With a permission, also
 * checks their team may do it (see lib/ops/teams.ts). Use at the top of every
 * admin action.
 */
export async function requireAdminRole(permission?: Permission): Promise<void> {
  if (permission) {
    await requirePermission(permission)
    return
  }
  if ((await getRequestRole()) !== "admin") throw new Error("Unauthorized")
}

/** Same as requireAdminRole, and returns the admin (for the activity log). */
export async function requireAdminActor(permission?: Permission): Promise<AdminIdentity> {
  if (permission) return requirePermission(permission)
  const me = await getAdminIdentity()
  if (!me) throw new Error("Unauthorized")
  return me
}

/**
 * For /api/admin/* route handlers: returns a 401/403 response unless the
 * caller is an admin (whose team may use this area or permission), or null
 * when they may go ahead.
 */
export async function adminApiGuard(check?: Permission | Area): Promise<Response | null> {
  const role = await getRequestRole()
  if (role !== "admin") return Response.json({ error: role ? "Admins only" : "Unauthorized" }, { status: role ? 403 : 401 })
  if (!check) return null
  const me = await getAdminIdentity()
  if (!me) return Response.json({ error: "Unauthorized" }, { status: 401 })
  if (check.includes(".")) {
    try {
      await requirePermission(check as Permission)
      return null
    } catch (error) {
      return Response.json({ error: error instanceof Error ? error.message : "Not allowed" }, { status: 403 })
    }
  }
  return canArea(me.team, check as Area) ? null : Response.json({ error: "Your role can't open this. Ask an owner." }, { status: 403 })
}
