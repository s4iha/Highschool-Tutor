import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { getCurrentUser, type SessionUser } from "./session";
import { isAdminRole, isSuperAdminRole } from "./rbac";

export type AdminApiGuardResult =
  | { user: SessionUser; response?: never }
  | { user?: never; response: NextResponse };

/**
 * API Route Guard: Verifies live DB-backed ADMIN or SUPER_ADMIN role.
 */
export async function requireAdmin(): Promise<AdminApiGuardResult> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      response: NextResponse.json(
        { success: false, error: "Unauthorized. Please sign in." },
        { status: 401 }
      ),
    };
  }

  if (!isAdminRole(user.role)) {
    return {
      response: NextResponse.json(
        { success: false, error: "Forbidden. Administrator access required." },
        { status: 403 }
      ),
    };
  }

  return { user };
}

/**
 * API Route Guard: Verifies live DB-backed SUPER_ADMIN role.
 */
export async function requireSuperAdmin(): Promise<AdminApiGuardResult> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      response: NextResponse.json(
        { success: false, error: "Unauthorized. Please sign in." },
        { status: 401 }
      ),
    };
  }

  if (!isSuperAdminRole(user.role)) {
    return {
      response: NextResponse.json(
        { success: false, error: "Forbidden. Super Admin privileges required." },
        { status: 403 }
      ),
    };
  }

  return { user };
}

/**
 * Server Component / Layout Guard: Enforces live DB ADMIN or SUPER_ADMIN access.
 * Guarantees instant revocation on next navigation even if JWT cookie is still valid.
 */
export async function requireAdminPage(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (!isAdminRole(user.role)) {
    redirect("/dashboard");
  }
  return user;
}

/**
 * Server Component Page Guard: Enforces live DB SUPER_ADMIN access.
 */
export async function requireSuperAdminPage(): Promise<SessionUser> {
  const user = await requireAdminPage();
  if (!isSuperAdminRole(user.role)) {
    redirect("/admin");
  }
  return user;
}
