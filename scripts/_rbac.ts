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

/**
 * Classifies a role transition for RBAC audit logging.
 */
export function classifyRoleChange(
  previousRole: RoleLevel,
  newRole: RoleLevel
): RbacAuditAction | null {
  if (previousRole === newRole) return null;

  if (newRole === "SUPER_ADMIN") {
    return "PROMOTE_TO_SUPER_ADMIN";
  }
  if (newRole === "ADMIN") {
    return previousRole === "SUPER_ADMIN"
      ? "DEMOTE_TO_ADMIN"
      : "PROMOTE_TO_ADMIN";
  }
  return "REVOKE_ADMIN";
}

/**
 * Parses comma-, semicolon-, or whitespace-separated Super Admin emails from SUPER_ADMIN_EMAILS,
 * tolerating optional surrounding quotes in .env values.
 */
export function parseConfiguredSuperAdminEmails(
  envValue = process.env.SUPER_ADMIN_EMAILS
): string[] {
  if (!envValue) return [];

  const cleaned = envValue.trim().replace(/^["']+|["']+$/g, "");
  if (!cleaned) return [];

  const emails = new Set<string>();
  for (const part of cleaned.split(/[,;\s]+/)) {
    const normalized = part.trim().replace(/^["']+|["']+$/g, "").toLowerCase();
    if (normalized && normalized.includes("@")) {
      emails.add(normalized);
    }
  }

  return Array.from(emails);
}
