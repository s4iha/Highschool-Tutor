# Phase 0 Research: Full RBAC & Admin Role Management

**Feature**: `010-full-rbac-admin-management` | **Date**: 2026-12-03

## 1. Extending `AppRole` Enum vs Separate Permission Table

- **Decision**: Add `SUPER_ADMIN` to the existing `AppRole` enum in `prisma/schema.prisma` (`SUPER_ADMIN`, `ADMIN`, `STUDENT`) and resolve effective role using strict precedence (`SUPER_ADMIN` > `ADMIN` > `STUDENT`).
- **Rationale**: The project already uses `UserRole` with `AppRole` across `session.ts`, `ensure-admin.ts`, `seed.ts`, and `api/user/me`. Extending `AppRole` with `SUPER_ADMIN` fits the existing relational model without over-engineering a dynamic permission-matrix engine for a 3-tier SaaS.
- **Alternatives Considered**:
  - *Dynamic per-user permission bitmasks/tables*: Unnecessary complexity when capabilities map cleanly to three fixed tiers (`SUPER_ADMIN`, `ADMIN`, `STUDENT`).

## 2. Instant Privilege Revocation via Live DB Role Checks

- **Decision**: Keep fast JWT verification in `proxy.ts` (allowing `ADMIN` and `SUPER_ADMIN` to pass edge routing), and enforce live PostgreSQL role checks in `app/(admin)/layout.tsx` (`requireAdminPage()`), `app/(admin)/admin/{settings,team}/page.tsx` (`requireSuperAdminPage()`), and all `/api/v1/admin/*` route handlers (`requireAdmin()` / `requireSuperAdmin()`).
- **Rationale**: `proxy.ts` reads the `role` claim from the `auth_token` JWT cookie (valid 7–30 days). Without live DB checks in `app/(admin)/layout.tsx` and API routes, a demoted admin could continue accessing `/admin` until their JWT expired. Checking `getCurrentUser()` (which queries `prisma.user` + `roles` on every server render/API call) guarantees revocation takes effect on the very next request.
- **Alternatives Considered**:
  - *Token revocation blocklist table*: Redundant since `getCurrentUser()` already queries PostgreSQL for `user.roles` on every authenticated server request.

## 3. Codebase-Wide `isAdminRole()` Helper

- **Decision**: Introduce `isAdminRole(role)` (`role === "ADMIN" || role === "SUPER_ADMIN"`) and `isSuperAdminRole(role)` (`role === "SUPER_ADMIN"`) in `features/auth/lib/rbac.ts` and migrate all existing `role === "ADMIN"` / `role !== "ADMIN"` checks across the codebase.
- **Rationale**: Over 25 places across auth, curriculum, billing, and admin check `role === "ADMIN"` (e.g., bypassing trial limits, redirecting to `/admin`, unlocking quiz previews). Centralizing `isAdminRole()` prevents `SUPER_ADMIN` from accidentally being treated as a non-admin student.
- **Alternatives Considered**:
  - *Giving `SUPER_ADMIN` users both `SUPER_ADMIN` and `ADMIN` rows and returning `"ADMIN"` in JWT*: Confusing because the client UI (`AdminSidebar`, `StudentDetailSheet`) needs to know whether the user is `SUPER_ADMIN` vs `ADMIN`.

## 4. `GET /api/v1/admin/settings` Read Access vs `SUPER_ADMIN` Mutation Boundary

- **Decision**: Allow `requireAdmin()` on `GET /api/v1/admin/settings` (so `StudentDetailSheet` can display current subscription prices for regular `ADMIN`s), while restricting `app/(admin)/admin/settings/page.tsx` and `PATCH`/`PUT`/`POST` on `/api/v1/admin/settings` strictly to `requireSuperAdmin()`.
- **Rationale**: `StudentDetailSheet` reads `useAdminSettingsQuery()` to show `monthlyPricePhp` and `annualPricePhp` when an `ADMIN` activates a student's subscription. Blocking `GET` would break student subscription management for regular `ADMIN`s, whereas restricting `/admin/settings` page and write methods protects global pricing and guardrails strictly for `SUPER_ADMIN`.
- **Alternatives Considered**:
  - *Blocking `GET /api/v1/admin/settings` for `ADMIN`*: Rejected because it would break price display in `StudentDetailSheet` for regular `ADMIN`s.

## 5. Atomic `RbacAuditLog` & Transactional Anti-Lockout Guards

- **Decision**: Perform all role updates inside a single `prisma.$transaction` that: (1) re-checks `SUPER_ADMIN` count when demoting a `SUPER_ADMIN`, (2) blocks self-demotion and primary `ADMIN_EMAIL` demotion, (3) updates `user_roles`, and (4) writes an immutable `RbacAuditLog` entry.
- **Rationale**: Prevents race conditions if two `SUPER_ADMIN`s attempt to demote each other concurrently and guarantees no role change ever happens without an audit record.
