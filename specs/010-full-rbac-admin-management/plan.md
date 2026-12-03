# Implementation Plan: Full RBAC & Admin Role Management

**Branch**: `010-full-rbac-admin-management` | **Date**: 2026-12-03 | **Spec**: [spec.md](file:///c:/Users/Dell/Desktop/highschool-tutor/specs/010-full-rbac-admin-management/spec.md)

**Input**: Feature specification from `/specs/010-full-rbac-admin-management/spec.md`

## Summary

This plan implements a full three-tier Role-Based Access Control (RBAC) system (`SUPER_ADMIN` > `ADMIN` > `STUDENT`) with:
1. Extended `AppRole` enum (`SUPER_ADMIN`, `ADMIN`, `STUDENT`) and immutable `RbacAuditLog` table via a formal Prisma SQL migration.
2. Centralized isomorphic RBAC helpers (`features/auth/lib/rbac.ts`) and live database-backed server/page guards (`features/auth/lib/rbac-server.ts`) ensuring instant privilege revocation.
3. Codebase-wide migration of existing `ADMIN` role checks to `isAdminRole()` / `isSuperAdminRole()`, plus `SUPER_ADMIN` provisioning in `scripts/ensure-admin.ts` and `prisma/seed.ts`.
4. Dedicated `/admin/team` Team & Role Management console with searchable roster, Promote Member modal, filterable RBAC Audit Log tab, and contextual `SUPER_ADMIN`-only Role & Access controls inside `StudentDetailSheet`.
5. Anti-lockout guardrails blocking self-demotion, demotion of the primary `ADMIN_EMAIL`, and demotion of the last remaining `SUPER_ADMIN`.

## Technical Context

**Language/Version**: TypeScript 5 (strict mode), Next.js 16.3.3 (App Router), React 19.2.8  
**Primary Dependencies**: Prisma ORM 7.9.1 (`@prisma/adapter-pg`, `pg`), Zod 4.5.4, TanStack Query v5, Zustand v5, Tailwind CSS v4, Shadcn UI (Radix), `jose`, Lucide React, Sonner  
**Storage**: PostgreSQL 15+ (Docker) via Prisma ORM  
**Testing**: Jest 30.5.0 + `ts-jest` (`npm test`)  
**Target Platform**: Linux Docker container (`node:20-alpine`) deployed via GitHub Actions  
**Project Type**: Full-stack Next.js App Router web application (Feature-Driven Architecture)  
**Performance Goals**: Role resolution and RBAC checks < 50ms; team & audit queries < 300ms  
**Constraints**: Live DB role verification on Admin Portal layouts/APIs for instant revocation; formal Prisma SQL migration required (`ALTER TYPE "AppRole" ADD VALUE`); strictly follow FDA and TanStack Query / Zustand boundaries  
**Scale/Scope**: Admin Portal access control, role lifecycle management, and audit logging

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Feature-Driven Architecture (FDA) Modularity**: PASS. RBAC domain logic lives in `features/auth/lib/{rbac,rbac-server}.ts`; Admin Team/Audit schemas, hooks, and UI components live in `features/admin/{schemas,hooks,components/team}/`. `app/(admin)/` and `app/api/v1/admin/` remain thin routing/handler layers.
- **II. Strict State Management & Unidirectional Flow**: PASS. Team roster, candidate search, audit log queries, and role mutations use TanStack Query (`useQuery`, `useMutation`, `queryClient.invalidateQueries`). Modal/dialog open states use local component state or Zustand.
- **III. DepEd MATATAG Curriculum Compliance (DepEd DO 015, s. 2026)**: PASS. Unaffected; admin curriculum preview privileges (`isAdminRole`) preserve existing behavior for both `ADMIN` and `SUPER_ADMIN`.
- **IV. Socratic AI Tutoring Integrity & Multi-Dialect Accessibility**: PASS. Unaffected; `isAdminRole` continues bypassing trial caps for both `ADMIN` and `SUPER_ADMIN`.
- **V. Zero-Mock Quality Assurance & Production Verification**: PASS. Formal SQL migration, zero mock data fallbacks on RBAC routes, Jest unit/contract tests, `npm run lint`, and `npm run build`.

*Post-Design Re-Check*: Confirmed zero violations across `data-model.md`, `contracts/rbac-api.contract.md`, and `quickstart.md`.

## Project Structure

### Documentation (this feature)

```text
specs/010-full-rbac-admin-management/
├── plan.md                             # This file
├── research.md                         # Phase 0 design decisions
├── data-model.md                       # Phase 1 schema & invariants
├── quickstart.md                       # Phase 1 validation guide
├── contracts/
│   └── rbac-api.contract.md            # RBAC API & page guard contracts
└── tasks.md                            # Phase 2 output (/speckit-tasks)
```

### Source Code (repository root)

```text
prisma/
├── schema.prisma                                       # Add SUPER_ADMIN to AppRole; add RbacAuditLog model
├── seed.ts                                             # Provision ADMIN_EMAIL with AppRole.SUPER_ADMIN
└── migrations/
    └── <timestamp>_add_super_admin_and_rbac_audit_log/
        └── migration.sql                               # Formal SQL migration

scripts/
└── ensure-admin.ts                                     # Provision ADMIN_EMAIL with AppRole.SUPER_ADMIN

features/
├── auth/
│   ├── lib/
│   │   ├── rbac.ts                                     # Isomorphic role hierarchy, precedence, isAdminRole, isSuperAdminRole, classifyRoleChange
│   │   ├── rbac-server.ts                              # Server-only requireAdmin(), requireSuperAdmin(), requireAdminPage(), requireSuperAdminPage()
│   │   └── session.ts                                  # Resolve highest-precedence role via resolveEffectiveRole()
│   ├── hooks/useUser.ts                                # Use isAdminRole(user.role) for onboarding bypass
│   └── components/AuthPage.tsx                         # Use isAdminRole(role) for /admin redirect
└── admin/
    ├── schemas/rbacSchemas.ts                          # RoleUpdateSchema, AuditLogQuerySchema
    ├── hooks/useAdminRbac.ts                           # TanStack Query hooks for team roster, candidate search, role mutation, audit logs
    └── components/
        ├── AdminSidebar.tsx                            # Add Team & Roles (/admin/team, superAdminOnly), mark Settings superAdminOnly, filter by role
        ├── students/StudentDetailSheet.tsx             # Add SUPER_ADMIN-only Role & Access management card
        └── team/
            ├── AdminTeamPage.tsx                       # Team roster + Audit Log tabs
            ├── PromoteMemberModal.tsx                  # Search registered users & assign ADMIN/SUPER_ADMIN
            ├── RoleChangeConfirmDialog.tsx             # Explicit email confirmation + optional reason dialog
            └── RbacAuditLogTable.tsx                   # Filterable, paginated audit log view

proxy.ts                                                # Use isAdminRole(role) on /admin and auth-page redirects
app/
├── page.tsx                                            # Use isAdminRole(user.role)
├── (admin)/
│   ├── layout.tsx                                      # Enforce live DB requireAdminPage() for instant revocation
│   └── admin/
│       ├── settings/page.tsx                           # Enforce requireSuperAdminPage()
│       └── team/page.tsx                               # New SUPER_ADMIN-only Team & Audit Log page
├── (dashboard)/curriculum/                             # Update isAdmin checks to isAdminRole(sessionUser?.role)
└── api/
    ├── auth/{login,register}/route.ts                  # Use resolveEffectiveRole()
    ├── user/me/route.ts                                # Use resolveEffectiveRole()
    └── v1/
        ├── billing/checkout/verify-session/route.ts    # Use isAdminRole(user.role)
        └── admin/
            ├── {activity,metrics,announcements,lessons,quiz-config,students}/route.ts  # Enforce requireAdmin()
            ├── settings/route.ts                       # GET -> requireAdmin(); PATCH/PUT -> requireSuperAdmin()
            ├── roles/route.ts                          # SUPER_ADMIN GET roster/candidates & POST role update + audit log
            └── audit-logs/route.ts                     # SUPER_ADMIN GET paginated/filtered audit logs

features/curriculum/                                    # Update isAdmin checks in actions & components to isAdminRole()
tests/unit/rbac.test.ts                                 # Unit tests for precedence, anti-lockout guards, classification, and API authorization
```

**Structure Decision**: Extends existing FDA modules (`features/auth/` and `features/admin/`) and Next.js App Router structure cleanly.

## Complexity Tracking

No Constitution violations require justification.
