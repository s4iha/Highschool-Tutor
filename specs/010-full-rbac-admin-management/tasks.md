# Tasks: Full RBAC & Admin Role Management

**Input**: Design documents from `/specs/010-full-rbac-admin-management/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/rbac-api.contract.md`

## Phase 1: Setup & Task Tracking

- [x] T001 Create task tracking file in docs/tasks/TASK-037-full-rbac-admin-management.md

## Phase 2: Database Schema & Formal Migration

- [x] T002 Extend `AppRole` enum with `SUPER_ADMIN` and add `RbacAuditLog` model in prisma/schema.prisma
- [x] T003 Create formal SQL migration in prisma/migrations/20261203163500_add_super_admin_and_rbac_audit_log/migration.sql and run `npx prisma generate`

## Phase 3: Centralized RBAC Core & Server Guards (US1)

- [x] T004 [P] [US1] Create isomorphic RBAC helpers (`resolveEffectiveRole`, `isAdminRole`, `isSuperAdminRole`, `classifyRoleChange`, `getProtectedPrimaryAdminEmail`) in features/auth/lib/rbac.ts
- [x] T005 [P] [US1] Create server-only live DB guards (`requireAdmin`, `requireSuperAdmin`, `requireAdminPage`, `requireSuperAdminPage`) in features/auth/lib/rbac-server.ts

## Phase 4: Codebase Migration & Route Protection (US1 & US2)

- [x] T006 [P] [US1] Provision `AppRole.SUPER_ADMIN` for `ADMIN_EMAIL` in scripts/ensure-admin.ts and prisma/seed.ts
- [x] T007 [P] [US1] Use `resolveEffectiveRole()` in features/auth/lib/session.ts, app/api/auth/login/route.ts, app/api/auth/register/route.ts, and app/api/user/me/route.ts
- [x] T008 [P] [US1] Migrate `role === "ADMIN"` / `role !== "ADMIN"` checks to `isAdminRole()` across proxy.ts, app/page.tsx, AuthPage.tsx, useUser.ts, EmailVerificationBanner.tsx, curriculum actions/pages/components, and verify-session/route.ts
- [x] T009 [US1] Enforce `requireAdminPage()` in app/(admin)/layout.tsx and `requireSuperAdminPage()` in app/(admin)/admin/settings/page.tsx
- [x] T010 [US1] Enforce `requireAdmin()` / `requireSuperAdmin()` across app/api/v1/admin/* routes and expose resolved `role` in app/api/v1/admin/students/route.ts

## Phase 5: Role Management, Audit Log APIs & Admin UI (US2, US3, US4)

- [x] T011 [P] [US2] Create `RoleUpdateSchema` and `AuditLogQuerySchema` in features/admin/schemas/rbacSchemas.ts
- [x] T012 [US2] Implement `GET` & `POST /api/v1/admin/roles` with transactional anti-lockout guards and atomic `RbacAuditLog` creation in app/api/v1/admin/roles/route.ts
- [x] T013 [P] [US4] Implement `GET /api/v1/admin/audit-logs` in app/api/v1/admin/audit-logs/route.ts
- [x] T014 [P] [US3] Create TanStack Query RBAC hooks in features/admin/hooks/useAdminRbac.ts and add `role` to `StudentItem` in features/admin/hooks/useAdminPortal.ts
- [x] T015 [US1] Update `AdminSidebar` to add `Team & Roles` (`/admin/team`, `superAdminOnly: true`) and filter `SUPER_ADMIN`-only items in features/admin/components/AdminSidebar.tsx
- [x] T016 [P] [US3] Create `RoleChangeConfirmDialog.tsx`, `PromoteMemberModal.tsx`, `RbacAuditLogTable.tsx`, and `AdminTeamPage.tsx` in features/admin/components/team/
- [x] T017 [US3] Create `SUPER_ADMIN`-only `/admin/team` route in app/(admin)/admin/team/page.tsx
- [x] T018 [US3] Add `SUPER_ADMIN`-only Role & Access control to features/admin/components/students/StudentDetailSheet.tsx

## Phase 6: Tests, Verification & Documentation

- [x] T019 [P] Write unit & API guardrail tests in tests/unit/rbac.test.ts
- [x] T020 Run `npm test`, `npm run lint`, and `npm run build` and verify 0 errors
- [x] T021 Update TASK-037 checklist and append Task 037 summary to docs/backlog.md
