# Security, RBAC & Authentication Architecture

This document defines the role-based access control (RBAC) boundaries, Better Auth session/OAuth hardening, and secret-file guardrails enforced across HighSchool Tutor.

---

## 1. Strict Administrative RBAC Permission Matrix

Admin access uses two distinct privileged roles defined in `features/auth/lib/rbac.ts` and enforced in both Server Components (`requireAdminPage()`, `requireSuperAdminPage()`) and API Route Handlers (`requireAdmin()`, `requireSuperAdmin()`):

| Console Section / Route | `STUDENT` | `ADMIN` | `SUPER_ADMIN` | Backing Guard |
| --- | --- | --- | --- | --- |
| Overview & KPIs (`/admin`, `/api/v1/admin/metrics`, `/api/v1/admin/activity`) | 403 / Redirect | Allowed | Allowed | `requireAdminPage()` / `requireAdmin()` |
| Lessons & Lesson Config (`/admin/lessons`, `/api/v1/admin/lessons*`, `/api/v1/admin/lesson-config`) | 403 / Redirect | Allowed | Allowed | `requireAdminPage()` / `requireAdmin()` |
| Quiz Config & Settings (`/admin/quiz-config`, `/api/v1/admin/quiz-config*`) | 403 / Redirect | Allowed | Allowed | `requireAdminPage()` / `requireAdmin()` |
| Announcements (`/admin/announcements`, `/api/v1/admin/announcements*`) | 403 / Redirect | Allowed | Allowed | `requireAdminPage()` / `requireAdmin()` |
| Students & Subscriptions (`/admin/students`, `/api/v1/admin/students*`) | 403 / Redirect | **403 / Hidden** | Allowed | `requireSuperAdminPage()` / `requireSuperAdmin()` |
| Team & Roles (`/admin/team`, `/api/v1/admin/team*`) | 403 / Redirect | **403 / Hidden** | Allowed | `requireSuperAdminPage()` / `requireSuperAdmin()` |
| Pricing & Guardrails (`/admin/settings`, `/api/v1/admin/settings` GET & PATCH) | 403 / Redirect | **403 / Hidden** | Allowed | `requireSuperAdminPage()` / `requireSuperAdmin()` |

Sidebar navigation in `features/admin/components/AdminSidebar.tsx` marks Students & Subs, Team & Roles, and Pricing & Guardrails with `superAdminOnly: true`, while server guards enforce hard `403` / `/admin` redirect boundaries on direct URL or API access.

---

## 2. Better Auth Google OAuth Hardening (`CODE: invalid_code` Prevention)

Google OAuth flows in `features/auth/lib/auth.ts`, `features/auth/lib/oauth-helpers.ts`, `features/auth/lib/oauth-errors.ts`, and `features/auth/components/AuthPage.tsx` implement the following controls:

- **Canonical Origin & `trustedOrigins`**: `normalizeAuthBaseUrl()` strips trailing slashes from `BETTER_AUTH_URL` / `NEXT_PUBLIC_APP_URL` and registers both `localhost` and `127.0.0.1` local origins plus production canonical URLs in `trustedOrigins` so OAuth `redirect_uri` and state cookies match identically across callbacks.
- **Trusted Account Linking**: Configures `account.accountLinking` (`enabled: true`, `trustedProviders: ["google"]`, `allowDifferentEmails: false`, `requireLocalEmailVerified: false`) so Gmail accounts whose `email_verified: true` Google claim matches an existing local account link cleanly instead of throwing `account_not_linked`.
- **Verification Promotion Hook**: Server-side Better Auth `databaseHooks.account.create.after` promotes unverified existing users to `emailVerified: true` once verified via trusted Google OAuth.
- **Consistent Account Selection & Error Redirection**: Sets `prompt: "select_account"` on the Google provider and `onAPIError.errorURL: "/login"`.
- **Single-Flight Client Guard & User-Friendly Error Mapping**: `AuthPage.tsx` uses a `googleInFlightRef` guard preventing duplicate concurrent OAuth code exchanges and translates raw Better Auth codes (`invalid_code`, `state_mismatch`, `account_not_linked`, `access_denied`, `oauth_user_already_exists`) via `mapOAuthErrorCodeToMessage()` into actionable user messages with safe retry instructions.

---

## 3. Promoting Existing Gmail Accounts to `SUPER_ADMIN` in Production

Existing Google OAuth Gmail accounts can be granted `SUPER_ADMIN` privileges without overwriting OAuth links or passwords via three supported mechanisms:

1. **Admin UI (`/admin/team`)**: Sign in as any existing `SUPER_ADMIN`, open `/admin/team`, click **Promote User**, search by the Gmail address, select `SUPER_ADMIN`, and confirm.
2. **Declarative Env Allowlist (`SUPER_ADMIN_EMAILS`)**: Set `SUPER_ADMIN_EMAILS="you@gmail.com,co-admin@gmail.com"` in production environment variables (`docker-compose.prod.yml`). Both `npx prisma db seed` (run on deploy by `db-migrate`) and the Better Auth Google OAuth sign-in hook (`handleGoogleAccountCreated`) automatically attach `SUPER_ADMIN` and mark onboarding complete for matching addresses.
3. **Production CLI (`scripts/promote-super-admin.ts`)**: Run directly inside the deployed container (or with `DATABASE_URL` exported):
   ```sh
   docker exec -it highschool-tutor-app npx tsx scripts/promote-super-admin.ts youraccount@gmail.com
   ```

---

## 4. Environment & Secret File Controls

- Agents and client bundles MUST NEVER expose `.env*` secrets; only server-only modules resolve `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `BETTER_AUTH_SECRET`, and `PAYMONGO_SECRET_KEY`.
- `GET /api/v1/config` exposes solely non-sensitive public configuration fields.
