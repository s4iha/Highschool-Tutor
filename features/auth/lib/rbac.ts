export type RoleLevel = "SUPER_ADMIN" | "ADMIN" | "STUDENT";

export type RbacAuditAction =
  | "PROMOTE_TO_ADMIN"
  | "PROMOTE_TO_SUPER_ADMIN"
  | "DEMOTE_TO_ADMIN"
  | "REVOKE_ADMIN";

export const ROLE_PRECEDENCE: Record<RoleLevel, number> = {
  SUPER_ADMIN: 3,
  ADMIN: 2,
  STUDENT: 1,
};

function normalizeRole(role?: string | null): RoleLevel | null {
  if (!role) return null;
  const upper = role.trim().toUpperCase();
  if (upper === "SUPER_ADMIN" || upper === "ADMIN" || upper === "STUDENT") {
    return upper;
  }
  return null;
}

/**
 * Resolves the highest-precedence effective role from a user's role records.
 * Precedence: SUPER_ADMIN > ADMIN > STUDENT.
 */
export function resolveEffectiveRole(
  roles?: Array<{ role: string }> | string[] | null,
  fallbackRole?: string | null
): RoleLevel {
  let best: RoleLevel | null = null;

  if (Array.isArray(roles)) {
    for (const entry of roles) {
      const raw = typeof entry === "string" ? entry : entry?.role;
      const parsed = normalizeRole(raw);
      if (parsed && (!best || ROLE_PRECEDENCE[parsed] > ROLE_PRECEDENCE[best])) {
        best = parsed;
      }
    }
  }

  if (best) return best;

  const fallback = normalizeRole(fallbackRole);
  return fallback ?? "STUDENT";
}

export function isAdminRole(role?: string | null): boolean {
  const normalized = normalizeRole(role);
  return normalized === "ADMIN" || normalized === "SUPER_ADMIN";
}

export function isSuperAdminRole(role?: string | null): boolean {
  return normalizeRole(role) === "SUPER_ADMIN";
}

export function classifyRoleChange(
  previousRole: RoleLevel,
  newRole: RoleLevel
): RbacAuditAction | null {
  if (previousRole === newRole) return null;

  if (newRole === "SUPER_ADMIN") {
    return "PROMOTE_TO_SUPER_ADMIN";
  }
  if (newRole === "ADMIN") {
    return previousRole === "SUPER_ADMIN" ? "DEMOTE_TO_ADMIN" : "PROMOTE_TO_ADMIN";
  }
  return "REVOKE_ADMIN";
}

export function getProtectedPrimaryAdminEmail(): string {
  return (process.env.ADMIN_EMAIL || "admin@highschooltutor.ph")
    .trim()
    .toLowerCase();
}
