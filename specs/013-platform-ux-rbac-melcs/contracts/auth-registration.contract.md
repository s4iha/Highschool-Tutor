# Contract: Google OAuth Reliability & Viewport-Fit Registration

**Feature**: `013-platform-ux-rbac-melcs` | **Covers**: FR-004, FR-015

---

## 1. Better Auth Google OAuth Configuration Contract (`features/auth/lib/auth.ts`)

1. **Canonical `baseURL` & `trustedOrigins`**:
   - Resolve `baseURL` from `process.env.BETTER_AUTH_URL || process.env.NEXTAUTH_URL || "http://localhost:3000"`, normalized with `.replace(/\/+$/, "")` to prevent double-slash or mismatched `redirect_uri` values.
   - Define `trustedOrigins` dynamically from the resolved `baseURL` origin (plus `http://localhost:3000` / `http://127.0.0.1:3000` in non-production, and both `www` / apex if configured via `NEXT_PUBLIC_APP_URL`).
2. **Google Social Provider Options**:
   - `clientId`, `clientSecret`, `overrideUserInfoOnSignIn: true`, `prompt: "select_account"` (prevents silent stale Google session conflicts and lets users pick the intended Gmail account).
3. **Trusted Automatic Account Linking**:
   ```ts
   account: {
     accountLinking: {
       enabled: true,
       trustedProviders: ["google"],
       allowDifferentEmails: false,
     },
   }
   ```
   - In `databaseHooks.user.create.after` and/or `databaseHooks.account.create.after`: when a `google` account is linked to an existing `User` (e.g., previously registered via `/api/auth/register` with `emailVerified: false`), ensure `emailVerified` is set to `true` and `Profile` + `UserRole(STUDENT)` records exist via `upsert`.
4. **Error Routing & Upstream Diagnostics**:
   - Configure `onAPIError: { errorURL: "/login" }`.
   - Wrap or hook OAuth callback failures so Better Auth logs the exact upstream error code/message (`invalid_grant`, `redirect_uri_mismatch`, `invalid_client`, etc.) server-side via `console.error("[Auth OAuth Error]", ...)` without leaking secrets or showing raw `/api/auth/error?error=invalid_code`.

---

## 2. Client Sign-In & Error Recovery Contract (`features/auth/components/AuthPage.tsx`)

1. **Single-Flight Submission Lock**:
   - Guard `handleGoogleSignIn` with a synchronous `useRef<boolean>` lock (`googleInFlightRef`) in addition to React `isGoogleLoading` state so rapid double-clicks cannot fire parallel OAuth state requests and invalidate the authorization code.
   - Pass `errorCallbackURL: "/login"` in `authClient.signIn.social({ provider: "google", callbackURL: ..., errorCallbackURL: "/login" })`.
2. **Friendly OAuth Error Mapping on `/login`**:
   - Map `searchParams.get("error")` codes (`invalid_code`, `state_mismatch`, `unable_to_link_account`, `access_denied`, `oauth_error`, etc.) into clear, student-friendly banner + toast messages (e.g., for `invalid_code`: *"Google sign-in expired or was already used. Please click Continue with Google once to try again."*), clearing the loading state cleanly.

---

## 3. Registration Form Viewport-Fit Contract (`features/auth/components/AuthPage.tsx`)

### Breakpoint & Layout Behavior
- **Standard Laptop / Desktop (`md`: `>= 768px`, tested at `1280×720` and `1440×900`)**:
  - Outer container centers the split card without capping the card to `max-h-[94vh] overflow-hidden` / `overflow-y-auto` in a way that creates an internal vertical scrollbar.
  - All registration controls (Brand Header, Title, Full Name, Email, Password + inline strength bar, Confirm Password, Terms checkbox, Create Account CTA, Google CTA, Footer) MUST be simultaneously visible inside `window.innerHeight` (`scrollHeight <= clientHeight`, no internal form scroll container overflowing).
  - Form input layout uses `grid grid-cols-1 sm:grid-cols-2 gap-2.5`:
    - Pair 1: `Full Name` (`#auth-fullname`) | `Email Address` (`#auth-email`)
    - Pair 2: `Password` (`#auth-password`) | `Confirm Password` (`#auth-confirm-password`)
  - Password Strength Indicator:
    - Compact 4-segment bar + strength label + single-line concise missing-rule summary (e.g., `"Add: uppercase, symbol"`) rather than an expanding 5-row grid, with full 5-rule checklist available via an on-focus/hover tooltip or popover (`aria-describedby`) so typing a password never expands the form beyond 1 viewport.
- **Mobile (`< 640px`, tested at `390×844`)**:
  - Inputs stack cleanly (`grid-cols-1`) with comfortable touch targets (`h-9`+) and zero horizontal overflow (`scrollWidth <= clientWidth`).
