# Quickstart Validation Guide: Production Fixes & Enterprise Auth

**Feature**: `009-prod-fixes-enterprise-auth` | **Date**: 2026-12-03

## Prerequisites

1. Ensure PostgreSQL is running and `DATABASE_URL` is configured in `.env.local`.
2. Ensure required environment variables from `.env.example` are set (at minimum `DATABASE_URL`, `AUTH_SECRET` / `JWT_SECRET`, `GEMINI_API_KEY`, `PAYMONGO_SECRET_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`; `RESEND_API_KEY` is optional in local dev and falls back to console logging).

## 1. Database Migration & Admin Provisioning

1. Apply Prisma migrations and regenerate client:
   ```bash
   npx prisma migrate dev
   npx prisma generate
   ```
2. Run the idempotent admin provisioning script:
   ```bash
   npx tsx scripts/ensure-admin.ts --reset-password
   ```
   **Expected**: Console confirms Super Admin user created/updated with `ADMIN` role and `hasOnboarded: true`.

## 2. Automated Verification Gates

Run all unit/contract tests, linter, and production build:

```bash
npm test
npm run lint
npm run build
```

**Expected**: All Jest suites pass with 0 failures, ESLint passes with 0 errors, and Next.js production build completes cleanly.

## 3. End-to-End Functional Scenarios

### Scenario A: Super Admin Login & Trial Reactivation (US1)
1. Navigate to `/login` and enter the configured `ADMIN_EMAIL` in mixed case (e.g., `ADMIN@HIGHSCHOOLTUTOR.PH`) and `ADMIN_PASSWORD`.
2. **Expected**: Authenticated and redirected to `/admin`. Navigating to `/admin/students` allows viewing and reactivating expired student trials.

### Scenario B: PayMongo Checkout Initialization (US2)
1. Sign in as a student and navigate to `/dashboard` (or pricing upgrade modal).
2. Click upgrade on Monthly or Annual plan.
3. **Expected**: `POST /api/v1/billing/checkout/create-session` calls PayMongo `/v1/checkout_sessions` (no 404) and returns `200` with a valid `checkoutUrl` (when `PAYMONGO_SECRET_KEY` is valid).

### Scenario C: Gemini 502 Resilience & Fallback (US3)
1. Run `npm test -- tests/unit/geminiResilience.test.ts` (or trigger quiz generation for an uncached lesson).
2. **Expected**: Primary model `gemini-3.8-flash` is used first; simulated HTTP `502` responses trigger exponential backoff retries and automatic fallback to `gemini-3.5-flash-lite`; total outage returns a clean, retryable message without raw HTML.

### Scenario D: Enterprise Registration, Soft Verification, Recovery & Rate Limits (US4)
1. Navigate to `/register`. Verify Full Name, Email, strong Password (with live strength indicator), Confirm Password, and Terms/Privacy checkbox are required.
2. Register a new account. **Expected**: Redirected into onboarding/dashboard with an `EmailVerificationBanner` visible and a verification link logged to console (or sent via Resend).
3. Open the logged `/verify-email?token=...` link. **Expected**: Email is marked verified and banner disappears.
4. Sign out, click **Forgot password?** on `/login`, and submit the email. **Expected**: Generic confirmation shown and 1h reset link logged/emailed.
5. Open `/reset-password?token=...`, set a new strong password, and sign in with the new password.
6. Attempt 5+ failed logins or 6+ rapid registrations. **Expected**: HTTP `429` returned with `Retry-After` guidance and persisted in `auth_rate_limits`.
