# Feature Specification: Production Fixes & Enterprise Authentication

**Feature Branch**: `009-prod-fixes-enterprise-auth`

**Created**: 2026-12-03

**Status**: Draft

**Input**: User description: "1. MUST fix why the super admin account is not working in production. 2. Why there is a gemini error when the quiz questions is being generated, I think an error from the GEMINI_API is being displayed but I cannot test it since all of the test accounts that I have have expired. 3. MUST fix why the payment checkout functionality is not working (see image). 4. MUST improve the registration form and have it production and enterprise-ready. Add validation, rate limits, forgot password, and etc."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Production Super Admin Provisioning & Access (Priority: P1)

Platform operators deploy HighSchool Tutor to production and need the designated Super Admin account to be automatically provisioned, synchronized with the deployment's administrator credentials, and immediately usable to sign in to the Admin Portal—including reactivating or extending expired student trial accounts for QA and support.

**Why this priority**: Without a working Super Admin account in production, operators cannot manage students, inspect billing, configure platform settings, or reactivate expired test accounts to verify other production workflows.

**Independent Test**: Can be fully tested by deploying or running the production provisioning step with configured administrator credentials, signing in at the login screen with case-insensitive email input, accessing the Admin Portal, and reactivating an expired student trial account.

**Acceptance Scenarios**:

1. **Given** the production environment is configured with administrator email and password credentials, **When** a deployment completes, **Then** the Super Admin account exists with the administrator role, verified status, completed onboarding, and credentials matching the deployment configuration.
2. **Given** an existing Super Admin account whose configured credentials are updated in a subsequent deployment, **When** the deployment completes, **Then** the Super Admin account is synchronized idempotently without duplicating users or losing existing portal data.
3. **Given** a Super Admin enters their email with mixed casing (e.g., `Admin@HighSchoolTutor.ph`) and valid password on the login form, **When** they submit the form, **Then** they are authenticated and redirected to the Admin Portal.
4. **Given** a non-administrator student attempts to navigate to any Admin Portal route, **When** the request is processed, **Then** access is denied and the user is redirected to the student dashboard.
5. **Given** an operator needs to recover or re-verify administrator access in a live production container, **When** they invoke the administrative provisioning command, **Then** it executes idempotently and confirms administrator readiness.

---

### User Story 2 - Reliable Payment Checkout Initialization (Priority: P1)

Authenticated students who want to upgrade from a free trial (or expired trial) to a Monthly or Annual subscription select a plan and are redirected seamlessly to the hosted payment checkout page without encountering 404 or missing-configuration errors.

**Why this priority**: Broken checkout directly blocks revenue conversion and prevents expired trial users from upgrading to paid access.

**Independent Test**: Can be fully tested by signing in as a student, initiating a Monthly or Annual upgrade, verifying a hosted checkout URL is returned without error, and confirming a pending transaction record is created with any active referral attribution preserved.

**Acceptance Scenarios**:

1. **Given** an authenticated student selects a Monthly or Annual subscription plan, **When** they initiate checkout, **Then** a hosted checkout session is created via the valid payment gateway endpoint and the student is redirected to the hosted checkout page.
2. **Given** the merchant account only has specific payment methods activated in production, **When** the allowed payment methods are configured for the environment, **Then** checkout initialization requests only those configured payment methods (defaulting to GCash, Maya, Card, QR Ph, GrabPay, and Online Banking when not overridden).
3. **Given** a student arrived via an affiliate referral link or entered a valid referral code, **When** checkout is initialized, **Then** the referral attribution is validated, attached to the pending transaction and checkout metadata, and preserved through payment completion.
4. **Given** the payment gateway rejects a request or is misconfigured, **When** checkout fails, **Then** the student sees a clear, actionable error message and no orphaned pending transaction is recorded.

---

### User Story 3 - Resilient AI Quiz Generation Without 502 Interruptions (Priority: P1)

Students opening a lesson quiz receive generated questions reliably—even when the upstream AI service experiences transient 502/5xx gateway errors, rate limits, or timeouts—by using the upgraded primary model with automatic backoff retries and a secondary fallback model.

**Why this priority**: Quiz generation is the core learning experience; transient 502 errors from the AI provider currently strand students with raw upstream error text instead of delivering practice quizzes.

**Independent Test**: Can be fully tested by requesting a quiz for an uncached lesson under normal conditions (verifying primary model generation) and under simulated 502/timeout conditions (verifying automatic retry, fallback model execution, and friendly error messaging when all providers fail).

**Acceptance Scenarios**:

1. **Given** a student requests a quiz for a lesson with no cached question pool, **When** the primary AI model (`gemini-3.8-flash` by default, configurable per environment) is healthy, **Then** the system generates, validates, formats, caches, and delivers the quiz questions cleanly.
2. **Given** the primary AI model returns a transient server error (HTTP 500, 502, 503, 504), rate-limit error (HTTP 429), or request timeout, **When** quiz generation or AI tutoring is running, **Then** the system automatically retries with exponential backoff before failing.
3. **Given** the primary AI model continues to fail with transient errors after retries, **When** a secondary fallback model (`gemini-3.5-flash-lite` by default, configurable per environment) is available, **Then** the system transparently falls back to the secondary model to complete the request.
4. **Given** both primary and fallback AI models fail after all retries, **When** the error reaches the student interface, **Then** the student sees a clear, human-friendly retryable message (never raw HTML or upstream stack traces), while full diagnostic details are recorded in server logs.

---

### User Story 4 - Enterprise-Ready Registration, Verification, Recovery & Abuse Protection (Priority: P2)

Prospective students register through an enterprise-grade onboarding entry point featuring strict validation, live password strength feedback, mandatory legal consent, soft email verification, self-service password reset, persistent session preferences, and automated abuse protection.

**Why this priority**: Public authentication endpoints currently lack strong password enforcement, confirmation matching, legal consent capture, working password recovery, and rate-limiting protections required for enterprise production traffic.

**Independent Test**: Can be fully tested by registering a new account (verifying field validation, strength meter, consent requirement, honeypot, and rate limits), receiving and clicking the verification link, testing "Remember me" session behavior, and completing the end-to-end Forgot Password -> Reset Password -> Login flow.

**Acceptance Scenarios**:

1. **Given** a visitor is on the registration page, **When** they fill out the form, **Then** they must provide Full Name, Email (trimmed, normalized case-insensitively, and checked against disposable domains), Password (minimum 8 characters including uppercase, lowercase, number, and special character with a live strength indicator), Confirm Password (matching Password), and explicit agreement to the Terms of Service and Privacy Policy.
2. **Given** a visitor completes valid registration, **When** their account is created, **Then** they receive immediate trial access, are directed into onboarding (collecting school and grade level), and receive a 24-hour email verification link; until verified, a banner on their workspace allows resending the verification email (subject to rate limits).
3. **Given** a user clicks "Forgot password?" on the login page, **When** they submit their email address, **Then** the system always returns a non-enumerating confirmation message and, if the account exists, sends a single-use password reset link valid for 1 hour.
4. **Given** a user opens a valid password reset link, **When** they enter and confirm a new password meeting the strong password policy, **Then** their password is updated, the reset token is invalidated so it cannot be reused, and they can sign in with the new password.
5. **Given** a user signs in with "Remember me for 30 days" checked versus unchecked, **When** the session is issued, **Then** the session lifetime persists for 30 days when checked and 7 days when unchecked.
6. **Given** an automated bot or abusive client submits repeated requests to registration, login, forgot-password, reset-password, or resend-verification, **When** rate-limit thresholds or honeypot checks are triggered, **Then** the request is blocked with clear wait-time guidance (or silent/safe rejection for bots) and repeated failed logins trigger a temporary account lockout.

---

### Edge Cases

- **Case-variant duplicate emails**: Registering `Student@School.edu.ph` when `student@school.edu.ph` already exists must be treated as the same account and rejected with a conflict notice rather than creating duplicate records.
- **Expired or reused verification/reset tokens**: Clicking a verification link older than 24 hours, a reset link older than 1 hour, or an already-consumed token must display a clear explanation and offer a way to request a fresh link.
- **Account lockout after repeated failed logins**: Exceeding the failed login threshold temporarily locks password attempts for that account/IP combination while clearly informing the user how long to wait or offering password reset.
- **Honeypot bot submissions**: Public auth forms include a hidden field that human users leave blank; submissions populating it are rejected without creating accounts or sending emails.
- **Upstream 502 followed by fallback recovery**: If the primary AI model returns 502 on all retries but the fallback model succeeds, the student receives the quiz seamlessly without any error banner.
- **Unactivated payment method in production**: If the merchant's payment gateway account has not enabled a specific payment method (e.g., GrabPay or DOB), overriding the configured payment method list prevents 4xx/404/validation failures at checkout.
- **Redeployment with rotated admin credentials**: Updating the deployment's administrator password and redeploying updates the existing Super Admin's password without failing on unique-email conflicts.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every production deployment MUST automatically provision and synchronize the Super Admin account using the environment's configured administrator email and password, ensuring the account has the administrator role, verified email status, and completed onboarding.
- **FR-002**: The production container runtime MUST include an idempotent administrative recovery utility so operators can verify or reset Super Admin access on demand.
- **FR-003**: Authentication endpoints MUST normalize email addresses (trim whitespace and lowercase) for lookup, registration, and login so case variations do not cause false "invalid credentials" or duplicate accounts.
- **FR-004**: Protected administrator routes MUST strictly verify administrator role membership and redirect unauthorized or unauthenticated visitors appropriately.
- **FR-005**: Payment checkout initialization MUST call the valid hosted checkout session endpoint and ensure all required payment gateway and application URL configurations are wired into the production environment.
- **FR-006**: Payment checkout MUST support configuring allowed payment method types per environment, defaulting to `qrph`, `card`, `gcash`, `paymaya`, `grab_pay`, and `dob` when no override is provided.
- **FR-007**: Checkout initialization MUST continue validating referral codes, attaching referral metadata, and recording pending payment transactions only after a valid checkout session is created.
- **FR-008**: AI quiz generation and tutoring MUST use `gemini-3.8-flash` as the default primary model, overridable via environment configuration.
- **FR-009**: AI service calls MUST enforce a request timeout and automatically retry transient failures (HTTP 429, 500, 502, 503, 504, and network/timeout errors) using exponential backoff.
- **FR-010**: When the primary AI model exhausts retries on transient or model-availability failures, the AI service MUST automatically fall back to a configurable secondary model (`gemini-3.5-flash-lite` by default).
- **FR-011**: Student-facing quiz and tutoring interfaces MUST display sanitized, human-friendly, retryable error messages when AI generation fails, while full upstream error details are logged server-side.
- **FR-012**: The registration form MUST collect Full Name, Email, Password, Confirm Password, and mandatory Terms of Service & Privacy Policy acceptance, while keeping school and grade level collection in post-registration onboarding.
- **FR-013**: Registration and password-reset flows MUST enforce a strong password policy (minimum 8 characters, at least one uppercase letter, one lowercase letter, one digit, and one special character) with real-time client-side strength feedback and identical server-side validation.
- **FR-014**: Registration MUST continue blocking known disposable or temporary email domains and returning clear validation feedback.
- **FR-015**: Newly registered email/password accounts MUST be granted immediate trial access (soft verification) while receiving a 24-hour email verification link; unverified users MUST see a persistent/dismissible verification reminder with a rate-limited Resend Verification action.
- **FR-016**: The login page MUST provide a working Forgot Password flow where submitting an email returns a non-enumerating confirmation message and dispatches a single-use, 1-hour password reset link when an account exists.
- **FR-017**: The Reset Password flow MUST validate token authenticity and expiration, enforce the strong password policy, update the user's credentials, and invalidate the token immediately upon use.
- **FR-018**: The login form's "Remember me for 30 days" option MUST control session duration (30 days when checked, 7 days when unchecked).
- **FR-019**: Persistent, database-backed rate limiting MUST protect registration, login, forgot-password, reset-password, and verification-resend actions by client IP and target email, returning clear retry-after guidance when limits are exceeded.
- **FR-020**: Repeated failed login attempts MUST trigger a temporary account/IP lockout period, and public authentication forms MUST include an invisible honeypot field to block automated bot submissions.

### Key Entities

- **Administrator Account**: Platform operator user record with elevated administrative privileges, verified status, and credentials synchronized from deployment configuration.
- **Checkout Session & Payment Transaction**: Hosted payment session created for a subscription upgrade, tracking plan, amount, currency, referral attribution, gateway session identifier, and fulfillment status.
- **AI Quiz Generation Request**: Request to produce curriculum-aligned quiz questions for a subject and lesson, governed by primary/fallback model configuration, retry policy, and response caching.
- **User Account & Profile**: Student or administrator identity storing normalized email, full name, verification status, password credential, onboarding state, and role assignments.
- **Verification & Password Reset Token**: Time-limited, single-use cryptographic token bound to a user email/account and purpose (email verification at 24h TTL or password reset at 1h TTL).
- **Rate Limit & Login Attempt Record**: Persistent counter and window timestamp keyed by action type, client IP, and/or normalized email to enforce throttling and temporary lockouts across server restarts.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Super Admin authentication succeeds on 100% of production deployments with configured credentials, allowing operators to access the Admin Portal and manage student trials within 1 minute of deployment completion.
- **SC-002**: 100% of valid Monthly and Annual checkout initializations from authenticated students redirect to a hosted checkout page with zero HTTP 404 endpoint errors.
- **SC-003**: Transient AI provider 502/5xx or timeout errors recover automatically via retry or fallback model without surfacing raw upstream error pages to students, reducing unrecoverable quiz generation failures during transient outages to near zero.
- **SC-004**: 100% of new email/password registrations enforce full name, strong password criteria, password confirmation, disposable-email rejection, and Terms/Privacy consent before account creation.
- **SC-005**: Users can complete self-service password recovery (request reset link, receive email, set new password, and sign in) in under 2 minutes without administrator intervention.
- **SC-006**: Automated abuse attempts exceeding configured per-IP or per-email thresholds are throttled or locked out 100% of the time, persisting across application restarts.

## Assumptions

- Production email delivery is configured via the existing transactional email service (using `RESEND_API_KEY` and `EMAIL_FROM`), with graceful console-logging fallback in local development when no API key is set.
- Database-backed rate limiting and token storage will use the existing primary relational database without introducing external cache infrastructure (such as Redis).
- The configured Google Gemini API key in production has access to `gemini-3.8-flash` and `gemini-3.5-flash-lite` (or operator-specified `GEMINI_MODEL` / `GEMINI_FALLBACK_MODEL` overrides).
- The production PayMongo merchant account has `PAYMONGO_SECRET_KEY` and `PAYMONGO_WEBHOOK_SECRET` configured in the deployment environment.
