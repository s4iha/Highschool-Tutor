# Contract: PayMongo Checkout, Gemini Resilience & Production Deploy

**Feature**: `009-prod-fixes-enterprise-auth` | **Date**: 2026-12-03

---

## 1. PayMongo Checkout Client (`lib/paymongo/client.ts`)

- **Create Session Endpoint**: `POST https://api.paymongo.com/v1/checkout_sessions` (fixing the `/v2/` 404 regression).
- **Retrieve Session Endpoint**: `GET https://api.paymongo.com/v1/checkout_sessions/{id}` (unchanged).
- **Payment Methods Configuration**:
  - Default list: `["qrph", "card", "gcash", "paymaya", "grab_pay", "dob"]`.
  - Override via `process.env.PAYMONGO_PAYMENT_METHODS` (comma-separated, trimmed, lowercased, filtered against supported PayMongo method identifiers; falls back to default if empty/unset).
  - Explicit `params.paymentMethodTypes` passed by callers takes precedence over env override.

## 2. Gemini AI Resilience (`features/curriculum/api/gemini-service.ts`)

- **Model Selection**:
  - Primary: `process.env.GEMINI_MODEL || "gemini-3.8-flash"`
  - Fallback: `process.env.GEMINI_FALLBACK_MODEL || "gemini-3.5-flash-lite"`
- **Retry & Timeout Policy**:
  - Request timeout: `45_000` ms (`AbortSignal.timeout(45_000)`).
  - Transient status codes retried: `429`, `500`, `502`, `503`, `504`, plus network `TypeError` and timeout/abort errors.
  - Non-transient 4xx errors (e.g., `400` invalid argument, `401`/`403` invalid API key) fail fast without wasteful retries, except `404` model-not-found which triggers fallback to `GEMINI_FALLBACK_MODEL`.
  - Backoff: Exponential (`2s`, `4s`, with small jitter) up to `maxRetries = 3` on primary, followed by fallback attempt(s) on `GEMINI_FALLBACK_MODEL` if different from primary.
- **Error Sanitization**:
  - Server logs full model name, HTTP status, and truncated upstream body.
  - Thrown error message returned to Server Actions / UI is sanitized and actionable (e.g., `"Our AI tutor service is temporarily busy (upstream error). Please try again in a moment."`), never raw HTML 502 pages or API keys.

## 3. Production Deployment & Super Admin Sync

- **`Dockerfile`**: Runner stage copies `/app/scripts ./scripts` alongside `prisma/` and `node_modules/`.
- **`docker-compose.prod.yml`**:
  - `db-migrate` service receives `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
  - `app` service receives `JWT_SECRET`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`, `PAYMONGO_SECRET_KEY`, `PAYMONGO_WEBHOOK_SECRET`, `PAYMONGO_LIVEMODE`, `PAYMONGO_PAYMENT_METHODS`, `SGWS_API_URL`, `SGWS_API_KEY`, and `SGWS_PRODUCT_SLUG`.
- **`.github/workflows/cd.yml`**:
  - After `npx prisma migrate deploy`, executes:
    `docker --config "$DOCKER_CONFIG_DIR" compose -f docker-compose.prod.yml --env-file .env exec -T app npx tsx scripts/ensure-admin.ts --reset-password`
- **`lib/jwt.ts` & `proxy.ts`**:
  - Secret resolution order: `process.env.JWT_SECRET || process.env.AUTH_SECRET || process.env.BETTER_AUTH_SECRET || "highschool-tutor-secret-key-for-development-only-12345678"`.
