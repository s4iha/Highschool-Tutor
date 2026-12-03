# Implementation Plan: Production Fixes & Enterprise Authentication

**Branch**: `009-prod-fixes-enterprise-auth` | **Date**: 2026-12-03 | **Spec**: [spec.md](file:///c:/Users/Dell/Desktop/highschool-tutor/specs/009-prod-fixes-enterprise-auth/spec.md)

**Input**: Feature specification from `/specs/009-prod-fixes-enterprise-auth/spec.md`

## Summary

This plan delivers four coordinated production fixes and enterprise authentication upgrades:

1. **Production Super Admin Provisioning & Access**: Pass `ADMIN_EMAIL` and `ADMIN_PASSWORD` to `db-migrate` in `docker-compose.prod.yml`, wire `JWT_SECRET` (with safe fallback to `AUTH_SECRET` / `BETTER_AUTH_SECRET` in `lib/jwt.ts` and `proxy.ts`), copy `scripts/` into the `Dockerfile` runner stage, run idempotent `npx tsx scripts/ensure-admin.ts --reset-password` in `.github/workflows/cd.yml` after `prisma migrate deploy`, and normalize email inputs (`.trim().toLowerCase()`) across login, registration, seed, and `ensure-admin.ts`.
2. **PayMongo Checkout 404 Fix**: Update `createPayMongoCheckoutSession` in `lib/paymongo/client.ts` from `/v2/checkout_sessions` to `/v1/checkout_sessions`, add `PAYMONGO_PAYMENT_METHODS` environment override (validated against allowed PayMongo types, defaulting to `["qrph", "card", "gcash", "paymaya", "grab_pay", "dob"]`), and wire `PAYMONGO_SECRET_KEY`, `PAYMONGO_WEBHOOK_SECRET`, `PAYMONGO_LIVEMODE`, `PAYMONGO_PAYMENT_METHODS`, `SGWS_API_URL`, `SGWS_API_KEY`, and `SGWS_PRODUCT_SLUG` into `docker-compose.prod.yml` and `.env.example`.
3. **Gemini 502 Resilience & Model Upgrade**: Upgrade `features/curriculum/api/gemini-service.ts` default primary model to `gemini-3.8-flash` (`GEMINI_MODEL`) and secondary fallback model to `gemini-3.5-flash-lite` (`GEMINI_FALLBACK_MODEL`), wire both into `docker-compose.prod.yml` and `.env.example`, add `AbortSignal.timeout(45_000)` to `fetch`, retry transient HTTP `429`/`500`/`502`/`503`/`504` and timeout/network errors with exponential backoff + jitter, fall back to the secondary model when the primary exhausts retries, and return sanitized student-friendly retryable error messages while logging full diagnostics server-side.
4. **Enterprise Registration, Soft Verification, Password Recovery & Abuse Protection**:
   - Extend `User` with `termsAcceptedAt DateTime?` and add `AuthRateLimit` model in `prisma/schema.prisma` with a formal Prisma SQL migration in `prisma/migrations/`.
   - Reuse the existing `Verification` table with SHA-256 hashed 32-byte hex tokens and namespaced identifiers (`verify-email:<email>`, `password-reset:<email>`).
   - Implement PostgreSQL-backed sliding-window rate limiting and temporary login lockout (`features/auth/lib/rate-limit.ts`), shared Zod v4 validation schemas (`features/auth/schemas/auth.schema.ts`), token & auth email services (`features/auth/lib/tokens.ts`, `features/auth/services/auth-email.service.ts`), API endpoints (`register`, `login`, `forgot-password`, `reset-password`, `verify-email`, `resend-verification`, `user/me`), and enterprise UI forms/pages (`AuthPage.tsx`, `/forgot-password`, `/reset-password`, `/verify-email`, and `EmailVerificationBanner.tsx`).

## Technical Context

**Language/Version**: TypeScript 5 (strict mode), Next.js 16.3.3 (App Router), React 19.2.8  
**Primary Dependencies**: Prisma ORM 7.9.1 (`@prisma/adapter-pg`, `pg`), Zod 4.5.4, TanStack Query v5, Zustand v5, Tailwind CSS v4, Shadcn UI (Radix), `jose`, `bcryptjs`, Better Auth 1.7.4, Lucide React, Sonner  
**Storage**: PostgreSQL 15+ (Docker) via Prisma ORM  
**Testing**: Jest 30.5.0 + `ts-jest` (`npm test` / `npm run test:ci`)  
**Target Platform**: Linux Docker container (`node:20-alpine` standalone build) deployed via GitHub Actions to VPS (`docker-compose.prod.yml`)  
**Project Type**: Full-stack Next.js App Router web application (Feature-Driven Architecture)  
**Performance Goals**: Auth/checkout endpoints respond < 500ms p95; Gemini quiz generation recovers from transient 502/timeout within bounded retry budget (< 45s per attempt)  
**Constraints**: No Redis dependency (use PostgreSQL for rate limits); no `.env*` secret reading/writing; formal Prisma migration files required (no `db push` in production); strictly follow FDA (`features/<domain>/`) and state boundaries (TanStack Query for server state, Zustand for ephemeral UI state)  
**Scale/Scope**: Production SaaS supporting students, schools, and Super Admin operations across auth, billing, and AI curriculum flows

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Feature-Driven Architecture (FDA) Modularity**: PASS. All new auth logic, schemas, rate-limiting, token helpers, email services, and UI components live under `features/auth/{lib,schemas,services,components}/`. `app/(auth)/*` and `app/api/auth/*` remain thin Next.js routing/handler layers.
- **II. Strict State Management & Unidirectional Flow**: PASS. Auth forms and `EmailVerificationBanner` use TanStack Query `useMutation` / `useUser` for server mutations/state and local form state/Zustand only for transient UI state. No syncing of TanStack Query into Zustand via `useEffect`.
- **III. DepEd MATATAG Curriculum Compliance (DepEd DO 015, s. 2026)**: PASS. Quiz generation resilience preserves DepEd DO 015 s. 2026 grading and prompt alignment without altering transmutation rules.
- **IV. Socratic AI Tutoring Integrity & Multi-Dialect Accessibility**: PASS. Socratic guardrails and Zod response validation in `gemini-service.ts` are preserved; primary model upgrades to `gemini-3.8-flash` with `gemini-3.5-flash-lite` as the secondary fallback (configurable via `GEMINI_MODEL` / `GEMINI_FALLBACK_MODEL`).
- **V. Zero-Mock Quality Assurance & Production Verification**: PASS. Real Prisma schema + formal migration (`prisma/migrations/`), zero dummy fallbacks, full Jest unit/integration test coverage, `npm run lint`, and `npm run build` verification.

*Post-Design Re-Check*: Confirmed zero violations across `data-model.md`, `contracts/`, and `quickstart.md`.

## Project Structure

### Documentation (this feature)

```text
specs/009-prod-fixes-enterprise-auth/
├── plan.md                                             # This file
├── research.md                                         # Phase 0 design decisions
├── data-model.md                                       # Phase 1 schema & validation model
├── quickstart.md                                       # Phase 1 validation guide
├── contracts/
│   ├── auth-enterprise-api.contract.md                 # Auth endpoints & rate-limit contract
│   └── paymongo-and-gemini-resilience.contract.md      # PayMongo, Gemini & deploy contract
└── tasks.md                                            # Phase 2 output (/speckit-tasks)
```

### Source Code (repository root)

```text
.env.example                                            # Add GEMINI_MODEL, GEMINI_FALLBACK_MODEL, PAYMONGO_*, SGWS_*, JWT_SECRET
Dockerfile                                              # Copy scripts/ into runner stage for prod admin recovery
docker-compose.prod.yml                                 # Wire ADMIN_* to db-migrate; wire PAYMONGO_*, SGWS_*, GEMINI_*, JWT_SECRET to app
.github/workflows/cd.yml                                # Run idempotent ensure-admin.ts --reset-password after prisma migrate deploy

prisma/
├── schema.prisma                                       # Add User.termsAcceptedAt + AuthRateLimit model
├── seed.ts                                             # Normalize adminEmail (.trim().toLowerCase())
└── migrations/
    └── <timestamp>_add_auth_rate_limit_and_terms_accepted/
        └── migration.sql                               # Formal SQL migration

scripts/
└── ensure-admin.ts                                     # Normalize adminEmail (.trim().toLowerCase())

lib/
├── jwt.ts                                              # Fallback chain: JWT_SECRET || AUTH_SECRET || BETTER_AUTH_SECRET; support custom expiresIn
└── paymongo/
    └── client.ts                                       # Fix /v1/checkout_sessions + PAYMONGO_PAYMENT_METHODS override

proxy.ts                                                # Match lib/jwt.ts secret fallback chain; protect /admin and /dashboard

features/
├── auth/
│   ├── schemas/auth.schema.ts                          # Shared Zod v4 schemas (register, login, forgot, reset, resend)
│   ├── lib/
│   │   ├── rate-limit.ts                               # PostgreSQL-backed sliding-window rate limiter & login lockout
│   │   ├── tokens.ts                                   # 32-byte hex + SHA-256 Verification table token service (24h / 1h)
│   │   └── session.ts                                  # Expose emailVerified on SessionUser
│   ├── services/
│   │   └── auth-email.service.ts                       # Verification & password-reset transactional emails via sendTransactionalEmail
│   └── components/
│       ├── AuthPage.tsx                                # Full Name, strength meter, Confirm Password, Terms checkbox, honeypot, Remember me, Forgot link
│       ├── ForgotPasswordForm.tsx                      # Self-service reset request form
│       ├── ResetPasswordForm.tsx                       # Token-validated password reset form
│       ├── VerifyEmailView.tsx                         # Verification status & redirect view
│       └── EmailVerificationBanner.tsx                 # Soft verification reminder banner + Resend button
└── curriculum/
    └── api/
        └── gemini-service.ts                           # gemini-3.8-flash primary, 45s timeout, 5xx/429 backoff, gemini-3.5-flash-lite fallback, sanitized errors

app/
├── (auth)/
│   ├── forgot-password/page.tsx                        # Forgot Password route
│   ├── reset-password/page.tsx                         # Reset Password route
│   └── verify-email/page.tsx                           # Email Verification route
├── (dashboard)/
│   └── layout.tsx                                      # Mount EmailVerificationBanner for unverified students
└── api/
    ├── auth/
    │   ├── register/route.ts                           # Rate limit, honeypot, strong validation, termsAcceptedAt, soft verification email
    │   ├── login/route.ts                              # Rate limit/lockout, normalized email, rememberMe 30d/7d session
    │   ├── forgot-password/route.ts                    # Rate limit, honeypot, non-enumerating 200 + 1h reset email
    │   ├── reset-password/route.ts                     # Rate limit, token verification, bcrypt update, token deletion
    │   ├── verify-email/route.ts                       # Token verification, emailVerified=true, token deletion
    │   └── resend-verification/route.ts                # Authenticated, rate limited 24h verification resend
    └── user/me/route.ts                                # Include emailVerified in user payload

tests/unit/ & __tests__/                                # Unit & contract tests for auth, rate-limit, tokens, PayMongo, Gemini 502 fallback
```

**Structure Decision**: Existing Next.js App Router + Feature-Driven Architecture (`features/auth/`, `features/curriculum/`, `lib/`, `app/`) is preserved without introducing parallel directory trees.

## Complexity Tracking

No Constitution violations require justification. All changes stay within the declared stack and FDA boundaries.
