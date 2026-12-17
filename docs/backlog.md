# Project Backlog & Change Log

## [2026-12-17]

### Task 047 - Remove Eyebrow Badges & Fix Quiz Discard P2025 Race

- **Summary of Changes Implemented**:
  - Removed the `'Full Access Pass'` eyebrow badge for subscribed users in `features/curriculum/components/LessonList.tsx` while keeping non-subscribed trial/limited tier badges intact.
  - Removed the `'Active: Grade <n> • Quarter <n>'` eyebrow badge (and unused `Badge` import) in `features/curriculum/components/GradeTermPicker.tsx`.
  - Made `discardQuizSessionAction` (`features/curriculum/actions/quiz-session.actions.ts`) guard blank `sessionId` values and treat Prisma `P2025` / `"No record was found for a delete"` errors from `prisma.quizSession.delete` idempotently as `{ success: true }`.
  - Synchronously cleared cached `["active-quiz-session"]` queries via `queryClient.setQueriesData({ queryKey: ["active-quiz-session"] }, null)` in `ActiveQuizResumptionCard.tsx` (`discardMutation.onSuccess`) alongside `invalidateQueries`.
  - Added TDD unit coverage in `tests/unit/quizPersistence.test.ts` and `tests/unit/exam-history-and-header.test.tsx`, plus created `docs/tasks/TASK-047-remove-eyebrow-badges-and-fix-discard-p2025.md`.
- **Key Files Modified / Added**:
  - `features/curriculum/components/LessonList.tsx`, `features/curriculum/components/GradeTermPicker.tsx`, `features/curriculum/actions/quiz-session.actions.ts`, `features/curriculum/components/ActiveQuizResumptionCard.tsx`
  - `tests/unit/quizPersistence.test.ts`, `tests/unit/exam-history-and-header.test.tsx`
  - `docs/tasks/TASK-047-remove-eyebrow-badges-and-fix-discard-p2025.md`
- **Verification Results**:
  - `npx tsc --noEmit`: `0` errors
  - `npm run lint`: `0` errors, `0` warnings
  - `npm run test:unit`: `74` suites passed, `493` tests passed
  - `npm run test:integration`: `8` suites passed, `30` tests passed
  - `npm run build`: `280` routes compiled cleanly
  - `CI=true PLAYWRIGHT_HOST=localhost PLAYWRIGHT_PORT=3100 npx playwright test`: `22` tests passed across Chromium (`1.4m`)

### Task 046 - Free Tier All-Access Toggle, Single-CTA Action Consolidation & Mobile Viewport Polish

- **Summary of Changes Implemented**:
  - **Free Tier All-Access Mode Toggle & Dynamic Entitlements (US1)**: Added `allowFreeTierAllAccess Boolean @default(true)` to `AdminConfig` in `prisma/schema.prisma` with formal SQL migration `prisma/migrations/20261217110500_add_allow_free_tier_all_access/migration.sql` (preserving `update: {}` in `prisma/seed.ts` and `scripts/ensure-admin.ts`). Propagated `allowFreeTierAllAccess` across `PublicConfig` (`features/settings/types/config.types.ts`, `features/settings/lib/public-config.server.ts`), `GET /api/v1/config`, `GET`/`PATCH /api/v1/admin/settings`, `AdminConfigUpdateSchema` (`SUPER_ADMIN` only; isolated from `QuizGlobalSettingsSchema`), and `AdminSettingsData`. Parameterized `getTrialStatus` and `getTierEntitlements` (`StudentTierMode`: `"subscribed" | "full_trial" | "trial_expired" | "limited_free"`) in `features/curriculum/utils/tier-guardrails.ts` and extracted shared server context `features/curriculum/utils/tier-access.server.ts`. Closed direct-link subject-cap bypass in `getLessonMaterialAction` via `ensureSubjectEnrolledAction`, updated `curriculum.actions.ts`, `quiz-session.actions.ts`, all `/curriculum/**` SSR routes, and `app/api/cron/trial-reminders/route.ts` (`skippedAll: true` when OFF). Added `"Free Tier All-Access Mode"` switch (`role="switch"`) to `AdminSettingsPage.tsx` & `AdminDashboard.tsx`, and updated `TrialCountdownWidget.tsx`, `StudentDashboardView.tsx`, `SubjectCatalog.tsx`, `LessonList.tsx`, `LessonReaderView.tsx`, `QuizRunner.tsx`, `AITutorDrawer.tsx`, `SubjectScopeView.tsx`, `app/subjects/[slug]/page.tsx`, and Landing sections (`HeroSection`, `StatsBar`, `AcademicWorkflowDemo`, `TrialNoticeSection`, `CtaBanner`, `PopularSubjectsSection`, `TermsOfService`, `catalog-stats.ts`) while preserving `CATALOG_BASELINE_STATS`.
  - **Consolidated 1 Primary Action + 1 `"Actions"` Menu (US2)**: Created shared `DropdownMenu` in `shared/components/ui/dropdown-menu.tsx` over `@base-ui/react/menu` (`collisionPadding={12}`, `align="end"`, `min-h-[44px] sm:min-h-9` targets). Consolidated `LessonReaderView.tsx` `[data-lesson-toolbar]`, `QuizRunner.tsx` Study Mode Row 2 bar (hidden in Exam Mode), `QuizRunner.tsx` completion footer, and `LessonList.tsx` header into **1 Primary Action + 1 `"Actions"` menu** across desktop and mobile.
  - **Symmetrical Mobile Modal Gutters & Viewport Scroll Containment (US3)**: Hardened `DialogContent` (`shared/components/ui/dialog.tsx`) and `AlertDialogContent` (`components/ui/alert-dialog.tsx`) with symmetrical `left-4 right-4 max-sm:w-[calc(100vw-2rem)] max-sm:max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto p-4 sm:p-6` without entrance slide-transform conflicts, and normalized `"Take Quiz"`/`"Take Practice Quiz"` (`LessonList.tsx`, `LessonReaderView.tsx` with `pr-8` clearance) and 7 sibling dialogs (`AnnouncementModal`, `QuizQuestionForm`, `AdminEnrollStudentModal`, `OnboardingModal`, `AuthInterceptDialog`, `PaymentCelebrationDialog`, `ConfirmDialog`).
  - **Centered Quiz/Exam Loading & Completion Cards (US4)**: Wrapped `QuizRunner.tsx` loading card (`[data-testid="quiz-loading-card"]`) and Practice Quiz completion card (`[data-testid="quiz-completion-card"]`) in vertical/horizontal viewport flex centering (`min-h-[calc(100dvh-8rem)]`), kept Term Exam completion centered cleanly above `<ExamReview />`, and centered `[data-testid="score-fraction"]` via `inline-flex items-baseline justify-center gap-1.5 tabular-nums`.
  - **Docs Updated**: `docs/api-reference/api-endpoints.md`, `docs/architecture/system-architecture.md`, `docs/database-schema/prisma-schema-reference.md`, and `docs/tasks/TASK-046-free-tier-toggle-cta-mobile-centering.md`.
- **Key Files Added / Modified**:
  - `prisma/schema.prisma`, `prisma/migrations/20261217110500_add_allow_free_tier_all_access/migration.sql`, `prisma/seed.ts`, `scripts/ensure-admin.ts`
  - `shared/components/ui/{dropdown-menu.tsx,dialog.tsx}`, `components/ui/alert-dialog.tsx`, `shared/components/ConfirmDialog.tsx`
  - `features/settings/{types/config.types.ts,lib/public-config.server.ts}`, `features/admin/{schemas/adminSchemas.ts,hooks/useAdminPortal.ts,components/settings/AdminSettingsPage.tsx,components/AdminDashboard.tsx}`
  - `features/curriculum/utils/{tier-guardrails.ts,tier-access.server.ts}`, `features/curriculum/actions/{curriculum.actions.ts,lesson-material.actions.ts,quiz-session.actions.ts}`, `features/curriculum/components/{SubjectCatalog,LessonList,LessonReaderView,QuizRunner,AITutorDrawer,SubjectScopeView}.tsx`
  - `features/dashboard/components/{TrialCountdownWidget,StudentDashboardView}.tsx`, `features/landing/{types/landing.types.ts,schemas/landing-stats.schema.ts,constants/catalog-stats.ts,components/*}`
  - `app/api/v1/{config/route.ts,admin/settings/route.ts}`, `app/api/cron/trial-reminders/route.ts`, `app/(dashboard)/curriculum/**`, `app/subjects/[slug]/page.tsx`
  - `tests/unit/{tier-guardrails,auto-enrollment,admin-schemas,exam-history-and-header}.test.*`, `tests/unit/{dropdown-menu,free-tier-toggle-ui,consolidated-toolbars,mobile-modal-gutters,quiz-runner-centering}.test.tsx`
  - `tests/integration/{public-config-sync,quiz-config-settings,free-tier-toggle-entitlements}.integration.test.ts`
  - `tests/e2e/{free-tier-toggle-and-mobile-ui,lesson-reader-and-mobile-audit,quarterly-exam-review}.spec.ts`
- **Verification Results**:
  - `npx prisma migrate status`: 16 migrations found, `Database schema is up to date!`
  - `npx tsc --noEmit`: `0` errors
  - `npm run lint`: `0` errors, `0` warnings
  - `npm run test:unit`: `74` suites passed, `491` tests passed
  - `npm run test:integration`: `8` suites passed, `30` tests passed
  - `npm run build`: `280` routes compiled cleanly
  - `PLAYWRIGHT_HOST=localhost PLAYWRIGHT_PORT=3100 npx playwright test`: `22` tests passed across Chromium (`1.1m`)

### Task 045 - Paginated Exam Review, Dedicated Exam History, Comprehensive Downloadable Lessons & Mobile Polish

- **Summary of Changes Implemented**:
  - **Paginated Exam Review & Unload Recovery (US1)**: Extended `features/curriculum/hooks/useExamReviewStore.ts` (`EXAM_REVIEW_PAGE_SIZE = 5`, `currentPage`, reset on `"Wrong only"` toggle and session change) and `features/curriculum/components/ExamReview.tsx` (`Previous`/`Next`, windowed page buttons with `aria-current="page"`, quick item-jump `<select>`, preserving 1-based `Item #N` badges, hiding pagination when `<= 5` or 100% empty-filter). Added `POST /api/v1/curriculum/quiz-sessions/[sessionId]/progress` (`app/api/v1/curriculum/quiz-sessions/[sessionId]/progress/route.ts` + `quizSessionProgressBodySchema`) and wired `QuizRunner.tsx` synchronous `latestProgressRef` flushing via `sendBeacon`/`keepalive` on `pagehide`/`visibilitychange`, conditional `beforeunload` warning, debounce cancellation on submit, and Study Mode `sessionId` URL sync via `window.history.replaceState`.
  - **Dedicated Exam History & Subject Header Alignment (US2)**: Created `features/curriculum/components/ExamHistoryView.tsx` and `app/(dashboard)/curriculum/[slug]/exam/history/page.tsx` (Best Score, Latest Score, DepEd DO 015 s. 2026 grades, 10/page pagination, `"Review Answers"`, `"Retake Exam"` entitlement gating). Removed inline `<ExamHistoryCard />` from `LessonList.tsx`, aligned the desktop action row (`Take Quarterly Exam` / `Take Semester Exam`, `Exam History`, `Upgrade Plan`, `Sync`) with item/duration caption below, and deleted `ExamHistoryCard.tsx`.
  - **Comprehensive `melcs-v2` Lessons, Full-Page Lesson Reader & Downloads (US3)**: Added `CURRENT_LESSON_MATERIAL_VERSION = "melcs-v2"` in `melcs.types.ts` (keeping `CachedLesson`/`CachedQuiz` at `CURRENT_MELC_VERSION = "melcs-v1"`), upgraded `buildLessonContentPrompt` (`gemini-service.ts`) and `buildMelcStudyGuideFallback` (`lesson-material.actions.ts`) to 6 comprehensive MELCs sections, auto-upgraded uncurated `"melcs-v1"`/`null` `LessonMaterial` rows while preserving `isAdminCurated: true`, updated `scripts/pregenerate-melcs-lessons.ts` & `AdminLessonsPage.tsx`, and built full-page `/curriculum/[slug]/lesson/[lesson]` (`LessonReaderView.tsx`, `lesson-sections.ts`, `lesson-export.ts`, `MarkdownRenderer.tsx` heading anchors/table wrappers, `@media print` light-mode CSS in `app/globals.css`). Removed and deleted `LessonReaderModal.tsx`.
  - **Site-Wide `390×844` Mobile Polish (US4)**: Polished touch targets (`>= 44px`), `ThemeToggle` header clearance (`AuthPage.tsx`), `.katex-display` horizontal containment (`app/globals.css`), mobile filters (`SubjectCatalog.tsx`), drawer width (`AITutorDrawer.tsx`), `TranslationControls.tsx`, `StudentDashboardView.tsx`, `Navbar.tsx`, `HeroSection.tsx`, `AdminHeader.tsx`, and `AdminSidebarLayout.tsx`.
  - **Docs Updated**: `docs/api-reference/api-endpoints.md`, `docs/architecture/system-architecture.md`, `docs/database-schema/prisma-schema-reference.md`, and `docs/tasks/TASK-045-exam-review-lessons-mobile.md`.
- **Key Files Added / Modified**:
  - `app/api/v1/curriculum/quiz-sessions/[sessionId]/progress/route.ts`
  - `app/(dashboard)/curriculum/[slug]/{exam/history/page.tsx,lesson/[lesson]/page.tsx}`
  - `app/globals.css`, `shared/components/ui/{MarkdownRenderer.tsx,AiPromptsFab.tsx}`, `shared/components/layout/Navbar.tsx`
  - `features/curriculum/{actions/lesson-material.actions.ts,api/gemini-service.ts,components/ExamHistoryView.tsx,components/ExamReview.tsx,components/LessonList.tsx,components/LessonReaderView.tsx,components/QuizRunner.tsx,components/SubjectCatalog.tsx,components/TranslationControls.tsx,components/AITutorDrawer.tsx,hooks/useExamReviewStore.ts,schemas/curriculum.schema.ts,types/melcs.types.ts,utils/lesson-export.ts,utils/lesson-sections.ts}`
  - `features/auth/components/AuthPage.tsx`, `features/landing/components/HeroSection.tsx`, `features/dashboard/components/{DashboardHeader.tsx,StudentDashboardView.tsx}`, `features/admin/components/{AdminHeader.tsx,AdminSidebarLayout.tsx,lessons/AdminLessonsPage.tsx}`, `scripts/pregenerate-melcs-lessons.ts`
  - `tests/unit/{curriculum-schema.test.ts,lesson-export-and-sections.test.ts,exam-review.test.tsx,exam-history-and-header.test.tsx,melcs-prompts.test.ts,curation-protection.test.ts,singleFlightAndCacheShortCircuit.test.ts}`
  - `tests/integration/quiz-progress-beacon-and-lesson-upgrade.integration.test.ts`
  - `tests/e2e/{quarterly-exam-review.spec.ts,lesson-reader-and-mobile-audit.spec.ts}`
- **Verification Results**:
  - `npx tsc --noEmit`: `0` errors
  - `npm run lint`: `0` errors, `0` warnings
  - `npm run test:unit`: `69` suites passed, `468` tests passed
  - `npm run test:integration`: `7` suites passed, `24` tests passed
  - `npm run build`: `280` routes compiled cleanly
  - `PLAYWRIGHT_HOST=localhost PLAYWRIGHT_PORT=3100 npx playwright test`: `18` tests passed across Chromium (`1.2m`)

## [2026-12-16]

### Task 044 - Mobile Quiz & Exam UI Polish (iPhone Viewport)

- **Summary of Changes Implemented**:
  - Fixed iOS `<select>` icon overlap in `features/curriculum/components/TranslationControls.tsx` by placing `Languages` and `ChevronDown` in a styled flex container with `appearance-none` on the native `<select>`.
  - Reorganized `features/curriculum/components/QuizRunner.tsx` for narrow mobile screens (`390x844`): compact 2-row header (Row 1: `Lessons` back + Timer + Mode badge; Row 2: Dialect selector + `Ask AI Tutor` + `AI Study Prompts`), single-line truncated subject/lesson badge inside the card, natural page scrolling on mobile (`sm:`-only viewport height lock), sticky mobile bottom navigation (`Previous` / `Next` / `Finish & Submit` with safe-area bottom inset), and removed nested mobile route padding (`px-0 sm:px-6`) in `app/(dashboard)/curriculum/[slug]/{exam,quiz/[lesson]}/page.tsx`.
  - Updated `features/curriculum/components/ExamReview.tsx` (stacking `Your answer` / `Correct answer` tags below option text on mobile), `features/curriculum/components/ExamHistoryCard.tsx`, and `features/curriculum/components/LessonList.tsx` (full-width responsive exam CTA on mobile).
  - Added `390x844` iPhone viewport E2E test in `tests/e2e/quarterly-exam-review.spec.ts` and `PLAYWRIGHT_HOST` support in `playwright.config.ts`.
- **Verification**:
  - `npx tsc --noEmit`: `0` errors
  - `npm run lint`: `0` errors, `0` warnings
  - `npm run test:unit`: `67` suites passed, `448` tests passed
  - `npm run test:integration`: `6` suites passed, `16` tests passed
  - `npm run build`: `280` routes compiled cleanly
  - `PLAYWRIGHT_HOST=localhost npx playwright test`: `15` tests passed across Chromium (`47.7s`)

### Task 043 - Quarter/Semester-Wide Exam with End-of-Exam Answer Review

- **Summary of Changes Implemented**:
  - Replaced per-lesson Exam Mode with a quarter-wide (`"Take Quarterly Exam"` for JHS) and semester-wide (`"Take Semester Exam"` for SHS) exam entry point at the top of `LessonList.tsx` linking to `/curriculum/[slug]/exam`, removed Exam Mode from the per-lesson quiz mode dialog (Study Mode only), and added a redirect from `/curriculum/[slug]/quiz/[lesson]?mode=exam` to `/curriculum/[slug]/exam`.
  - Applied single tracked Prisma migration `20261216065716_add_term_exam_scope_and_distribution_strategy` extending `QuizSession` (`scope`, nullable `lessonNumber`, `distributionStrategy`, composite index `[userId, subjectSlug, scope, completedAt]`) and `AdminConfig` (`examDistributionStrategy`, default `"even"`).
  - Built pure exam distribution engine (`features/curriculum/utils/exam-distributor.ts` + `question-stem.ts`) supporting `even`, `melc_weighted` (Hamilton largest remainder with 0-MELC fallback weight `1`), and `random` strategies, cross-lesson stem deduplication, shortfall redistribution, and bounded concurrency (`3`) pool generation inside `createTermExamSessionAction`.
  - Enforced pre-submission concealment of `answer`, `explanation`, `sourceLessonNumber`, `sourceLessonTitle`, AI Tutor, and AI Study Prompts during active exams (plus `batchTranslateQuizInputSchema` allowing empty explanations during active exam dialect translation); upon completion or deadline auto-finalization, `QuizRunner.tsx` renders DepEd DO 015 s. 2026 transmutation and `<ExamReview />` (`useExamReviewStore` Zustand `"Wrong only"` filter, `"No answer"` markers, source lesson badges, WCAG `>= 4.5:1` contrast).
  - Added unlimited retakes, `getSubjectExamHistoryAction`, `getUserExamHistoryAction`, `useExamHistory.ts`, `<ExamHistoryCard />` (Best & Latest scores + `"Review Answers"` links), and `StudentDashboardView.tsx` exam history section, while hiding legacy per-lesson exam records (`QuizSession` `mode="exam", scope="lesson"` and `QuizAttempt` `mode="exam"`) across all 12 student, landing, and admin query sites.
  - Added Super Admin `examDistributionStrategy` configuration across `/api/v1/config`, `/api/v1/admin/settings`, `/api/v1/admin/quiz-config/settings` (`403` on Standard `ADMIN` strategy `PATCH`), `AdminSettingsPage.tsx`, and `AdminQuizConfigPage.tsx`.
- **Key Files Modified or Added**:
  - `prisma/schema.prisma`, `prisma/migrations/20261216065716_add_term_exam_scope_and_distribution_strategy/migration.sql`
  - `app/(dashboard)/curriculum/[slug]/exam/page.tsx`, `app/(dashboard)/curriculum/[slug]/quiz/[lesson]/page.tsx`
  - `features/curriculum/{actions/quiz-session.actions.ts,actions/curriculum.actions.ts,api/gemini-service.ts,components/LessonList.tsx,components/QuizRunner.tsx,components/ExamReview.tsx,components/ExamHistoryCard.tsx,components/ActiveQuizResumptionCard.tsx,hooks/useExamReviewStore.ts,hooks/useExamHistory.ts,schemas/curriculum.schema.ts,types/curriculum.types.ts,types/quiz-session.types.ts,utils/exam-distributor.ts,utils/question-stem.ts}`
  - `features/admin/{components/settings/AdminSettingsPage.tsx,components/quiz-config/AdminQuizConfigPage.tsx,hooks/useAdminPortal.ts,schemas/adminSchemas.ts}`, `app/api/v1/admin/{settings,quiz-config/settings,activity,metrics,students}/route.ts`, `features/settings/{lib/public-config.server.ts,types/config.types.ts}`, `features/dashboard/{actions/dashboard.actions.ts,components/StudentDashboardView.tsx}`, `features/landing/actions/get-landing-stats.action.ts`
  - `tests/unit/{exam-distributor.test.ts,exam-review.test.tsx,exam-legacy-hiding.test.ts,exam-mode-config.test.ts,quiz-session-security.test.ts,curriculum-schema.test.ts,admin-schemas.test.ts,dashboard.test.ts,quizPersistence.test.ts}`, `tests/integration/{term-exam-session.integration.test.ts,quiz-config-settings.integration.test.ts,public-config-sync.integration.test.ts}`, `tests/e2e/quarterly-exam-review.spec.ts`
  - `docs/tasks/TASK-043-quarterly-exam-review.md`, `docs/database-schema/prisma-schema-reference.md`, `docs/api-reference/api-endpoints.md`
- **Verification**:
  - `npx prisma migrate status`: `15 migrations found in prisma/migrations`, `Database schema is up to date!`
  - `npx tsc --noEmit`: `0` errors
  - `npm run lint`: `0` errors, `0` warnings
  - `npm run test:unit`: `67` suites passed, `448` tests passed
  - `npm run test:integration`: `6` suites passed, `16` tests passed
  - `npm run build`: `280` routes compiled cleanly
  - `PLAYWRIGHT_PORT=3100 npx playwright test`: `14` tests passed across Chromium (`1.1m`)

## [2026-12-15]

### Task 042 - Resilient Quiz & Lesson JSON Parsing and Generation Recovery

- **Root Cause Resolved**:
  - `extractJsonPayload` in `features/curriculum/api/gemini-service.ts` only stripped strictly anchored `^```json ... ```$` fences, causing `JSON.parse` to throw `Unexpected non-whitespace character after JSON at position ...` whenever upstream Gemini or OpenRouter responses (especially OpenRouter `ARRAY` schemas without `response_format`) included trailing commentary, preamble text, extra fences, or concatenated JSON blocks.
  - `callGemini` only retried/failed over on HTTP/network errors rather than HTTP 200 malformed/truncated/schema-invalid responses, `callGeminiWithModel` only read `candidates[0].content.parts[0].text`, and `generateQuizForLesson` discarded valid earlier batches when a later batch failed.
- **Changes Implemented**:
  - Upgraded `features/curriculum/api/gemini-service.ts` with balanced JSON scanning (`extractBalancedJsonBlocks`), syntax repair (`repairJsonText` for trailing commas, raw newlines/control chars in strings, and unescaped LaTeX backslashes), concatenated array merging + truncated array element salvage (`parseJsonArrayWithRecovery`, `parseJsonObjectWithRecovery`), multi-part non-thought joining + `finishReason` tracking in `callGeminiWithModel`, and `callGeminiStructured` for HTTP 200 parse/Zod retry and primary -> fallback -> OpenRouter failover.
  - Hardened `generateQuizForLesson` with per-item `quizQuestionSchema.safeParse` filtering, adaptive batch-size halving on `StructuredAiOutputError`, and partial-pool survival across batches; hardened `generateLessonsForSubject`, `generateLessonContentWithGemini`, and `batchTranslateQuizQuestion` with the same structured recovery pipeline.
  - Added `sanitizeAiActionError` (`features/curriculum/utils/ai-error.ts`) across `curriculum.actions.ts`, `quiz-session.actions.ts`, and `lesson-material.actions.ts`, added partial-pool guards in `getQuizAction`, and stopped `QuizRunner.tsx` from triggering a redundant second `getQuizAction` call when `createQuizSessionAction` fails.
  - Added regression tests in `tests/unit/structuredJsonResilience.test.ts` and tracked work in `docs/tasks/TASK-042-resilient-quiz-and-lesson-json-parsing.md`.
- **Verification**: `npm run lint` (0 errors), `npx tsc --noEmit` (0 errors), `npm run test:unit` (`64/64` suites, `422/422` tests), `npm run test:integration` (`5/5` suites, `10/10` tests), and `npm run build` (`280/280` routes).

### Task 041 - Production Deployment Sync & 1-Time Super Admin Provisioning Fixes

- **Root Causes Resolved**:
  - `.github/workflows/cd.yml` never copied `docker-compose.prod.yml` to `/opt/highschool-tutor`, so production containers missed `SUPER_ADMIN_EMAILS` and new env mappings even when CD passed cleanly; it also deployed the mutable `:latest` tag without verifying container health.
  - `prisma/seed.ts` overwrote `AdminConfig` (`default_config`) back to hardcoded defaults on every `db-migrate` run.
  - `SUPER_ADMIN_EMAILS` parsing did not tolerate quotes/semicolons/whitespace, `scripts/ensure-admin.ts` did not verify email or log allowlist count, and credentials registration (`POST /api/auth/register` + Better Auth `user.create.after`) did not promote allowlisted emails once at creation.
- **Changes Implemented**:
  - Updated `.github/workflows/cd.yml` (`deploy-to-vps`) to check out the repo, atomically sync `docker-compose.prod.yml` onto `/opt/highschool-tutor` (preserving `.env` and `backups/`), pull and deploy the immutable `${{ github.sha }}` image, wait for `highschool-tutor-app` healthcheck, log container image metadata, and run `prisma migrate deploy` + `npx tsx scripts/ensure-admin.ts --reset-password`.
  - Updated `prisma/seed.ts` (`adminConfig.upsert` -> `update: {}`) and reused `parseConfiguredSuperAdminEmails` from `scripts/_rbac.ts`.
  - Hardened `parseConfiguredSuperAdminEmails` (`scripts/_rbac.ts`) and `getConfiguredSuperAdminEmails` (`features/auth/lib/rbac.ts`) in parity, added `emailVerified: true` + allowlist count logging in `scripts/ensure-admin.ts`, and added 1-time `SUPER_ADMIN` creation promotion in `app/api/auth/register/route.ts` and `features/auth/lib/auth.ts` (`user.create.after`).
  - Added tests in `tests/unit/docker-scripts-isolation.test.ts` and `tests/unit/super-admin-provisioning.test.ts`.
  - Fixed `SUPER_ADMIN` UI/routing checks in `features/dashboard/components/DashboardHeader.tsx`, `features/dashboard/components/StudentDashboardView.tsx`, `features/dashboard/hooks/useDashboardTour.ts`, `features/auth/components/AuthPage.tsx`, and `proxy.ts` so `SUPER_ADMIN` Google OAuth logins route through `/` to `/admin` and retain the Admin Console switcher & full access on `/dashboard`.
- **Verification**: `npm run lint` (0 errors), `npx tsc --noEmit` (0 errors), `npm run test:unit` (`63/63` suites, `408/408` tests), `npm run test:integration` (`5/5` suites, `10/10` tests), `npm run build` (`280/280` routes), and Playwright E2E (`11/11` tests on isolated port `3010`, avoiding an unrelated server running on local port `3000`).

## [2026-12-04]

### Task 040 (Hotfix) - Self-Contained Container Runtime Scripts & CI Docker Guardrails

- **Root Cause Fixed**: Resolved VPS `cd.yml` runtime failure `Error: Cannot find module '../lib/prisma'` inside the production `runner` image where Next.js standalone builds do not copy `/app/lib` or `/app/features`.
- **Self-Contained Scripts**: Created `scripts/_prisma.ts` (`createScriptPrisma` using `@prisma/adapter-pg` + `pg.Pool` with clean `disconnect()`) and `scripts/_rbac.ts` (`resolveEffectiveRole`, `classifyRoleChange`, `parseConfiguredSuperAdminEmails`). Refactored `scripts/ensure-admin.ts` (including `SUPER_ADMIN_EMAILS` existing-user sync), `scripts/promote-super-admin.ts`, `scripts/apply-rls-ai-credits.ts`, and `scripts/apply-rls-quiz-sessions.ts` to eliminate all imports outside `scripts/` and `node_modules`.
- **Multi-Layer Defense**: Added ESLint `no-restricted-imports` rule for `prisma/*.ts` and `scripts/*.ts` (`eslint.config.mjs`), automated Dockerfile/workflow/script isolation & RBAC parity unit tests (`tests/unit/docker-scripts-isolation.test.ts`), `prisma db seed` + `ensure-admin.ts` integration steps, and a dedicated `docker-verify` job in `.github/workflows/ci.yml`.
- **Verification**: `npm run lint` (0 errors), `npx tsc --noEmit` (0 errors), `npm run test:unit` (`63/63` suites, `402/402` tests), `npm run test:integration` (`5/5` suites, `10/10` tests), `npm run build` (`280/280` static routes), and full local `Dockerfile` `runner` container smoke execution against `postgres:15-alpine`.

### Task 040 - Platform UX, Strict RBAC, MELCs Alignment & Quality Overhaul

- **Google OAuth `invalid_code` Hardening & Viewport-Fit Registration**: Normalized canonical origin/trustedOrigins, enabled `prompt: "select_account"`, `accountLinking` (`trustedProviders: ["google"]`, `requireLocalEmailVerified: false`), `emailVerified` promotion hook, `onAPIError.errorURL: "/login"`, and client `googleInFlightRef` guard with friendly `/login` error mapping (`features/auth/lib/{auth,oauth-errors,oauth-helpers}.ts`, `AuthPage.tsx`). Redesigned `/register` into a 2-column non-scrollable form fitting `1280×720` and `1440×900` viewports cleanly.
- **Strict Admin RBAC & Contrast**: Restricted regular `ADMIN` exclusively to Overview & KPIs (`/admin`), Lesson Directory & Config (`/admin/lessons`), Quiz Config (`/admin/quiz-config` + `/api/v1/admin/quiz-config/settings`), and Announcements (`/admin/announcements`), while enforcing `SUPER_ADMIN` exclusively across Students & Subs, Team & Roles, and Pricing & Guardrails (`app/(admin)/admin/students/page.tsx`, `AdminSidebar.tsx`, `/api/v1/admin/{students,students/enroll,settings}/route.ts`). Updated `AdminQuizConfigPage.tsx` correct-answer tokens for WCAG AA (`>= 4.5:1`) legibility in light & dark mode.
- **Subject Dropdown Dedup & Configurable Lessons-Per-Subject**: Exported `CANONICAL_SUBJECTS` (`228` offerings excluding legacy `-t[1-3]-` aliases; `UNIQUE_SUBJECT_COUNT = 107`, keeping legacy `SUBJECT_BY_SLUG` lookup). Added `SubjectLessonOverride` table and `CachedLesson.targetLessons` (`prisma/migrations/20261204131000_add_subject_lesson_override_and_cache_count/migration.sql`), `/api/v1/admin/lesson-config`, bounds up to `30`, selective non-curated cache invalidation (`melcVersion: null`), and inline global + per-subject controls in `AdminLessonsPage.tsx`.
- **Landing Overhaul, MELCs Alignment Showcase, 5-Step Pipeline, Scopes & Live Sync**: Replaced vanity/static metrics in `StatsBar` & `catalog-stats.ts` (`107` DepEd Subjects, `3,878` Official DepEd MELCs, `targetLessons * 228` modules, live `trialDurationDays`), added `MelcsAlignmentSection.tsx`, replaced the interactive quiz widget in `AcademicWorkflowDemo.tsx` with a 5-step flow starting at `"Select Subject"`, removed redundant `HowToUseAppSection` from `app/page.tsx`, fixed centered hover arrows across all 9 tracks in `CategorySection.tsx`, backed `/tracks/[id]` & `/subjects/[slug]` directly from `melcs-index.json`, synced `trialDurationDays`/`monthlyPricePhp` live via `GET /api/v1/config`, and reframed DO 015 s. 2026 publicly as the DepEd Written-Work & Exam Readiness Estimator.
- **Context-Aware AI Prompts & Zero `Sparkles` Icons**: Built deterministic 7-archetype & quantitative-cue classifier (`features/curriculum/utils/subject-prompt-context.ts`), propagated `subjectSlug`/`subjectName`/`questionText` through `useAiPromptsModalStore.ts`, `AiPromptsFab.tsx`, `AiPromptsHelpModal.tsx`, `AITutorDrawer.tsx`, `LessonList.tsx`, `LessonReaderModal.tsx`, `QuizRunner.tsx`, and `StudentDashboardView.tsx`, and replaced all `Sparkles` icons site-wide (`tests/unit/no-sparkles-icon.test.ts`).
- **Three-Tier TDD Pyramid & Governance**: Installed Playwright & Testing Library (`jest.config.ts`, `jest.setup.ts`, `playwright.config.ts`), split `test:unit`, `test:integration`, and `test:e2e`, updated `.github/workflows/ci.yml`, amended `.specify/memory/constitution.md` (`v1.0.0 → v1.1.0`), and updated `GEMINI.md` and `docs/{database-schema,api-reference,security}/`.
- **Verification**: `npm run lint` (0 errors), `npx tsc --noEmit` (0 errors), `npm run test:unit` (`61/61` suites, `393/393` tests passed), `npm run test:integration` (`5/5` suites, `10/10` tests passed), `npm run build` (`280/280` static routes compiled), `npm run test:e2e` (`10/10` Playwright tests passed), and `npx prisma migrate status` (`14` migrations up to date).

### Task 039 - AI Concurrency Hardening, Cache Stampede Protection & Model Tier Routing

- Reordered `getLessonMaterialAction` (`features/curriculum/actions/lesson-material.actions.ts`) to run auth/trial/enrollment guardrails and then query `prisma.lessonMaterial.findUnique` before `getLessonsAction`, short-circuiting aligned (`melcs-v1`) and `isAdminCurated` lessons with `0` outline queries or Gemini calls while enriching MELC metadata locally via `getLessonMelcBundle`.
- Added `globalThis`-anchored single-flight coalescing (`features/curriculum/utils/single-flight.ts`: `runSingleFlight`, `getInFlightCount`) wrapping cache misses and shortfall top-ups across `getLessonsAction`, `getQuizAction`, and `getLessonMaterialAction` with post-lock DB re-checks and unconditional `finally` cleanup (verified across 100 concurrent callers -> 1 upstream call).
- Split AI model routing in `features/curriculum/api/gemini-service.ts` into `"interactive"` (`gemini-3.5-flash-lite` -> `gemini-3.6-flash`, `30s` chat / `90s` structured JSON timeout) and `"batch"` (`gemini-3.6-flash` -> `gemini-3.5-flash-lite`, `90s` timeout) profiles, plus an optional OpenRouter tertiary fallback (`baidu/ernie-5.5-flash-preview` via `https://openrouter.ai/api/v1/chat/completions` when `OPENROUTER_API_KEY` is set) with `extractJsonPayload` fence stripping and conditional `response_format`.
- Added per-student AI Tutor concurrency & burst rate limiting (`features/curriculum/utils/tutor-rate-limiter.ts`: max `1` in-flight turn + `10` req/min student / `30` req/min admin, `TUTOR_RATE_LIMIT_PER_MIN` env clamp `[1, 120]`) executed before `checkAndConsumeAiCredit` in `askTutorAction`, preserving unsent drafts with an accessible light/dark cooldown alert & Sonner toast in `AITutorDrawer.tsx`.
- **Key Files**: `features/curriculum/utils/single-flight.ts`, `features/curriculum/utils/tutor-rate-limiter.ts`, `features/curriculum/api/gemini-service.ts`, `features/curriculum/actions/curriculum.actions.ts`, `features/curriculum/actions/lesson-material.actions.ts`, `features/curriculum/components/AITutorDrawer.tsx`, `scripts/pregenerate-melcs-lessons.ts`, `tests/unit/{singleFlightAndCacheShortCircuit,tutorRateLimiter,geminiResilience}.test.ts`, `docs/architecture/system-architecture.md`, `docs/api-reference/api-endpoints.md`.
- **Verification**: `npx tsc --noEmit` (0 errors), `npm run lint` (0 errors, 0 warnings), `npm test` (`57/57` suites, `384/384` tests passed in `4.847 s`), `npm run build` (`279/279` static pages built cleanly), `npm run melcs:pregenerate -- --subject=g7-q1-math --dry-run` (8 lessons ready, 0 failed), and `npx prisma migrate status` (13 migrations up to date).

## [2026-12-03]

### Task 038 - DepEd MELCs Curriculum Alignment & Admin Exam Mode Configuration

- Compiled all 16 official DepEd MELCs Markdown files in `docs/resources/MELCS/` into `features/curriculum/data/melcs-index.json` via `scripts/build-melcs-index.ts`, covering all 228 canonical subjects (205 direct MELCS files, 7 parent GAS mappings, 16 curated DepEd CG/TESDA fallbacks; 3,878 indexed entries) with balanced MAPEH components and clean lesson bundle grouping (`features/curriculum/utils/melcs-registry.ts`).
- Grounded all 4 Gemini AI prompts (Lesson Outline, Lesson Material, Quiz Maker with 15-item batching & `>= 30` unique top-up deduplication, and AI Tutor) plus `AiPromptsHelpModal` strictly in official DepEd MELCs & CG codes; surfaced official MELC CG badges and competencies on `LessonList` cards and `LessonReaderModal`.
- Added Super Admin Exam Mode configuration (`examModeQuestionCount` default `30` within `10..100`, `examModeTimeLimitMinutes` default `60` within `0..240`) persisted in `AdminConfig`, exposed in `/admin/settings` (editable by `SUPER_ADMIN` only) and `/admin/quiz-config` policy banner, and strictly enforced server-side in `quiz-session.actions.ts` with locked student Exam Mode UI (`LessonList`), skew-free live countdown, and 30s grace auto-submit (`QuizRunner`).
- Added formal SQL migration `20261203183000_add_melcs_alignment_and_exam_mode_config` (`melcVersion`, `isAdminCurated`, `updatedAt`, `QuizSession.timeLimitMinutes` & `expiresAt`, `AdminConfig` Exam Mode columns), batch CLI `scripts/pregenerate-melcs-lessons.ts`, and Admin bulk MELCs regeneration with `isAdminCurated` overwrite protection (`CURATED_OVERWRITE_REQUIRED`).
- **Key Files**: `scripts/build-melcs-index.ts`, `scripts/pregenerate-melcs-lessons.ts`, `features/curriculum/types/melcs.types.ts`, `features/curriculum/utils/melcs-registry.ts`, `features/curriculum/utils/melcs-fallback-catalog.ts`, `features/curriculum/data/melcs-index.json`, `features/curriculum/api/gemini-service.ts`, `features/curriculum/actions/curriculum.actions.ts`, `features/curriculum/actions/lesson-material.actions.ts`, `features/curriculum/actions/quiz-session.actions.ts`, `features/curriculum/components/{LessonList,LessonReaderModal,QuizRunner,AITutorDrawer}.tsx`, `features/admin/schemas/adminSchemas.ts`, `features/admin/components/{settings/AdminSettingsPage,quiz-config/AdminQuizConfigPage,lessons/AdminLessonsPage,lessons/LessonEditorModal}.tsx`, `app/api/v1/{config/route.ts,admin/settings/route.ts,admin/quiz-config/[slug]/[lesson]/route.ts}`, `shared/components/ui/AiPromptsHelpModal.tsx`, `shared/hooks/useAiPromptsModalStore.ts`, `prisma/schema.prisma`, `prisma/migrations/20261203183000_add_melcs_alignment_and_exam_mode_config/migration.sql`.
- **Verification**: `npm run melcs:build` (228/228 canonical subjects, 3,878 entries), `npx tsc --noEmit` (0 errors), `npm run lint` (0 errors, 0 warnings), `npm test` (55/55 suites, 365/365 tests passed), `npm run build` (279/279 static routes built cleanly), `npx tsx scripts/pregenerate-melcs-lessons.ts --subject=g7-q1-math --dry-run` (8 lessons ready, 0 failed), and `npx prisma migrate status` (13 migrations up to date).

### Task 037 - Full RBAC & Admin Role Management

- **Three-Tier Role Hierarchy & Formal Migration**:
  - Extended `AppRole` enum with `SUPER_ADMIN` (`SUPER_ADMIN > ADMIN > STUDENT`) and added `RbacAuditLog` model (`rbac_audit_logs`) in `prisma/schema.prisma` with formal SQL migration `prisma/migrations/20261203163500_add_super_admin_and_rbac_audit_log/migration.sql`.
  - Updated `scripts/ensure-admin.ts` and `prisma/seed.ts` to provision `ADMIN_EMAIL` as `SUPER_ADMIN`.
- **Centralized RBAC Core & Live DB Enforcement**:
  - Created isomorphic role helpers (`features/auth/lib/rbac.ts`) and live DB-backed server/page guards (`features/auth/lib/rbac-server.ts`) ensuring instant privilege revocation.
  - Migrated existing `ADMIN` checks across auth, curriculum, billing, and middleware (`proxy.ts`) to `isAdminRole()` / `resolveEffectiveRole()`, and enforced `requireAdmin()` / `requireSuperAdmin()` across `/api/v1/admin/*` and `app/(admin)/*`.
- **Team & Role Management Console + Audit Log**:
  - Added `/api/v1/admin/roles` and `/api/v1/admin/audit-logs` with transactional anti-lockout guards (blocking self-demotion, primary `ADMIN_EMAIL` demotion, and last `SUPER_ADMIN` demotion) and atomic `RbacAuditLog` entries.
  - Built `/admin/team` (`AdminTeamPage`, `PromoteMemberModal`, `RoleChangeConfirmDialog`, `RbacAuditLogTable`), filtered `AdminSidebar` by `SUPER_ADMIN`, and added `SUPER_ADMIN`-only Role & Access Control to `StudentDetailSheet`.
- **Verification Results**:
  - Unit tests: 51/51 suites, 342/342 tests passed (`npm test`, including `tests/unit/rbac.test.ts`).
  - ESLint: 0 errors, 0 warnings (`npm run lint`).
  - Next.js Production Build: Compiled, type-checked, and generated 286 routes cleanly (`npm run build`).

### Task 036 - Production Fixes (Super Admin, PayMongo Checkout, Gemini 502) & Enterprise Authentication

- **Production Super Admin Provisioning & Access**:
  - Wired `ADMIN_EMAIL` / `ADMIN_PASSWORD` into `db-migrate` in `docker-compose.prod.yml`, copied `scripts/` into the `Dockerfile` runner image, and added `npx tsx scripts/ensure-admin.ts --reset-password` to `.github/workflows/cd.yml` after `prisma migrate deploy`.
  - Unified JWT secret resolution (`JWT_SECRET || AUTH_SECRET || BETTER_AUTH_SECRET`) across `lib/jwt.ts` and `proxy.ts`, added configurable `expiresIn` to `signToken`, and normalized `ADMIN_EMAIL` in `scripts/ensure-admin.ts` and `prisma/seed.ts`.
- **PayMongo Checkout 404 Fix**:
  - Fixed `createPayMongoCheckoutSession` in `lib/paymongo/client.ts` from `/v2/checkout_sessions` to `/v1/checkout_sessions`.
  - Added `PAYMONGO_PAYMENT_METHODS` env override (`getConfiguredPaymentMethodTypes`) and wired `PAYMONGO_*` / `SGWS_*` variables into `docker-compose.prod.yml` and `.env.example`.
- **Gemini 502 Resilience & `gemini-3.8-flash` Upgrade**:
  - Upgraded primary model to `gemini-3.8-flash` (`GEMINI_MODEL`) with `gemini-3.5-flash-lite` (`GEMINI_FALLBACK_MODEL`) fallback in `features/curriculum/api/gemini-service.ts`.
  - Added 45s request timeout, exponential backoff retries on `429`/`500`/`502`/`503`/`504`/network errors, automatic fallback on exhausted retries or `404`, and sanitized student-friendly errors.
- **Enterprise Registration, Soft Verification, Recovery & Rate Limiting**:
  - Extended `prisma/schema.prisma` (`User.termsAcceptedAt`, `AuthRateLimit` model) with formal SQL migration `prisma/migrations/20261203160000_add_auth_rate_limit_and_terms_accepted/migration.sql`.
  - Added shared Zod v4 validation + password strength evaluator (`features/auth/schemas/auth.schema.ts`), PostgreSQL-backed sliding-window rate limiter & 15-minute login lockout (`features/auth/lib/rate-limit.ts`), SHA-256 single-use token service (`features/auth/lib/tokens.ts`), and transactional auth emails (`features/auth/services/auth-email.service.ts`).
  - Updated `/api/auth/register`, `/api/auth/login` (wired `rememberMe` 30d vs 7d), `/api/user/me`, and added `/api/auth/forgot-password`, `/api/auth/reset-password`, `/api/auth/verify-email`, and `/api/auth/resend-verification`.
  - Upgraded `features/auth/components/AuthPage.tsx` (Full Name, live strength meter + checklist, Confirm Password, Terms/Privacy consent, honeypot, wired Remember me, `/forgot-password` link) and added `/forgot-password`, `/reset-password`, `/verify-email`, and `EmailVerificationBanner` in `DashboardShell`.
- **Verification Results**:
  - Unit tests: 50/50 suites, 334/334 tests passed cleanly (`npm test`).
  - ESLint: 0 errors, 0 warnings (`npm run lint`).
  - Next.js Production Build: Compiled, type-checked, and generated 283 static pages cleanly (`npm run build`).

## [2026-11-24]

### Task 035 - Admin Auth Role Priority, Server Action Version Skew Resilience & Safe Admin Seeding

- **Admin Role Priority Hardening**:
  - Updated `app/api/auth/login/route.ts`, `features/auth/lib/session.ts`, `app/api/user/me/route.ts`, and `app/api/auth/register/route.ts` to strictly prioritize `AppRole.ADMIN` over `STUDENT` whenever `user.roles` contains an `ADMIN` entry.
  - Resolves non-deterministic PostgreSQL role query ordering where users with multiple roles or prior student registrations were assigned `role: "STUDENT"`, preventing redirect loops to `/dashboard` from `proxy.ts` on `/admin` routes.
- **Server Action Version Skew & Deployment Error Recovery**:
  - Added Next.js App Router error boundaries `app/error.tsx` and `app/global-error.tsx`.
  - Automatically intercepts `Failed to find Server Action` or `older or newer deployment` exceptions caused by stale browser bundles after container redeployments, seamlessly triggering a browser reload to fetch fresh deployment assets.
- **Idempotent Admin Provisioning CLI**:
  - Created `scripts/ensure-admin.ts` to idempotently check, provision, or verify the administrator account, `ADMIN` user role, and default system configuration without overwriting existing user data or resetting settings.
- **Verification Results**:
  - Unit tests: 48/48 suites, 320/320 tests passed cleanly (`npm test`).
  - ESLint: 0 errors, 0 warnings (`npm run lint`).
  - Next.js Production Build: Prerendered 276 static pages successfully (`npm run build`).

### Task 034 - Trial Subject Access, Timer Badge, and Enterprise Tier Entitlements

- **Free Trial Subject Access & Dashboard Flow**:
  - Implemented `features/curriculum/utils/starter-subjects.ts` with `getStarterSubjectSlugs` and `enrollStarterSubjects`:
    - Auto-provisions 3 starter subjects aligned with the student's selected grade level and quarter/semester upon completing onboarding (`/api/user/onboarding`).
    - Unified starter subject migration in `/api/user/profile` when students switch between JHS and SHS grade levels.
    - Added unit test suite `tests/unit/starter-subjects.test.ts`.
  - Updated `features/dashboard/components/StudentDashboardView.tsx`:
    - Replaced misleading "Unlock More Subjects" paywall trigger with an "Explore Curriculum" link (`/curriculum`) for active 30-day trial and paid users, eliminating false paywalls.
    - Replaced duplicate "Enrolled Subjects" KPI card with "Lessons Completed" (counting mastered DepEd modules).
  - Updated `app/api/user/me/route.ts` to include `"EXPIRED"` subscription records, ensuring client-side trial expiration overrides take immediate effect.
- **Trial Badge Visual Icon Modernization**:
  - Replaced ambiguous `Sparkles` icon with `Timer` icon in `features/dashboard/components/TrialCountdownWidget.tsx` and `features/curriculum/components/LessonList.tsx` for the days-remaining trial badges.
- **Enterprise-Ready Entitlements & Guardrails**:
  - Unified `TierEntitlements` in `features/curriculum/utils/tier-guardrails.ts`:
    - Supports `subscriptionOverride` directly in `getTierEntitlements()`.
    - 30-day Free Trial: Unlocks all 130+ subjects and lessons in Study Mode with 20 daily AI credits (`canAccessExamMode: false`, `canAccessTranslation: false`).
    - Paid Passes (`ACTIVE`) & `ADMIN`: Unlocks Exam Mode (Graded), Multi-Dialect Translation, and Unlimited AI Tutoring.
  - Gated Exam Mode in `features/curriculum/components/LessonList.tsx` (mode picker modal) and `features/curriculum/actions/quiz-session.actions.ts` (`createQuizSessionAction`), prompting upgrade modal if accessed without a paid pass.
  - Added enterprise fair-use rate limiting in `features/curriculum/utils/ai-credits.ts`:
    - `PAID_FAIR_USE_BURST_PER_MINUTE` (15/min burst ceiling).
    - `PAID_FAIR_USE_DAILY_CEILING` (300/day fair-use ceiling) to protect against compromised credentials, runaway client loops, and Gemini API cost spikes.
- **Verification Results**:
  - Unit tests: 48/48 suites, 316/316 tests passed cleanly (`npm test`).
  - ESLint: 0 errors, 0 warnings (`npm run lint`).
  - Next.js Production Build: Prerendered 276 static pages successfully (`npm run build`).

### Task 033 - Math Symbol Unicode Rendering & AI Tutor Header Close Button Overlap

- **Mathematical Symbol & Escaped Unicode Sanitization**:
  - Created `features/curriculum/utils/math-format.ts` with `decodeUnicodeEscapes` and `formatMathAndUnicode`:
    - Automatically decodes raw escaped Unicode sequences (such as `\u2218` -> `∘` / composition operator, `\u00d7` -> `×`, `\u00b2` -> `²`, `\u221a` -> `√`, `\u2264` -> `≤`, etc.).
    - Normalizes exponents outside LaTeX (e.g. `2x^2` -> `2x²`, `x^3` -> `x³`) for natural Philippine high school curriculum readability.
    - Preserves LaTeX math expressions (`$...$`, `$$...$$`) for native KaTeX rendering.
  - Added unit test suite `tests/unit/math-format.test.ts` (9 tests covering unicode code point decoding, multiple escapes, exponent normalization, and LaTeX preservation).
  - Updated `shared/components/ui/MarkdownRenderer.tsx` to automatically decode unicode escape sequences on all rendered markdown content across the application.
  - Updated `features/curriculum/api/gemini-service.ts`:
    - Added Rule 8 to `generateQuizForLesson` prompt instructing Gemini to format mathematical formulas, variables, and expressions using clean Unicode math symbols or standard LaTeX notation (`$...$`).
    - Added post-processing in `generateQuizForLesson` and `batchTranslateQuizQuestion` to clean questions, choices, and explanations with `formatMathAndUnicode`.
    - Added sanitization to `buildTutorSystemPrompt` so the AI Tutor receives clean mathematical notation instead of raw escaped literals.
  - Updated `features/curriculum/components/QuizRunner.tsx` to pass `displayQuestion`, `displayOptions`, and `displayExplanation` through `formatMathAndUnicode` before rendering.
  - Updated `features/curriculum/components/LessonReaderModal.tsx` to format lesson material content with `formatMathAndUnicode`.
- **AI Tutor Drawer Header Close Button Overlap Fix**:
  - Added `pr-12` to `SheetHeader` in `features/curriculum/components/AITutorDrawer.tsx`, providing a dedicated 48px clearance from the right edge so the credits badge (`⚡ Unlimited` / `X left`) never collides with the close (`x`) button (`DialogPrimitive.Close` at `right-4 top-4`).
  - Updated the Anchored Question Context Banner in `AITutorDrawer.tsx` to format the question string using `formatMathAndUnicode` and render it with `MarkdownRenderer inline`, replacing raw unparsed text.
- **Verification Results**:
  - Unit tests: 47/47 suites, 309/309 tests passed cleanly (`npm test`).
  - ESLint: 0 errors, 0 warnings (`npm run lint`).
  - Next.js Production Build: Prerendered 276 static pages successfully (`npm run build`).

### Task 032 - PayMongo Checkout Verification & Super Admin Trial Re-activation Fixes

- **PayMongo Checkout Verification (`create-session` & `verify-session`)**:
  - Replaced Stripe-only `{CHECKOUT_SESSION_ID}` placeholder in `app/api/v1/billing/checkout/create-session/route.ts` `successUrl` with `&ref=${encodeURIComponent(referenceNumber)}`.
  - Updated `app/api/v1/billing/checkout/verify-session/route.ts` to resolve transactions by `session_id` (ignoring literal `{CHECKOUT_SESSION_ID}`) or `ref` (`referenceNumber`), then reconcile via `retrievePayMongoCheckoutSession` so localhost payments verify without requiring incoming webhooks.
  - Updated `features/billing/api/checkoutApi.ts`, `features/billing/hooks/useVerifySession.ts`, and `features/billing/components/PaymentCelebrationDialog.tsx` to support `ref`, invalidate `["student", "dashboard-data"]` on `PAID`, and display an actionable error + retry state if verification fails.
- **Super Admin Trial Re-activation & Expiration Override**:
  - Updated `getTrialStatus()` in `features/curriculum/utils/tier-guardrails.ts` to honor `Subscription` overrides (`status === "TRIAL"` with future `expiresAt` unlocks trial access regardless of `user.createdAt`; `status === "EXPIRED"` immediately locks trial access).
  - Updated `getCurrentUser()` in `features/auth/lib/session.ts` to include the user's latest `subscription` and wired it into all `getTrialStatus()` call sites across server actions, SSR pages, `LessonList.tsx`, and `TrialCountdownWidget.tsx`.
  - Hardened `PATCH /api/v1/admin/students` in `app/api/v1/admin/students/route.ts` with `ADMIN` role authorization, `StudentSubscriptionUpdateSchema` validation, `runAsAdmin`, and proper `expiresAt` updates for `TRIAL`, `ACTIVE`, and `EXPIRED` transitions.
- **Verification Results**:
  - Unit tests: 46/46 suites, 300/300 tests passed (`npm test`, including `__tests__/billing/verify-session.test.ts` and `__tests__/curriculum/tier-guardrails.test.ts`).
  - ESLint (`npm run lint`) and Next.js production build (`npm run build`, 276 static pages) passed with 0 errors.

### Task 031 - End-to-End Quiz Generation & Student Workflow Reliability

- **PostgreSQL Schema Migration & Column Synchronization**:
  - Generated and deployed tracked idempotent PostgreSQL migration `prisma/migrations/20261124130000_sync_admin_config_and_quiz_sessions/migration.sql` resolving runtime crash `P2022 ColumnNotFound: admin_config.availableQuestionCounts`.
  - Added missing column `activeQuestionIndex` to `quiz_sessions` table and created indexes on `quiz_sessions(userId, completedAt, createdAt)` and `reminder_notices(userId, kind)`.
  - Regenerated Prisma Client (`@prisma/client@7.9.1`).
- **Unified DepEd DO 015 s. 2026 Piecewise Transmutation Utility**:
  - Implemented shared `calculateDepEdTransmutation(score, total)`, `getDepEdTransmutationRemarks(avg)`, and `isPassingDepEd(grade)` in `features/curriculum/utils/transmutation.ts`.
  - Accurately models official DepEd piecewise transmutation: `0% -> 60` (floor), `60% -> 75` (passing threshold), and `100% -> 100`.
  - Replaced divergent legacy linear formula (`60 + raw% * 0.40`) in `features/dashboard/actions/dashboard.actions.ts`, aligning metrics across Dashboard Overview, Subject Progress, Weak Points, and Quiz Runner.
- **Reliable Quiz Generation, Gemini Sizing & Resilient Fallbacks**:
  - Configured `maxOutputTokens: 8192` in `generationConfig` inside `features/curriculum/api/gemini-service.ts` to prevent 24-question pool JSON array truncations on `gemini-3.5-flash-lite`.
  - Added curated MATATAG syllabus fallback in `getLessonsAction` using `getSubjectScopeDefinition` when Gemini API encounters network or quota failures.
  - Wrapped `prisma.adminConfig.findFirst()` queries in resilient `try/catch` handlers with robust fallback defaults in `curriculum.actions.ts`, `quiz-session.actions.ts`, and `dashboard.actions.ts`.
  - Added support for both `?session=` and `?sessionId=` parameters across `app/(dashboard)/curriculum/[slug]/quiz/[lesson]/page.tsx` and `QuizRunner.tsx`.
- **Auth & Onboarding TanStack Query Cache Synchronization**:
  - Resolved `{ user: null }` cache poisoning bug by invalidating `["currentUser"]` and `["student", "dashboard-data"]` in `features/auth/components/AuthPage.tsx` upon login and registration.
  - Implemented `resolveOnboardingDefaults` in `features/auth/utils/onboarding-defaults.ts` ensuring Senior High (`Grade 11`/`Grade 12`) defaults to `"Semester 1"` and Junior High (`Grade 7`–`Grade 10`) defaults to `"Quarter 1"`.
  - Updated `subjectSchema` term validation regex in `features/curriculum/schemas/curriculum.schema.ts` to accept `Quarter [1-4]`, `Trimester [1-3]`, and `Semester [1-2]`.
  - Added query cache invalidation on onboarding completion in `OnboardingModal.tsx` and full cache purge (`queryClient.clear()`) in `DashboardSidebar.tsx` upon logout.
- **Accurate 30-Day Free Trial & Subject Enrollment Access**:
  - Fixed 30-day trial lesson lock bug in `LessonQuizPage` by passing full trial status `(lessonNumber, isSubscribed, maxFreeLessons, trialStatus.isTrialActive, trialStatus.isExpired)` to `canAccessLesson`, unlocking Lessons 1–8 during active trials without false redirects to `?upgrade=true`.
  - Added auto-enrollment to `TrialSubject` when viewing lesson material in `getLessonMaterialAction` and wired cache invalidation to `LessonReaderModal.tsx`.
  - Derived `effectiveIsSubscribed` in `LessonList.tsx` from `isSubscribed || user?.role === "ADMIN" || user?.subscription?.status === "ACTIVE"`.
  - Passed student's configured `tutoringPersona` (`socratic`, `detailed`, `exam-prep`) and active subscription status to `AITutorDrawer` and `TranslationControls` in `QuizRunner.tsx`.
  - Guarded `getSubjectProgressAction` against unauthenticated cross-user database queries with `!sessionUser?.id`.
- **Key Files Modified or Added**:
  - `prisma/migrations/20261124130000_sync_admin_config_and_quiz_sessions/migration.sql`
  - `features/curriculum/utils/transmutation.ts`
  - `features/auth/utils/onboarding-defaults.ts`
  - `features/curriculum/api/gemini-service.ts`
  - `features/curriculum/actions/curriculum.actions.ts`
  - `features/curriculum/actions/quiz-session.actions.ts`
  - `features/curriculum/actions/lesson-material.actions.ts`
  - `features/dashboard/actions/dashboard.actions.ts`
  - `features/dashboard/components/DashboardSidebar.tsx`
  - `features/auth/components/AuthPage.tsx`
  - `features/auth/components/OnboardingModal.tsx`
  - `features/curriculum/components/QuizRunner.tsx`
  - `features/curriculum/components/LessonList.tsx`
  - `features/curriculum/components/LessonReaderModal.tsx`
  - `app/(dashboard)/curriculum/[slug]/page.tsx`
  - `app/(dashboard)/curriculum/[slug]/quiz/[lesson]/page.tsx`
  - `features/curriculum/schemas/curriculum.schema.ts`
  - `__tests__/curriculum/transmutation.test.ts`
  - `__tests__/curriculum/quiz-generation-and-session.test.ts`
  - `__tests__/curriculum/tier-guardrails.test.ts`
  - `__tests__/auth/onboarding-defaults.test.ts`
  - `docs/tasks/TASK-031-fix-quiz-workflow-bugs.md`
- **Verification Results**:
  - Database migration applied and verified cleanly in local PostgreSQL.
  - All automated test suites passed: 45/45 test suites, 296/296 tests passed cleanly (`npm test`).
  - ESLint verification passed with zero errors and zero warnings (`npm run lint`).
  - Next.js production build (`npm run build`) succeeded with zero TypeScript or compilation errors, prerendering all 276 static routes.

## [2026-11-04]

### Task 030 - Subject Scope 8-Lesson Syllabus Breakdown, Public Catalog Deduplication (108 Subjects), Hydration Fixes & Landing Page Accuracy

- **Full Curriculum Scope & 8-Lesson Syllabus Breakdown (`/subjects/[slug]`)**:
  - Extended `SubjectScopeLesson` interface and `SubjectScopeDefinition` in `features/curriculum/types/subjectScope.types.ts`.
  - Built comprehensive DepEd Order No. 015, s. 2026 MATATAG syllabus registry in `features/curriculum/utils/subject-lessons-data.ts` delivering authentic 8-lesson curriculum breakdowns (with titles, 2–3 sentence summaries, 3–5 concept tags, and 3 practice drills each totaling 24 drills) for all 108 subjects and JHS grade×quarter variations.
  - Implemented interactive Grade (Grades 7–10) & Quarter (Quarters 1–4) Switcher for the 8 JHS Core subjects in `features/curriculum/components/SubjectScopeView.tsx` with dynamic metadata, syllabus updates, and live `/curriculum/` CTA links.
- **Public Catalog Deduplication (`/subjects`: 324 → 108 Distinct Subjects)**:
  - Deduplicated public catalog from 324 redundant items to exactly 108 distinct subjects (8 JHS Core covering Grades 7–10 • Quarters 1–4 + 100 SHS subjects).
  - Updated `getAllSubjectScopeDefinitions()` and `getAllSubjectScopeSlugs()` in `features/curriculum/utils/subject-scope-data.ts` to output 228 canonical slugs while cleanly handling legacy trimester bookmarks.
  - Updated JHS subject cards in `features/curriculum/components/PublicSubjectCatalog.tsx` with `Grades 7–10 • Quarters 1–4` and `JHS-${ABBR}` badges.
- **Zero Hydration Mismatch Errors**:
  - Added `suppressHydrationWarning` to `<html lang="en">` in `app/layout.tsx` to eliminate hydration warnings from `next-themes`.
  - Refactored `features/billing/components/CheckoutModal.tsx` using `useSyncExternalStore` for reading client referral cookies, avoiding SSR hydration divergence and eliminating cascading render lint errors.
- **Centered Subscription Intercept Modal CTA**:
  - Removed `ml-auto` from `<ArrowRight />` in `features/billing/components/AuthInterceptDialog.tsx`, perfectly centering the leading icon, text, and arrow together.
- **Landing Page Feature Accuracy & Student Mastery Demo**:
  - Removed unsupported claims of "parent reporting" and "automated gradebook" from `features/landing/components/AboutSection.tsx` and `features/landing/components/HowToUseAppSection.tsx`.
  - Replaced the mock teacher LMS table in `features/landing/components/AcademicWorkflowDemo.tsx` with an authentic "Student Mastery & Weak Points" preview showcasing DO 015 transmuted scores, per-lesson mastery status badges, and diagnostic AI insights.
- **Clean Iconless Academic Track Cards**:
  - Removed arbitrary decorative track icons from `features/landing/components/CategorySection.tsx`, `app/tracks/page.tsx`, and `features/landing/components/TrackDetail.tsx` for clean typography-first headers.
- **Post-Review Polish & UI/UX Bug Fixes (Bugs #1–#4)**:
  - **Bug #1 (Subjects Filtering & Small Screen Button Layout)**: Auto-reconciled academic level and track/strand filter combinations in `PublicSubjectCatalog.tsx` (automatically switching between JHS and SHS to prevent empty result sets); added search parameter deep-linking (`initialLevel`, `initialStrand`) in `app/subjects/page.tsx`; added all 15 missing `slug` properties to `tracks-data.ts`; wrapped filter buttons with `flex-wrap` to eliminate horizontal clipping on mobile and desktop; mapped `/tracks/[id]` buttons directly to filtered `/subjects` views.
  - **Bugs #2 & #3 (Landing Page Padding & Large Section Gaps)**: Removed outer `gap-12 sm:gap-16 pb-12` wrapper in `app/page.tsx` for flush section alignment; standardized vertical section padding to `py-12 sm:py-16 lg:py-20` and max-width gutters across all 9 landing sections; eliminated nested padding crowding in `AcademicWorkflowDemo.tsx` and `TrialNoticeSection.tsx`.
  - **Bug #4 (Popular Subjects Swipable Track)**: Removed floating `<` and `>` chevron buttons in `PopularSubjectsSection.tsx` that obscured subject card text on mobile; implemented smooth touch-snap swiping and desktop mouse drag-to-scroll with click-capture prevention.
- **Verification & Quality Assurance**:
  - All automated unit test suites passed: 40/40 test suites, 253/253 tests passed cleanly (`npm test`).
  - TypeScript strict compilation passed with 0 errors (`npx tsc --noEmit`).
  - ESLint verification passed cleanly with 0 errors and 0 warnings (`npm run lint`).
  - Next.js production build (`npm run build`) succeeded generating all 276 static pages cleanly.

## [2026-11-03]

### Task 029 - Authentic Filipino Hero Imagery, Frictionless Subscription Availment, DepEd MATATAG Scope Pages & Expanded Curriculum Catalog

- **Authentic Filipino Hero Imagery (`features/landing/components/HeroSection.tsx`)**:
  - Replaced foreign student stock photograph with authentic high-resolution photograph of a local Filipino high school student in Philippine school uniform studying with notebook (`public/images/filipino-student-writing.jpg`).
  - Container strictly enforced with a 4:5 vertical portrait aspect ratio (`aspect-[4/5]`) using Next.js `Image` with `object-cover` and `object-top` positioning.
  - Configured Next.js Image with `priority`, responsive `sizes`, and descriptive alt text: *"Filipino high school student studying DepEd MATATAG curriculum with HighSchool Tutor"*.
  - Positioned floating preview cards to prevent facial occlusion across mobile (360px-375px) and desktop viewports.
- **Frictionless Subscription Availment via Auth Intercept & Return Intent (`features/billing/`)**:
  - Eliminated jarring 401 Unauthorized toast errors when unauthenticated visitors click subscribe or checkout.
  - Implemented `AuthInterceptDialog.tsx` displaying plan badge, pricing, domestic payment rails (QR Ph, GCash, Maya, Cards), and Google/Email auth buttons.
  - Added client-side preflight check in `CheckoutModal.tsx` that captures user plan selection and affiliate code into `sessionStorage` with a 2-hour TTL via `returnIntent.ts`.
  - Created `useCheckoutReturnIntent.ts` and mounted `CheckoutReturnIntentListener.tsx` in `app/layout.tsx` to automatically detect session activation, purge storage idempotently, and initiate PayMongo checkout redirect without manual re-selection.
- **Public DepEd MATATAG Subject Scope Pages & SEO (`app/subjects/`, `features/curriculum/`, `features/seo/`)**:
  - Built public catalog route `app/subjects/page.tsx` embedding `PublicSubjectCatalog.tsx` with instant multi-facet filtering (level, strand, search).
  - Built dynamic route `app/subjects/[slug]/page.tsx` rendering `SubjectScopeView.tsx` with official course code, hours, prerequisites, DepEd descriptions, competencies table, and Socratic AI practice CTAs.
  - Implemented `generateStaticParams()` to pre-render 320+ canonical subject scope pages statically at build time with 0 build warnings.
  - Added Schema.org `Course` and `BreadcrumbList` JSON-LD structured data via `schemaBuilders.ts`.
  - Updated `sitemapBuilder.ts` to dynamically enumerate `/subjects` and all `/subjects/[slug]` routes.
- **Missing SHS Tracks & Core TVL Catalog Expansion (`curriculum-data.ts`, `TrackDetail.tsx`)**:
  - Expanded `SHS_SUBJECT_CATALOG` in `curriculum-data.ts` to include 6 Arts and Design general subjects + 5 specializations, 9 Sports Track subjects, and core TVL specializations across Agri-Fishery Arts (AFA), Industrial Arts (IA), Home Economics (HE), and Information and Communications Technology (ICT).
  - Registered `arts-design-track` (with `Palette` icon) and `sports-track` (with `Trophy` icon) in `TRACKS_DATA` in `features/landing/components/TrackDetail.tsx`.
  - Updated `tvl-track` in `TRACKS_DATA` with full 4-sector coverage (AFA, IA, HE, ICT).
  - Updated unit test suite `tests/unit/tracks-data.test.ts` to validate all 9 tracks and 8-module standardization.
- **Post-Implementation Bug Fixes & UX Streamlining**:
  - *Auth Intercept Modal Redundancy & Persistence Fix*: Streamlined dual CTAs into a single primary button: *"Continue to Sign In / Sign Up"* in `AuthInterceptDialog.tsx`. Fixed modal persistence bug by invoking `onOpenChange(false)` on click and auto-closing `UpgradeModal.tsx` whenever navigating to `/login` or `/register`.
  - *Track Page 404 Resolution & Server-Safe Data Extraction*: Extracted `TRACKS_DATA` from `"use client"` `TrackDetail.tsx` into a dedicated, server-safe constants file `features/landing/constants/tracks-data.ts`. Resolved Next.js SSR/SSG boundary issue that was preventing static path generation for `/tracks/[id]` (`abm-strand`, etc.).
  - *Seamless Curriculum & Scope Navigation*: Updated `Navbar.tsx` "Subjects Catalog", `Footer.tsx` "Subjects Catalog", and `PopularSubjectsSection.tsx` "View All 75+ DepEd Subjects" to link directly to the new public `/subjects` catalog. Added direct links from each featured track subject on `/tracks/[id]` to its respective `/subjects/[slug]` DepEd scope page.
- **Verification & Quality Assurance**:
  - All unit test suites passed cleanly: `tests/unit/tracks-data.test.ts` (8/8), `tests/unit/subject-scope.test.ts` (7/7), `tests/unit/auth-intercept.test.ts` (6/6), `tests/unit/hero-section.test.ts` (6/6), `tests/unit/curriculum-data.test.ts` (6/6), `__tests__/seo/sitemap.test.ts`, and `__tests__/seo/seoAuditor.test.ts` (9/9) — 42/42 tests passing.
  - Strict TypeScript checking passed with 0 errors (`npx tsc --noEmit`).
  - Next.js production build (`npm run build`) completed successfully with 372 pages pre-rendered statically with zero errors.

### Task 028 - Landing Page Overhaul, Curriculum Truth Alignment, and Conversion Optimization

- **Outcome-Driven Hero & PLG Free Trial Experience (`features/landing/components/HeroSection.tsx`)**:
  - Populated empty top eyebrow badge with "DepEd Order No. 015, s. 2026 Aligned • Philippine K-12 MATATAG Companion" and academic icon `<GraduationCap>`.
  - Upgraded headline and subtitle to deliver specific exam-readiness value proposition: *"Master Every DepEd Quarterly Exam with Confidence"* and *"Standardized 8-lesson modules, 24 verified practice drills per subject, and Socratic Taglish AI tutoring aligned 100% with DepEd Order No. 015, s. 2026."*
  - Replaced ambiguous signup CTA with high-intent PLG CTA: *"Start 30-Day Free Trial"* linking to `/login` with `<ArrowRight>`.
  - Added transparent, friction-reducing microcopy: *"₱0 upfront • No credit card required • Cancel anytime"*.
  - Updated interactive floating preview cards to reflect authentic high school competencies (General Math 75% progress, Socratic Taglish AI assistant hint *"Bakit Mali Ito?"*, Earth & Life Science quarterly exam in 3 days, DO 015 88% transmuted quarter mastery), completely removing decorative sparkles.
- **Dynamic Live Engagement & Fallback Stats Architecture (`StatsBar.tsx`, `use-landing-stats.ts`, `get-landing-stats.action.ts`)**:
  - Purged all fabricated vanity metrics (15,000+ enrolled students, 98.2% pass rate, 130+ subjects, 12 / 24 lessons).
  - Built typed Next.js Server Action `getLandingStatsAction` with Zod schema validation, querying PostgreSQL live counts (`prisma.user.count` for active learners and `prisma.quizAttempt.count` for completed quizzes).
  - Designed resilient static fallback catalog constants in `features/landing/constants/catalog-stats.ts`:
    - **75+ DepEd Subjects** (*"8 JHS Core + 67 SHS Strands"*)
    - **1,800+ Practice Drills** (*"24 verified drills per subject"*)
    - **600+ Lesson Modules** (*"8 structured lessons per subject"*)
    - **30 Days Free All-Access Pass** (*"₱0 upfront • Full curriculum access"*)
  - Integrated TanStack Query hook `useLandingStatsQuery` with `initialData` support, guaranteeing instant zero Cumulative Layout Shift (`CLS = 0`) and eliminating multi-line header wrapping in `StatsBar.tsx`.
- **Authentic Filipino High School Student Imagery (`features/landing/components/AboutSection.tsx`)**:
  - Replaced foreign university library stock photos with authentic high-resolution photographs of Filipino high school students in Philippine school uniforms studying together around textbooks (`public/images/filipino-students-group.jpg`) and writing in notebooks (`public/images/filipino-student-writing.jpg`).
- **Dynamic Multi-Subject Interactive Quiz Demo (`AcademicWorkflowDemo.tsx`)**:
  - Overhauled live demo engine to dynamically adapt assessment questions, multiple-choice options, Google Gemini Socratic Taglish hints, class averages, gradebook student rows, and AI diagnostic insights across all 4 high school subjects:
    - *General Mathematics (Grade 11 Core)*: Rational functions & equations.
    - *Earth and Life Science (Grade 11 Core)*: Law of Superposition & cellular respiration ATP synthesis.
    - *Pre-Calculus (Grade 11 STEM)*: Parabola standard equations & unit circle circular functions.
    - *Grade 10 Science (Grade 10 JHS)*: Convergent plate boundaries & electromagnetic spectrum frequencies.
  - Dynamically updates Teacher & DepEd Gradebook view and AI diagnostic recommendations based on the active subject.
- **Product-Led Growth (PLG) Scroll Sequence Re-architecture (`app/page.tsx`)**:
  - Re-sequenced landing page narrative following GetSpike and Lovable SaaS best practices: "Show the product before the signup wall".
  - Moved interactive `<AcademicWorkflowDemo>` up to **Section 4** immediately after `<AboutSection />` and before `<HowToUseAppSection />`, `<CategorySection />`, `<PopularSubjectsSection />`, and `<TrialNoticeSection />`.
  - Enabled prospective students and teachers to experience interactive Socratic Taglish hints and live DepEd DO 015 gradebook transmutation (60–100 scale, ≥ 75% passing) prior to account creation.
  - Added Next.js App Router dynamic directive `export const dynamic = "force-dynamic";` to accommodate session cookie reading without static generation conflicts.
- **Academic Track Taxonomy, Iconography & DepEd Quarter Standards**:
  - Corrected Senior High School Core icon in `CategorySection.tsx` and `TrackDetail.tsx` from incorrect `<Code>` icon to official academic icon `<GraduationCap>`.
  - Standardized subject badge counts across all 7 tracks based on real DepEd curriculum offerings:
    - Junior High Core: 8 Core Subjects (32 Grade-Level Offerings across Grades 7–10)
    - SHS Core: 15 DepEd Core Subjects
    - STEM Strand: 11 Specialized Subjects
    - ABM Strand: 9 Specialized Subjects
    - HUMSS Strand: 9 Specialized Subjects
    - GAS Strand: 7 Specialized Subjects
    - TVL Track: 9 Specialized Subjects
  - Overhauled `PopularSubjectsSection.tsx`: purged fabricated 4.9★ star ratings and 2.4K review counters, displaying genuine curriculum metadata (Grade Level, DepEd Quarter 1, 8 Lessons & 24 Practice Drills, DO 015 badge).
  - Replaced legacy non-DepEd "Trimester" slug (`g10-t1-sci`) with official DepEd "Quarter" slug (`g10-q1-sci` • Grade 10 • Quarter 1).
- **Design Discipline: Complete `Sparkles` Purge & Transparent Pricing**:
  - Purged the `Sparkles` icon across all landing components (`HeroSection`, `AboutSection`, `HowToUseAppSection`, `TrackDetail`, `TrialNoticeSection`, `HowItWorks`, `TermsOfService`, and `CtaBanner`), substituting clean, purpose-driven Lucide icons (`GraduationCap`, `BookOpen`, `Bot`, `ShieldCheck`, `CheckCircle2`, `ArrowRight`).
  - Standardized scannable 30-day free trial terms in `TrialNoticeSection.tsx` and `CtaBanner.tsx`: unrestricted access to all 75+ subjects, 600+ lesson modules, and 1,800+ drills for ₱0 upfront, no credit card required, followed by ₱299/month with Philippine local payments (GCash, Maya, cards).
- **Verification Results**:
  - Strict TypeScript check: 0 errors (`npx tsc --noEmit`).
  - Strict ESLint check: 0 errors, 0 warnings (`npm run lint`).
  - Jest Unit & Diagnostic Test Suite: 38 test suites, 228 tests passed (100% pass rate).
  - Automated PowerShell code scans: 0 `Sparkles`, 0 `<Code>` in categories, 0 `Trimester`, 0 vanity numbers (`15,000` / `98.2%`) across all landing components.
  - Next.js Production Build: clean compilation across all 38 static and dynamic routes (`npm run build`).

## [2026-10-27]

### Task 027 - Technical SEO, Rich Structured Data (JSON-LD), and Social Preview Optimization

- **Feature-Driven Architecture Domain Module (`features/seo/`)**:
  - Implemented domain TypeScript models in `features/seo/types/index.ts` covering `SiteConfig`, `RobotsConfig`, `SitemapEntry`, and Schema.org types (`EducationalOrganization`, `WebSite`, `FAQPage`, `Course`, `BreadcrumbList`, etc.).
  - Implemented canonical site configuration and sanitization helpers in `features/seo/utils/siteConfig.ts` with query parameter and hash fragment stripping.
  - Implemented robots policy builder in `features/seo/utils/robotsBuilder.ts` and dynamic route handler `app/robots.ts` with strict crawler quarantine boundaries protecting `/dashboard/*`, `/admin/*`, `/curriculum/*`, and `/api/*`.
  - Implemented dynamic XML sitemap builder in `features/seo/utils/sitemapBuilder.ts` and dynamic route handler `app/sitemap.ts` enumerating exactly 12 canonical public URLs (5 static + 7 academic tracks from `TRACKS_DATA`).
  - Implemented Google Search Central compliant Schema.org builders in `features/seo/utils/schemaBuilders.ts` for `EducationalOrganization`, `WebSite` with `SearchAction`, `FAQPage` (DepEd DO 015 s. 2026 MATATAG Q&A), `Course`, and `BreadcrumbList`.
  - Built pure Server Component `<JsonLd>` in `features/seo/components/JsonLd.tsx` with XSS script injection prevention (`\u003c`, `\u003e`, `\u0026` replacement).
  - Implemented metadata builders in `features/seo/utils/metadataBuilders.ts` (`buildPageMetadata`, `buildSocialCards`).
  - Created centralized barrel export `features/seo/index.ts`.
- **Dynamic OpenGraph Previews & Visual Identity (`app/opengraph-image.tsx`)**:
  - Implemented high-contrast, edge-cached dynamic 1200x630 `ImageResponse` social card featuring platform monogram, DepEd MATATAG badge, DO 015 s. 2026 badge, headline, and curriculum pills.
  - Generated static fallback OpenGraph card asset at `public/images/og-image.png` (1200x630 PNG).
- **Multi-Route Metadata Consistency & Canonical Hygiene**:
  - Configured authoritative `metadataBase` and global OpenGraph/Twitter defaults in `app/layout.tsx`.
  - Injected root `EducationalOrganization` and `WebSite` JSON-LD schemas in `app/layout.tsx`.
  - Configured route metadata and JSON-LD structured data across `app/page.tsx`, `app/how-it-works/page.tsx` (`FAQPage`), `app/tracks/page.tsx` (`BreadcrumbList`), `app/tracks/[id]/page.tsx` (`Course` + `BreadcrumbList` + 404 `noindex, nofollow`), `app/privacy/page.tsx`, and `app/terms/page.tsx`.
  - Added `NEXT_PUBLIC_SITE_URL` to `.env.example`.
- **Verification Results**:
  - Strict TypeScript check: 0 errors (`npx tsc --noEmit`).
  - Strict ESLint check: 0 errors, 0 warnings (`npm run lint`).
  - Unit & Diagnostic Test Suites: 32 test suites, 197 tests passed (100% pass rate).
  - Next.js Production Build: clean static and SSG compilation of all routes including `/robots.txt`, `/sitemap.xml`, `/opengraph-image`, and all 7 `/tracks/[id]` static pages.

### Task 026 - UI Modernization and Diagnostic Learning Enhancements

- **Modernized Subject Cards & Fluid Responsive Grid**:
  - Replaced hover vertical jump (`hover:-translate-y-1`) with smooth Tailwind v4 elevation drop shadows (`shadow-xs hover:shadow-md dark:hover:shadow-xl hover:border-primary/50 transition-all duration-200 translate-y-0`).
  - Standardized Job-Card visual rhythm in `SubjectCatalog.tsx` with discipline icon monogram, term badge, clamped 2-line title, academic metadata tags, curriculum scope metric (`X Lessons • DepEd DO 015 Aligned`), and high-contrast action button.
  - Implemented responsive grid: 1 col (<640px), 2 cols (640-1023px), 3 cols (1024-1535px), and 4 cols (≥1536px up to `max-w-[1600px]`).
- **Consolidated Single-Bar Sticky Filter Toolbar**:
  - Consolidated multi-row filter into a single compact sticky toolbar (`sticky top-16 z-20 backdrop-blur-md py-3`).
  - Implemented segmented level selector (`All`, `Junior High School`, `Senior High School`), contextual popovers (Quarters 1–4 for JHS; Sem 1/2 and Strands STEM/ABM/HUMSS/GAS/TVL for SHS), debounced search with clear button, active filters count badge, and 1-click filter reset.
- **Subject Detail Header Typography & Badge Decluttering**:
  - Decluttered `/curriculum/[slug]` (`LessonList.tsx`) replacing 4-badge row with academic eyebrow metadata typography (`CODE • Level • Grade — Term`) and a single access/trial status badge.
- **Annual Pass Brand Icon Upgrade**:
  - Upgraded generic `<Sparkles>` icon to prestigious `<Crown>` icon (`text-amber-500 fill-amber-500/20 size-4.5`) in `CheckoutModal.tsx`, reinforcing annual unlimited VIP tiering.
- **30-Day Free Trial Hard Gate & 7-Day Expiration Notice**:
  - Implemented server-side hard-gate checks (`isUserTrialExpired`, `canAccessLesson`) in `tier-guardrails.ts`, `lesson-material.actions.ts`, `quiz-session.actions.ts`, and `curriculum.actions.ts`.
  - Allowed catalog exploration and dashboard preview while strictly gating lesson reading, quiz starts, and AI tutor interactions behind the upgrade modal.
  - Implemented automated cron endpoint `/api/cron/trial-reminders` with `CRON_SECRET` authentication, detecting Day 23 (7 days remaining) trial accounts, idempotent logging to `ReminderNotice`, and modular email delivery via `email-service.ts`.
- **Multilingual Translation Integrity**:
  - Refactored `batchTranslateQuizQuestion` in `features/curriculum/api/gemini-service.ts` to translate ONLY the question stem and explanation.
  - Strictly preserved multiple-choice options A, B, C, and D 100% in original English across all dialects, protecting technical nomenclature, scientific notation, and algebraic symbols.
  - Added LaTeX syntax protection and in-memory translation caching.
- **Question-Level Socratic AI Context**:
  - Refactored `buildTutorSystemPrompt` in `features/curriculum/api/gemini-service.ts` to strictly anchor Gemini AI tutor to the active question's numbers, variables, and competency, prohibiting generic subject lectures.
  - Upgraded `AITutorDrawer.tsx` with dynamic question anchor header badge (`Anchored to Q#{n} of {total}`), question context preview, and tailored quick prompts.
- **Quiz State Auto-Persistence & 'Continue Quiz' Resumption**:
  - Added `activeQuestionIndex Int @default(0)` to `QuizSession` model in `prisma/schema.prisma`.
  - Implemented `saveQuizProgressAction`, `getActiveQuizSessionAction`, and `discardQuizSessionAction` in `quiz-session.actions.ts`.
  - Created `ActiveQuizResumptionCard.tsx` and integrated it into both Student Dashboard (`StudentDashboardView.tsx`) and Subject Page (`LessonList.tsx`).
  - Added 300ms debounced auto-save on answer selection and initial state restoration in `QuizRunner.tsx`.
- **Diagnostic 'Weak Points' by Topic & Targeted Practice**:
  - Implemented `getSubjectWeakPointsAction` enforcing the **Latest Attempt Rule** against DepEd DO 015 s. 2026 standards (transmuted grade < 75%).
  - Added `createTargetedPracticeAction` to spin up 10-question Study Mode sessions focused on weak competencies.
  - Built `SubjectWeakPointsCard.tsx` on `/curriculum/[slug]` displaying sub-topic tags (`keyConcepts`), latest score, and 1-click targeted practice.
- **Verification Results**:
  - Strict TypeScript check: 0 errors (`npx tsc --noEmit`).
  - Strict ESLint check: 0 errors, 0 warnings (`npm run lint`).
  - Unit & Integration Test Suites: 25 test suites, 165 tests passed (100% pass rate).

## [2026-10-26]

### Task 025 - PayMongo Hosted Checkout Gateway & SGWS Affiliate Integration

- **PayMongo Hosted Checkout Session Creation (`/v2/checkout_sessions`)**:
  - Implemented authoritative server-side integer centavos pricing converter (`toCentavos`) in `features/billing/utils/pricing.ts` preventing floating-point inaccuracies:
    - Monthly Access Pass: ₱299.00 (`29900` centavos, 30 days access).
    - Annual Unlimited Pass: ₱2,499.00 (`249900` centavos, 365 days access, highlighting ₱1,089 savings vs. monthly payments).
  - Built typed client `lib/paymongo/client.ts` with Basic Auth, payment method types (`card`, `gcash`, `paymaya`, `grab_pay`, `dob`, `dob_ubp`, `qrph`), and line item builders.
  - Implemented `POST /api/v1/billing/checkout/create-session` and `GET /api/v1/billing/checkout/verify-session`.
  - Added Prisma model `PaymentTransaction` with relation to `User` and `Subscription` and updated `PaymentStatus` enum.
- **SGWS Affiliate Referral Tracking & Resilient Validation (`sgws-affiliates.sgws.tech`)**:
  - Standardized collision-free reference numbers: `SGWS-highschool-tutor-{code}-{timestamp}` for affiliate attribution and `HST-DIRECT-{timestamp}` for direct checkouts.
  - Implemented upstream proxy service in `lib/affiliate/sgwsService.ts` with `AbortController` 2,500ms timeout guardrail and graceful fallback to direct checkout if the upstream service is slow or unreachable.
  - Implemented proxy route `POST /api/v1/referrals/validate` with rate-limiting tolerance.
  - Implemented hybrid referral tracking:
    - Edge/Proxy capture: `proxy.ts` inspects `?ref=` and `?referral=` queries and sets 30-day `sgws_ref` cookie.
    - SPA client observer: `ReferralTracker.tsx` mounted in root layout preserving cookies across client-side page transitions.
- **Automated Webhook Fulfillment, Idempotent Provisioning & Resilience Hardening**:
  - Implemented `lib/paymongo/webhook.ts` verifying HMAC-SHA256 signatures (`t`, `te`, `li`) using `crypto.timingSafeEqual` and enforcing a 300-second replay window tolerance.
  - Hardened `app/api/v1/webhooks/paymongo/route.ts` against PayMongo's exponential retry storm and automatic endpoint disablement, following the battle-tested architecture from `sgws-affiliates` (TASK-019):
    - Guarantees immediate HTTP 200 acknowledgment (<500ms) for all received webhooks.
    - Missing `PAYMONGO_WEBHOOK_SECRET` returns HTTP 200 `{ received: true, error: "..." }` while logging internally, preventing PayMongo from disabling the endpoint before configuration.
    - Safely skips unhandled event types (`payment.failed`, `refund.created`, `source.chargeable`) with HTTP 200 (`skipped: true`).
    - Environment/livemode guard: skips mismatched test/live events with HTTP 200.
    - Malformed JSON payloads return HTTP 200 (`skipped: true`).
    - Top-level try/catch captures unexpected database errors and returns HTTP 200 while logging for reconciliation, eliminating 500 status codes.
  - Built idempotent fulfillment pipeline in `lib/services/paymentFulfillmentService.ts` wrapped in atomic `prisma.$transaction`.
  - Implemented subscription period stacking: active unexpired subscribers upgrading from Monthly to Annual stack their existing time (`expiresAt = (active && expiresAt > now ? expiresAt : now) + planDurationDays`).
  - Added in-memory mutex session locks keyed by session ID to guarantee zero double-crediting under concurrent webhook deliveries.
  - Added architectural documentation in `docs/resources/paymongo-webhooks-retry-logic.md` and `docs/resources/paymongo-webhooks-bestpractices.md`.
- **Subscription UI & Manual GCash Deprecation**:
  - Completely overhauled `UpgradeModal.tsx` and created modular `CheckoutModal.tsx`:
    - Eliminated legacy manual GCash/Maya phone numbers, screenshot upload prompts, and 24-hour verification delay text.
    - Interactive plan selector with prominent ₱1,089 Annual savings badge.
    - Live debounced referral code input with verified partner badge (`useValidateReferralCode`).
    - Domestic Philippine payment rail badges (QR Ph, GCash, Maya, Cards, GrabPay, Online Banking).
  - Built `PaymentCelebrationDialog.tsx` triggering upon return to `/dashboard?payment=success&session_id=...` with automatic query param cleanup.
  - Modernized `AdminSettingsPage.tsx` with PayMongo integration status cards (API Mode, Webhook URL, SGWS product slug) replacing manual payment receiver inputs.
- **Verification Results**:
  - Zero TypeScript compiler errors (`npx tsc --noEmit`).
  - Zero ESLint errors or warnings (`npm run lint`).
  - All 20 test suites and 137 unit & contract tests passed (`npm test`).
  - Production build compiled successfully across all 36 routes (`npm run build`).

## [2026-10-12]

### Task 024 - Curriculum Enhancements, 30-Day Free Trial Rehaul, JHS Quarters & Super Admin Enrollment

- **Frontend Curriculum Card Enhancement (Responsive Desktop & Widescreen)**:
  - Overhauled `SubjectCatalog.tsx` curriculum cards: decoupled cramped single-line badges into multi-layer responsive metadata tags (Quarter/Semester, Strand, Configurable Lesson Scope, and Exam Format).
  - Added line-clamping and standardized minimum heights to eliminate card misalignment on viewports from 1024px to 1920px+.
  - Dynamically displays real/configured lesson count (`targetLessonsPerSubject`) from public admin config rather than hardcoded 12.
- **Admin Settings for Lesson Scope & Trial Duration**:
  - Added `targetLessonsPerSubject Int @default(8)` and `trialDurationDays Int @default(30)` to `AdminConfig` in `prisma/schema.prisma`.
  - Pushed database schema migration to PostgreSQL Docker instance.
  - Updated `AdminSettingsPage.tsx`, `adminSchemas.ts`, `app/api/v1/admin/settings/route.ts`, and `app/api/v1/config/route.ts`.
- **Senior High School Curriculum & Semester Mapping**:
  - Restructured SHS catalog in `curriculum-data.ts` to strictly map subjects per track/strand and semester (`Semester 1` vs `Semester 2`).
  - Integrated the complete DepEd SHS subject list from `docs/resources/shs-subjects.md` across Core, Applied, STEM, ABM, HUMSS, GAS, and TVL (70 distinct SHS course offerings).
  - Added interactive Strand filter pills (`All`, `Core`, `Applied`, `STEM`, `ABM`, `HUMSS`, `GAS`, `TVL`) and Semester selector on the catalog.
- **Junior High School DepEd 4 Quarters Standardization**:
  - Removed Trimester/Semester selectors for Junior High School learners (Grades 7–10).
  - Standardized on DepEd's 4 Quarters (`Quarter 1` to `Quarter 4`) in `OnboardingModal.tsx`, `GradeTermPicker.tsx`, and `curriculum-data.ts`.
  - Maintained backwards-compatible routing for legacy trimester slugs (`g7-t1-math` -> `Quarter 1`).
- **Super Admin Manual Student Enrollment**:
  - Implemented `POST /api/v1/admin/students/enroll` endpoint supporting auto-provisioning of unregistered student emails with password hashing and immediate subscription granting (`MONTHLY`, `ANNUAL`, or `TRIAL_30`).
  - Created `AdminEnrollStudentModal.tsx` in `features/admin/components/students/` and integrated into `AdminStudentsPage.tsx` with refetch and toast notifications.
  - Added `useEnrollStudentMutation` to TanStack Query hooks.
- **30-Day Full-Access Free Trial Rehaul**:
  - Replaced the restrictive 3-lesson/3-subject limitation with an unrestricted 30-day all-access trial covering all 130+ subjects and lessons.
  - Implemented `getTrialStatus` in `tier-guardrails.ts` to compute remaining trial days, hours, and percentage.
  - Enforced trial access guardrails in `curriculum.actions.ts` (`ensureSubjectEnrolledAction`) and `tier-guardrails.ts`.
- **Student Dashboard Trial Countdown Widget**:
  - Built `TrialCountdownWidget.tsx` in `features/dashboard/components/` with visual days-remaining countdown, progress bar, expiration banners, and upgrade modal trigger.
  - Mounted directly above the student dashboard header in `StudentDashboardView.tsx`.
- **Landing Page In-Depth Instructions & Free Trial Notice Sections**:
  - Built `HowToUseAppSection.tsx` with a 4-step workflow guide tailored for high schoolers (Grade/Track setup, 8-lesson modules, Socratic AI with "Bakit Mali Ito?", and DO 015 transmuted grades / offline PWA).
  - Built `TrialNoticeSection.tsx` highlighting the 30-day all-access free trial with zero payment required upfront and ₱299/mo transparent pricing.
  - Mounted both sections into `app/page.tsx` and exported via `features/landing/components/index.ts`.
- **Verification Results**:
  - Zero TypeScript compiler errors (`npx tsc --noEmit`).
  - Zero ESLint errors or warnings (`npm run lint`).
  - All 105 unit tests passed across 14 test suites (`npm test`).
  - Next.js production build succeeded with Turbopack across all 32 routes (`npm run build`).

## [2026-09-17]

### Task 022 - Pricing Updates, AI Chatbot Removal, Pre-configured Prompt Modal, Lesson Directory & Mobile Subject Cards

- **Subscription Pricing Overhaul (₱300/mo & ₱2,600/yr Upgrade)**:
  - Updated `AdminConfig` defaults in `prisma/schema.prisma` (`monthlyPricePhp` = 300, `annualPricePhp` = 2600) and updated database seed (`prisma/seed.ts`). Ran database sync and seed.
  - Overhauled `UpgradeModal.tsx`: dynamic billing logic presenting the Monthly plan (₱300/month) for new students and the Annual Upgrade option (₱2,600/year, saving ₱1,000/yr compared to 12 months) for existing/active subscribers. Removed legacy grade-level multi-selects and chatbot references.
  - Updated `app/api/user/me/route.ts` and `useUser.ts` to surface active subscription metadata to client components.
  - Updated Admin Settings (`AdminSettingsPage.tsx`) and schema (`adminSchemas.ts`) with default ₱300 / ₱2,600 values and removed obsolete AI trial toggles.
- **AI Chatbot & AI Credits Functionality Removal (UI & Logic)**:
  - Preserved database tables (`AiCreditUsage`, `aiCredits`) intact for historical audit logs per user preference.
  - Removed all chatbot UI from `StudentDashboardView.tsx`: deleted chatbot state, mock message history, quick prompts, thinking indicator, and persona selector. Replaced Daily Credits metric card with "Enrolled Subjects" count.
  - Removed `AITutorDrawer` integration and legacy chatbot toggle from `QuizRunner.tsx`.
  - Removed AI credit checks and deductions gating quiz generation in `features/curriculum/actions/curriculum.actions.ts`, ensuring students have unblocked access to study drills.
  - Cleaned up dashboard navigation in `DashboardSidebar.tsx` and updated the driver.js tour in `useDashboardTour.ts`.
- **Pre-Configured AI Study Prompts "Help" Modal**:
  - Authored `AiPromptsHelpModal.tsx` featuring the suggested guide:
    - Step 1: Download your AI tool (ChatGPT, Claude, Gemini, Copilot).
    - Step 2: How to write great prompts (Give it a role, Be specific, Set constraints).
    - Step 3: 10 copy-and-paste prompt templates (Explain like I'm 10, Step-by-step problem solver, Practice quiz generator, Real-world analogy, Socratic tutor, Concept map, Memory mnemonics, Common mistakes analyzer, Exam review sheet, Counter-argument tester) with one-click clipboard copying and dynamic topic substitution.
  - Created `useAiPromptsModalStore` (Zustand) for global trigger management.
  - Built `AiPromptsFab.tsx` (Floating Action Button) positioned at `bottom-6 right-6` on the Student Dashboard, Quiz Runner, and Lesson List.
- **Short Lesson Material Before Quiz & Admin Lesson Directory**:
  - Added `LessonMaterial` model to `prisma/schema.prisma` (`subjectSlug`, `lessonNumber`, `lessonTitle`, `content`, `summary`, `keyTakeaways`) with compound unique constraint `@@unique([subjectSlug, lessonNumber])`.
  - Added `generateLessonContentWithGemini` in `gemini-service.ts` to produce structured Markdown with LaTeX math, key competencies, and practical examples.
  - Implemented server actions in `lesson-material.actions.ts`: `getLessonMaterialAction`, `saveLessonMaterialAction`, `generateLessonMaterialAiAction`, and `getSubjectLessonMaterialsAction`.
  - Built `LessonReaderModal.tsx` displaying rich lesson notes with KaTeX math rendering, prompt guide shortcuts, and a direct CTA to "Start Practice Quiz".
  - Updated student `LessonList.tsx` with dual action buttons: "View Lesson" and "Take Quiz".
  - Built complete Admin Lesson Directory (`app/(admin)/admin/lessons/page.tsx`, `AdminLessonsPage.tsx`, `LessonEditorModal.tsx`) supporting subject selection across 130+ DepEd courses, curriculum lesson overview with database status badges, one-click AI generation with Gemini, live markdown preview, and curation. Registered in `AdminSidebar.tsx`.
- **Mobile Subject & Lesson Card UI Polish**:
  - Redesigned subject cards in `features/curriculum/components/SubjectCatalog.tsx` across both JHS and SHS sections: removed rigid `min-h-[3rem]` heights that created uneven gaps on mobile screens, updated module text to "12 Lessons & Drills", and adjusted padding and touch targets for mobile viewports (`< 640px`).
  - Refactored `LessonList.tsx` cards with clean status badges and responsive button layout.
- **Xendit Payment Gateway Approval Checklist**:
  - Authored comprehensive compliance and go-live guide in `docs/xendit-approval-checklist.md` covering Philippine KYB/KYC regulations (SEC/DTI, BIR 2303, Mayor's Permit), required legal pages (Terms, Privacy under RA 10173, Refund Policy, Contact Details), pricing disclosure, webhook security and signature validation, and sandbox/live transaction testing.
- **AI Study Prompts Help Modal & FAB UI Polish (Task 022 Follow-up)**:
  - Eliminated redundancy between sidebar navigation link and floating button: removed the sidebar link from `DashboardSidebar.tsx` to prevent perception of a separate route.
  - Rebuilt `AiPromptsFab.tsx` using a friendly question-mark icon (`HelpCircle`) instead of the overused `Sparkles` icon, with smooth hover transitions.
  - Redesigned `AiPromptsHelpModal.tsx` with a sticky header (containing title, description, and dynamic topic customization bar), scrollable body for steps and 10 prompts, and a sticky footer with online tool references and the close action.
  - Updated Step 1 guide text to invite students to visit free web AI providers online (ChatGPT, Gemini, Claude, Copilot) rather than asking them to install apps.
  - In `QuizRunner.tsx`, preserved the instant explanation feedback for "Study Mode" while strictly hiding all AI prompts help (both the header button and FAB) during "Exam Mode" for unassisted test simulations.
  - Fixed the "Change Options" button on the Quiz Results screen to append `?reconfigure={lessonId}`, and updated `LessonList.tsx` to automatically re-open the quiz configuration dialog with the selected lesson so students can immediately change questions and mode.
- **Verification Results**:
  - 0 TypeScript compiler errors (`npx tsc --noEmit`).
  - All 97 unit tests passing across 14 test suites (`npm test`).
  - Next.js 16 production build succeeded with Turbopack across all 31 routes including `/admin/lessons` (`npm run build`).

## [2026-09-15]

### Task 021 - AI Chatbot Hardening, UX Fixes, and Quiz Security

- **LaTeX & Markdown Math Rendering**: Installed `react-markdown`, `remark-math`, `rehype-katex`, and `katex`. Created `shared/components/ui/MarkdownRenderer.tsx` with KaTeX math rendering (`$...$`, `$$...$$`) and rich markdown styling. Integrated across `AITutorDrawer`, `StudentDashboardView` (AI messages), and `QuizRunner` (questions, options, and explanations).
- **Curriculum Page Padding Reduction**: Reduced excessive vertical padding on `/curriculum` (`app/(dashboard)/curriculum/page.tsx`) from `py-6 sm:py-8` to `py-2 sm:py-3` for tighter alignment and reduced scroll distance.
- **Chatbot Guardrails & Prompt Hardening**: Expanded prompt injection regexes in `features/curriculum/utils/ai-credits.ts` (blocking DAN mode, developer mode, system prompt reveal, rule override, instruction clearing). Added `validateEducationalQuery` guardrail to filter non-educational queries without consuming AI credits. Hardened Gemini system prompt against persona override and system prompt extraction.
- **AI Greeting Suppression**: Directed Gemini system prompt to strictly omit conversational greetings ("Kumusta!", "Hello!", "Good day!") while preserving client-side welcome preambles.
- **Dashboard Chat History Bug Resolution**: Resolved critical serialization bug where `StudentDashboardView` mapped history items as `{ role: "model", text }` instead of `{ role: "assistant", content }`, which previously broke Zod validation on multi-turn conversations.
- **Logout Confirmation**: Added `ConfirmDialog` wrapping Shadcn `AlertDialog` in `DashboardSidebar.tsx` to prevent accidental logouts with cancel and destructive confirm actions.
- **Disposable Email Filtering**: Created `features/auth/utils/disposable-domains.ts` containing a blocklist of 100+ temporary email providers. Added validation check to `app/api/auth/register/route.ts` returning 422 with a helpful message directing students to use personal/school emails.
- **In-Chat AI Credits Visibility**: Added live credits badge (`✨ X left` / `Unlimited`) and daily quota exhaustion alerts directly to both `AITutorDrawer` header and the dashboard AI Tutor tab header. Automatically disables message inputs and quick prompts when credits are exhausted.
- **Quiz Generation Loading Spinner**: Replaced rotating `Sparkles` icon with an accessible, spinning `Loader2` in `QuizRunner.tsx`.
- **Quiz URL Security & Server-Side Sessions**: Added `QuizSession` model and `tutoringPersona` to `prisma/schema.prisma`. Created standard PostgreSQL migration `prisma/migrations/20260915120000_add_tutoring_persona_and_quiz_sessions/migration.sql` with Row Level Security (RLS) policies. Implemented `quiz-session.actions.ts` (`createQuizSessionAction`, `getQuizSessionAction`, `submitQuizSessionAction`) enforcing server-side lesson paywalls, parameter locking (`mode`, `count`), exam mode answer concealment (preventing inspection in DOM/network payloads), and 100% server-side answer verification.
- **AI Tutor Persona Full Wiring**: Added `tutoringPersona` field to user `Profile` in PostgreSQL, updated `/api/user/profile` and `/api/user/me` routes, wired settings selector in `StudentDashboardView.tsx`, and passed dynamic persona behavior (Socratic, Detailed/Comprehensive, Exam Reviewer) into the Gemini system prompt.
- **Quiz Runner Questions State & Rendering Resolution**: Resolved an issue where `QuizRunner` retained legacy `allQuestions` empty-state checking instead of evaluating the active `questions` array returned by `QuizSession`. This previously caused the client UI to immediately present "No questions generated" even after the server responded with HTTP 200 and a populated question array. Removed legacy `allQuestions` state, added null safety guards, and updated `MarkdownRenderer` with `inline` mode for math rendering within quiz option buttons.
- **AI Persona Reflection & Chatbot Synchronization**: Eliminated hardcoded "Socratic" labels across the chatbot ecosystem. Dynamically display the active persona (Socratic Guide, Comprehensive, Exam Reviewer) in `SheetTitle`, greetings, and thinking indicators. Integrated an in-drawer and in-dashboard persona switcher dropdown so students can toggle tutoring modes mid-conversation without visiting the settings tab.
- **Prompt Engineering for Persona & Language Switching**: Upgraded Gemini system prompt in `features/curriculum/api/gemini-service.ts` using structured `prompt-engineer` patterns. Enforced strict question-led guidance for Socratic mode, formulaic derivations and step-by-step masterclasses for Comprehensive mode, and DepEd periodic test elimination tactics for Exam Reviewer mode. Added explicit instructions to immediately switch languages mid-conversation while maintaining conversational context.
- **Mid-Conversation Language Switching UX**: Added system notification pills (`Language switched to English/Taglish`) inside the chat history when users switch languages mid-conversation, preserving full previous message continuity.
- **AI Tutor Auto-Scroll to Bottom**: Resolved drawer auto-scroll timing issue in `AITutorDrawer.tsx` by synchronizing scroll execution with Radix Sheet mounting frames via `requestAnimationFrame` and staggered timeouts. Added dedicated `chatScrollRef` and auto-scrolling to the AI Tutor tab in `StudentDashboardView.tsx`.
- **Daily AI Credits Reset Messaging**: Confirmed and enforced the daily credit recharge cadence (20 free credits/day resetting at midnight PHT), aligning UI badges, warning cards, and input placeholders across all components.
- **Verification Results**: Verified 0 TypeScript compiler errors (`npx tsc --noEmit`), 0 ESLint errors and warnings (`npm run lint`), all 97 unit tests passing across 14 test suites (`npm test`), and Next.js 16 production build pass with Turbopack (`npm run build`).

## [2026-09-14]

### Task 020 - Curriculum Deduplication and Grade Level Auto-Enrollment

- **Curriculum Catalog Deduplication (130 → 42 Cards)**: Refactored `features/curriculum/utils/curriculum-data.ts` and `SubjectCatalog.tsx` to de-duplicate Junior High School curriculum cross-products (96 repeating trimester cards compressed into 8 distinct core subject cards). Maintained 34 distinct Senior High School STEM subjects grouped across Grade 11 and Grade 12 semesters, reducing visual noise by 68%.
- **Term & Semester Filter Chips**: Replaced the redundant grade select dropdown with responsive term chips (`All Periods`, `Trimester 1 / Sem 1`, `Trimester 2 / Sem 2`, `Trimester 3`), providing quick filtering across trimesters and semesters.
- **Grade-Level Personalization & Prioritization**: Connected `SubjectCatalog.tsx` to `useUser()`. Automatically detects the student's configured grade level and displays a highlighted "Your Grade" badge (`Grade 7–10` or `Grade 11–12`), re-ordering catalog sections so the student's active educational tier appears first.
- **Interactive Grade & Term Picker**: Built `GradeTermPicker.tsx` integrated into `LessonList.tsx` for all Junior High School subjects. Allows seamless toggling between Grade 7–10 and Trimesters 1–3, dynamically updating the URL route (`/curriculum/[slug]`) and loading the corresponding competencies and AI quizzes without catalog re-navigation. Fixed back navigation link to `/curriculum`.
- **Database Migration for Student Term Preference**: Added `termPreference String? @default("")` to `Profile` model in `prisma/schema.prisma`. Created standard production migration `prisma/migrations/20260914180000_add_term_preference_to_profiles/migration.sql` successfully deployed in PostgreSQL.
- **Profile Onboarding & Settings Persistence**: Updated `app/api/user/onboarding/route.ts`, `app/api/user/profile/route.ts`, and `app/api/user/me/route.ts` to validate, save, and return `termPreference`. Enhanced `OnboardingModal.tsx` to include trimester/semester configuration.
- **Dashboard Empty State & Catalog Copy Alignment**: Updated the dashboard active learning card and enrolled subjects empty states in `StudentDashboardView.tsx` from legacy "130+ subjects" references to modern "Explore Curriculum Catalog" and "DepEd MATATAG subjects", aligned with the deduplicated catalog architecture. Updated curriculum and tracks page metadata.
- **Verification Results**: Verified 0 TypeScript errors (`npx tsc --noEmit`), 0 ESLint errors and 0 warnings (`npm run lint`), all 74 unit tests passing across 11 test suites (`npm test`), and Next.js 16 production build pass with Turbopack for all 30 routes (`npm run build`).

### Task 019 - Student Dashboard & Quiz UX Overhaul, AI Credits, Onboarding Tour

- **Track Detail 404 Resolution & Directory Indexing**: Added complete structured curriculum data records for General Academic Strand (`gas-strand`) and Technical-Vocational-Livelihood Track (`tvl-track`) to `TRACKS_DATA` in `features/landing/components/TrackDetail.tsx`. Created `/tracks` index page (`app/tracks/page.tsx`) showcasing all DepEd MATATAG tracks, and mapped `/curriculum` (`app/(dashboard)/curriculum/page.tsx`) with `SubjectCatalog` and `CurriculumGuard`.
- **Driver.js Onboarding Tour**: Installed `driver.js@1.8.0`, designed an interactive walkthrough highlighting the student dashboard metrics, practice quiz launcher, Socratic AI tutor, and sidebar navigation items. Created `hasCompletedTour` on `Profile` model with `completeTourAction()` persisting status in PostgreSQL.
- **Real-Time Student Dashboard & Mock Data Purge**: Removed all hardcoded mock metrics ("Resume General Mathematics", "6", "34/48", "94.2%", "18", hardcoded active learning card, mock AI chat) from `StudentDashboardView.tsx`. Sourced all metrics dynamically from database queries via `getDashboardDataAction()` and TanStack Query (`useDashboardData.ts`). Added clean empty states for both recent practice test transmutations and enrolled subjects when no attempts exist.
- **Quiz Setup & Mode Button Refinement**: Removed redundant question count suffixes `(${selectedCount} Qs)` from the mode selection buttons in `LessonList.tsx`, presenting clean "Start Study Mode" and "Start Exam Mode" CTAs.
- **AI Quiz Generation Loading Card**: Replaced bare loading skeletons in `QuizRunner.tsx` with a centered, engaging AI-generating card featuring an animated sparkle spinner, reassuring status messages, and DepEd DO 015 s. 2026 MATATAG standard badge.
- **Prompt Hardening & Anti-Cheating Mode Locking**: Enforced strict negative prompt directives in `gemini-service.ts` ("NEVER output greetings, conversational pleasantries, question numbers, or preambles"). Permanently removed the mid-quiz Study/Exam toggle from `QuizRunner.tsx` to prevent mid-quiz answer-peeking; locked the mode from the URL query parameter and displayed a static status badge.
- **Batched Dialect Translations & Rate-Limit Resilience**: Replaced 6 separate translation API calls with a single batched prompt (`batchTranslateQuizQuestion` / `batchTranslateAction`), supported by in-memory LRU caching and exponential backoff retry on HTTP 429. Restricted free tier to English and Taglish, gating regional Philippine dialects behind the HighSchool Tutor Pass with upgrade triggers.
- **Viewport-Constrained Quiz Runner Layout**: Styled `QuizRunner.tsx` with `h-[calc(100dvh-5.5rem)] min-h-[560px] max-h-[880px]`, providing internal scrolling for question options and explanations while pinning the Previous and Next action buttons to the bottom of the viewport.
- **Daily AI Credits Rate-Limiting & Input Sanitization**: Added `AiCreditUsage` model to `prisma/schema.prisma` with Row Level Security (RLS) policies. Enforced a daily limit of 20 free AI credits (`checkAndConsumeAiCredit`) across quiz generation, Socratic tutoring, and batch translations, with unlimited access for active subscribers. Added `sanitizeStudentInput` to neutralize prompt injections and strip script/HTML tags.
- **Verification Results**: Verified 0 TypeScript compiler errors (`npx tsc --noEmit`), 0 ESLint errors and 0 warnings (`npm run lint`), all 57 unit tests passing across 9 test suites (`npm test`), and Next.js 16 production build pass with Turbopack for all 30 routes (`npm run build`).

### Task 018 - OAuth User Profile Auto-Provisioning & Name Synchronization

- **Server-Side Profile & Role Auto-Provisioning**: Updated `app/api/user/me/route.ts` to automatically detect missing `Profile` records for authenticated users (such as Google OAuth users created by Better Auth) and provision them immediately with `fullName: user.name`, `email: user.email`, and `hasOnboarded: false`. Automatically provisions the `STUDENT` role in `user_roles` if the user has no role assigned. Added bidirectional synchronization so any existing non-empty `user.name` updates an empty `profile.fullName` and vice versa.
- **Better Auth Lifecycle Hooks & Sign-In Override**: Configured `databaseHooks.user.create.after` in `features/auth/lib/auth.ts` to automatically upsert `Profile` and `UserRole` records immediately upon Better Auth user creation. Enabled `overrideUserInfoOnSignIn: true` for the Google social provider to ensure Google account profile name updates synchronize on sign-in.
- **Onboarding Modal React 19 Architecture**: Refactored `features/auth/components/OnboardingModal.tsx` to use a key-driven inner `OnboardingForm` (`key={user?.id || "guest"}`), eliminating `setState-in-effect` anti-patterns while pre-filling `fullName` with the Google user's name. Added TanStack Query cache invalidation (`["currentUser"]`) upon profile completion for instant UI reflection.
- **Onboarding Trigger Condition**: Updated `features/auth/hooks/useUser.ts` to trigger `openOnboardingModal()` whenever a non-admin student either lacks a profile or has `!user.profile.hasOnboarded`.
- **Trimmed Display Name Fallbacks**: Updated `StudentDashboardView.tsx` and `DashboardSidebar.tsx` to trim names and prioritize non-empty `user.profile.fullName` before falling back to `user.name`, preventing whitespace-only strings from blocking real names.
- **Verification Results**: Verified 0 TypeScript errors (`npx tsc --noEmit`), 0 ESLint errors and 0 warnings (`npm run lint`), all 35 unit tests passing across 6 suites (`npm test`), and Next.js 16 production build pass with Turbopack for all 28 routes (`npm run build`).

### Task 017 - Admin Settings Reflection, Modern Notifications, Sidebar, Payment & UI Polish

- **Dynamic Admin Settings Reflection**: Created public configuration endpoint `GET /api/v1/config` reading directly from PostgreSQL table `admin_config`. Created TanStack Query hook `usePublicConfigQuery()` in `features/settings`. Updated `tier-guardrails.ts`, `LessonList.tsx`, `UpgradeModal.tsx`, `StudentDetailSheet.tsx`, and `app/api/v1/admin/students/route.ts` to consume live admin settings (`annualPricePhp`, `monthlyPricePhp`, `maxTrialSubjects`, `maxFreeLessons`, GCash/Maya details) instead of hardcoded constants.
- **Modern Notification & Confirmation UI**: Created public announcements endpoint `GET /api/v1/announcements` and hook `useAnnouncementsQuery()`. Created `NotificationBell.tsx` with Shadcn Popover, category badges, relative timestamps, empty state, and SSR-safe `localStorage` unread tracking via `useSyncExternalStore`. Replaced legacy native `alert()` calls in `DashboardHeader.tsx` and `AdminHeader.tsx`. Created `ConfirmDialog.tsx` wrapping Shadcn `AlertDialog` to replace browser `confirm()` calls.
- **Global Logo & Container Standardization**: Replaced legacy `bg-primary/10 border-primary/20` containers and inconsistent squared logo assets across `AdminSidebar.tsx`, `DashboardSidebar.tsx`, `Navbar.tsx`, and `AuthPage.tsx` with the unified standard: `size-9 rounded-xl overflow-hidden shrink-0 shadow-xs flex items-center justify-center bg-card border border-border/60` displaying `/logo/highschool-tutor-logo-favicon-rounded.png` (`w-full h-full object-cover`).
- **Header-Driven Sidebar Collapse & Parity**: Standardized sidebar toggle behavior across both Admin and Student portals. Integrated a universal `Menu` toggle button into `AdminHeader.tsx` and `DashboardHeader.tsx` (toggles mobile drawer on `< 1024px`, collapses/expands desktop sidebar). Standardized collapsed width to `w-[72px]`, removed floating edge and bottom collapse buttons, and persisted student collapse state in `localStorage` via Zustand `useDashboardStore`.
- **Scroll-Free Payment Modal & Protection**: Overhauled `UpgradeModal.tsx` into a clean 2-step flow (`plan_selection` → `payment_instructions`) in `sm:max-w-2xl` with a compact 2-column benefits grid. Removed fake checkout simulations and premature subscription activation; displayed real GCash and Maya merchant payment instructions with manual 24-hour verification notices, completely eliminating vertical scrolling.
- **Student Table Action Buttons Alignment**: Realigned table action buttons in `AdminStudentsPage.tsx` and `AdminDashboard.tsx` (`Details`, `Expire`, `Activate`) with uniform `min-w-[72px]`, `variant="outline"`, and centered text. Removed the check icon from the Activate button.
- **Sonner Toast Design System Alignment**: Refactored `shared/components/ui/sonner.tsx` to align with the educational design system from `teacher-app`. Added custom Lucide icons (`CheckCircle2`, `Info`, `AlertTriangle`, `AlertCircle`, `Loader2`) with `text-current`, mapped semantic OKLCH theme variables (`!bg-success`, `!bg-destructive`, `!bg-warning`, `!bg-info`), and repositioned the close button to the top-right corner with smooth hover-only opacity (`group-hover:!opacity-100`). Removed redundant `richColors` from `app/layout.tsx`.
- **Auth Page Dark Mode Switcher**: Added `ThemeToggle` at `fixed top-4 right-4 sm:top-6 sm:right-6 z-50` in `features/auth/components/AuthPage.tsx` for immediate theme toggling on login and registration pages.
- **Verification Results**: Verified 0 TypeScript errors (`npx tsc --noEmit`), 0 ESLint errors and 0 warnings (`npm run lint`), all 35 unit tests passing across 6 suites (`npm test`), and Next.js 16 production build pass with Turbopack for all 28 routes (`npm run build`).

## [2026-09-11]

### Task 016 - Constrain Question List Height in Admin Editor

- **Fixed Height Question List**: Added `max-h-[600px] overflow-y-auto pr-2 scrollbar-thin` classes to the container of the `localQuestions` map in `AdminQuizConfigPage.tsx` (`QuizBankEditor` component). This constrains the height of the question list, matching the behavior of the curriculum lessons list on the left side, and effectively makes the editor action header sticky without requiring page-level scrolling.
- **Verification Results**: Verified 0 TypeScript errors (`npx tsc --noEmit`), 0 ESLint errors or warnings (`npm run lint`), all 35 unit tests passing across 6 test suites (`npm test`), and Next.js 16 standalone production build pass with Turbopack for all 27 routes (`npm run build`).

### Task 015 - Quiz Setup Modal Flow and Admin Quiz Curriculum Filtering

- **Student Quiz Setup Dialog Modal**: Refactored the quiz configuration experience from a separate screen into an integrated dialog modal on `LessonList.tsx`. The entire lesson card is now hoverable and clickable (`cursor-pointer`) with subtle transition animations. Clicking an accessible card opens the modal; locked lessons seamlessly route to the upgrade modal.
- **Embedded Question Count Selector**: In the quiz launch modal, students can choose their question count via interactive chips (`5`, `10`, `15`, `20`, `All (24)`, defaulting to `10`) along with estimated duration calculation. Clicking either "Start Study" or "Start Exam" routes directly to `/curriculum/[slug]/quiz/[lessonNumber]?mode=[study|exam]&count=[selectedCount]`.
- **Streamlined QuizRunner & Immediate Practice**: Removed the intermediate `phase` ("setup" vs "quiz") from `QuizRunner.tsx` and removed the obsolete `QuizSetup.tsx` component. The runner immediately parses `count` from URL parameters, samples questions via Fisher-Yates, and begins question 1. The "Retake Quiz" action immediately restarts with the same count, and "Change Options" routes back to the lesson list.
- **Admin Subject Combobox with Grade Level Grouping**: Created `SubjectCombobox.tsx` replacing the native HTML `<select>` on `AdminQuizConfigPage.tsx`. Provides real-time search, quick filter pills (`All`, `Grade 7` through `Grade 12`), and clean grouped categorization by DepEd educational tier (Junior High School Grades 7–10, Senior High School Grades 11–12) with active checkmarks and outside-click dismissal.
- **Real Curriculum Lesson Titles & Master-Detail Workspace**: Replaced the hardcoded horizontal "Lesson 1..12" buttons in `AdminQuizConfigPage.tsx` with dynamic querying of real curriculum lesson outlines via TanStack Query and `getLessonsAction(selectedSubjectSlug)`. Implemented a master-detail 2-column layout (4-column scrollable lesson list with search filter and real lesson titles on the left, 8-column `QuizBankEditor` on the right). Pre-populates the editor with the real competency title (e.g., "Introduction to Algebra") instead of generic "Lesson X".
- **Verification Results**: Verified 0 TypeScript errors (`npx tsc --noEmit`), 0 ESLint errors or warnings (`npm run lint`), all 35 unit tests passing across 6 test suites (`npm test`), and Next.js 16 standalone production build pass with Turbopack for all 27 routes (`npm run build`).

### Task 014 - Admin Header, Sidebar Dedup, and Student Quiz Setup Screen

- **Admin Header & Consistent Shell Navigation**: Created `AdminHeader.tsx` mirroring the student dashboard header structure, featuring dynamic section breadcrumbs (`Admin Console / {Section}`), `next-themes` dark mode toggle with hydration protection, administrative alert notifications, mobile drawer trigger, and a quick-switch link button to the "Student Portal" (`/dashboard`). Integrated `AdminHeader` into `AdminSidebarLayout.tsx` replacing the previous mobile-only header.
- **Admin Console Switcher Deduplication**: Cleaned up `DashboardSidebar.tsx` by removing the secondary "Admin Console" link from the student sidebar nav items area. The primary "Admin Console" switcher button is now consistently located in the top-right header of `DashboardHeader.tsx`, symmetrical with the "Student Portal" button in `AdminHeader.tsx`.
- **Student Quiz Setup Configuration Screen**: Created `QuizSetup.tsx` mounted inside `QuizRunner.tsx` prior to quiz launch. Students can confirm or toggle their practice mode (`Study Mode` vs `Exam Mode`), review lesson metadata and estimated time, and select their preferred question count (presets: `5`, `10`, `15`, `20`, or `All`, defaulting to `10`).
- **Fisher-Yates Question Sampling Utility**: Built `sampleQuizQuestions` in `features/curriculum/utils/quiz-sampler.ts` providing fair, unbiased random question subset sampling from the full cached bank without duplicate entries. Clamps to total available if the bank has fewer questions than requested.
- **Scorecard & Transmutation Alignment**: Updated `QuizRunner.tsx` so question submission, score calculation, and DepEd DO 015 s. 2026 grade transmutations dynamically evaluate against the sampled question count (e.g. `4/5` or `9/10` instead of rigid `24`). Added "Retake Quiz (X Qs)" and "Change Options" actions to the results summary view.
- **Verification Results**: Verified 0 TypeScript errors (`npx tsc --noEmit`), 0 ESLint errors or warnings (`npm run lint`), all 35 unit tests passing across 6 test suites (`npm test`), and Next.js 16 standalone production build pass with Turbopack for all 27 routes (`npm run build`).

### Task 013 - Admin Portal Full Configuration and Multi-Page Control Plane

- **Multi-Page Administrative Control Plane**: Decomposed the legacy monolithic `AdminDashboard.tsx` into 5 dedicated pages and domain components under Feature-Driven Architecture (FDA): Executive Dashboard (`/admin`), Student Directory & Subscriptions (`/admin/students`), Curriculum Quiz Bank Editor (`/admin/quiz-config`), Notifications & Broadcasts (`/admin/announcements`), and Monetization Pricing & Guardrails (`/admin/settings`).
- **Collapsible Admin Sidebar & Shell Layout**: Created `AdminSidebarLayout.tsx` and `AdminSidebar.tsx` mounted via `app/(admin)/layout.tsx`. Integrated Zustand `useAdminSidebarStore` with `localStorage` persistence for desktop sidebar collapse (240px ↔ 72px icon mode) and mobile slide-over drawer with backdrop.
- **Database Schema & Production Migration**: Added `AdminConfig` and `Announcement` models alongside `AnnouncementType` and `AudienceType` enums to `prisma/schema.prisma`. Created standard production migration file `prisma/migrations/20260911142000_admin_portal_models/migration.sql` with PostgreSQL Row Level Security (RLS) policies (`is_admin()` and public read policies) and default config record seeding. Successfully applied via Prisma.
- **Curriculum Quiz Bank Editor**: Implemented `AdminQuizConfigPage.tsx` and `QuizQuestionForm.tsx` supporting interactive authoring, editing, and deletion of multiple-choice quiz questions (options A–D, correct answer, DepEd rationale/explanation) across all 130+ DepEd subjects and 12 lesson modules, backed by `/api/v1/admin/quiz-config`.
- **System Announcements System**: Built `AdminAnnouncementsPage.tsx` and `AnnouncementModal.tsx` allowing administrators to author, filter, publish, and toggle active/draft status for in-app broadcasts (INFO, WARNING, PROMO, MAINTENANCE) targeted by student audience (ALL, PREMIUM, TRIAL).
- **Persistent Pricing & Free Tier Guardrails**: Replaced volatile in-memory pricing state with PostgreSQL-persisted `AdminConfig` via `/api/v1/admin/settings`, enabling real-time configuration of Monthly (₱299) and Annual (₱1,499) passes, free trial subject limits, free lesson thresholds, and GCash/Maya merchant numbers.
- **Student Directory Enhancements**: Created `AdminStudentsPage.tsx` with search, subscription status filtering, multi-column sorting (Name, Registration Date, Grade Level), and interactive `StudentDetailSheet.tsx` drawer for granular student profile inspection and one-click tier granting/revocation.
- **Database Seed & Admin Credentials**: Overhauled `prisma/seed.ts` with Bcrypt password hashing (`ADMIN_PASSWORD || "Admin2026!"`), creating/updating a fully-verified administrator user (`admin@highschooltutor.ph`) with `AppRole.ADMIN` and completed profile. Seeded default `AdminConfig`, starter platform announcements, and demo students (`Juan Dela Cruz`, `Maria Clara Santos`, `Gabriel Silang`) with active subscriptions and test attempts. Added `ADMIN_PASSWORD` to `example.env` documentation.
- **Verification Results**: Verified zero TypeScript errors (`npx tsc --noEmit`), zero ESLint errors or warnings (`npm run lint`), all 29 unit tests passing (`npm test`), and Next.js 16 standalone production build pass with Turbopack for all 27 routes (`npm run build`).

### Task 012 - Real-Time Subject Mastery Progress and Quiz Synchronization

- **TanStack Query Invalidation & Real-Time Reactivity**: Migrated `LessonList.tsx` from raw `useEffect` to TanStack Query (`useQuery`). Optimized query caching with a 2-minute `staleTime` and disabled window focus refetching (`refetchOnWindowFocus: false`) to prevent server overload and database query spam during student tab switching. Connected `QuizRunner.tsx` on submit and retake navigation to invalidate `["subject-progress", subject.slug]` and `["user-quiz-attempts"]`, guaranteeing event-driven, instant real-time progress updates without redundant background requests.
- **DepEd DO 015 s. 2026 Transmutation Scaling**: Refactored `getSubjectProgressAction` in `curriculum.actions.ts` to transmute raw quiz percentages to official DepEd grades (where 60% raw maps to 75% passing mark). Mastered status is now correctly awarded when transmuted grade reaches 75%+. Returned comprehensive metrics: `totalAttempted`, `totalMastered`, `bestScore`, `rawScore`, `totalQuestions`, and `transmutedGrade`.
- **Subject Mastery Progress Card Polish**: Updated the Progress Card in `LessonList.tsx` to display curriculum completion percentage alongside mastery percentage, accompanied by a dynamic badge (e.g. "X Mastered • Y Needs Review"). Lesson cards now explicitly display transmuted score badges (`Mastered (96%)` / `Needs Review (68%)`).
- **Dynamic Subject Progress in Student Dashboard**: Enhanced `StudentDashboardView.tsx` with `dynamicEnrolledSubjects` via `useMemo`, dynamically deriving actual completed practice tests, real progress bars, and average scores directly from the student's database attempts.
- **Dashboard UX Refinements (Bug Fixes)**: Resolved Lesson Studio navigation lock by explicitly pushing `router.push('/dashboard')` when clicking sidebar tabs while inside `/curriculum`. Removed redundant user profile avatar from `DashboardHeader.tsx` as it already exists in the sticky sidebar footer. Simplified the Enrolled Subjects list view UI by removing redundant subject code and grade level badges from the Subject column to prevent text overflow. Removed the standalone "Practice Tests" and "Scorecards" tabs, merging the Recent Activity view seamlessly into the main Dashboard overview.

### Task 011 - Lesson Studio Layout Restoration, Enrolled Subjects View Toggle, Quiz DB Saves, and Sidebar Height

- **Lesson Studio Layout Restoration & Navbar Leak Fix**: Created `app/(dashboard)/layout.tsx` wrapping all dashboard and curriculum pages in `DashboardShell`. Relocated `/curriculum` to `app/(dashboard)/curriculum` so the persistent sidebar, breadcrumbs, user avatar, and studio navigation display properly on all lesson and quiz pages. Updated `Navbar.tsx` and `Footer.tsx` to hide marketing links on `/curriculum` routes.
- **Enrolled Subjects View Toggle (Cards vs. List)**: Added `subjectsViewMode` state to `useDashboardStore.ts` using Zustand's `persist` middleware (`highschool-tutor-dashboard-store`), remembering student preference per device in `localStorage`. Integrated interactive Cards vs. List view toggle buttons and created a high-density, responsive list table in `StudentDashboardView.tsx`.
- **Quiz Attempt Database Linking & Verification**: Updated `recordQuizAttemptAction` in `curriculum.actions.ts` to retrieve the authenticated user session via `getCurrentUser()` and link `userId` to every `QuizAttempt` row in PostgreSQL. Filtered student progress by `userId` in `getSubjectProgressAction`. Created `getUserQuizAttemptsAction` and connected it via TanStack Query (`useQuery`) to dynamically display actual student test attempts, transmuted grades, and DepEd performance descriptors.
- **Fixed-Height Sidebar with Always-Visible Logout**: Updated `DashboardSidebar.tsx` to `sticky top-0 h-screen` on desktop with an internal flexible layout (`shrink-0` header, `flex-1 overflow-y-auto` nav, `shrink-0` pinned footer). The student profile and logout button remain permanently pinned and visible at the bottom of the viewport regardless of page content height or screen zoom.
- **Verification Results**: Verified zero ESLint errors or warnings (`npm run lint`), all unit tests passing (17/17 tests passing, `npm test`), and Next.js 16 standalone production build pass with Turbopack and static route generation (`npm run build`).

### Task 010 - User Preferences, Pricing, Landing Enhancements, and Session Management

- **Subscription & Pricing Overhaul**: Extended `SubPlan` enum in `prisma/schema.prisma` with `GRADE_7` through `GRADE_12` and `ALL_LEVELS`. Updated `UpgradeModal.tsx` to support single grade-level purchases (₱499/school year with grade selector) and the All Levels (7–12) pass (₱1,499/school year).
- **Track Exploration Pages**: Created dynamic route `app/tracks/[id]/page.tsx` with `generateStaticParams` and component `features/landing/components/TrackDetail.tsx` displaying DepEd MATATAG curriculum overviews, core competencies, career pathways, and Gemini Socratic AI capabilities for Junior High, STEM, ABM, HUMSS, GAS, and TVL. Converted track cards in `CategorySection.tsx` into active Next.js links.
- **Complete Session Invalidation & Logout**: Enhanced `/api/auth/logout` to delete Better Auth session records from PostgreSQL and clear all session cookies (`auth_token`, `better-auth.session_token`, `__Secure-better-auth.session_token`, `better-auth.session_data`). Updated dashboard header and sidebar logout buttons to invoke Better Auth client `signOut()` and `/api/auth/logout`.
- **Role Toggle Removal**: Removed the mock 'Student View / Admin Portal' switcher from `DashboardHeader.tsx`, replacing it with a profile avatar button that routes directly to Student Preferences & Settings.
- **Student Theme Preferences**: Added a dedicated "Preferences & Theme" tab in `StudentDashboardView.tsx` with interactive Light, Dark, and System theme cards powered by `next-themes` (`useTheme()`).
- **Practice Tests Renaming**: Renamed all occurrences of "DepEd Quizzes" to "Practice Tests" across `DashboardSidebar.tsx`, `DashboardHeader.tsx`, and `StudentDashboardView.tsx`, preserving student transmutation metrics and question simulations.
- **Dynamic AI Greeting Translation**: Refactored `AITutorDrawer.tsx` to derive the assistant greeting directly from `language`, `subjectName`, and `lessonTitle`. Toggling between Taglish and English modes now immediately updates the greeting message with zero `useEffect` lag or cascading renders.
- **Google OAuth Profile Picture Inheritance**: Updated `SessionUser`, `getCurrentUser()`, and `/api/user/me` to include user profile avatar (`image`). Rendered Google profile avatars in `DashboardHeader.tsx` and `DashboardSidebar.tsx` with graceful fallback to student initials.
- **Landing Page Header Polish**: Removed icons from navigation buttons in `shared/components/layout/Navbar.tsx` for a clean, typography-focused navigation header.
- **Privacy & Terms Cleanup**: Removed section 4 (Local Storage & Offline Caching) and all offline PWA caching claims from `features/landing/components/PrivacyPolicy.tsx` to align strictly with cloud-authenticated Socratic tutoring architecture.
- **Authenticated Landing Page Redirect**: Updated Next.js 16 `proxy.ts` matcher to include `/` and redirect authenticated users to `/dashboard`. Added server-side session check in `app/page.tsx` to prevent logged-in users from seeing the landing page.
- **One-Time Lesson Caching Verification**: Verified `CachedLesson` and `CachedQuiz` caching in `features/curriculum/actions/curriculum.actions.ts`. Gemini AI generates curriculum content once and persists it to PostgreSQL, ensuring immediate response times for subsequent student requests.
- **Verification Results**: Verified clean Prisma database push and client generation (`prisma db push`, `prisma generate`), zero ESLint errors or warnings (`npm run lint`), full unit test pass (17/17 tests passing, `npm test`), and Next.js 16 standalone production build pass (`npm run build`).

### Task 009 - Upgrade Better Auth to 1.7.4 and Fix Google OAuth Database Adapter

- **Prisma Adapter Configuration**: Added `prismaAdapter(prisma, { provider: "postgresql" })` to Better Auth configuration in `features/auth/lib/auth.ts` and set resilient `baseURL` fallback (`NEXTAUTH_URL` || `BETTER_AUTH_URL` || `http://localhost:3000`).
- **Better Auth 1.7.4 Upgrade**: Upgraded `better-auth` from `1.7.2` to `1.7.4` to eliminate the breaking `issuer` query requirement that caused `PrismaClientValidationError` during Google OAuth callbacks.
- **Database Schema Synchronization**: Added nullable `issuer` field to the `Account` model in `prisma/schema.prisma` for backwards compatibility, pushed schema via `prisma db push`, and regenerated Prisma Client via `prisma generate`.
- **Verification Results**: Verified successful initialization of Better Auth handler, zero runtime crashes, and clean Prisma client compilation.

## [2026-09-02]

### Task 008 - Migrate Landing Navigation, Privacy Policy, Terms of Service, and How It Works Pages

- **Privacy Policy Page (`/privacy`)**: Built comprehensive privacy policy component in `features/landing/components/PrivacyPolicy.tsx` and App Router route `app/privacy/page.tsx` adhering to Republic Act No. 10173 (Data Privacy Act of 2012), detailing zero student data sales, encrypted Google Gemini inference, local offline storage, and student data rights.
- **Terms of Service Page (`/terms`)**: Implemented exhaustive terms of service component in `features/landing/components/TermsOfService.tsx` and route `app/terms/page.tsx` covering Philippine DepEd K-12 MATATAG educational scope, student eligibility, academic integrity & anti-plagiarism guidelines, DepEd DO 015 s. 2026 transmutation simulations, Free Tier guardrails vs. Premium subscriptions, and AI fallibility disclaimers.
- **How It Works Page (`/how-it-works`)**: Created 4-step workflow and DepEd FAQ component in `features/landing/components/HowItWorks.tsx` and route `app/how-it-works/page.tsx` explaining curriculum selection across Grades 7–12, 12-lesson MATATAG module mastery, 24 verified quizzes, Socratic AI hints ("Bakit Mali Ito?"), dialect translations, and offline PWA caching.
- **Navigation & Layout Enhancements**: Upgraded global `shared/components/layout/Navbar.tsx` with dedicated navigation links for marketing and in-page sections ("How It Works", "Curriculum Strands", "Subjects Catalog", "AI Demo", "About"), responsive mobile menu drawer, and active route indicators. Enhanced `shared/components/layout/Footer.tsx` with direct navigation to `/how-it-works`, `/privacy`, and `/terms`, along with DepEd DO 015 s. 2026 and RA 10173 compliance badges.
- **Feature-Driven Architecture (FDA) Standardization**: Consolidated domain components within `features/landing/components/`, exposed unified barrel exports via `features/landing/components/index.ts`, and re-exported global layout singletons from `shared/components/layout/`.
- **Verification Results**: Verified zero TypeScript compilation errors (`npx tsc --noEmit`), full test pass (`npm test`, 17/17 tests passing), clean ESLint check (`npm run lint`), and successful Next.js 16 standalone production build with static generation for all 20 routes (`npm run build`).

### Task 007 - Security RLS, Admin Access Protection, Dashboard & Sidebar Optimizations, and Auth Refactoring

- **PostgreSQL Strict Row Level Security (RLS)**: Created SQL migration `prisma/migrations/20260902120000_enable_strict_rls/migration.sql` implementing session functions `current_user_id()` & `is_admin()`, enabling RLS on all 11 domain tables (`users`, `profiles`, `user_roles`, `subscriptions`, `payments`, `trial_subjects`, `quiz_attempts`, `notification_settings`, `reminder_notices`, `cached_lessons`, `cached_quizzes`), and integrated transaction runners `runWithUser(userId, fn)` and `runAsAdmin(fn)` in `lib/prisma.ts`.
- **Admin Access Route Protection**: Enforced strict role checking in Next.js 16 `proxy.ts` middleware. Any user without the `ADMIN` role attempting to access `/admin/:path*` is automatically redirected to `/dashboard`. Injected `role` into JWT authentication tokens across login, registration, Google OAuth callback, and profile endpoints.
- **Lesson Mode Selection Modal**: Replaced inline dual buttons in `LessonList.tsx` with a single "Start Lesson" action that opens a clean modal dialog to let students choose between Study Mode (Socratic AI hints) and Exam Mode (DepEd DO 015 graded test).
- **Logout Functionality**: Created `/api/auth/logout` endpoint that clears the `auth_token` cookie and added a logout button with icon and toast notifications to the footer of `DashboardSidebar.tsx`.
- **Dynamic Onboarding Modal**: Updated `OnboardingModal.tsx` to conditionally hide track/strand fields for Junior High School (Grades 7–10) and only display Senior High School strands (STEM, ABM, HUMSS, GAS, TVL) for Grades 11 and 12.
- **Sidebar Optimizations**: Enlarged logo in `DashboardSidebar.tsx` to `size-11` (44x44px), removed the DepEd curriculum tracks section, removed redundant navigation links (Grades Transmutation, Subscriptions), and connected real student profile metadata.
- **Real Data in Settings Tab**: Created `/api/user/profile` GET/PUT endpoint and integrated TanStack Query `useQuery` / `useMutation` in `StudentDashboardView.tsx` to fetch and update real profile and AI tutor preferences.
- **Favicon Update**: Updated metadata in `app/layout.tsx` to set the squared logo (`/logo/highschool-tutor-logo-favicon-squared.png`) as the official favicon.
- **Feature-Driven Architecture Compliance**: Relocated Better Auth configuration files into `features/auth/lib/` and updated all consumer imports.
- **Better Auth Google OAuth Integration**: Connected `authClient.signIn.social({ provider: "google" })` directly in `AuthPage.tsx` with loading states and toast notifications, configured `prismaAdapter(prisma)` in `features/auth/lib/auth.ts`, and updated `prisma/schema.prisma` with standard Better Auth models (`user`, `session`, `account`, `verification`).
- **Verification Results**: Verified zero TypeScript compilation errors (`npx tsc --noEmit`), full test pass (`npm test`, 17/17 tests passing), ESLint check pass (`npm run lint`), and clean Next.js 16 standalone production build (`npm run build`).

### Task 006 - Authentication, JWT Middleware Route Protection, and UI Fixes

- Removed redundant toast message when clicking 'Unlock Lesson' in `LessonList.tsx`.
- Moved sidebar collapse button in `DashboardSidebar.tsx` to the absolute right edge (`-right-3`) on the border to avoid overlapping with the logo.
- Polished `AuthPage.tsx` with complete overflow and scrollbar prevention across all zoom levels, removed the sparkle icon, and added 'See Password' toggle functionality.
- Relocated Sonner `<Toaster />` alignment from top-right to bottom-right globally in `app/layout.tsx`.
- Implemented custom JWT authentication pipeline (`lib/jwt.ts`), Next.js 16 App Router `proxy.ts` middleware route protection for `/curriculum` and `/dashboard` routes, and REST API endpoints (`/api/auth/login`, `/api/auth/register`, `/api/auth/google`, `/api/user/me`, `/api/user/onboarding`).
- Built non-dismissible `OnboardingModal.tsx` powered by Zustand (`useOnboardingModalStore`) and TanStack Query mutations to collect student name, grade level, and curriculum track.
- Added Google sign-in functionality with TanStack Query integration.
- Updated Prisma schema with `passwordHash`, `track`, and `hasOnboarded` fields, synchronized schema via `prisma db push`, and regenerated Prisma client.
- Verified zero TypeScript compilation errors, full unit test suite pass (`npm test`, 17/17 tests passing), and clean Next.js 16 standalone production build (`npm run build`).

## [2026-09-01]

### Task 005 - Migrate Landing Page and Dashboard Components from College Tutor

- Migrated and adapted landing page components from College Tutor (`HeroSection`, `StatsBar`, `AboutSection`, `CategorySection`, `PopularSubjectsSection`, `AcademicWorkflowDemo`, `CtaBanner`) into `features/landing/components/`.
- Refactored all components to follow Highschool Tutor's Feature-Driven Architecture (FDA) and Shadcn UI primitives (`Button`, `Badge`, `Card`, `Input`), supporting both light and dark mode tokens.
- Adapted academic curriculum, grade levels, and tracks from university majors to Philippine DepEd K-12 MATATAG standards (Junior High Core Grades 7–10, STEM, ABM, HUMSS, and SHS Core).
- Refactored dashboard components (`DashboardShell`, `DashboardHeader`, `DashboardSidebar`, `StudentDashboardView`) with Zustand state management (`useDashboardStore`), interactive Socratic AI tutor space, DepEd DO 015 s. 2026 quiz transmutation records, and integrated `useUpgradeModalStore`.
- Created student dashboard route at `app/(dashboard)/dashboard/page.tsx`, assembled full landing page on `app/page.tsx`, and mounted dynamic responsive `Footer` in `app/layout.tsx`.
- Verified zero TypeScript compilation errors (`npx tsc --noEmit`), full test suite pass (`npm test`, 17/17 tests passing), and clean Next.js production build (`npm run build`).

### Task 004 - Toast Integration, Tier Guardrails, Auth System Alignment, Admin Portal, Testing & Documentation

- Configured Sonner toast system with OKLCH status tokens (`--success`, `--warning`, `--info`, `--destructive`) across light and dark modes in `app/globals.css` and mounted `<Toaster />` globally.
- Aligned `AuthPage` design system with global theme tokens (`bg-primary`, `text-primary-foreground`) and integrated official logo (`/logo/highschool-tutor-bg-removed.png`).
- Reorganized `SubjectCatalog` with structured category headings for Junior High School (Grades 7–10) and Senior High School STEM (Grades 11–12) with grade level filter tabs.
- Implemented Free Tier vs. Premium Tier guardrails (max 3 trial subjects, first 3 lessons accessible) with `<UpgradeModal />` and Sonner toast triggers in `LessonList`.
- Built Unified Admin Portal (`/admin`) powered by TanStack Query (`useAdminPortal.ts`) and versioned Next.js App Router Route Handlers (`app/api/v1/admin/metrics`, `students`, `settings`).
- Setup Jest testing suite with `ts-jest` for CI with 16 unit test cases covering tier guardrails, curriculum data, and schema validation.
- Created landing page screenshot specifications in `docs/resources/landing-page-screenshots.md` and completed PRD, Database Schema, and API Endpoints documentation in `docs/`.
- Verified TypeScript compilation (`npx tsc --noEmit`), ESLint linting (`npm run lint`), Jest tests (`npm run test`), and Next.js production build (`npm run build`) pass with 0 errors.

### Task 003 - Pagination, Auth UI, Hybrid Lessons, and Dark Mode

- Added `next-themes` and `ThemeToggle` for dark mode support.
- Refactored `AITutorDrawer` trigger into a Floating Action Button in `QuizRunner`.
- Built split-screen `AuthPage` for `/login` and `/register` based on premium design.
- Implemented pagination for 130 subjects in `SubjectCatalog`.
- Configured TanStack `QueryProvider` and `ThemeProvider` in root layout.
- Cleaned up `Navbar` (added new logo, removed badges).
- Verified Hybrid Lesson population strategy in `curriculum.actions.ts`.

### Task 002 - Transfer Curriculum, Lesson Viewer, and AI Quiz Engine

- Transferred DepEd Philippine K-12 and MATATAG curriculum metadata, course codes, and schemas for Junior High School (Grades 7–10) and Senior High School STEM (Grades 11–12) into `features/curriculum/`.
- Integrated Google Gemini 2.5 AI REST service (`gemini-service.ts`) for on-demand quiz question generation, lesson outlines, real-time Socratic AI tutoring, and multi-dialect translation (English, Filipino, Taglish, Cebuano, Ilocano).
- Built Next.js Server Actions (`curriculum.actions.ts`) with PostgreSQL Prisma caching layer (`cached_lessons` and `cached_quizzes`) and persistent attempt recording (`quiz_attempts`).
- Installed and styled core Shadcn UI component primitives in `shared/components/ui/` with modern HSL tokens and Tailwind CSS v4.
- Implemented rich, responsive frontend components: `SubjectCatalog`, `LessonList`, `QuizRunner`, `AITutorDrawer`, `TranslationControls`, `Navbar`, and `CurriculumGuard`.
- Configured dynamic App Router pages: `app/page.tsx`, `app/curriculum/[slug]/page.tsx`, and `app/curriculum/[slug]/quiz/[lesson]/page.tsx`.
- Verified TypeScript compilation (`npx tsc --noEmit`), ESLint linting (`npm run lint`), and Next.js production build (`npm run build`) pass cleanly with 0 errors.

## [2026-08-28]

### Task 001 - Scaffold Feature-Driven Architecture, CI/CD, and Prisma Schema

- Scaffolded strict Feature-Driven Architecture directory structure (`features/` and `shared/`) modeled after `educore-app`.
- Adapted and integrated Docker containerization and CI/CD pipelines from `vms-sdc` (`Dockerfile`, `docker-compose.yml`, `docker-compose.prod.yml`, `.dockerignore`, `.env.example`, `.github/workflows/ci.yml`, and `.github/workflows/cd.yml`).
- Initialized a brand new, unified `prisma/schema.prisma` with NextAuth v5 models and full domain entities ported from the legacy Supabase migrations (profiles, user roles, subscriptions, payments, trial subjects, cached lessons/quizzes, reminder notices, notification settings, webhook events).
- Configured Prisma 7 setup (`prisma.config.ts`, `lib/prisma.ts` with connection pooling and `@prisma/adapter-pg`).
- Configured Next.js 16 standalone output in `next.config.ts` and standard middleware pass-through in `proxy.ts`.
- Configured database scripts and seed execution in `package.json` and created `prisma/seed.ts`.
- Initialized workspace documentation standard folders under `docs/`.
- Verified TypeScript compilation (`npx tsc --noEmit`), ESLint linting (`npm run lint`), and Next.js standalone build (`npm run build`) pass cleanly with zero errors and zero warnings.

## [2026-09-15]

### Task 021 - Follow-up Fix for Non-Educational Query JSON Error

- Fixed a bug where non-educational queries (and queries in the dashboard) were returning a raw JSON string due to Zod validation failure.
- Updated \StudentDashboardView.tsx\ to provide the required \nswer\ field.
- Caught Zod validation errors in \curriculum.actions.ts\ and standardized the error output.
- Instructed the AI to politely and informatively refuse non-educational topics in \gemini-service.ts\.
- Verification passed cleanly.

### Task 022 Bug Fixes - AI Prompts & Quiz Configuration Flow

- Removed redundant AiPromptsFab across all pages to reduce UI clutter, keeping the sidebar and Quiz header buttons as primary entry points.
- Updated AiPromptsHelpModal instruction text to suggest visiting free AI providers online instead of downloading/installing them.
- Ensured the 'AI Study Prompts' button in QuizRunner is hidden during 'Exam Mode', while preserving explanation feedback for 'Study Mode'.
- Fixed the 'Change Options' button routing in QuizRunner by appending a ?reconfigure={lessonId} query parameter, automatically triggering the configuration modal in LessonList upon return.

## [2026-09-21]

### Task 023 - Fix Google Sign-in Internal Server Error

- **Database Schema Sync**: Generated the missing Prisma migration (`20260921070730_sync_schema`) for the `account.type` column that was added to `schema.prisma` but not pushed to the production database, preventing Google OAuth sign-ins from completing.
- **Migration Hardening for Production**: Updated `20260921070730_sync_schema/migration.sql` with defensive and idempotent PostgreSQL statements (`IF NOT EXISTS`, `IF EXISTS`, constraint checks, and null-safe user updates) to prevent `P3009` errors when applying against pre-existing production schemas.
- **Server Action Mismatch Handling**: Confirmed with the user that the Next.js Server Action ID mismatch error (`Error: The Server Reference ID did not match the expected format`) will be resolved by clearing the `.next` build cache in their deployment environment during the next release.
- **Verification Results**: Verified Prisma schema validation, successful migration generation, and clean build/tests.

## [2026-10-26]

### Task 034 - Trial Subject Access, Timer Badge, and Enterprise Tier Entitlements

- **Free Trial Subject Access & Dashboard Flow**:
  - Implemented `features/curriculum/utils/starter-subjects.ts` with `getStarterSubjectSlugs` and `enrollStarterSubjects`:
    - Auto-provisions 3 starter subjects aligned with the student's selected grade level and quarter/semester upon completing onboarding (`/api/user/onboarding`).
    - Unified starter subject migration in `/api/user/profile` when students switch between JHS and SHS grade levels.
    - Added unit test suite `tests/unit/starter-subjects.test.ts`.
  - Updated `features/dashboard/components/StudentDashboardView.tsx`:
    - Replaced misleading "Unlock More Subjects" paywall trigger with an "Explore Curriculum" link (`/curriculum`) for active 30-day trial and paid users, eliminating false paywalls.
    - Replaced duplicate "Enrolled Subjects" KPI card with "Lessons Completed" (counting mastered DepEd modules).
  - Updated `app/api/user/me/route.ts` to include `"EXPIRED"` subscription records, ensuring client-side trial expiration overrides take immediate effect.
- **Trial Badge Visual Icon Modernization**:
  - Replaced ambiguous `Sparkles` icon with `Timer` icon in `features/dashboard/components/TrialCountdownWidget.tsx` and `features/curriculum/components/LessonList.tsx` for the days-remaining trial badges.
- **Enterprise-Ready Entitlements & Guardrails**:
  - Unified `TierEntitlements` in `features/curriculum/utils/tier-guardrails.ts`:
    - Supports `subscriptionOverride` directly in `getTierEntitlements()`.
    - 30-day Free Trial: Unlocks all 130+ subjects and lessons in Study Mode with 20 daily AI credits (`canAccessExamMode: false`, `canAccessTranslation: false`).
    - Paid Passes (`ACTIVE`) & `ADMIN`: Unlocks Exam Mode (Graded), Multi-Dialect Translation, and Unlimited AI Tutoring.
  - Gated Exam Mode in `features/curriculum/components/LessonList.tsx` (mode picker modal) and `features/curriculum/actions/quiz-session.actions.ts` (`createQuizSessionAction`), prompting upgrade modal if accessed without a paid pass.
  - Added enterprise fair-use rate limiting in `features/curriculum/utils/ai-credits.ts`:
    - `PAID_FAIR_USE_BURST_PER_MINUTE` (15/min burst ceiling).
    - `PAID_FAIR_USE_DAILY_CEILING` (300/day fair-use ceiling) to protect against compromised credentials, runaway client loops, and Gemini API cost spikes.
- **Verification Results**:
  - Unit tests: 48/48 suites, 316/316 tests passed cleanly (`npm test`).
  - ESLint: 0 errors, 0 warnings (`npm run lint`).
  - Next.js Production Build: Prerendered 276 static pages successfully (`npm run build`).

### Task 033 - Math Symbol Unicode Rendering & AI Tutor Header Close Button Overlap

- **Mathematical Symbol & Escaped Unicode Sanitization**:
  - Created `features/curriculum/utils/math-format.ts` with `decodeUnicodeEscapes` and `formatMathAndUnicode`:
    - Automatically decodes raw escaped Unicode sequences (such as `\u2218` -> `∘` / composition operator, `\u00d7` -> `×`, `\u00b2` -> `²`, `\u221a` -> `√`, `\u2264` -> `≤`, etc.).
    - Normalizes exponents outside LaTeX (e.g. `2x^2` -> `2x²`, `x^3` -> `x³`) for natural Philippine high school curriculum readability.
    - Preserves LaTeX math expressions (`$...$`, `$$...$$`) for native KaTeX rendering.
  - Added unit test suite `tests/unit/math-format.test.ts` (9 tests covering unicode code point decoding, multiple escapes, exponent normalization, and LaTeX preservation).
  - Updated `shared/components/ui/MarkdownRenderer.tsx` to automatically decode unicode escape sequences on all rendered markdown content across the application.
  - Updated `features/curriculum/api/gemini-service.ts`:
    - Added Rule 8 to `generateQuizForLesson` prompt instructing Gemini to format mathematical formulas, variables, and expressions using clean Unicode math symbols or standard LaTeX notation (`$...$`).
    - Added post-processing in `generateQuizForLesson` and `batchTranslateQuizQuestion` to clean questions, choices, and explanations with `formatMathAndUnicode`.
    - Added sanitization to `buildTutorSystemPrompt` so the AI Tutor receives clean mathematical notation instead of raw escaped literals.
  - Updated `features/curriculum/components/QuizRunner.tsx` to pass `displayQuestion`, `displayOptions`, and `displayExplanation` through `formatMathAndUnicode` before rendering.
  - Updated `features/curriculum/components/LessonReaderModal.tsx` to format lesson material content with `formatMathAndUnicode`.
- **AI Tutor Drawer Header Close Button Overlap Fix**:
  - Added `pr-12` to `SheetHeader` in `features/curriculum/components/AITutorDrawer.tsx`, providing a dedicated 48px clearance from the right edge so the credits badge (`⚡ Unlimited` / `X left`) never collides with the close (`x`) button (`DialogPrimitive.Close` at `right-4 top-4`).
  - Updated the Anchored Question Context Banner in `AITutorDrawer.tsx` to format the question string using `formatMathAndUnicode` and render it with `MarkdownRenderer inline`, replacing raw unparsed text.
- **Verification Results**:
  - Unit tests: 47/47 suites, 309/309 tests passed cleanly (`npm test`).
  - ESLint: 0 errors, 0 warnings (`npm run lint`).
  - Next.js Production Build: Prerendered 276 static pages successfully (`npm run build`).

### Task 032 - PayMongo Checkout Verification & Super Admin Trial Re-activation Fixes

- **PayMongo Checkout Verification (`create-session` & `verify-session`)**:
  - Replaced Stripe-only `{CHECKOUT_SESSION_ID}` placeholder in `app/api/v1/billing/checkout/create-session/route.ts` `successUrl` with `&ref=${encodeURIComponent(referenceNumber)}`.
  - Updated `app/api/v1/billing/checkout/verify-session/route.ts` to resolve transactions by `session_id` (ignoring literal `{CHECKOUT_SESSION_ID}`) or `ref` (`referenceNumber`), then reconcile via `retrievePayMongoCheckoutSession` so localhost payments verify without requiring incoming webhooks.
  - Updated `features/billing/api/checkoutApi.ts`, `features/billing/hooks/useVerifySession.ts`, and `features/billing/components/PaymentCelebrationDialog.tsx` to support `ref`, invalidate `["student", "dashboard-data"]` on `PAID`, and display an actionable error + retry state if verification fails.
- **Super Admin Trial Re-activation & Expiration Override**:
  - Updated `getTrialStatus()` in `features/curriculum/utils/tier-guardrails.ts` to honor `Subscription` overrides (`status === "TRIAL"` with future `expiresAt` unlocks trial access regardless of `user.createdAt`; `status === "EXPIRED"` immediately locks trial access).
  - Updated `getCurrentUser()` in `features/auth/lib/session.ts` to include the user's latest `subscription` and wired it into all `getTrialStatus()` call sites across server actions, SSR pages, `LessonList.tsx`, and `TrialCountdownWidget.tsx`.
  - Hardened `PATCH /api/v1/admin/students` in `app/api/v1/admin/students/route.ts` with `ADMIN` role authorization, `StudentSubscriptionUpdateSchema` validation, `runAsAdmin`, and proper `expiresAt` updates for `TRIAL`, `ACTIVE`, and `EXPIRED` transitions.
- **Verification Results**:
  - Unit tests: 46/46 suites, 300/300 tests passed (`npm test`, including `__tests__/billing/verify-session.test.ts` and `__tests__/curriculum/tier-guardrails.test.ts`).
  - ESLint (`npm run lint`) and Next.js production build (`npm run build`, 276 static pages) passed with 0 errors.

### Task 031 - End-to-End Quiz Generation & Student Workflow Reliability

- **PostgreSQL Schema Migration & Column Synchronization**:
  - Generated and deployed tracked idempotent PostgreSQL migration `prisma/migrations/20261124130000_sync_admin_config_and_quiz_sessions/migration.sql` resolving runtime crash `P2022 ColumnNotFound: admin_config.availableQuestionCounts`.
  - Added missing column `activeQuestionIndex` to `quiz_sessions` table and created indexes on `quiz_sessions(userId, completedAt, createdAt)` and `reminder_notices(userId, kind)`.
  - Regenerated Prisma Client (`@prisma/client@7.9.1`).
- **Unified DepEd DO 015 s. 2026 Piecewise Transmutation Utility**:
  - Implemented shared `calculateDepEdTransmutation(score, total)`, `getDepEdTransmutationRemarks(avg)`, and `isPassingDepEd(grade)` in `features/curriculum/utils/transmutation.ts`.
  - Accurately models official DepEd piecewise transmutation: `0% -> 60` (floor), `60% -> 75` (passing threshold), and `100% -> 100`.
  - Replaced divergent legacy linear formula (`60 + raw% * 0.40`) in `features/dashboard/actions/dashboard.actions.ts`, aligning metrics across Dashboard Overview, Subject Progress, Weak Points, and Quiz Runner.
- **Reliable Quiz Generation, Gemini Sizing & Resilient Fallbacks**:
  - Configured `maxOutputTokens: 8192` in `generationConfig` inside `features/curriculum/api/gemini-service.ts` to prevent 24-question pool JSON array truncations on `gemini-3.5-flash-lite`.
  - Added curated MATATAG syllabus fallback in `getLessonsAction` using `getSubjectScopeDefinition` when Gemini API encounters network or quota failures.
  - Wrapped `prisma.adminConfig.findFirst()` queries in resilient `try/catch` handlers with robust fallback defaults in `curriculum.actions.ts`, `quiz-session.actions.ts`, and `dashboard.actions.ts`.
  - Added support for both `?session=` and `?sessionId=` parameters across `app/(dashboard)/curriculum/[slug]/quiz/[lesson]/page.tsx` and `QuizRunner.tsx`.
- **Auth & Onboarding TanStack Query Cache Synchronization**:
  - Resolved `{ user: null }` cache poisoning bug by invalidating `["currentUser"]` and `["student", "dashboard-data"]` in `features/auth/components/AuthPage.tsx` upon login and registration.
  - Implemented `resolveOnboardingDefaults` in `features/auth/utils/onboarding-defaults.ts` ensuring Senior High (`Grade 11`/`Grade 12`) defaults to `"Semester 1"` and Junior High (`Grade 7`–`Grade 10`) defaults to `"Quarter 1"`.
  - Updated `subjectSchema` term validation regex in `features/curriculum/schemas/curriculum.schema.ts` to accept `Quarter [1-4]`, `Trimester [1-3]`, and `Semester [1-2]`.
  - Added query cache invalidation on onboarding completion in `OnboardingModal.tsx` and full cache purge (`queryClient.clear()`) in `DashboardSidebar.tsx` upon logout.
- **Accurate 30-Day Free Trial & Subject Enrollment Access**:
  - Fixed 30-day trial lesson lock bug in `LessonQuizPage` by passing full trial status `(lessonNumber, isSubscribed, maxFreeLessons, trialStatus.isTrialActive, trialStatus.isExpired)` to `canAccessLesson`, unlocking Lessons 1–8 during active trials without false redirects to `?upgrade=true`.
  - Added auto-enrollment to `TrialSubject` when viewing lesson material in `getLessonMaterialAction` and wired cache invalidation to `LessonReaderModal.tsx`.
  - Derived `effectiveIsSubscribed` in `LessonList.tsx` from `isSubscribed || user?.role === "ADMIN" || user?.subscription?.status === "ACTIVE"`.
  - Passed student's configured `tutoringPersona` (`socratic`, `detailed`, `exam-prep`) and active subscription status to `AITutorDrawer` and `TranslationControls` in `QuizRunner.tsx`.
  - Guarded `getSubjectProgressAction` against unauthenticated cross-user database queries with `!sessionUser?.id`.
- **Key Files Modified or Added**:
  - `prisma/migrations/20261124130000_sync_admin_config_and_quiz_sessions/migration.sql`
  - `features/curriculum/utils/transmutation.ts`
  - `features/auth/utils/onboarding-defaults.ts`
  - `features/curriculum/api/gemini-service.ts`
  - `features/curriculum/actions/curriculum.actions.ts`
  - `features/curriculum/actions/quiz-session.actions.ts`
  - `features/curriculum/actions/lesson-material.actions.ts`
  - `features/dashboard/actions/dashboard.actions.ts`
  - `features/dashboard/components/DashboardSidebar.tsx`
  - `features/auth/components/AuthPage.tsx`
  - `features/auth/components/OnboardingModal.tsx`
  - `features/curriculum/components/QuizRunner.tsx`
  - `features/curriculum/components/LessonList.tsx`
  - `features/curriculum/components/LessonReaderModal.tsx`
  - `app/(dashboard)/curriculum/[slug]/page.tsx`
  - `app/(dashboard)/curriculum/[slug]/quiz/[lesson]/page.tsx`
  - `features/curriculum/schemas/curriculum.schema.ts`
  - `__tests__/curriculum/transmutation.test.ts`
  - `__tests__/curriculum/quiz-generation-and-session.test.ts`
  - `__tests__/curriculum/tier-guardrails.test.ts`
  - `__tests__/auth/onboarding-defaults.test.ts`
  - `docs/tasks/TASK-031-fix-quiz-workflow-bugs.md`
- **Verification Results**:
  - Database migration applied and verified cleanly in local PostgreSQL.
  - All automated test suites passed: 45/45 test suites, 296/296 tests passed cleanly (`npm test`).
  - ESLint verification passed with zero errors and zero warnings (`npm run lint`).
  - Next.js production build (`npm run build`) succeeded with zero TypeScript or compilation errors, prerendering all 276 static routes.

## [2026-10-27]

### Task 026 - UI Modernization and Diagnostic Learning Enhancements

- **Modernized Subject Cards & Fluid Responsive Grid**:
  - Replaced hover vertical jump (`hover:-translate-y-1`) with smooth Tailwind v4 elevation drop shadows (`shadow-xs hover:shadow-md dark:hover:shadow-xl hover:border-primary/50 transition-all duration-200 translate-y-0`).
  - Standardized Job-Card visual rhythm in `SubjectCatalog.tsx` with discipline icon monogram, term badge, clamped 2-line title, academic metadata tags, curriculum scope metric (`X Lessons • DepEd DO 015 Aligned`), and high-contrast action button.
  - Implemented responsive grid: 1 col (<640px), 2 cols (640-1023px), 3 cols (1024-1535px), and 4 cols (≥1536px up to `max-w-[1600px]`).
- **Consolidated Single-Bar Sticky Filter Toolbar**:
  - Consolidated multi-row filter into a single compact sticky toolbar (`sticky top-16 z-20 backdrop-blur-md py-3`).
  - Implemented segmented level selector (`All`, `Junior High School`, `Senior High School`), contextual popovers (Quarters 1–4 for JHS; Sem 1/2 and Strands STEM/ABM/HUMSS/GAS/TVL for SHS), debounced search with clear button, active filters count badge, and 1-click filter reset.
- **Subject Detail Header Typography & Badge Decluttering**:
  - Decluttered `/curriculum/[slug]` (`LessonList.tsx`) replacing 4-badge row with academic eyebrow metadata typography (`CODE • Level • Grade — Term`) and a single access/trial status badge.
- **Annual Pass Brand Icon Upgrade**:
  - Upgraded generic `<Sparkles>` icon to prestigious `<Crown>` icon (`text-amber-500 fill-amber-500/20 size-4.5`) in `CheckoutModal.tsx`, reinforcing annual unlimited VIP tiering.
- **30-Day Free Trial Hard Gate & 7-Day Expiration Notice**:
  - Implemented server-side hard-gate checks (`isUserTrialExpired`, `canAccessLesson`) in `tier-guardrails.ts`, `lesson-material.actions.ts`, `quiz-session.actions.ts`, and `curriculum.actions.ts`.
  - Allowed catalog exploration and dashboard preview while strictly gating lesson reading, quiz starts, and AI tutor interactions behind the upgrade modal.
  - Implemented automated cron endpoint `/api/cron/trial-reminders` with `CRON_SECRET` authentication, detecting Day 23 (7 days remaining) trial accounts, idempotent logging to `ReminderNotice`, and modular email delivery via `email-service.ts`.
- **Multilingual Translation Integrity**:
  - Refactored `batchTranslateQuizQuestion` in `features/curriculum/api/gemini-service.ts` to translate ONLY the question stem and explanation.
  - Strictly preserved multiple-choice options A, B, C, and D 100% in original English across all dialects, protecting technical nomenclature, scientific notation, and algebraic symbols.
  - Added LaTeX syntax protection and in-memory translation caching.
- **Question-Level Socratic AI Context**:
  - Refactored `buildTutorSystemPrompt` in `features/curriculum/api/gemini-service.ts` to strictly anchor Gemini AI tutor to the active question's numbers, variables, and competency, prohibiting generic subject lectures.
  - Upgraded `AITutorDrawer.tsx` with dynamic question anchor header badge (`Anchored to Q#{n} of {total}`), question context preview, and tailored quick prompts.
- **Quiz State Auto-Persistence & 'Continue Quiz' Resumption**:
  - Added `activeQuestionIndex Int @default(0)` to `QuizSession` model in `prisma/schema.prisma`.
  - Implemented `saveQuizProgressAction`, `getActiveQuizSessionAction`, and `discardQuizSessionAction` in `quiz-session.actions.ts`.
  - Created `ActiveQuizResumptionCard.tsx` and integrated it into both Student Dashboard (`StudentDashboardView.tsx`) and Subject Page (`LessonList.tsx`).
  - Added 300ms debounced auto-save on answer selection and initial state restoration in `QuizRunner.tsx`.
- **Diagnostic 'Weak Points' by Topic & Targeted Practice**:
  - Implemented `getSubjectWeakPointsAction` enforcing the **Latest Attempt Rule** against DepEd DO 015 s. 2026 standards (transmuted grade < 75%).
  - Added `createTargetedPracticeAction` to spin up 10-question Study Mode sessions focused on weak competencies.
  - Built `SubjectWeakPointsCard.tsx` on `/curriculum/[slug]` displaying sub-topic tags (`keyConcepts`), latest score, and 1-click targeted practice.
- **Verification Results**:
  - Strict TypeScript check: 0 errors (`npx tsc --noEmit`).
  - Strict ESLint check: 0 errors, 0 warnings (`npm run lint`).
  - Unit & Integration Test Suites: 25 test suites, 165 tests passed (100% pass rate).

### Task 025 - PayMongo Hosted Checkout Gateway & SGWS Affiliate Integration

- **PayMongo Hosted Checkout Session Creation (`/v2/checkout_sessions`)**:
  - Implemented authoritative server-side integer centavos pricing converter (`toCentavos`) in `features/billing/utils/pricing.ts` preventing floating-point inaccuracies:
    - Monthly Access Pass: ₱299.00 (`29900` centavos, 30 days access).
    - Annual Unlimited Pass: ₱2,499.00 (`249900` centavos, 365 days access, highlighting ₱1,089 savings vs. monthly payments).
  - Built typed client `lib/paymongo/client.ts` with Basic Auth, payment method types (`card`, `gcash`, `paymaya`, `grab_pay`, `dob`, `dob_ubp`, `qrph`), and line item builders.
  - Implemented `POST /api/v1/billing/checkout/create-session` and `GET /api/v1/billing/checkout/verify-session`.
  - Added Prisma model `PaymentTransaction` with relation to `User` and `Subscription` and updated `PaymentStatus` enum.
- **SGWS Affiliate Referral Tracking & Resilient Validation (`sgws-affiliates.sgws.tech`)**:
  - Standardized collision-free reference numbers: `SGWS-highschool-tutor-{code}-{timestamp}` for affiliate attribution and `HST-DIRECT-{timestamp}` for direct checkouts.
  - Implemented upstream proxy service in `lib/affiliate/sgwsService.ts` with `AbortController` 2,500ms timeout guardrail and graceful fallback to direct checkout if the upstream service is slow or unreachable.
  - Implemented proxy route `POST /api/v1/referrals/validate` with rate-limiting tolerance.
  - Implemented hybrid referral tracking:
    - Edge/Proxy capture: `proxy.ts` inspects `?ref=` and `?referral=` queries and sets 30-day `sgws_ref` cookie.
    - SPA client observer: `ReferralTracker.tsx` mounted in root layout preserving cookies across client-side page transitions.
- **Automated Webhook Fulfillment, Idempotent Provisioning & Resilience Hardening**:
  - Implemented `lib/paymongo/webhook.ts` verifying HMAC-SHA256 signatures (`t`, `te`, `li`) using `crypto.timingSafeEqual` and enforcing a 300-second replay window tolerance.
  - Hardened `app/api/v1/webhooks/paymongo/route.ts` against PayMongo's exponential retry storm and automatic endpoint disablement, following the battle-tested architecture from `sgws-affiliates` (TASK-019):
    - Guarantees immediate HTTP 200 acknowledgment (<500ms) for all received webhooks.
    - Missing `PAYMONGO_WEBHOOK_SECRET` returns HTTP 200 `{ received: true, error: "..." }` while logging internally, preventing PayMongo from disabling the endpoint before configuration.
    - Safely skips unhandled event types (`payment.failed`, `refund.created`, `source.chargeable`) with HTTP 200 (`skipped: true`).
    - Environment/livemode guard: skips mismatched test/live events with HTTP 200.
    - Malformed JSON payloads return HTTP 200 (`skipped: true`).
    - Top-level try/catch captures unexpected database errors and returns HTTP 200 while logging for reconciliation, eliminating 500 status codes.
  - Built idempotent fulfillment pipeline in `lib/services/paymentFulfillmentService.ts` wrapped in atomic `prisma.$transaction`.
  - Implemented subscription period stacking: active unexpired subscribers upgrading from Monthly to Annual stack their existing time (`expiresAt = (active && expiresAt > now ? expiresAt : now) + planDurationDays`).
  - Added in-memory mutex session locks keyed by session ID to guarantee zero double-crediting under concurrent webhook deliveries.
  - Added architectural documentation in `docs/resources/paymongo-webhooks-retry-logic.md` and `docs/resources/paymongo-webhooks-bestpractices.md`.
- **Subscription UI & Manual GCash Deprecation**:
  - Completely overhauled `UpgradeModal.tsx` and created modular `CheckoutModal.tsx`:
    - Eliminated legacy manual GCash/Maya phone numbers, screenshot upload prompts, and 24-hour verification delay text.
    - Interactive plan selector with prominent ₱1,089 Annual savings badge.
    - Live debounced referral code input with verified partner badge (`useValidateReferralCode`).
    - Domestic Philippine payment rail badges (QR Ph, GCash, Maya, Cards, GrabPay, Online Banking).
  - Built `PaymentCelebrationDialog.tsx` triggering upon return to `/dashboard?payment=success&session_id=...` with automatic query param cleanup.
  - Modernized `AdminSettingsPage.tsx` with PayMongo integration status cards (API Mode, Webhook URL, SGWS product slug) replacing manual payment receiver inputs.
- **Verification Results**:
  - Zero TypeScript compiler errors (`npx tsc --noEmit`).
  - Zero ESLint errors or warnings (`npm run lint`).
  - All 20 test suites and 137 unit & contract tests passed (`npm test`).
  - Production build compiled successfully across all 36 routes (`npm run build`).

## [2026-10-12]

### Task 024 - Curriculum Enhancements, 30-Day Free Trial Rehaul, JHS Quarters & Super Admin Enrollment
- In progress: Implementing responsive curriculum card layouts, 30-day all-access free trial model, dashboard trial countdown, JHS 4 Quarters alignment, full SHS track subjects, and super admin manual student enrollment.
