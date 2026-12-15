# Task 041 - Production Deployment Sync & Super Admin Provisioning Fixes

**Skills to be used**: `task-implementation`, `surgical-patch`, `security-and-hardening`

## Description

Resolve two production deployment defects where GitHub Actions CD (`.github/workflows/cd.yml`) exited cleanly (`0`) while changes and `SUPER_ADMIN_EMAILS` failed to take effect on the VPS:

1. **CD Compose & Image Sync**: `.github/workflows/cd.yml` ran `docker compose -f docker-compose.prod.yml --env-file .env up -d --pull always` in `/opt/highschool-tutor` without copying `docker-compose.prod.yml` from the repository, leaving stale env mappings on the VPS (dropping `SUPER_ADMIN_EMAILS`, AI model routing vars, `JWT_SECRET`, PayMongo vars, etc.). It also deployed the mutable `:latest` tag without `--force-recreate` or an explicit `app` health wait before running `exec -T app`.
2. **Seed Overwrite & 1-Time `SUPER_ADMIN_EMAILS` Provisioning**: `prisma/seed.ts` overwrote `AdminConfig` (`default_config`) back to hardcoded defaults on every `db-migrate` run. Additionally, `SUPER_ADMIN_EMAILS` parsing did not tolerate quotes/semicolons/whitespace, `ensure-admin.ts` did not mark allowlisted accounts `emailVerified: true` or log parsed allowlist count, and credentials registration (`/api/auth/register` + Better Auth `user.create.after`) did not perform 1-time `SUPER_ADMIN` promotion at account creation.

## Verification Checklist

- [x] `.github/workflows/cd.yml` syncs `docker-compose.prod.yml` atomically to `/opt/highschool-tutor` (without touching `.env` or `backups/`), deploys the immutable `${{ github.sha }}` image with `--pull always` (via `pull db-migrate app` + `up -d --remove-orphans`), waits for `highschool-tutor-app` health, and logs image + Super Admin sync status
- [x] `prisma/seed.ts` uses `update: {}` on `adminConfig.upsert` (`default_config`) so deployments never overwrite live Admin settings
- [x] `scripts/_rbac.ts` and `features/auth/lib/rbac.ts` strip quotes and split on `[,;\s]+` in parity, and 1-time promotion works across `ensure-admin.ts`, `seed.ts`, Google OAuth `account.create.after`, Better Auth `user.create.after`, and `POST /api/auth/register`
- [x] `DashboardHeader.tsx`, `StudentDashboardView.tsx`, and `useDashboardTour.ts` use `isAdminRole(...)` so `SUPER_ADMIN` accounts get the Admin Console button, full access, and skip student tour; `AuthPage.tsx` and `proxy.ts` route Google OAuth through `/` so `HomePage` redirects `ADMIN` / `SUPER_ADMIN` to `/admin`
- [x] Unit tests, integration tests, `npm run lint`, `npx tsc --noEmit`, `npm run build`, and Playwright E2E (isolated port `3010`) pass cleanly
