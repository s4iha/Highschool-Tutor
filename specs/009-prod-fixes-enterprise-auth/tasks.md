# Tasks: Production Fixes & Enterprise Authentication

**Input**: Design documents from `/specs/009-prod-fixes-enterprise-auth/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (`US1`, `US2`, `US3`, `US4`)

---

## Phase 1: Setup & Environment Configuration

- [x] T001 Create task tracking file in docs/tasks/TASK-036-prod-fixes-and-enterprise-auth.md
- [x] T002 [P] Update environment variable template with `JWT_SECRET`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`, `PAYMONGO_*`, `SGWS_*`, and `ADMIN_*` in .env.example

---

## Phase 2: Foundational (Database Schema & Formal Migration)

**⚠️ CRITICAL**: Must complete before User Story 4 backend/UI implementation.

- [x] T003 Add `termsAcceptedAt DateTime?` to `User` and add `AuthRateLimit` model (`key String @id`, `count Int @default(0)`, `windowStart DateTime @default(now())`, `lockedUntil DateTime?`, `updatedAt DateTime @updatedAt`, `@@index([windowStart])`, `@@map("auth_rate_limits")`) in prisma/schema.prisma
- [x] T004 Create formal Prisma SQL migration in prisma/migrations/20261203160000_add_auth_rate_limit_and_terms_accepted/migration.sql and regenerate Prisma client via `npx prisma generate`

**Checkpoint**: Database schema and generated Prisma types are ready.

---

## Phase 3: User Story 1 - Production Super Admin Provisioning & Access (Priority: P1) 🎯 MVP

**Goal**: Automatically provision and sync Super Admin credentials on every production deploy, unify JWT secret fallback, normalize admin/auth emails, and package `scripts/` in the production Docker image.

**Independent Test**: Run `npx tsx scripts/ensure-admin.ts --reset-password`, sign in via `/login` with mixed-case `ADMIN_EMAIL`, and access `/admin`.

- [x] T005 [P] [US1] Unify JWT secret fallback (`JWT_SECRET || AUTH_SECRET || BETTER_AUTH_SECRET`) and add configurable `expiresIn` parameter to `signToken` in lib/jwt.ts
- [x] T006 [P] [US1] Align middleware JWT secret fallback chain with `lib/jwt.ts` in proxy.ts
- [x] T007 [P] [US1] Normalize `ADMIN_EMAIL` (`.trim().toLowerCase()`) in scripts/ensure-admin.ts and prisma/seed.ts
- [x] T008 [P] [US1] Copy `scripts/` into production runner image in Dockerfile
- [x] T009 [US1] Wire `ADMIN_EMAIL`/`ADMIN_PASSWORD` into `db-migrate` and `JWT_SECRET`, `GEMINI_*`, `PAYMONGO_*`, `SGWS_*` into `app` in docker-compose.prod.yml
- [x] T010 [US1] Run idempotent `npx tsx scripts/ensure-admin.ts --reset-password` after `prisma migrate deploy` in .github/workflows/cd.yml

**Checkpoint**: Super Admin provisioning and JWT verification are consistent across local and production deployments.

---

## Phase 4: User Story 2 - Reliable Payment Checkout Initialization (Priority: P1)

**Goal**: Fix PayMongo 404 by targeting `/v1/checkout_sessions` and support `PAYMONGO_PAYMENT_METHODS` environment override.

**Independent Test**: Run `npm test -- tests/unit/paymongoCheckout.test.ts` and verify `/v1/checkout_sessions` URL and payment method override behavior.

- [x] T011 [US2] Fix checkout endpoint to `/v1/checkout_sessions` and add `PAYMONGO_PAYMENT_METHODS` env parser (`getConfiguredPaymentMethodTypes`) in lib/paymongo/client.ts
- [x] T012 [P] [US2] Add assertions for `/v1/checkout_sessions` endpoint URL and `getConfiguredPaymentMethodTypes` in tests/unit/paymongoCheckout.test.ts

**Checkpoint**: PayMongo checkout initialization targets the valid v1 API and respects environment payment method overrides.

---

## Phase 5: User Story 3 - Resilient AI Quiz Generation Without 502 Interruptions (Priority: P1)

**Goal**: Upgrade primary Gemini model to `gemini-3.8-flash` with 45s timeout, exponential backoff retries on `429`/`500`/`502`/`503`/`504`, automatic fallback to `gemini-3.5-flash-lite`, and sanitized student-facing errors.

**Independent Test**: Run `npm test -- tests/unit/geminiResilience.test.ts` verifying retry on 502, fallback to `gemini-3.5-flash-lite`, and sanitized error output.

- [x] T013 [US3] Upgrade primary model to `gemini-3.8-flash`, add 45s timeout, retry 5xx/429/timeout errors with backoff, fall back to `gemini-3.5-flash-lite`, and sanitize thrown errors in features/curriculum/api/gemini-service.ts
- [x] T014 [P] [US3] Write unit tests for Gemini 502 retries, fallback model execution, fast-fail 400, and sanitized error messages in tests/unit/geminiResilience.test.ts

**Checkpoint**: Quiz generation and AI tutoring survive transient 502/timeout failures without leaking raw upstream error pages.

---

## Phase 6: User Story 4 - Enterprise Registration, Verification, Recovery & Abuse Protection (Priority: P2)

**Goal**: Deliver enterprise registration validation with live password strength meter, soft 24h email verification + dashboard banner, 1h single-use Forgot/Reset Password flow, wired "Remember me" session duration, DB-backed rate limits, login lockout, and honeypot bot protection.

**Independent Test**: Run `npm test -- tests/unit/authEnterprise.test.ts` and validate `/register`, `/login`, `/forgot-password`, `/reset-password`, `/verify-email`, and `EmailVerificationBanner`.

- [x] T015 [P] [US4] Create shared Zod v4 auth validation schemas (`normalizedEmailSchema`, `strongPasswordSchema`, `registerSchema`, `loginSchema`, `forgotPasswordSchema`, `resetPasswordSchema`) and `evaluatePasswordStrength` in features/auth/schemas/auth.schema.ts
- [x] T016 [P] [US4] Implement PostgreSQL-backed sliding-window rate limiter, IP extractor, and login lockout helpers (`RATE_LIMIT_POLICIES`) in features/auth/lib/rate-limit.ts
- [x] T017 [P] [US4] Implement SHA-256 hashed single-use token service (`createVerificationToken`, `findValidVerificationToken`, `consumeVerificationToken`) in features/auth/lib/tokens.ts
- [x] T018 [US4] Implement branded verification and password-reset email dispatchers in features/auth/services/auth-email.service.ts (depends on T017)
- [x] T019 [P] [US4] Expose `emailVerified` in `SessionUser`, `GET /api/user/me`, and `useUser` hook in features/auth/lib/session.ts, app/api/user/me/route.ts, and features/auth/hooks/useUser.ts
- [x] T020 [US4] Upgrade `POST /api/auth/register` with rate limiting, honeypot check, `registerSchema`, `termsAcceptedAt`, and non-blocking 24h verification email in app/api/auth/register/route.ts (depends on T015, T016, T018)
- [x] T021 [US4] Upgrade `POST /api/auth/login` with email normalization, lockout enforcement, failure reset on success, and `rememberMe` 30d/7d cookie & JWT lifetime in app/api/auth/login/route.ts (depends on T005, T015, T016)
- [x] T022 [P] [US4] Create `POST /api/auth/forgot-password` endpoint with IP/email rate limits, honeypot, and non-enumerating 200 response in app/api/auth/forgot-password/route.ts (depends on T015, T016, T018)
- [x] T023 [P] [US4] Create `POST /api/auth/reset-password` endpoint with rate limit, token verification, atomic password update, token deletion, and lockout clear in app/api/auth/reset-password/route.ts (depends on T015, T016, T017)
- [x] T024 [P] [US4] Create `GET /api/auth/verify-email` and `POST /api/auth/resend-verification` endpoints in app/api/auth/verify-email/route.ts and app/api/auth/resend-verification/route.ts (depends on T016, T018)
- [x] T025 [US4] Upgrade `AuthPage` with Full Name, live password strength meter & rules, Confirm Password, Terms/Privacy consent checkbox, hidden honeypot, wired `rememberMe`, and `/forgot-password` link in features/auth/components/AuthPage.tsx (depends on T015)
- [x] T026 [P] [US4] Create `ForgotPasswordForm`, `ResetPasswordForm`, and `VerifyEmailView` components plus routes in features/auth/components/ and app/(auth)/{forgot-password,reset-password,verify-email}/page.tsx
- [x] T027 [P] [US4] Create `EmailVerificationBanner` and mount in `DashboardShell` in features/auth/components/EmailVerificationBanner.tsx and features/dashboard/components/DashboardShell.tsx (depends on T019, T024)
- [x] T028 [P] [US4] Write unit tests for Zod schemas, password strength evaluator, SHA-256 token service, and rate limiter/lockout in tests/unit/authEnterprise.test.ts

**Checkpoint**: All enterprise registration, verification, recovery, and abuse protection flows are complete.

---

## Phase 7: Polish, Verification & Documentation

- [x] T029 Run full Jest test suite (`npm test`), ESLint (`npm run lint`), and production build (`npm run build`) and fix any issues
- [x] T030 Update completion checkboxes in docs/tasks/TASK-036-prod-fixes-and-enterprise-auth.md and append Task 036 summary to docs/backlog.md
