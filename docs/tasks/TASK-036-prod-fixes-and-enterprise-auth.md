# Task 036 - Production Fixes & Enterprise Authentication

**Skills to be used**: `senior-backend`, `security-and-hardening`, `frontend-ui-engineering`, `design-taste-frontend`, `color-theory`, `dark-mode-generation`, `ci-cd-and-automation`, `test-driven-development`, `systematic-debugging`

## Description

Resolve three critical production blockers and upgrade authentication to enterprise readiness (per `specs/009-prod-fixes-enterprise-auth/`):

1. **Super Admin Provisioning in Production**: Pass `ADMIN_EMAIL` / `ADMIN_PASSWORD` to `db-migrate`, copy `scripts/` into the Docker runner image, execute idempotent `ensure-admin.ts --reset-password` in CD, unify `JWT_SECRET` fallback across `lib/jwt.ts` and `proxy.ts`, and normalize email inputs.
2. **PayMongo Checkout 404 Fix**: Update `createPayMongoCheckoutSession` to `/v1/checkout_sessions`, add `PAYMONGO_PAYMENT_METHODS` env configuration, and wire PayMongo/SGWS environment variables into `docker-compose.prod.yml`.
3. **Gemini 502 Resilience & Model Upgrade**: Upgrade primary model to `gemini-3.8-flash`, add 45s timeout and exponential backoff retries on `429`/`5xx`/timeouts, fall back to `gemini-3.5-flash-lite`, and sanitize student-facing errors.
4. **Enterprise Registration, Verification, Recovery & Rate Limits**: Add `termsAcceptedAt` + `AuthRateLimit` schema & formal Prisma migration, strong password policy + live strength meter, Confirm Password, Terms/Privacy consent, soft 24h email verification + `EmailVerificationBanner`, 1h single-use Forgot/Reset Password flow, wired `rememberMe` (30d vs 7d), DB-backed rate limits, login lockout, and honeypot bot protection.

## Verification Checklist

- [x] Formal Prisma migration created (`20261203160000_add_auth_rate_limit_and_terms_accepted`) and `npx prisma generate` succeeds
- [x] Production Super Admin sync wired in `Dockerfile`, `docker-compose.prod.yml`, `cd.yml`, `lib/jwt.ts`, `proxy.ts`, and `ensure-admin.ts`
- [x] PayMongo checkout targets `/v1/checkout_sessions` and supports `PAYMONGO_PAYMENT_METHODS`
- [x] Gemini service uses `gemini-3.8-flash` with 502/5xx retries and `gemini-3.5-flash-lite` fallback
- [x] Enterprise registration, soft verification, forgot/reset password, `rememberMe`, rate limits, lockout, and honeypot implemented
- [x] `npm test`, `npm run lint`, and `npm run build` pass cleanly without errors
