# Validation Quickstart: Platform UX, Strict RBAC, MELCs Alignment & Quality Overhaul

**Feature**: `013-platform-ux-rbac-melcs` | **Date**: 2026-12-04

This guide documents runnable validation checks proving all requirements in [spec.md](./spec.md) work end-to-end once implementation is complete. See [data-model.md](./data-model.md) and [contracts/](./contracts) for full schema and interface details.

---

## 1. Prerequisites & Database Migration

1. Ensure PostgreSQL 15+ is running and environment variables (`DATABASE_URL`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`) are configured.
2. Apply the tracked Prisma migration and verify schema sync:
   ```bash
   npx prisma migrate dev
   npx prisma generate
   ```
3. Install browser binaries for Playwright E2E verification (once dependencies are installed):
   ```bash
   npx playwright install chromium
   ```

---

## 2. End-to-End Verification Scenarios

### Scenario A — Google OAuth & Viewport-Fit Registration (`SC-001`, `SC-002`)
1. Open `/register` at `1280×720` and `1440×900`. Confirm all fields (Full Name, Email, Password, Confirm Password, Terms checkbox, Create Account, Continue with Google) fit inside a single viewport with zero internal or vertical scrolling. Type a password and confirm the inline strength bar updates without causing overflow.
2. Open `/login`, click **Continue with Google**, and confirm Google opens account selection (`prompt=select_account`). Complete sign-in with:
   - A new Gmail account → creates `User` + `Profile` + `UserRole(STUDENT)` and lands on `/dashboard`.
   - A Gmail account matching an existing email/password user → links cleanly, marks `emailVerified = true`, and preserves prior data without `CODE: invalid_code`.
3. Trigger a simulated OAuth callback error (e.g., `/api/auth/callback/google?error=invalid_code&state=...`) → verify redirect to `/login` with a friendly error notice instead of a raw error page.

### Scenario B — Strict Admin RBAC, Deduplication, Contrast & Lesson Config (`SC-003`–`SC-006`)
1. Sign in as an `ADMIN` user:
   - Sidebar displays ONLY Overview & KPIs, Lesson Directory, Quiz Config, and Announcements.
   - Navigating directly to `/admin/students`, `/admin/team`, or `/admin/settings` redirects to `/admin`.
   - Calling `GET /api/v1/admin/students` or `GET /api/v1/admin/settings` returns `403`.
   - Editing quiz parameters on `/admin/quiz-config` and lesson counts (global or per-subject override) on `/admin/lessons` succeeds (`200`).
2. Open `/admin/quiz-config` subject dropdown:
   - Confirm **228** canonical entries (no `G7-T1-MATH` duplicates next to `G7-Q1-MATH`).
   - Toggle Light Mode and Dark Mode on a question with a highlighted correct answer and verify >= 4.5:1 text contrast.
3. Update `targetLessonsPerSubject` (or set a per-subject override on `/admin/lessons`):
   - Confirm non-curated `CachedLesson` rows with mismatched counts become stale and regenerate to the new count on next visit, while `isAdminCurated: true` outlines remain preserved.

### Scenario C — Landing Page, Dynamic Settings Sync & MELCs Scopes (`SC-007`, `SC-010`)
1. As `SUPER_ADMIN`, change `trialDurationDays` (e.g., `30` → `14`) and `monthlyPricePhp` in `/admin/settings`.
2. Reload `/`:
   - Confirm Hero CTA, `StatsBar` (`107` DepEd Subjects, `3,878` Official MELCs, dynamic Lesson Modules, `14 Days` Free Trial), `TrialNoticeSection`, `CtaBanner`, and `/terms` all reflect `14 Days` immediately.
   - Confirm the new **DepEd MELCs Alignment** section appears after Overview/About.
   - Confirm **Learning Pipeline** shows the 5-step flow starting with `"Select Subject"` (no interactive quiz widget, no `"MELCs"` in step label).
   - Hover over all track cards in `'Explore Subjects by Academic Track & Strand'`; confirm all 9 tracks appear and directional arrows remain centered inside their circular badges.
3. Visit `/tracks/stem`, `/tracks/arts-design-track`, and `/subjects/g7-q1-eng`: confirm official DepEd MELCs competencies, CG codes, Standards, and live configured lesson counts render accurately, and DepEd transmutation is framed as a **Written-Work & Exam Readiness Estimator**.

### Scenario D — Adaptive AI Prompts & Zero-`Sparkles` Iconography (`SC-008`, `SC-009`)
1. Open an **English** lesson and quiz question → open **AI Study Prompts** and **AI Tutor Drawer**. Confirm zero `"formula"` or `"practice problem and solution"` prompts appear; confirm grammar/textual prompts appear instead.
2. Open a **Mathematics** lesson/question → confirm formula/step-by-step derivation prompts appear.
3. Run `npm run test:unit` to confirm the zero-`Sparkles` regression test passes with 0 occurrences.

---

## 3. Automated Quality Gate Commands (`SC-011`)

Run the full verification suite cleanly with zero errors:

```bash
npm run lint
npx tsc --noEmit
npm run test:unit
npm run test:integration
npm run test:e2e
npm run build
```
