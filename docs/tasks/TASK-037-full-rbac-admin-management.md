# Task 037 - Full RBAC & Admin Role Management

**Skills to be used**: `senior-backend`, `security-and-hardening`, `frontend-ui-engineering`, `design-taste-frontend`, `color-theory`, `dark-mode-generation`, `test-driven-development`

## Description

Implement a three-tier Role-Based Access Control (RBAC) system (`SUPER_ADMIN` > `ADMIN` > `STUDENT`) with:
- Extended `AppRole` enum (`SUPER_ADMIN`, `ADMIN`, `STUDENT`) and immutable `RbacAuditLog` table via formal Prisma migration.
- Centralized isomorphic RBAC helpers (`features/auth/lib/rbac.ts`) and live DB-backed server/page guards (`features/auth/lib/rbac-server.ts`) for instant revocation.
- `SUPER_ADMIN`-only boundaries for `/admin/team`, RBAC Audit Logs, and `/admin/settings` (Pricing & Guardrails mutations).
- Dedicated `/admin/team` Team & Role Management console + Audit Log tab, plus inline Role & Access management in `StudentDetailSheet`.
- Anti-lockout guardrails blocking self-demotion, demoting `ADMIN_EMAIL`, and demoting the last remaining `SUPER_ADMIN`.

## Verification Checklist

- [x] Formal Prisma migration created (`20261203163500_add_super_admin_and_rbac_audit_log`) and `npx prisma generate` succeeds
- [x] Centralized `rbac.ts` & `rbac-server.ts` enforce `SUPER_ADMIN > ADMIN > STUDENT` and live DB checks
- [x] All admin routes/APIs protected and existing `ADMIN` checks migrated to `isAdminRole()`
- [x] `/admin/team` console, Audit Log tab, and `StudentDetailSheet` role controls implemented
- [x] `npm test`, `npm run lint`, and `npm run build` pass cleanly without errors
