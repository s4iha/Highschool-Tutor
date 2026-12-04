# Quickstart Validation Guide: Full RBAC & Admin Role Management

**Feature**: `010-full-rbac-admin-management` | **Date**: 2026-12-03

## 1. Database Migration & Super Admin Bootstrap

1. Apply Prisma migration and regenerate client:
   ```bash
   npx prisma migrate dev
   npx prisma generate
   ```
2. Provision/sync the primary `SUPER_ADMIN` account:
   ```bash
   npx tsx scripts/ensure-admin.ts --reset-password
   ```
   **Expected**: Console confirms `Role: SUPER_ADMIN` for `ADMIN_EMAIL`.

## 2. Automated Verification Gates

```bash
npm test
npm run lint
npm run build
```

**Expected**: All Jest suites (including `tests/unit/rbac.test.ts`), ESLint, and Next.js production build pass with 0 errors.

## 3. End-to-End Functional Scenarios

1. **Super Admin Boundary (US1)**:
   - Sign in as `ADMIN_EMAIL` (`SUPER_ADMIN`). Confirm `/admin`, `/admin/team`, and `/admin/settings` are visible in the sidebar and accessible.
2. **Promote Student to Admin & Verify Boundaries (US2 & US3)**:
   - On `/admin/team`, click **Promote Member**, search a student, select `ADMIN`, confirm with target email, and submit.
   - Sign in as that `ADMIN` user. Confirm `/admin`, `/admin/students`, `/admin/lessons`, `/admin/quiz-config`, and `/admin/announcements` work, while **Team & Roles** and **Pricing & Guardrails** are hidden in the sidebar and `/admin/settings` or `/admin/team` redirects to `/admin`.
3. **Anti-Lockout Guardrails & Instant Revocation (US2)**:
   - As `SUPER_ADMIN`, attempt to demote yourself or `ADMIN_EMAIL` -> verify blocked with error.
   - Revoke the promoted `ADMIN` back to `STUDENT`. In the `ADMIN`'s active browser session, refresh `/admin` -> verify immediate redirect to `/dashboard`.
4. **Immutable Audit Log (US4)**:
   - Open the **Audit Log** tab on `/admin/team` and filter by `PROMOTE_TO_ADMIN` / `REVOKE_ADMIN` -> verify entries display actor, target, previous/new role, reason, IP, and timestamp.
