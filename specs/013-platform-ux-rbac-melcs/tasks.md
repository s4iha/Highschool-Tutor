---

description: "Actionable, dependency-ordered task list for Platform UX, Strict RBAC, MELCs Alignment & Quality Overhaul"
---

# Tasks: Platform UX, Strict RBAC, MELCs Alignment & Quality Overhaul

**Input**: Design documents from `/specs/013-platform-ux-rbac-melcs/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`

**Tests**: Required — three-tier TDD (Unit + Integration + Playwright E2E) per FR-016 and `task-implementation` discipline. Write tests FIRST in each story phase and verify they fail before implementation.

**Organization**: Tasks are grouped by user story (`US1`–`US6`) in priority order (`P1` → `P2` → `P3`) so each story can be implemented, tested, and verified independently.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story mapping (`[US1]`–`[US6]`), applied strictly to user story phases
- All file paths are repository-root-relative

## Skills Allocation Matrix

| Skill Name | Path | Assigned Responsibility in This Task |
| :--- | :--- | :--- |
| `senior-backend` | `C:\Users\Dell\.gemini\skills\senior-backend\SKILL.md` | Prisma schema/migration (`SubjectLessonOverride`, `CachedLesson.targetLessons`), narrow RBAC config APIs (`/api/v1/admin/quiz-config/settings`, `/api/v1/admin/lesson-config`), selective cache invalidation, `getPublicPlatformConfig()`, dynamic stats |
| `security-and-hardening` | `C:\Users\Dell\.gemini\skills\security-and-hardening\SKILL.md` | Strict `ADMIN` vs `SUPER_ADMIN` RBAC enforcement across pages and API routes, Better Auth Google OAuth `baseURL`/`trustedOrigins`/`accountLinking`/error routing |
| `systematic-debugging` | `C:\Users\Dell\.gemini\skills\systematic-debugging\SKILL.md` | Root-cause fixes for Google `CODE: invalid_code`, `bg-success/10` answer contrast bug, `324 → 228` subject duplication, `CategorySection` hover arrow shift, and `CachedLesson` stale-count bug |
| `frontend-ui-engineering` | `C:\Users\Dell\.gemini\skills\frontend-ui-engineering\SKILL.md` | Responsive 2-column non-scrollable `/register`, `MelcsAlignmentSection`, 5-step `AcademicWorkflowDemo`, 9-track `CategorySection`, MELCs-driven `TrackDetail` & `SubjectScopeView`, inline Admin lesson/quiz config UIs, zero-`Sparkles` iconography |
| `design-taste-frontend` | `C:\Users\Dell\.gemini\skills\design-taste-frontend\SKILL.md` | Anti-slop landing page hierarchy, typography, spacing, and visual polish for `MelcsAlignmentSection`, 5-step learning pipeline, `StatsBar`, and `AuthPage` |
| `color-theory` | `C:\Users\Dell\.gemini\skills\color-theory\SKILL.md` | WCAG AA (`>= 4.5:1`) color calibration for highlighted correct answers in `AdminQuizConfigPage` and cohesive semantic accents |
| `dark-mode-generation` | `C:\Users\Dell\.gemini\skills\dark-mode-generation\SKILL.md` | Perceptual light/dark theme duality across Quiz Config answer cards (`bg-emerald-500/15 border-emerald-600/40 text-emerald-950 dark:text-emerald-100`), registration form, and landing sections |
| `prompt-engineering-patterns` | `C:\Users\Dell\.gemini\skills\prompt-engineering-patterns\SKILL.md` | Deterministic domain-archetype & question-cue prompt templates (`subject-prompt-context.ts`, `AiPromptsHelpModal`, `AITutorDrawer` Socratic chips and greetings) |
| `test-driven-development` | `C:\Users\Dell\.gemini\skills\test-driven-development\SKILL.md` | Red-Green-Refactor 3-tier TDD cycles (Unit + Integration + Playwright E2E written first per story) |
| `ci-cd-and-automation` | `C:\Users\Dell\.gemini\skills\ci-cd-and-automation\SKILL.md` | `.github/workflows/ci.yml` automated quality gates (`test:unit`, `prisma migrate deploy` + `test:integration`, Chromium `test:e2e`) |
| `code-review-and-quality` | `C:\Users\Dell\.gemini\skills\code-review-and-quality\SKILL.md` | Final five-axis code review, FDA modularity verification, zero-mock & zero-`Sparkles` audit |

---

## Phase 1: Setup (Shared 3-Tier Testing & Tracking Infrastructure)

**Purpose**: Install user-approved test tooling, configure multi-tier Jest + Playwright runners, and establish workspace task tracking.

- [X] T001 Install approved devDependencies (`@playwright/test`, `@testing-library/react`, `@testing-library/jest-dom`, `jest-environment-jsdom`) and add `test:unit`, `test:integration`, `test:e2e`, and `test:e2e:ui` scripts in `package.json`
- [X] T002 [P] Configure multi-project `unit` (node + jsdom support) and `integration` (`tests/integration/**/*.integration.test.ts`) suites in `jest.config.ts` and create `@testing-library/jest-dom` setup in `jest.setup.ts`
- [X] T003 [P] Create Playwright Chromium configuration (`testDir: "./tests/e2e"`, viewports `1280×720`, `1440×900`, `390×844`, `webServer` on `http://127.0.0.1:3000`) in `playwright.config.ts`
- [X] T004 [P] Create task tracking file `docs/tasks/TASK-040-platform-ux-rbac-melcs-overhaul.md` listing all 11 allocated skills and verification checklist, and add in-progress placeholder entry in `docs/backlog.md`
- [X] T005 Install Chromium browser binaries via `npx playwright install chromium` and verify baseline `npm run test:unit` executes cleanly

---

## Phase 2: Foundational (Blocking Prerequisites — Schema, Migrations, Canonical Curriculum & Live Config)

**Purpose**: Core database schema, formal Prisma migration, canonical curriculum deduplication, validation bounds (`1..30`), and dynamic platform config helpers that all user stories depend on.

**⚠️ CRITICAL**: No user story work can begin until Phase 2 is complete.

- [X] T006 Add `SubjectLessonOverride` (`subjectSlug String @id`, `targetLessons Int`, `updatedById String?`, `createdAt DateTime @default(now())`, `updatedAt DateTime @updatedAt`, `@@map("subject_lesson_overrides")`) and optional `CachedLesson.targetLessons Int?` (`@map("target_lessons")`) in `prisma/schema.prisma`
- [X] T007 Generate formal tracked PostgreSQL migration via `npx prisma migrate dev --name add_subject_lesson_override_and_cache_count` creating `prisma/migrations/<timestamp>_add_subject_lesson_override_and_cache_count/migration.sql` and run `npx prisma generate` (depends on T006)
- [X] T008 [P] Export `CANONICAL_SUBJECTS` (`228` entries excluding `-t[1-3]-` legacy trimester aliases), `CANONICAL_SUBJECT_COUNT = 228`, and `UNIQUE_SUBJECT_COUNT = 107` (`8` JHS Core + `99` unique SHS names) while retaining legacy `-t[1-3]-` lookup in `SUBJECT_BY_SLUG` and `getSubjectBySlug` in `features/curriculum/utils/curriculum-data.ts`
- [X] T009 [P] Raise `groupMelcsIntoLessons` upper clamp from `20` to `30` (`Math.max(1, Math.min(30, targetLessons))`) in `features/curriculum/utils/melcs-registry.ts` and raise `SaveLessonMaterialSchema.lessonNumber` upper bound from `.max(25)` to `.max(30)` in `features/curriculum/actions/lesson-material.actions.ts`
- [X] T010 [P] Add `QuizGlobalSettingsSchema` (`availableQuestionCounts: z.string().min(1)`, `examModeQuestionCount: z.number().int().min(10).max(100)`, `examModeTimeLimitMinutes: z.number().int().min(0).max(240)`) and `LessonConfigPatchSchema` (`targetLessonsPerSubject?: z.number().int().min(1).max(30)`, `subjectSlug?: z.string()`, `subjectTargetLessons?: z.number().int().min(1).max(30).nullable()`) in `features/admin/schemas/adminSchemas.ts`
- [X] T011 [P] Create `getPublicPlatformConfig()` (falling back to `DEFAULT_PUBLIC_CONFIG`) and `resolveEffectiveTargetLessons(subjectSlug)` (`normalizeMelcSubjectSlug` → `SubjectLessonOverride` → `AdminConfig.targetLessonsPerSubject` → `8`) in `features/settings/lib/public-config.server.ts`
- [X] T012 [P] Switch `app/api/v1/config/route.ts` to `export const dynamic = "force-dynamic"` backed by `getPublicPlatformConfig()` and update `usePublicConfigQuery` (`staleTime: 30_000`, `refetchOnWindowFocus: true`) in `features/settings/hooks/usePublicConfig.ts`

**Checkpoint**: Foundation ready — user stories can now proceed independently or in parallel.

---

## Phase 3: User Story 1 - Reliable Google Sign-In & Viewport-Fit Registration (Priority: P1) 🎯 MVP

**Goal**: Eliminate Google OAuth `CODE: invalid_code` failures (including automatic trusted account linking and friendly error recovery on `/login`) and redesign `/register` so all fields fit cleanly within a single desktop/laptop viewport without scrolling.

**Independent Test**: Attempt Google sign-in for both new users and existing email/password accounts; simulate `invalid_code` callback failure and confirm friendly redirect to `/login`; load `/register` at `1280×720` and `1440×900` and verify all controls fit inside `window.innerHeight` with zero internal scrollbars.

### Tests for User Story 1 (TDD — Write First, Verify Fail) ⚠️

- [X] T013 [P] [US1] Write unit tests verifying normalized `baseURL`, `trustedOrigins`, `prompt: "select_account"`, `accountLinking`, and `onAPIError.errorURL: "/login"` in `tests/unit/auth-oauth-config.test.ts`
- [X] T014 [P] [US1] Write integration tests covering Google OAuth account linking to existing unverified email/password `User` rows (`emailVerified` promotion + `Profile`/`UserRole` provisioning) in `tests/integration/oauth-linking.integration.test.ts`
- [X] T015 [P] [US1] Write Playwright E2E spec verifying `/register` fits 100% of fields, inline strength bar, consent, Submit, and Google CTA within `1280×720` and `1440×900` without scrolling (`scrollHeight <= innerHeight`), stacks cleanly on `390×844`, and handles `/login?error=invalid_code` cleanly in `tests/e2e/registration-viewport.spec.ts`

### Implementation for User Story 1

- [X] T016 [US1] Harden Better Auth config in `features/auth/lib/auth.ts`: strip trailing slashes on `baseURL`, set `trustedOrigins`, configure `socialProviders.google` with `prompt: "select_account"`, enable `account.accountLinking` (`enabled: true`, `trustedProviders: ["google"]`, `allowDifferentEmails: false`), mark `emailVerified: true` on verified Google link via `databaseHooks`, set `onAPIError: { errorURL: "/login" }`, and log exact upstream token-exchange errors server-side
- [X] T017 [US1] Update `handleGoogleSignIn` and OAuth error handling in `features/auth/components/AuthPage.tsx` with a synchronous `useRef` single-flight submission lock, `errorCallbackURL: "/login"`, and friendly banner/toast mapping for `invalid_code`, `unable_to_link_account`, `state_mismatch`, and `access_denied`
- [X] T018 [US1] Redesign Register mode layout in `features/auth/components/AuthPage.tsx`: remove `max-h-[94vh] overflow-hidden` / `overflow-y-auto` overflow traps, arrange `Full Name` + `Email` and `Password` + `Confirm Password` in a `grid-cols-1 sm:grid-cols-2 gap-2.5` grid, replace the 5-row password checklist with a compact 4-segment bar + single-line missing-rule hint and focus/hover popover, and tighten vertical rhythm
- [X] T019 [US1] Run US1 tests (`tests/unit/auth-oauth-config.test.ts`, `tests/integration/oauth-linking.integration.test.ts`, `tests/e2e/registration-viewport.spec.ts`) and verify all pass

**Checkpoint**: User Story 1 (MVP) is complete and independently verified.

---

## Phase 4: User Story 2 - Strict Role Separation, Deduplicated Curriculum Picker, Readable Answer Editing & Lesson Configuration (Priority: P1)

**Goal**: Restrict `ADMIN` strictly to Overview & KPIs, Lesson Directory & Config, Quiz Config, and Announcements; fix Quiz correct-answer contrast in light/dark mode; deduplicate subject pickers (`324 → 228`); and add global + per-subject Lessons-Per-Subject controls with selective non-curated cache invalidation.

**Independent Test**: Authenticate as `ADMIN` and confirm `/admin/students`, `/admin/team`, `/admin/settings` and their APIs return redirect/`403`, while Quiz Config settings and Lesson Config (global + per-subject override) succeed; inspect Quiz Config correct answer choices in light/dark modes (`>= 4.5:1` contrast); confirm subject dropdown shows `228` unique offerings without `Q1`/`T1` duplicates.

### Tests for User Story 2 (TDD — Write First, Verify Fail) ⚠️

- [X] T020 [P] [US2] Write unit tests verifying `CANONICAL_SUBJECTS.length === 228`, `UNIQUE_SUBJECT_COUNT === 107`, zero `-t[1-3]-` slugs in canonical list, and backward-compatible `getSubjectBySlug("g7-t1-math")` lookup in `tests/unit/curriculum-dedup.test.ts`
- [X] T021 [P] [US2] Write integration tests asserting `401`/`403`/`200` RBAC boundaries across `STUDENT`, `ADMIN`, and `SUPER_ADMIN` on `/api/v1/admin/students`, `/api/v1/admin/students/enroll`, `/api/v1/admin/settings`, `/api/v1/admin/quiz-config/settings`, and `/api/v1/admin/lesson-config` in `tests/integration/admin-rbac.integration.test.ts`
- [X] T022 [P] [US2] Write integration tests verifying `PATCH`/`DELETE /api/v1/admin/lesson-config` + `getLessonsAction` selective cache invalidation (mismatched `isAdminCurated: false` rows marked `melcVersion: null`; `isAdminCurated: true` rows preserved; `1..30` bounds enforced) in `tests/integration/lesson-config-cache.integration.test.ts`
- [X] T023 [P] [US2] Write integration tests verifying `GET`/`PATCH /api/v1/admin/quiz-config/settings` strict field isolation (rejecting pricing/trial mutation attempts) and Zod validation in `tests/integration/quiz-config-settings.integration.test.ts`
- [X] T024 [P] [US2] Write Playwright E2E spec verifying `ADMIN` sidebar visibility & `/admin/students` redirect to `/admin`, `SubjectCombobox` `228` deduplicated items, `AdminQuizConfigPage` light/dark correct-answer contrast `>= 4.5:1`, and `/admin/lessons` per-subject override flow in `tests/e2e/admin-rbac-and-quiz-contrast.spec.ts`

### Implementation for User Story 2

- [X] T025 [P] [US2] Enforce `await requireSuperAdminPage()` in `app/(admin)/admin/students/page.tsx` and set `superAdminOnly: true` for `Students & Subs` in `features/admin/components/AdminSidebar.tsx`
- [X] T026 [P] [US2] Upgrade `GET`/`PATCH` in `app/api/v1/admin/students/route.ts`, `POST` in `app/api/v1/admin/students/enroll/route.ts`, and `GET` in `app/api/v1/admin/settings/route.ts` from `requireAdmin()` to `requireSuperAdmin()` (plus `revalidatePath` on `PATCH /api/v1/admin/settings`)
- [X] T027 [P] [US2] Create narrow `requireAdmin()` quiz configuration handler (`GET`/`PATCH`) updating `{ availableQuestionCounts, examModeQuestionCount, examModeTimeLimitMinutes }` via `QuizGlobalSettingsSchema` and `revalidatePath("/admin/quiz-config")` in `app/api/v1/admin/quiz-config/settings/route.ts`
- [X] T028 [US2] Create `requireAdmin()` lesson configuration handler (`GET`/`PATCH`/`DELETE`) managing global `AdminConfig.targetLessonsPerSubject` and `SubjectLessonOverride` (`1..30`, `null` clears override), marking mismatched `isAdminCurated: false` `CachedLesson` rows with `melcVersion: null`, and calling `revalidatePath("/", "/tracks", "/subjects")` in `app/api/v1/admin/lesson-config/route.ts`
- [X] T029 [US2] Update `getLessonsAction` in `features/curriculum/actions/curriculum.actions.ts` and `getLessonMaterialAction` / `regenerateSubjectLessonsMelcsAction` in `features/curriculum/actions/lesson-material.actions.ts` to resolve `resolveEffectiveTargetLessons(subjectSlug)` and verify stored `CachedLesson` count matches `expectedLessonCount` before serving AI-generated outlines
- [X] T030 [P] [US2] Update `features/admin/components/quiz-config/SubjectCombobox.tsx` to iterate `CANONICAL_SUBJECTS` (`228` unique offerings, zero `-t[1-3]-` duplicates)
- [X] T031 [US2] Fix `AdminQuizConfigPage.tsx` in `features/admin/components/quiz-config/AdminQuizConfigPage.tsx`: replace `bg-success/10 border-success/30 text-success-foreground` with `bg-emerald-500/15 border-emerald-600/40 text-emerald-950 dark:text-emerald-100 font-semibold`, change default slug from `"g7-t1-math"` to `"g7-q1-math"`, replace hardcoded `length: 12` fallback with resolved target lessons, and convert the Read-Only Exam Policy banner into an inline editable Quiz Settings form backed by `/api/v1/admin/quiz-config/settings`
- [X] T032 [US2] Update `features/admin/components/lessons/AdminLessonsPage.tsx` to use `CANONICAL_SUBJECTS`, replace hardcoded `length: 12` fallback with resolved target lessons, and add an inline **Lessons Per Subject** configuration card (global default + per-subject override / reset to default) backed by `/api/v1/admin/lesson-config`
- [X] T033 [US2] Run US2 unit, integration, and E2E tests (`T020`–`T024`) and verify all pass

**Checkpoint**: User Story 2 is complete and independently verified.

---

## Phase 5: User Story 3 - Accurate DepEd Positioning, MELCs Alignment Showcase, Dynamic Metrics & Updated Track/Subject Scopes (Priority: P2)

**Goal**: Display honest DepEd Written-Work & Exam Readiness positioning, accurate dynamic `StatsBar` metrics (`107` Subjects, `3,878` MELCs, dynamic lesson modules, dynamic trial days), a dedicated DepEd MELCs section, a consolidated 5-step Learning Pipeline starting with `"Select Subject"`, centered track hover arrows across all 9 tracks, live trial/pricing sync everywhere, and MELCs-driven `/tracks/[id]` & `/subjects/[slug]` pages.

**Independent Test**: Render `/`, `/tracks`, `/tracks/[id]`, and `/subjects/[slug]`; update `trialDurationDays` and `targetLessonsPerSubject` and verify immediate reflection across landing and student trial notices; verify all 9 tracks, centered hover arrows, 5-step pipeline, and real MELCs competencies render cleanly.

### Tests for User Story 3 (TDD — Write First, Verify Fail) ⚠️

- [X] T034 [P] [US3] Write unit tests verifying `TrackDetail` & `SubjectScopeView` helpers derive competencies, CG codes, and lesson counts directly from `melcs-index.json`, `CANONICAL_SUBJECTS`, and `groupMelcsIntoLessons` (`1..30`) in `tests/unit/melcs-scopes.test.ts`
- [X] T035 [P] [US3] Write integration tests verifying `/api/v1/config` and `getLandingStatsAction` return dynamic `trialDurationDays`, `monthlyPricePhp`, `107` unique subjects, `3,878` MELCs, and `targetLessonsPerSubject × 228` modules immediately after admin config updates in `tests/integration/public-config-sync.integration.test.ts`
- [X] T036 [P] [US3] Write Playwright E2E spec verifying `StatsBar` (`107`, `3,878`), `MelcsAlignmentSection`, 5-step `AcademicWorkflowDemo` starting with `"Select Subject"` (no interactive quiz, no `"MELCs"` in step label), centered `CategorySection` hover arrows (`delta <= 1px`), 9 track cards, MELCs-backed `/tracks/[id]` & `/subjects/[slug]`, and live `trialDurationDays` sync in `tests/e2e/landing-and-scopes.spec.ts`

### Implementation for User Story 3

- [X] T037 [P] [US3] Refactor `features/landing/constants/catalog-stats.ts` and `features/landing/actions/get-landing-stats.action.ts` to compute `UNIQUE_SUBJECT_COUNT` (`107`), `melcsIndex.totalEntries` (`3,878`), `targetLessonsPerSubject × CANONICAL_SUBJECT_COUNT`, and live `trialDurationDays` / `monthlyPricePhp` from `getPublicPlatformConfig()`
- [X] T038 [P] [US3] Create `features/landing/components/MelcsAlignmentSection.tsx` highlighting 100% alignment of lessons and quizzes with the 3,878 official DepEd MELCs across Grades 7–12 and export it from `features/landing/components/index.ts`
- [X] T039 [P] [US3] Refactor `features/landing/components/AcademicWorkflowDemo.tsx` to replace the 2-tab interactive quiz widget with a visual 5-step Learning Pipeline (`Select Subject` → `Read Structured Lesson` → `Practice Study or Exam Quiz` → `Get Socratic AI Hints` → `Track Written-Work Readiness`, omitting `"MELCs"` jargon in step labels)
- [X] T040 [P] [US3] Update `features/landing/components/CategorySection.tsx` to include all 9 tracks (`Junior High Core`, `SHS Core`, `SHS Applied`, `STEM`, `ABM`, `HUMSS`, `GAS`, `Arts & Design`, `Sports`, `TVL` — adding Arts & Design and Sports alongside existing cards with accurate subject counts) and remove `group-hover:translate-x-0.5` from `<ArrowRight>` so arrows remain centered on hover
- [X] T041 [P] [US3] Update `HeroSection.tsx`, `StatsBar.tsx`, `AboutSection.tsx`, `TrialNoticeSection.tsx`, `CtaBanner.tsx`, and `TermsOfService.tsx` in `features/landing/components/` to consume live `PublicConfig` (`trialDurationDays`, `monthlyPricePhp`, `targetLessonsPerSubject`), display the 4 verified `StatsBar` cards, and reframe DepEd DO 015 s. 2026 honestly as a **DepEd Written-Work & Exam Readiness Estimator**
- [X] T042 [US3] Update `app/page.tsx` to fetch live stats and `getPublicPlatformConfig()` server-side, pass `initialData` / `initialConfig` props, insert `<MelcsAlignmentSection />` after `<AboutSection />`, and remove the redundant `<HowToUseAppSection />`
- [X] T043 [P] [US3] Refactor `features/landing/constants/tracks-data.ts`, `features/landing/components/TrackDetail.tsx`, and `app/tracks/[id]/page.tsx` to derive full canonical track subject lists from `CANONICAL_SUBJECTS`, real MELCs counts from `melcs-registry.ts`, live `targetLessonsPerSubject` / overrides, and Written-Work Readiness framing
- [X] T044 [P] [US3] Refactor `features/curriculum/utils/subject-scope-data.ts`, `features/curriculum/components/SubjectScopeView.tsx`, and `app/subjects/[slug]/page.tsx` to render official DepEd MELCs competencies, CG codes, Content/Performance Standards grouped via `getSubjectLessonMelcBundles()`, and live `trialDurationDays` / resolved `targetLessons`
- [X] T045 [P] [US3] Sync live `trialDurationDays` and honest DepEd Written-Work & Exam Readiness framing across in-app/SEO/email surfaces: `features/dashboard/components/TrialCountdownWidget.tsx`, `features/dashboard/components/StudentDashboardView.tsx`, `features/admin/components/dashboard/AdminDashboardPage.tsx`, `features/admin/components/students/AdminEnrollStudentModal.tsx`, `features/billing/components/CheckoutModal.tsx`, `features/landing/components/HowItWorks.tsx`, `features/landing/components/PrivacyPolicy.tsx`, `shared/components/layout/Footer.tsx`, `features/seo/utils/schemaBuilders.ts`, `app/opengraph-image.tsx`, `lib/email/email-service.ts`, and `features/curriculum/actions/curriculum.actions.ts`
- [X] T046 [US3] Update affected landing/SEO unit tests (if asserting old static `75+`/`30-Day`/quiz-demo strings) and verify all US3 unit, integration, and Playwright E2E tests (`T034`–`T036`) pass

**Checkpoint**: User Story 3 is complete and independently verified.

---

## Phase 6: User Story 4 - Subject- & Question-Adaptive AI Study Prompts and Chatbot Quick-Prompts (Priority: P2)

**Goal**: Adapt pre-configured AI study prompt templates and AI tutor chatbot quick-action chips & greetings dynamically to the active subject domain archetype, lesson, and active quiz question cues (zero formula/solution leaks on non-quantitative subjects).

**Independent Test**: Open AI Study Prompts and AI Tutor Drawer inside an English/Literature lesson/question and inside a Mathematics/Physics lesson/question; confirm zero `"formula"`/`"solution"` prompts appear in English/Humanities/Values while quantitative prompts appear for Math/quantitative questions.

### Tests for User Story 4 (TDD — Write First, Verify Fail) ⚠️

- [X] T047 [P] [US4] Write unit tests covering `classifySubjectDomain` across all 7 archetypes, `detectQuestionQuantitativeCues` for mixed subjects, and zero `"formula"`/`"solution"` assertions on English/Filipino/AP/HUMSS/EsP in `tests/unit/subject-prompt-context.test.ts`
- [X] T048 [P] [US4] Write Playwright E2E spec verifying English vs Math AI Study Prompts modal templates and AI Tutor Chatbot quick-prompt chips/greetings in `tests/e2e/ai-prompts-context.spec.ts`

### Implementation for User Story 4

- [X] T049 [US4] Create deterministic domain/context classifier (`classifySubjectDomain`, `detectQuestionQuantitativeCues`, `getPromptTemplatesForContext`, `getTutorQuickPrompts`, `getTutorGreeting`) in `features/curriculum/utils/subject-prompt-context.ts`
- [X] T050 [US4] Extend `AiPromptsModalPayload` with `subjectSlug?: string` and `questionText?: string` in `shared/hooks/useAiPromptsModalStore.ts` and refactor `shared/components/ui/AiPromptsHelpModal.tsx` to render templates from `getPromptTemplatesForContext()`
- [X] T051 [P] [US4] Propagate full subject/lesson/question context into `openModal` / `<AiPromptsFab>` across `shared/components/ui/AiPromptsFab.tsx`, `features/curriculum/components/LessonList.tsx`, `features/curriculum/components/LessonReaderModal.tsx`, `features/curriculum/components/QuizRunner.tsx`, and `features/dashboard/components/StudentDashboardView.tsx`
- [X] T052 [US4] Refactor `features/curriculum/components/AITutorDrawer.tsx` to use `getTutorQuickPrompts()` and `getTutorGreeting()` driven by `subjectSlug`, `subjectName`, `lessonTitle`, and `currentQuestion.question`
- [X] T053 [US4] Run US4 tests (`T047`, `T048`) and verify all pass

**Checkpoint**: User Story 4 is complete and independently verified.

---

## Phase 7: User Story 6 - Three-Tier Automated Testing Pyramid, CI Gates & Constitution v1.1.0 Governance (Priority: P2)

**Goal**: Codify the three-tier automated test pyramid (Unit + Integration + Playwright E2E) in CI and project governance so future TDD workflows consistently require all three tiers.

**Independent Test**: Run `npm run test:unit`, `npm run test:integration`, and `npm run test:e2e` independently; inspect `.github/workflows/ci.yml` and `.specify/memory/constitution.md` (`v1.1.0`) for complete 3-tier enforcement.

- [X] T054 [P] [US6] Update `.github/workflows/ci.yml` to run `npm run test:unit` in `code-quality`, `npx prisma migrate deploy` + `npm run test:integration` in `integration`, Chromium `npm run test:e2e` in a new `e2e` job, and enforce all jobs in `ci-status`
- [X] T055 [P] [US6] Apply `MINOR` amendment (`v1.0.0 → v1.1.0` with Sync Impact Report) to `.specify/memory/constitution.md` adding Playwright & React Testing Library to the Technology Stack and mandating Unit + Integration + E2E coverage in Principle V and Development Workflow Quality Gates
- [X] T056 [P] [US6] Update `GEMINI.md` QA & Verification rules to document `npm run test:unit`, `npm run test:integration`, and `npm run test:e2e`
- [X] T057 [US6] Execute `npm run test:unit`, `npm run test:integration`, and `npm run test:e2e` sequentially to confirm the entire 3-tier pyramid passes with zero failures

**Checkpoint**: Three-tier TDD pyramid and governance gates are active and verified.

---

## Phase 8: User Story 5 - Context-Accurate Iconography Across All Interfaces (Priority: P3)

**Goal**: Eliminate every remaining generic `Sparkles` icon across all 15 production files (18 instances) and replace each with a context-accurate Lucide icon, protected by a repo-wide regression test.

**Independent Test**: Run `tests/unit/no-sparkles-icon.test.ts` and verify 0 `Sparkles` imports or JSX usages exist anywhere in `app/`, `features/`, or `shared/`.

### Tests for User Story 5 (TDD — Write First, Verify Fail) ⚠️

- [X] T058 [P] [US5] Write unit regression test scanning `app/`, `features/`, and `shared/` to assert zero `Sparkles` imports or `<Sparkles` usages in `tests/unit/no-sparkles-icon.test.ts`

### Implementation for User Story 5

- [X] T059 [P] [US5] Replace `Sparkles` with context-accurate icons across Admin & Billing (7 files): `features/admin/components/AdminDashboard.tsx` (`SlidersHorizontal`), `features/admin/components/announcements/AdminAnnouncementsPage.tsx` (`Tag`), `features/admin/components/dashboard/AdminDashboardPage.tsx` (`Award`), `features/admin/components/lessons/AdminLessonsPage.tsx` (`Wand2`), `features/admin/components/lessons/LessonEditorModal.tsx` (`Wand2`), `features/admin/components/quiz-config/SubjectCombobox.tsx` (`GraduationCap`), and `features/billing/components/PaymentCelebrationDialog.tsx` (`Rocket`)
- [X] T060 [P] [US5] Replace `Sparkles` with context-accurate icons across Public, Curriculum & Dashboard (8 files): `app/tracks/page.tsx` (`BookOpenCheck`), `features/curriculum/components/AITutorDrawer.tsx` (`Bot`), `features/curriculum/components/LessonList.tsx` (`Wand2`, `BookOpen`, `Play`), `features/curriculum/components/LessonReaderModal.tsx` (`MessageSquareText`), `features/curriculum/components/QuizRunner.tsx` (`Lightbulb`), `features/curriculum/components/SubjectCatalog.tsx` (`BookOpenCheck`), `features/curriculum/components/SubjectScopeView.tsx` (`Target`), and `features/dashboard/components/StudentDashboardView.tsx` (`BrainCircuit`)
- [X] T061 [US5] Run `tests/unit/no-sparkles-icon.test.ts` and verify 0 `Sparkles` icons remain

**Checkpoint**: All 15 files updated and zero-`Sparkles` regression guard passes.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Synchronize technical docs, run full production build/lint/type/3-tier test validation, perform five-axis code review, and finalize task/backlog records.

- [X] T062 [P] Update `docs/database-schema/prisma-schema-reference.md`, `docs/api-reference/api-endpoints.md`, and `docs/security/security-and-auth.md` to document `SubjectLessonOverride`, `CachedLesson.targetLessons`, strict `ADMIN` vs `SUPER_ADMIN` boundaries, and the new `/api/v1/admin/quiz-config/settings` & `/api/v1/admin/lesson-config` endpoints
- [X] T063 Run full `specs/013-platform-ux-rbac-melcs/quickstart.md` validation (`npm run lint`, `npx tsc --noEmit`, `npm run test:unit`, `npm run test:integration`, `npm run test:e2e`, `npm run build`) with zero warnings or failures
- [X] T064 Conduct final five-axis quality audit (`code-review-and-quality`) verifying FDA modularity, zero TanStack-to-Zustand `useEffect` sync, zero mock fallbacks, and WCAG AA contrast
- [X] T065 Check off verification items in `docs/tasks/TASK-040-platform-ux-rbac-melcs-overhaul.md` and record final implementation summary and verification results in `docs/backlog.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — starts immediately.
- **Foundational (Phase 2)**: Depends on Phase 1 (`T001`–`T005`) — BLOCKS all user stories (`US1`–`US6`).
- **User Stories (`US1`, `US2`, `US3`, `US4`, `US6`, `US5`)**: All depend on Phase 2 completion (`T006`–`T012`).
  - `US1` (P1) & `US2` (P1) are independent and can execute in parallel.
  - `US3` (P2) & `US4` (P2) can execute in parallel after Phase 2 (`T045` coordinates lightly with `T052` on `AITutorDrawer.tsx`).
  - `US6` (P2) updates CI & governance after `US1`–`US4` test suites exist (`T057` runs all 3 tiers).
  - `US5` (P3) runs cleanly after `US2`–`US4` UI edits so `Sparkles` replacements don't conflict with component refactors.
- **Polish (Phase 9)**: Depends on Phases 3–8 completion.

### Parallel Opportunities

- **Within Phase 2**: `T008`, `T009`, `T010`, `T011`, `T012` edit distinct files and can run concurrently while `T006` → `T007` runs the Prisma schema migration.
- **Within Each User Story**: All TDD test tasks (`[P]`) can be written in parallel before implementation; independent backend routes, schemas, and landing components marked `[P]` can run in parallel.

### Parallel Example: User Story 2

```bash
# Write all US2 tests first in parallel:
Task: T020 [P] [US2] tests/unit/curriculum-dedup.test.ts
Task: T021 [P] [US2] tests/integration/admin-rbac.integration.test.ts
Task: T022 [P] [US2] tests/integration/lesson-config-cache.integration.test.ts
Task: T023 [P] [US2] tests/integration/quiz-config-settings.integration.test.ts
Task: T024 [P] [US2] tests/e2e/admin-rbac-and-quiz-contrast.spec.ts

# Implement independent RBAC & config routes in parallel:
Task: T025 [P] [US2] app/(admin)/admin/students/page.tsx + AdminSidebar.tsx
Task: T026 [P] [US2] students + settings SUPER_ADMIN API guards
Task: T027 [P] [US2] app/api/v1/admin/quiz-config/settings/route.ts
Task: T030 [P] [US2] SubjectCombobox.tsx deduplication
```

---

## Implementation Strategy

### MVP First (Phase 1 + Phase 2 + User Story 1)

1. Complete Phase 1 (Setup) + Phase 2 (Foundational schema/migration & canonical helpers).
2. Complete Phase 3 (`US1`: Google OAuth `invalid_code` fix + non-scrollable 2-column `/register`).
3. **STOP & VALIDATE**: Run `US1` unit, integration, and Playwright E2E tests independently.

### Incremental Delivery

1. **Setup + Foundational** → Core 3-tier test harness, Prisma migration, and canonical curriculum constants ready.
2. **US1 (P1)** → Reliable Google OAuth & viewport-fit Registration.
3. **US2 (P1)** → Strict RBAC, quiz contrast fix, 228 deduplicated subjects, & configurable Lessons-Per-Subject.
4. **US3 (P2)** → Honest DepEd Written-Work positioning, MELCs section, 5-step pipeline, live metrics & settings sync, 9-track MELCs scopes.
5. **US4 (P2)** → Subject- & question-adaptive AI prompt templates & chatbot chips.
6. **US6 (P2)** → CI 3-tier pipeline + Constitution `v1.1.0` governance enforcement.
7. **US5 (P3)** → Context-accurate iconography (zero `Sparkles`) across all 15 files.
8. **Polish (Phase 9)** → Documentation sync, full `quickstart.md` verification, five-axis review, and `docs/backlog.md` completion log.
