# Phase 0 Research: Production Fixes & Enterprise Authentication

**Feature**: `009-prod-fixes-enterprise-auth` | **Date**: 2026-12-03

## 1. Production Super Admin Provisioning & Access

- **Decision**: Synchronize the Super Admin account on every production deployment via both `docker-compose.prod.yml` (`db-migrate` receiving `ADMIN_EMAIL` and `ADMIN_PASSWORD`) and `.github/workflows/cd.yml` (running `npx tsx scripts/ensure-admin.ts --reset-password` after `npx prisma migrate deploy`), copy `scripts/` into the `Dockerfile` runner stage, wire `JWT_SECRET` (with fallback `JWT_SECRET || AUTH_SECRET || BETTER_AUTH_SECRET` in `lib/jwt.ts` and `proxy.ts`), and normalize emails (`.trim().toLowerCase()`) in login, registration, `seed.ts`, and `ensure-admin.ts`.
- **Rationale**: Currently, `db-migrate` runs `npx prisma db seed` without `ADMIN_EMAIL`/`ADMIN_PASSWORD`, causing it to seed only the hardcoded fallback `admin@highschooltutor.ph` / `Admin2026!`. Furthermore, `db-migrate` only runs on container startup/recreate, whereas `cd.yml` only runs `prisma migrate deploy`. Copying `scripts/` into the image and running `ensure-admin.ts --reset-password` guarantees that production credentials always match the VPS `.env` and that operators can also run recovery manually inside the container. Unifying the JWT secret fallback prevents `lib/jwt.ts` and `proxy.ts` from diverging if `JWT_SECRET` is omitted in favor of `AUTH_SECRET`.
- **Alternatives Considered**:
  - *Initial deploy seed only*: Rejected because credential rotation or already-initialized databases would never pick up updated `ADMIN_EMAIL`/`ADMIN_PASSWORD`.
  - *Google OAuth auto-admin*: Rejected as a primary mechanism because Super Admin must work reliably with email/password even if OAuth is unavailable or restricted.

## 2. PayMongo Checkout 404 Fix & Payment Method Configuration

- **Decision**: Change the PayMongo Checkout Session creation endpoint in `lib/paymongo/client.ts` from `https://api.paymongo.com/v2/checkout_sessions` to `https://api.paymongo.com/v1/checkout_sessions`. Add an optional `PAYMONGO_PAYMENT_METHODS` environment variable (comma-separated, validated against allowed PayMongo methods, defaulting to `["qrph", "card", "gcash", "paymaya", "grab_pay", "dob"]`). Wire `PAYMONGO_SECRET_KEY`, `PAYMONGO_WEBHOOK_SECRET`, `PAYMONGO_LIVEMODE`, `PAYMONGO_PAYMENT_METHODS`, `SGWS_API_URL`, `SGWS_API_KEY`, and `SGWS_PRODUCT_SLUG` into `docker-compose.prod.yml` and `.env.example`.
- **Rationale**: PayMongo's Hosted Checkout API lives under `/v1/checkout_sessions` (matching `retrievePayMongoCheckoutSession` on line 133 of `lib/paymongo/client.ts`); `/v2/checkout_sessions` returns HTTP 404, matching the user's screenshot ("Received non-200 response: 404"). Additionally, `docker-compose.prod.yml` previously omitted all `PAYMONGO_*` and `SGWS_*` variables, which would cause runtime failures once `/v1/checkout_sessions` is reached. Supporting `PAYMONGO_PAYMENT_METHODS` prevents checkout failures if a merchant account has not activated all 6 payment methods.
- **Alternatives Considered**:
  - *Hardcoding only GCash/Maya/Card*: Rejected because some PayMongo accounts support QR Ph or GrabPay; env configurability gives safe flexibility without code changes.

## 3. Gemini 502 Resilience & Model Upgrade

- **Decision**: Upgrade the default primary model in `features/curriculum/api/gemini-service.ts` to `gemini-3.8-flash` (overridable via `GEMINI_MODEL`) with `gemini-3.5-flash-lite` as the secondary fallback model (overridable via `GEMINI_FALLBACK_MODEL`). Add a 45-second `AbortSignal.timeout(45_000)` per request, retry transient HTTP statuses (`429`, `500`, `502`, `503`, `504`) and network/timeout errors using exponential backoff with jitter (up to 3 attempts on primary), and automatically fall back to the secondary model if the primary exhausts retries. Sanitize thrown errors into user-friendly retryable messages while logging full upstream status and response snippets server-side. Wire `GEMINI_MODEL` and `GEMINI_FALLBACK_MODEL` in `docker-compose.prod.yml` and `.env.example`.
- **Rationale**: `callGemini` previously only retried on HTTP `429`, so any transient `502 Bad Gateway` from Google's API failed immediately on attempt 1 and leaked raw HTML/API error text into the quiz UI. Upgrading to `gemini-3.8-flash` improves generation quality and speed while keeping `gemini-3.5-flash-lite` as a resilient fallback.
- **Alternatives Considered**:
  - *Single model with retries only*: Rejected because model-specific upstream 502/503 incidents are mitigated much better by falling back to a second model family/tier.
  - *Splitting 24-question generation into 2x12 batches*: Deferred; single-call `maxOutputTokens: 8192` with 45s timeout + fallback keeps latency low and avoids duplicate-question prompt complexity.

## 4. Database-Backed Rate Limiting & Login Lockout

- **Decision**: Implement a PostgreSQL-backed sliding-window rate limiter and lockout store using a dedicated Prisma model `AuthRateLimit` (`auth_rate_limits` table) in `features/auth/lib/rate-limit.ts`.
- **Rationale**: The production stack runs PostgreSQL + Next.js standalone on a VPS without Redis. An in-memory `Map` resets on every container restart or deploy and does not share state across workers. A lightweight Prisma table keyed by `<action>:<ip|email>` provides durable throttling and temporary account lockouts with zero new infrastructure.
- **Alternatives Considered**:
  - *Adding Redis*: Rejected to avoid new infrastructure dependencies and operational overhead.
  - *In-memory rate limiting*: Rejected because deploys/restarts wipe lockout and rate-limit state.

## 5. Verification & Password Reset Token Storage

- **Decision**: Reuse the existing Prisma `Verification` model (`verification` table) with namespaced `identifier` values (`verify-email:<normalizedEmail>` and `password-reset:<normalizedEmail>`), storing SHA-256 digests of 32-byte `crypto.randomBytes` hex tokens with 24-hour (verification) and 1-hour (password reset) expirations, deleted atomically upon consumption.
- **Rationale**: The `Verification` model already exists in `prisma/schema.prisma` (and is not currently used by custom auth routes). Hashing tokens with SHA-256 before persistence ensures database read compromises cannot be used to hijack accounts or reset passwords.
- **Alternatives Considered**:
  - *Creating two new Prisma tables (`EmailVerificationToken`, `PasswordResetToken`)*: Unnecessary schema duplication given `Verification` already has `identifier`, `value`, and `expiresAt`.

## 6. Soft Email Verification, Consent Audit & Anti-Bot Protection

- **Decision**: Implement soft email verification (students get immediate trial access upon signup; a 24h verification email is sent non-blockingly via `sendTransactionalEmail`; an `EmailVerificationBanner` in `app/(dashboard)/layout.tsx` displays a Resend Verification button until verified). Add `termsAcceptedAt DateTime?` to `User` for legal auditability. Include an invisible honeypot field (`website`) on registration and forgot-password forms.
- **Rationale**: Soft verification avoids blocking trial activation if email delivery is delayed or unconfigured in staging, while still establishing verified identity for enterprise readiness. Recording `termsAcceptedAt` provides an explicit compliance timestamp without blocking existing users.
- **Alternatives Considered**:
  - *Hard verification blocking dashboard access*: Rejected to preserve frictionless student onboarding.
  - *Cloudflare Turnstile CAPTCHA*: Rejected for now to avoid external widget key dependencies, using honeypot + DB rate limiting instead.
