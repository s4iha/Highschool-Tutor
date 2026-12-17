# Interface Contract: Free Tier All-Access Toggle & Dynamic Entitlement Enforcement

**Feature Branch**: `016-free-tier-toggle-cta-mobile-centering`  
**Date**: 2026-12-17  
**Covers**: FR-001 through FR-006, SC-001, SC-002

---

## 1. Admin Settings & Public Config API Contracts

### 1.1 `GET /api/v1/admin/settings` (`requireSuperAdmin`)
- Returns `AdminConfig` record including `allowFreeTierAllAccess: boolean` (default `true`).
- Auto-seeds `default_config` if missing with `allowFreeTierAllAccess: true`.

### 1.2 `PATCH /api/v1/admin/settings` (`requireSuperAdmin`)
- Request body validated with `AdminConfigUpdateSchema` (`features/admin/schemas/adminSchemas.ts`), accepting optional `allowFreeTierAllAccess: z.boolean().optional()`.
- Updates `AdminConfig` inside `runAsAdmin(...)`, calls `safeRevalidateLandingPaths()` (covering `/`, `/tracks`, `/subjects`, `/terms`), and returns `200` with `{ success: true, message, data: updated }`.
- Client mutation `useUpdatePricingSettingsMutation` (`features/admin/hooks/useAdminPortal.ts`) invalidates `["admin", "settings"]`, `["public", "config"]`, and `["landing", "stats"]`.

### 1.3 `PATCH /api/v1/admin/quiz-config/settings` (`requireAdmin`)
- Uses `QuizGlobalSettingsSchema` which MUST NOT pick `allowFreeTierAllAccess`; Standard `ADMIN` cannot modify `allowFreeTierAllAccess` via quiz-config endpoints.

### 1.4 `GET /api/v1/config` (`dynamic = "force-dynamic"`)
- Backed by `getPublicPlatformConfig()` (`features/settings/lib/public-config.server.ts`).
- Response payload (`data: PublicConfig`):
  - Existing fields (`monthlyPricePhp`, `annualPricePhp`, `maxTrialSubjects`, `maxFreeLessons`, `targetLessonsPerSubject`, `trialDurationDays`, `availableQuestionCounts`, `examModeQuestionCount`, `examModeTimeLimitMinutes`, `examDistributionStrategy`, GCash/Maya fields, `enableAiTutorTrial`, `promoDiscountPercent`)
  - **Added**: `"allowFreeTierAllAccess": true | false`

---

## 2. Server-Side Guardrail Enforcement Matrix

Every Server Action and Next.js Server Component page MUST resolve `AdminConfig` (`allowFreeTierAllAccess`, `trialDurationDays`, `maxTrialSubjects`, `maxFreeLessons`) with safe defaults (`true`, `30`, `3`, `3`), resolve `isAdmin` / active `Subscription`, and compute:
```ts
const trialStatus = getTrialStatus(
  sessionUser?.createdAt,
  trialDurationDays,
  sessionUser?.subscription,
  allowFreeTierAllAccess
);
```

| Entrypoint | File | Enforced Check | Rejection Behavior |
|---|---|---|---|
| Subject Enrollment | `features/curriculum/actions/curriculum.actions.ts` (`ensureSubjectEnrolledAction`) | `canAccessSubject(enrolledSlugs, subjectSlug, isSubscribed \|\| isAdmin, maxTrialSubjects, trialStatus.isTrialActive, trialStatus.isExpired)` | Returns `{ success: false, enrolled: false, error }` with mode-accurate message (`trial expired` vs `maximum free subjects (${maxTrialSubjects})`) |
| AI Socratic Tutor | `features/curriculum/actions/curriculum.actions.ts` (`askTutorAction`) | `!activeSub && trialStatus.isExpired` (only `true` when `allowFreeTierAllAccess === true` and expired) | Returns `{ success: false, error: "TRIAL_EXPIRED" }`; when `allowFreeTierAllAccess === false`, never returns `TRIAL_EXPIRED` (20 daily credits still apply) |
| Dialect Translation | `features/curriculum/actions/curriculum.actions.ts` (`batchTranslateAction`) | If dialect not in `["english", "taglish"]`, requires `activeSub \|\| trialStatus.isTrialActive \|\| hasAdminAccess` | Returns `{ success: false, error: "DIALECT_PREMIUM_REQUIRED: ..." }` (blocked when `allowFreeTierAllAccess === false`) |
| Targeted Practice | `features/curriculum/actions/curriculum.actions.ts` (`createTargetedPracticeAction`) | `canAccessLesson(input.lessonNumber, isSubscribed \|\| isAdmin, maxFreeLessons, trialStatus.isTrialActive, trialStatus.isExpired)` + subject enrollment check | Returns `{ success: false, error: "TRIAL_EXPIRED" \| "Lesson locked..." }` |
| Lesson Material Read / Download | `features/curriculum/actions/lesson-material.actions.ts` (`getLessonMaterialAction`) | 1. `canAccessLesson(num, isSubscribed, maxFreeLessons, trialStatus.isTrialActive, trialStatus.isExpired)`<br>2. `ensureSubjectEnrolledAction(subjectSlug)` return value MUST succeed for non-subscribed non-admins! | Returns `{ success: false, error: "TRIAL_EXPIRED" \| "LOCKED_LESSON" \| "SUBJECT_LIMIT_REACHED" }` before DB fetch or Gemini call |
| Practice Quiz Session | `features/curriculum/actions/quiz-session.actions.ts` (`createQuizSessionAction`) | `canAccessLesson(lessonNum, isSubscribed \|\| isAdmin, maxFreeLessons, trialStatus.isTrialActive, trialStatus.isExpired)` + `ensureSubjectEnrolledAction` via `getQuizAction` | Returns `{ success: false, error: "TRIAL_EXPIRED" \| "Lesson N is locked..." \| subject limit error }` |
| Term Exam Session | `features/curriculum/actions/quiz-session.actions.ts` (`createTermExamSessionAction`) | `canAccessExamMode(isSubscribed, isAdmin, trialStatus.isTrialActive)` | Returns `{ success: false, error: "EXAM_MODE_LOCKED" }` |
| Subject Lessons Page (SSR) | `app/(dashboard)/curriculum/[slug]/page.tsx` | `canAccessSubject(enrolledSlugs, slug, isSubscribed, maxTrialSubjects, trialStatus.isTrialActive, trialStatus.isExpired)` | Passes `isSubjectLocked={!canAccessCurrentSubject}`, `enrolledSubjectsCount`, `maxTrialSubjects` to `<LessonList />` which triggers `UpgradeModal` and locks lessons |
| Lesson Reader Page (SSR) | `app/(dashboard)/curriculum/[slug]/lesson/[lesson]/page.tsx` | `canAccessLesson(...)` AND `canAccessSubject(...)` | `redirect(/curriculum/${slug}?upgrade=true&lesson=${lessonNumber})` or `?upgrade=true&subjectLimit=true` |
| Lesson Quiz Page (SSR) | `app/(dashboard)/curriculum/[slug]/quiz/[lesson]/page.tsx` | `canAccessLesson(...)` AND `canAccessSubject(...)` | `redirect(/curriculum/${slug}?upgrade=true&lesson=${lessonNumber})` or `?upgrade=true&subjectLimit=true` |
| Term Exam Page (SSR) | `app/(dashboard)/curriculum/[slug]/exam/page.tsx` | `canAccessExamMode(isSubscribed, isAdmin, trialStatus.isTrialActive)` | `redirect(/curriculum/${slug}?upgrade=true&exam=true)` |
| Exam History Page (SSR) | `app/(dashboard)/curriculum/[slug]/exam/history/page.tsx` | `isEntitledToExam = canAccessExamMode(isSubscribed, isAdmin, trialStatus.isTrialActive)` | Passes `isEntitledToExam` to `<ExamHistoryView />`; `"Retake Exam"` opens `UpgradeModal` when false |
| Trial Reminder Cron | `app/api/cron/trial-reminders/route.ts` | Checks `config?.allowFreeTierAllAccess ?? true` | If `false`, returns early with `200 { success: true, skippedAll: true }` and sends `0` trial-expiration emails |

---

## 3. Dynamic UI Reflection Contract

### 3.1 Admin Platform Settings (`features/admin/components/settings/AdminSettingsPage.tsx` & `AdminDashboard.tsx`)
- Renders an accessible switch (`role="switch"`, `aria-checked`, label `"Free Tier All-Access Mode"`) inside the **Free Tier Guardrails & Limits** card.
- Explicitly displays live state text:
  - **ON**: `"Full-Access Trial Active: New unsubscribed students unlock all subjects, all lessons, Official Exam Mode, and all dialects for N days before hard-locking."`
  - **OFF**: `"Limited Free Tier Active: Unsubscribed students keep permanent access (no expiration lockout) to up to X enrolled subjects and Lessons 1–Y per subject, with English & Taglish AI guidance. Exam Mode, Lesson (Y+1)+, and regional dialects require a Pass."`

### 3.2 Student Dashboard (`TrialCountdownWidget.tsx` & `StudentDashboardView.tsx`)
- Paid/Admin: Active Pass VIP badge (unchanged).
- `allowFreeTierAllAccess === false` (Limited Free Tier):
  - Never displays `"Trial Expired"`.
  - Displays `"Limited Free Tier — Active"` banner (`Free Plan` badge) detailing `maxTrialSubjects`, `maxFreeLessons` (`Lessons 1–${maxFreeLessons}`), English & Taglish AI tutoring, and `"Upgrade to Full Pass"` button.
  - Subject metrics card reflects `${enrolledCount} / ${maxTrialSubjects} Free Subjects` when unsubscribed under Limited Free Tier.
- `allowFreeTierAllAccess === true`:
  - Preserves active `{trialDays}-Day Free Trial — Full Access` countdown bar or `{trialDays}-Day Free Trial Has Ended` expired card.

### 3.3 Subject Catalog & Subject Page (`SubjectCatalog.tsx`, `LessonList.tsx`)
- `SubjectCatalog`: Displays live tier status banner (`Limited Free Tier: X / Y Free Subjects Used • Lessons 1–Z Free` vs `N-Day Full-Access Trial • Xd Left` vs `Trial Expired`) and card-level `"Enrolled Free"` / `"Pass Required"` indicators; clicking an un-enrolled subject beyond `maxTrialSubjects` opens `UpgradeModal`.
- `LessonList`: Displays dynamic header tier badge (`Full Access Pass`, `Xd Trial Left`, `Limited Free Tier`, or `Trial Expired`), dynamic subtitle (`Lessons 1–${maxFreeLessons} Free • Upgrade for Lessons ${maxFreeLessons + 1}+ & Official Exams` when Limited Free Tier), and locked subject banner + `UpgradeModal` trigger when `isSubjectLocked === true`.

### 3.4 Public Landing & Info Surfaces (`HeroSection.tsx`, `StatsBar.tsx`, `AcademicWorkflowDemo.tsx`, `TrialNoticeSection.tsx`, `CtaBanner.tsx`, `TermsOfService.tsx`, `SubjectScopeView.tsx`, `PopularSubjectsSection.tsx`, `catalog-stats.ts`)
- When `allowFreeTierAllAccess === true`: Preserves dynamic `${trialDays}-Day Free Trial` CTAs (`Start {trialDays}-Day Free Trial`), `"30 Days"` StatsBar proof card, and trial comparison card.
- When `allowFreeTierAllAccess === false`:
  - `HeroSection`, `AcademicWorkflowDemo`, `CtaBanner`: Primary CTA switches to `"Start Free Account"` (with microcopy reflecting free Lessons `1–${maxFreeLessons}` across up to `${maxTrialSubjects}` subjects, `₱0 upfront • No credit card required`).
  - `StatsBar`: Card 4 displays `"${maxTrialSubjects} Subjects"` / `"Limited Free Tier"` / `"Lessons 1–${maxFreeLessons} free • ₱${monthlyPrice}/mo Full Pass"`.
  - `TrialNoticeSection`: Renders Limited Free Tier vs Full Pass comparison (highlighting no trial expiration hard-lock, `maxTrialSubjects`, `Lessons 1–${maxFreeLessons}`, English & Taglish free vs Exam Mode & all regional dialects on Full Pass).
  - `TermsOfService`, `SubjectScopeView`, `PopularSubjectsSection`: Reflect Limited Free Tier caps and free lesson badges dynamically.
