# Task 046 - Free Tier All-Access Toggle, Single-CTA Action Consolidation & Mobile Viewport Polish

**Skills to be used**: `speckit-tasks`, `speckit-implement`, `task-implementation`, `migration`, `senior-backend`, `security-and-hardening`, `frontend-ui-engineering`, `design-taste-frontend`, `color-theory`, `dark-mode-generation`, `test-driven-development`, `code-review-and-quality`

## Description

Implement feature `016-free-tier-toggle-cta-mobile-centering` per `specs/016-free-tier-toggle-cta-mobile-centering/{spec.md,plan.md,research.md,data-model.md,contracts/*,quickstart.md,tasks.md}`:

1. **Admin-Configurable Free Tier All-Access Mode & Dynamic Entitlements (US1)**:
   - Add `allowFreeTierAllAccess Boolean @default(true)` to `AdminConfig` in `prisma/schema.prisma` via tracked SQL migration (`npx prisma migrate dev --name add_allow_free_tier_all_access` — never `prisma db push`) and preserve `update: {}` in `prisma/seed.ts` and `scripts/ensure-admin.ts`.
   - Expose `allowFreeTierAllAccess` across `PublicConfig` (`features/settings/types/config.types.ts`, `features/settings/lib/public-config.server.ts`), `GET /api/v1/config`, `GET`/`PATCH /api/v1/admin/settings`, `AdminConfigUpdateSchema` (keeping `QuizGlobalSettingsSchema` isolated from `ADMIN`), and `AdminSettingsData`.
   - Parameterize `getTrialStatus(..., allowFreeTierAllAccess = true)` and `getTierEntitlements` (`StudentTierMode`: `"subscribed" | "full_trial" | "trial_expired" | "limited_free"`) in `features/curriculum/utils/tier-guardrails.ts` so `allowFreeTierAllAccess === false` keeps unsubscribed accounts on a persistent Limited Free Tier (no trial-expiration hard-lock; up to `maxTrialSubjects` enrolled subjects and Lessons `1..maxFreeLessons` unlocked; Exam Mode and regional dialects beyond English & Taglish gated behind an active pass).
   - Propagate live `AdminConfig` guards into `curriculum.actions.ts`, `lesson-material.actions.ts` (explicitly enforcing `ensureSubjectEnrolledAction` failure to close direct-link bypasses), `quiz-session.actions.ts`, `app/api/cron/trial-reminders/route.ts` (early skip when OFF), and all SSR curriculum App Router pages (`app/(dashboard)/curriculum/**`).
   - Add the `"Free Tier All-Access Mode"` switch (`role="switch"`) to `AdminSettingsPage.tsx` & `AdminDashboard.tsx`, and reflect active mode dynamically across `TrialCountdownWidget.tsx`, `StudentDashboardView.tsx`, `SubjectCatalog.tsx`, `LessonList.tsx`, `LessonReaderView.tsx`, `QuizRunner.tsx`, `AITutorDrawer.tsx`, `SubjectScopeView.tsx`, and all Public Landing sections (`HeroSection`, `StatsBar`, `AcademicWorkflowDemo`, `TrialNoticeSection`, `CtaBanner`, `PopularSubjectsSection`, `TermsOfService`, `catalog-stats.ts`).

2. **Consolidated 1 Primary Action + 1 Actions Menu Across All 4 Toolbars (US2)**:
   - Create `shared/components/ui/dropdown-menu.tsx` over `@base-ui/react/menu` (`collisionPadding={12}`, `align="end"`, keyboard accessible, `min-h-[44px] sm:min-h-9` touch targets, zero new dependencies).
   - Consolidate desktop and mobile action toolbars into **1 Primary CTA + 1 `"Actions"` DropdownMenu** across: (1) `LessonReaderView` header (`"Take Practice Quiz"` + `"Download PDF Handout"`, `"Download Markdown"`, `"AI Study Prompts"`), (2) `QuizRunner` Study Mode bar (`"Ask AI Tutor"` + `"AI Study Prompts"`, keeping Exam Mode hidden), (3) `QuizRunner` completion footer (`"Back to Lessons"` + `"Retake Quiz (N Qs)"` / `"Retake Exam"`, `"Change Options"` for lesson quizzes only), and (4) `LessonList` header (`"Take Quarterly Exam"` / `"Take Semester Exam"` + `"Exam History"` badge, `"Upgrade Plan"` for unsubscribed accounts, `"Sync Progress"`).

3. **Symmetrical Mobile Modal Gutters & Viewport Scroll Containment (US3)**:
   - Harden `DialogContent` (`shared/components/ui/dialog.tsx`) and `AlertDialogContent` (`components/ui/alert-dialog.tsx`) with `max-sm:w-[calc(100vw-2rem)] max-sm:max-w-[calc(100vw-2rem)]`, `max-h-[calc(100dvh-2rem)] overflow-y-auto`, and `p-4 sm:p-6`.
   - Normalize Study Mode `"Take Quiz"` / `"Take Practice Quiz"` modals (`LessonList.tsx`, `LessonReaderView.tsx` with `pr-8` header clearance) and sibling modal consumers (`AnnouncementModal`, `QuizQuestionForm`, `AdminEnrollStudentModal`, `OnboardingModal`, `AuthInterceptDialog`, `PaymentCelebrationDialog`, `ConfirmDialog`).

4. **Centered Quiz/Exam Loading & Completion Score Views on Mobile (US4)**:
   - Center `[data-testid="quiz-loading-card"]` and Practice Quiz `"Practice Completed!"` `[data-testid="quiz-completion-card"]` horizontally and vertically in `QuizRunner.tsx`, keep Term Exam `"Exam Completed!"` horizontally centered cleanly above `ExamReview`, and render `[data-testid="score-fraction"]` inside a baseline-aligned `inline-flex items-baseline justify-center gap-1.5 tabular-nums` wrapper.

5. **Documentation, 5-Axis Review & 3-Tier QA**:
   - Update `docs/api-reference/api-endpoints.md`, `docs/architecture/system-architecture.md`, and `docs/database-schema/prisma-schema-reference.md`.
   - Verify zero `Sparkles` icons (`tests/unit/no-sparkles-icon.test.ts`), zero TanStack-Query-to-Zustand `useEffect` sync, and clean execution of `npx prisma migrate status`, `npx tsc --noEmit`, `npm run lint`, `npm run test:unit`, `npm run test:integration`, `npm run build`, and `npm run test:e2e`.

## Verification Checklist

- [x] Tracked Prisma migration `add_allow_free_tier_all_access` generated via `npx prisma migrate dev` (zero `prisma db push`) with `AdminConfig.allowFreeTierAllAccess Boolean @default(true)` and idempotent `update: {}` preserved in `prisma/seed.ts` & `scripts/ensure-admin.ts`
- [x] `allowFreeTierAllAccess` propagates through `/api/v1/config`, `/api/v1/admin/settings` (`SUPER_ADMIN` only; `QuizGlobalSettingsSchema` isolated), `tier-guardrails.ts`, all curriculum Server Actions (including `ensureSubjectEnrolledAction` check in `getLessonMaterialAction`), SSR routes, `cron/trial-reminders`, Admin Settings, Student Dashboard, Subject Catalog, Lesson Reader, and Public Landing copy
- [x] Shared `@base-ui/react/menu` `DropdownMenu` renders across all 4 consolidated toolbars (`LessonReaderView` header, `QuizRunner` Study Mode bar, `QuizRunner` completion footer, `LessonList` header) with 1 Primary Action + 1 `"Actions"` trigger on desktop & mobile, collision-safe bounds, and `>= 44px` mobile targets
- [x] All modals (`"Take Quiz"`, `"Take Practice Quiz"`, and system dialogs) enforce symmetrical `>= 16px` left/right mobile margins, bounded viewport height with internal scrolling, and `p-4 sm:p-6` padding at `390×844` and `360×640`
- [x] Quiz/Exam loading card and Practice Quiz completion card center horizontally and vertically on `390×844`, Term Exam completion card centers horizontally above `ExamReview`, and `[data-testid="score-fraction"]` aligns optically on a shared baseline
- [x] `npx prisma migrate status`, `npx tsc --noEmit`, `npm run lint`, `npm run test:unit` (including `no-sparkles-icon.test.ts`), `npm run test:integration`, `npm run build`, and `npm run test:e2e` pass cleanly without errors or skipped assertions, and `docs/` + `docs/backlog.md` are updated
