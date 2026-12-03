# Data Model & Invariants: Full RBAC & Admin Role Management

**Feature**: `010-full-rbac-admin-management` | **Date**: 2026-12-03

## 1. Prisma Schema Changes (`prisma/schema.prisma`)

### 1.1 Extended `AppRole` Enum

```prisma
enum AppRole {
  SUPER_ADMIN
  ADMIN
  STUDENT
}
```

### 1.2 New `RbacAuditLog` Model (`@@map("rbac_audit_logs")`)

| Field | Type | Constraints / Default | Purpose |
|---|---|---|---|
| `id` | `String` | `@id @default(cuid())` | Unique audit event identifier |
| `actorId` | `String` | Required | User ID of the `SUPER_ADMIN` performing the action |
| `actorEmail` | `String` | Required | Email of the acting `SUPER_ADMIN` (snapshot for audit durability) |
| `targetUserId` | `String` | Required | User ID of the account whose role changed |
| `targetEmail` | `String` | Required | Email of the target user (snapshot) |
| `action` | `String` | Required | One of `PROMOTE_TO_ADMIN`, `PROMOTE_TO_SUPER_ADMIN`, `DEMOTE_TO_ADMIN`, `REVOKE_ADMIN` |
| `previousRole` | `AppRole` | Required | Target user's effective role before change |
| `newRole` | `AppRole` | Required | Target user's effective role after change |
| `reason` | `String?` | Nullable, max 300 chars | Optional justification entered by `SUPER_ADMIN` |
| `ipAddress` | `String?` | Nullable | Client IP extracted from request headers |
| `createdAt` | `DateTime` | `@default(now())` | UTC timestamp of the privilege change |

Indexes: `@@index([createdAt])`, `@@index([targetUserId])`, `@@index([actorId])`, `@@index([action])`

**Migration Rule**: Formal Prisma SQL migration in `prisma/migrations/<timestamp>_add_super_admin_and_rbac_audit_log/migration.sql` using `ALTER TYPE "AppRole" ADD VALUE IF NOT EXISTS 'SUPER_ADMIN';` and `CREATE TABLE IF NOT EXISTS "rbac_audit_logs" ...`.

## 2. Role Precedence & Anti-Lockout Invariants

- **Precedence**: `SUPER_ADMIN` (3) > `ADMIN` (2) > `STUDENT` (1).
- **Role Transition Normalization**:
  - Assigning `SUPER_ADMIN`: Ensures `AppRole.SUPER_ADMIN` row exists in `user_roles` (optionally keeping `STUDENT`).
  - Assigning `ADMIN`: Removes any `SUPER_ADMIN` row for `targetUserId` and ensures `AppRole.ADMIN` row exists.
  - Assigning `STUDENT` (revoking admin): Removes all `SUPER_ADMIN` and `ADMIN` rows for `targetUserId` and ensures `AppRole.STUDENT` row exists.
- **Anti-Lockout Guards**:
  1. `actor.id === targetUserId && newRole !== "SUPER_ADMIN"` → **400/403** (`"You cannot demote your own Super Admin account."`).
  2. `targetUser.email.toLowerCase() === primaryAdminEmail && newRole !== "SUPER_ADMIN"` → **403** (`"The primary system Super Admin account cannot be demoted."`).
  3. `previousRole === "SUPER_ADMIN" && newRole !== "SUPER_ADMIN"` when `count(user_roles where role = SUPER_ADMIN) <= 1` → **409** (`"Cannot demote the last remaining Super Admin."`).
  4. `previousRole === newRole` → **400** (`"User already holds this role."`).

## 3. Zod Validation Schemas (`features/admin/schemas/rbacSchemas.ts`)

- `RoleUpdateSchema`:
  - `targetUserId`: `z.string().trim().min(1)`
  - `targetRole`: `z.enum(["STUDENT", "ADMIN", "SUPER_ADMIN"])`
  - `reason`: `z.string().trim().max(300).optional()`
- `AuditLogQuerySchema`:
  - `action`: `z.enum(["ALL", "PROMOTE_TO_ADMIN", "PROMOTE_TO_SUPER_ADMIN", "DEMOTE_TO_ADMIN", "REVOKE_ADMIN"]).optional().default("ALL")`
  - `search`: `z.string().trim().optional().default("")`
  - `page`: `z.coerce.number().int().min(1).default(1)`
  - `limit`: `z.coerce.number().int().min(1).max(50).default(20)`
