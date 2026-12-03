# Data Model & Validation Specification

**Feature**: `009-prod-fixes-enterprise-auth` | **Date**: 2026-12-03

## 1. Prisma Schema Changes (`prisma/schema.prisma`)

### 1.1 `User` Model Extension

Add legal consent audit timestamp while preserving all existing fields and relations:

| Field | Type | Constraints / Default | Purpose |
|---|---|---|---|
| `termsAcceptedAt` | `DateTime?` | Nullable (set on new registrations) | Records exact UTC timestamp when user accepted Terms of Service & Privacy Policy |
| `emailVerified` | `Boolean` | Existing, `@default(false)` | Tracks whether email/password user clicked 24h verification link (admins/OAuth/seeded = `true`) |

### 1.2 New `AuthRateLimit` Model (`@@map("auth_rate_limits")`)

| Field | Type | Constraints / Default | Purpose |
|---|---|---|---|
| `key` | `String` | `@id` | Composite key, e.g. `login:ip:<ip>`, `login:acct:<email>:<ip>`, `register:ip:<ip>`, `forgot:email:<email>`, `forgot:ip:<ip>`, `reset:ip:<ip>`, `resend:email:<email>` |
| `count` | `Int` | `@default(0)` | Attempt count within current sliding/fixed window |
| `windowStart` | `DateTime` | `@default(now())` | Start timestamp of active rate-limit window |
| `lockedUntil` | `DateTime?` | Nullable | Lockout expiration timestamp (used for repeated failed logins) |
| `updatedAt` | `DateTime` | `@updatedAt` | Last modification timestamp (supports periodic cleanup) |

Index: `@@index([windowStart])`

**Migration Rule**: Must be accompanied by a formal Prisma SQL migration under `prisma/migrations/<timestamp>_add_auth_rate_limit_and_terms_accepted/migration.sql`.

### 1.3 Reused `Verification` Model (`@@map("verification")`)

Existing fields: `id`, `identifier`, `value`, `expiresAt`, `createdAt`, `updatedAt`.

- **Email Verification Tokens**:
  - `identifier`: `verify-email:<normalized_email>`
  - `value`: SHA-256 hex digest of raw 32-byte random hex token
  - `expiresAt`: `now + 24 hours`
- **Password Reset Tokens**:
  - `identifier`: `password-reset:<normalized_email>`
  - `value`: SHA-256 hex digest of raw 32-byte random hex token
  - `expiresAt`: `now + 1 hour`
- **State Transitions**:
  - Creating a new token for an `identifier` replaces any prior unconsumed tokens for that same `identifier`.
  - Validating a token verifies `sha256(rawToken) === value` and `expiresAt > now`.
  - Consuming a token deletes the `Verification` row atomically within a database transaction so it is strictly single-use.

## 2. Zod v4 Validation Rules (`features/auth/schemas/auth.schema.ts`)

- **Email Normalization**: `z.string().trim().toLowerCase().email("Please enter a valid email address")`
- **Strong Password (`strongPasswordSchema`)**:
  - Minimum 8 characters, maximum 128 characters
  - At least one uppercase letter (`[A-Z]`)
  - At least one lowercase letter (`[a-z]`)
  - At least one digit (`[0-9]`)
  - At least one special character (`[^A-Za-z0-9]`)
- **Registration (`registerSchema`)**:
  - `fullName`: trimmed string, min 2, max 100
  - `email`: normalized email (plus disposable domain rejection)
  - `password`: `strongPasswordSchema`
  - `confirmPassword`: must equal `password`
  - `acceptTerms`: `z.literal(true)`
  - `website` (honeypot): optional string (if non-empty, rejected server-side)
- **Login (`loginSchema`)**:
  - `email`: normalized email
  - `password`: non-empty string (min 1)
  - `rememberMe`: `z.boolean().optional().default(true)`
- **Forgot Password (`forgotPasswordSchema`)**:
  - `email`: normalized email
  - `website` (honeypot): optional string
- **Reset Password (`resetPasswordSchema`)**:
  - `token`: non-empty string
  - `password`: `strongPasswordSchema`
  - `confirmPassword`: must equal `password`

## 3. Rate-Limit & Lockout Policy (`features/auth/lib/rate-limit.ts`)

| Action | Scope Key | Max Attempts | Window | Lockout / Block Behavior |
|---|---|---|---|---|
| `login` (failed) | `login:acct:<email>:<ip>` | 5 failures | 15 minutes | 15-minute `lockedUntil` lockout; reset on valid login |
| `register` | `register:ip:<ip>` | 5 requests | 60 minutes | HTTP 429 with `Retry-After` header |
| `forgot-password` | `forgot:email:<email>` / `forgot:ip:<ip>` | 3 / email, 10 / IP | 15m / 60m | HTTP 429 with `Retry-After` header |
| `reset-password` | `reset:ip:<ip>` | 5 attempts | 15 minutes | HTTP 429 with `Retry-After` header |
| `resend-verification` | `resend:email:<email>` | 3 requests | 15 minutes | HTTP 429 with `Retry-After` header |
