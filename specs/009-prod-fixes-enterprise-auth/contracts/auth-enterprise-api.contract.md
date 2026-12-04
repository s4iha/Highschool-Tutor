# Contract: Enterprise Authentication & Recovery API

**Feature**: `009-prod-fixes-enterprise-auth` | **Date**: 2026-12-03

All endpoints accept and return JSON (`Content-Type: application/json`) unless noted. Rate-limited responses return HTTP `429` with a `Retry-After` header (integer seconds) and `{ error: string, retryAfterSeconds: number }`.

---

## 1. `POST /api/auth/register`

- **Request**: `{ fullName, email, password, confirmPassword, acceptTerms: true, website?: "" }`
- **Behavior**:
  1. Check IP rate limit (`register:ip:<ip>`, 5/60m). Return `429` if exceeded.
  2. If honeypot `website` is non-empty, reject with `400` without creating a user or sending email.
  3. Validate payload via `registerSchema` (returns `400` with field-level/first validation message on failure).
  4. Reject disposable email domains (`422`).
  5. Check normalized email uniqueness (`409` if already registered).
  6. Create `User` (`name: fullName`, `termsAcceptedAt: new Date()`, `emailVerified: false`), `UserRole` (`STUDENT`), and `Profile` (`fullName`, `email`, `hasOnboarded: false`).
  7. Generate 24h verification token and send verification email non-blockingly.
  8. Issue `auth_token` cookie (7-day default) and return `200` `{ success: true, user: { id, email, name, role, emailVerified: false, hasOnboarded: false } }`.

## 2. `POST /api/auth/login`

- **Request**: `{ email, password, rememberMe?: boolean }`
- **Behavior**:
  1. Normalize email (`trim().toLowerCase()`).
  2. Check lockout/rate limit (`login:acct:<email>:<ip>`). If locked (`lockedUntil > now`), return `429` with remaining wait time.
  3. Verify user and bcrypt password hash. On failure, increment failure counter (setting 15m `lockedUntil` on 5th failure within 15m) and return `401`.
  4. On success, clear the failure counter for `login:acct:<email>:<ip>`.
  5. Issue `auth_token` JWT and cookie with lifetime `30d` if `rememberMe !== false`, or `7d` if `rememberMe === false`.
  6. Return `200` `{ success: true, user: { id, email, name, role, emailVerified, hasOnboarded } }`.

## 3. `POST /api/auth/forgot-password`

- **Request**: `{ email, website?: "" }`
- **Behavior**:
  1. Check IP (`10/60m`) and email (`3/15m`) rate limits (`429` if exceeded).
  2. If honeypot `website` is non-empty, return `200` generic success silently without sending email.
  3. Validate email via `forgotPasswordSchema` (`400` if invalid format).
  4. Look up user by normalized email. If found and account has a password (or exists), generate 1h single-use reset token and dispatch reset email to `/reset-password?token=<rawToken>`.
  5. Always return `200` `{ success: true, message: "If an account exists for that email, a password reset link has been sent." }` (non-enumerating).

## 4. `POST /api/auth/reset-password`

- **Request**: `{ token, password, confirmPassword }`
- **Behavior**:
  1. Check IP rate limit (`5/15m`, `429` if exceeded).
  2. Validate via `resetPasswordSchema` (`400` on policy mismatch).
  3. Hash `token` with SHA-256 and find matching `Verification` record (`identifier` starting with `password-reset:`) with `expiresAt > now`. Return `400` if missing or expired.
  4. In a Prisma transaction: update `User.passwordHash`, delete the `Verification` record, and reset any active login lockout for that email.
  5. Return `200` `{ success: true, message: "Password updated successfully. You may now sign in." }`.

## 5. `GET /api/auth/verify-email?token=<rawToken>`

- **Behavior**:
  1. Validate `token` query param (`400` if missing).
  2. Hash `token` with SHA-256 and find matching `Verification` record (`identifier` starting with `verify-email:`) with `expiresAt > now`. Return `400` if invalid/expired.
  3. In a Prisma transaction: update `User.emailVerified = true` for the email, and delete the `Verification` record.
  4. Return `200` `{ success: true, message: "Email verified successfully." }`.

## 6. `POST /api/auth/resend-verification`

- **Auth**: Requires authenticated user (`getCurrentUser()`, `401` otherwise).
- **Behavior**:
  1. If `user.emailVerified` is already `true`, return `200` `{ success: true, alreadyVerified: true }`.
  2. Check rate limit (`resend:email:<email>`, `3/15m`, `429` if exceeded).
  3. Generate fresh 24h verification token and dispatch verification email.
  4. Return `200` `{ success: true, message: "Verification email sent." }`.

## 7. `GET /api/user/me` (Update)

- **Addition**: Include `emailVerified: boolean` on `response.user` (and `SessionUser` in `features/auth/lib/session.ts`) so client components (`EmailVerificationBanner`) know verification state via TanStack Query without extra requests.
