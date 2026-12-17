---

description: "Actionable, dependency-ordered task list for Quarter/Semester-Wide Exam with End-of-Exam Answer Review"
---

# Tasks: Quarter/Semester-Wide Exam with End-of-Exam Answer Review

**Input**: Design documents from `/specs/014-quarterly-exam-review/`  
**Prerequisites**: `plan.md` (required), `spec.md` (required), `research.md`, `data-model.md`, `contracts/`, `quickstart.md`

**Tests**: TDD-first is **MANDATORY** per `.specify/memory/constitution.md` (Principle V) and project `GEMINI.md` (§4). Within every phase/story, write failing unit/integration/E2E tests and watch them fail (RED) BEFORE implementing production code (GREEN).

**Organization**: Tasks are grouped by user story (`[US1]` through `[US4]`) so each story is an independently testable increment, preceded by Setup and Foundational phases and followed by a Polish & 3-Tier Verification phase.

## Format: `[ID] [P?] [Story?] Description with file path`

- **[P]**: Can run in parallel (different files, no dependency on incomplete tasks in the same phase)
- **[Story]**: User story mapping (`[US1]`, `[US2]`, `[US3]`, `[US4]`) — used on User Story phases only
- Every task includes exact file paths and verbatim schema/validation constraints from `data-model.md` and `contracts/`

---

## Phase 1: Setup (Shared Domain Types, Zod Schemas & Public Config)

**Purpose**: Establish shared TypeScript types, Zod v4 schemas, and public configuration contracts required across all stories.  
**Allocated Skills (`plan.md` Matrix)**: `speckit-implement` (`c:\Users\Dell\Desktop\highschool-tutor\.agents\skills\speckit-implement\SKILL.md`), `lean-build` (`C:\Users\Dell\.agents\skills\lean-build\SKILL.md`), `test-driven-development` (`C:\Users\Dell\.agents\skills\test-driven-development\SKILL.md`), `senior-backend` (`C:\Users\Dell\.agents\skills\senior-backend\SKILL.md`)

> **TDD Gate (RED)**: Write and run schema test updates first; confirm they fail before editing schemas/types.

- [X] T001 [P] Add unit tests (TDD RED) in `tests/unit/curriculum-schema.test.ts` and `tests/unit/admin-schemas.test.ts` asserting `examDistributionStrategySchema` (`"even" | "melc_weighted" | "random"`), `examScopeSchema` (`"lesson" | "term"`), `createTermExamSessionInputSchema` (`{ subjectSlug: z.string().min(1) }`), `batchTranslateQuizInputSchema` allowing empty `explanation` via `.default("")`, and `AdminConfigUpdateSchema` / `QuizGlobalSettingsSchema` accepting optional `examDistributionStrategy` while rejecting invalid strategy values
- [X] T002 [P] Extend `QuizQuestion` with optional `sourceLessonNumber?: number`, `sourceLessonTitle?: string`, and `answer: "A" | "B" | "C" | "D" | ""` in `features/curriculum/types/curriculum.types.ts`, and add `ExamDistributionStrategy` (`"even" | "melc_weighted" | "random"`), `ExamScope` (`"lesson" | "term"`), `TermExamAttemptSummary`, `SubjectExamHistory`, `scope?: ExamScope`, nullable `lessonNumber: number | null`, and `distributionStrategy?: ExamDistributionStrategy | null` in `features/curriculum/types/quiz-session.types.ts`
- [X] T003 [P] Add `examDistributionStrategySchema` (`z.enum(["even", "melc_weighted", "random"])`), `examScopeSchema` (`z.enum(["lesson", "term"])`), `createTermExamSessionInputSchema` (`z.object({ subjectSlug: z.string().min(1) })`), and update `batchTranslateQuizInputSchema.explanation` from `.min(1)` to `z.string().default("")` in `features/curriculum/schemas/curriculum.schema.ts` (re-exported via `features/curriculum/schemas/curriculum.schemas.ts`)
- [X] T004 [P] Add optional `examDistributionStrategy: z.enum(["even", "melc_weighted", "random"]).optional()` to `AdminConfigUpdateSchema` and `QuizGlobalSettingsSchema` (including its `.refine(...)` predicate) in `features/admin/schemas/adminSchemas.ts`
- [X] T005 [P] Add `examDistributionStrategy: ExamDistributionStrategy` (default `"even"`) to `PublicConfig` and `DEFAULT_PUBLIC_CONFIG` in `features/settings/types/config.types.ts` and normalize/expose `examDistributionStrategy` in `getPublicPlatformConfig()` inside `features/settings/lib/public-config.server.ts` (served by `app/api/v1/config/route.ts`)

---

## Phase 2: Foundational (Single Tracked Prisma Migration & Shared Stem Normalization)

**Purpose**: Apply the single tracked database schema migration and establish shared stem-normalization boundaries before any user story code runs.  
**Allocated Skills (`plan.md` Matrix)**: `migration` (`C:\Users\Dell\.agents\skills\migration\SKILL.md`), `senior-backend` (`C:\Users\Dell\.agents\skills\senior-backend\SKILL.md`), `safe-refactor` (`C:\Users\Dell\.agents\skills\safe-refactor\SKILL.md`)

**⚠️ CRITICAL**: No user story work can begin until this phase is complete. NEVER run `prisma db push`.

- [X] T006 Update `QuizSession` (`scope String @default("lesson")`, `lessonNumber Int?` nullable for `scope = "term"`, `distributionStrategy String?`, composite index `@@index([userId, subjectSlug, scope, completedAt])`) and `AdminConfig` (`examDistributionStrategy String @default("even")`) in `prisma/schema.prisma`
- [X] T007 Generate and apply the single tracked Prisma migration via `npx prisma migrate dev --name add_term_exam_scope_and_distribution_strategy` creating `prisma/migrations/<timestamp>_add_term_exam_scope_and_distribution_strategy/migration.sql` (preserving RLS policies `quiz_session_admin_all` and `quiz_session_self_all` and keeping all pre-existing rows at `scope = "lesson"`), then run `npx prisma generate` and `npx prisma migrate status` (NEVER `prisma db push`)
- [X] T008 Consolidate pure `normalizeQuestionStem` in a client/server-safe utility (without importing server-only Gemini dependencies) shared across `features/curriculum/api/gemini-service.ts`, `features/curriculum/actions/curriculum.actions.ts` (`normalizeStemKey`), and upcoming `features/curriculum/utils/exam-distributor.ts`

**Checkpoint**: Database schema migrated, Prisma Client regenerated, and shared types/schemas ready — User Story phases can now proceed.

---

## Phase 3: User Story 1 — Take a Quarter/Semester-Wide Exam (Priority: P1) 🎯 MVP

**Goal**: Students launch a quarter-wide (`"Take Quarterly Exam"` for JHS) or semester-wide (`"Take Semester Exam"` for SHS) exam from the top of `LessonList` on `/curriculum/[slug]/exam`, while per-lesson mode dialogs offer Study Mode only and `/curriculum/[slug]/quiz/[lesson]?mode=exam` redirects to `/curriculum/[slug]/exam`. Missing lesson quiz pools generate in parallel with bounded concurrency (`3`) behind a `"Preparing your exam..."` loader, items distribute per server-snapshotted `AdminConfig` (`even` | `melc_weighted` | `random`) with cross-lesson deduplication and shortfall redistribution, correct answers/explanations/source lessons/AI hints remain strictly concealed until submission, timed exams auto-submit at deadline, and in-progress term exams resume via `ActiveQuizResumptionCard`.  
**Allocated Skills (`plan.md` Matrix)**: `test-driven-development` (`C:\Users\Dell\.agents\skills\test-driven-development\SKILL.md`), `senior-backend` (`C:\Users\Dell\.agents\skills\senior-backend\SKILL.md`), `security-and-hardening` (`C:\Users\Dell\.agents\skills\security-and-hardening\SKILL.md`), `frontend-ui-engineering` (`C:\Users\Dell\.agents\skills\frontend-ui-engineering\SKILL.md`), `design-taste-frontend` (`C:\Users\Dell\.agents\skills\design-taste-frontend\SKILL.md`), `full-output-enforcement` (`C:\Users\Dell\.agents\skills\full-output-enforcement\SKILL.md`), `speckit-implement` (`c:\Users\Dell\Desktop\highschool-tutor\.agents\skills\speckit-implement\SKILL.md`), `lean-build` (`C:\Users\Dell\.agents\skills\lean-build\SKILL.md`)

**Independent Test**: Open a 6-lesson subject, verify the per-lesson dialog offers Study Mode only, click `"Take Quarterly Exam"` / `"Take Semester Exam"` at the top, verify distributed items span all 6 lessons per the active strategy with zero answers, explanations, source lessons, or AI hints exposed in UI or network payloads, refresh mid-exam to confirm resumption, and verify unentitled users trigger `UpgradeModal`.

### Tests for User Story 1 (TDD-First — Write & Verify RED Before Implementation) ⚠️

- [X] T009 [P] [US1] Create unit tests in `tests/unit/exam-distributor.test.ts` validating `even` (exact division, remainder spreading, `targetCount < lessons.length`), `melc_weighted` (Hamilton largest remainder, 0-MELC fallback weight = `1`), `random` (uniform combined pool draw), cross-lesson stem deduplication (preserving item in smaller pool), shortfall redistribution across surplus lessons, partial-pool capping, randomized final item order, and `runWithConcurrency` bounded at `3`
- [X] T010 [P] [US1] Update unit tests in `tests/unit/exam-mode-config.test.ts` and `tests/unit/quiz-session-security.test.ts` for `createTermExamSessionAction` (enforcing `AdminConfig` count `10..100`, time limit `0..240`, and `examDistributionStrategy`; ignoring client overrides; returning `EXAM_MODE_LOCKED` when unentitled; bounded-concurrency pool generation with per-lesson AI error fallback; returning `{ requestedCount, actualCount }`), Study-only enforcement in `createQuizSessionAction` (rejecting `mode === "exam"`), pre-submit stripping of `answer`, `explanation`, `sourceLessonNumber`, and `sourceLessonTitle`, and `scope: "term"` deadline auto-finalization skipping `recordQuizAttemptAction`
- [X] T011 [P] [US1] Create integration tests (US1 section) in `tests/integration/term-exam-session.integration.test.ts` covering multi-lesson `QuizSession` creation (`scope = "term"`, `lessonNumber = null`, `distributionStrategy` snapshotted, `sourceLessonNumber` / `sourceLessonTitle` persisted), strict pre-completion concealment on `getQuizSessionAction`, and `batchTranslateAction` handling `explanation: ""` during active Exam Mode
- [X] T012 [P] [US1] Create Playwright E2E test suite (US1 scenarios) in `tests/e2e/quarterly-exam-review.spec.ts` verifying top `"Take Quarterly Exam"` / `"Take Semester Exam"` CTA on `LessonList`, Study-Mode-only per-lesson modal, `/curriculum/[slug]/quiz/1?mode=exam` redirect to `/curriculum/[slug]/exam`, `"Preparing your exam..."` loader, absence of instant feedback and AI Tutor / AI Study Prompts buttons during exam, mid-exam browser refresh resumption, and unentitled user `UpgradeModal` trigger

### Implementation for User Story 1

- [X] T013 [US1] Implement pure exam distribution engine (`computeExamQuotas`, `deduplicateLessonPools`, `distributeExamQuestions`, `runWithConcurrency`) in `features/curriculum/utils/exam-distributor.ts` reusing Fisher-Yates helpers from `features/curriculum/utils/quiz-sampler.ts` and `normalizeQuestionStem` from `T008`
- [X] T014 [US1] Update `batchTranslateAction` in `features/curriculum/actions/curriculum.actions.ts` to skip translating `explanation` when empty (`input.explanation.trim().length === 0`) so dialect translation works in active Exam Mode without sending or leaking explanations
- [X] T015 [US1] Implement `createTermExamSessionAction` (validate `createTermExamSessionInputSchema`; resolve `SUBJECT_BY_SLUG`; check `canAccessExamMode(isSubscribed, isAdmin, trialStatus.isTrialActive)` returning `"EXAM_MODE_LOCKED"`; call `ensureSubjectEnrolledAction`; snapshot `AdminConfig` `examModeQuestionCount` `10..100`, `examModeTimeLimitMinutes` `0..240`, `examDistributionStrategy`; load `getLessonsAction` + `getSubjectLessonMelcBundles`; batch query `CachedQuiz` and run `getQuizAction` with `runWithConcurrency(..., 3)` catching per-lesson errors; run `distributeExamQuestions`; persist `QuizSession` with `scope: "term"`, `lessonNumber: null`, `lessonTitle: isSHS ? "Semester Exam" : "Quarterly Exam"`, `mode: "exam"`, `distributionStrategy`) and restrict `createQuizSessionAction` to `mode: "study"` (`scope: "lesson"`) in `features/curriculum/actions/quiz-session.actions.ts`
- [X] T016 [US1] Update `getQuizSessionAction` (strip `answer = ""`, `explanation = ""`, and omit `sourceLessonNumber` / `sourceLessonTitle` when `session.mode === "exam" && !completedAt`; call `recordQuizAttemptAction` only when `session.scope === "lesson"` on deadline auto-finalization; return `scope`, `lessonNumber: number | null`, `distributionStrategy`) and `getActiveQuizSessionAction` (include `scope` and nullable `lessonNumber` in `activeSession`) in `features/curriculum/actions/quiz-session.actions.ts`
- [X] T017 [P] [US1] Create Next.js 16 route `app/(dashboard)/curriculum/[slug]/exam/page.tsx` using async `params: Promise<{ slug: string }>` and `searchParams: Promise<{ session?: string; sessionId?: string }>`, validating `SUBJECT_BY_SLUG` (`notFound()`), checking `canAccessExamMode` (redirecting unentitled users to `/curriculum/${slug}?upgrade=true&exam=true`), and rendering `<CurriculumGuard><QuizRunner subject={subject} scope="term" initialSessionId={initialSessionId} /></CurriculumGuard>`
- [X] T018 [P] [US1] Update `app/(dashboard)/curriculum/[slug]/quiz/[lesson]/page.tsx` to redirect `?mode=exam` (when no `session`/`sessionId` is present) to `/curriculum/${slug}/exam`, keeping per-lesson quiz routing Study Mode only
- [X] T019 [P] [US1] Update `features/curriculum/components/ActiveQuizResumptionCard.tsx` to route `scope === "term"` sessions to `/curriculum/${data.subjectSlug}/exam?sessionId=${data.id}` (and `scope === "lesson"` to `/curriculum/${data.subjectSlug}/quiz/${data.lessonNumber}?sessionId=${data.id}&mode=study`) with `"Quarterly Exam"` / `"Semester Exam"` labeling
- [X] T020 [US1] Update `features/curriculum/components/LessonList.tsx` to render the top `"Take Quarterly Exam"` (`subject.level === "Junior High School"`) / `"Take Semester Exam"` (`subject.level === "Senior High School"`) button next to the grade/term heading (displaying `{examModeQuestionCount} Items` and `{examModeTimeLimitMinutes > 0 ? "${examModeTimeLimitMinutes} mins" : "Untimed"}`, linking to `/curriculum/${subject.slug}/exam` when entitled or opening `UpgradeModal` including `?upgrade=true&exam=true` redirects), and remove the Exam Mode card and copy from the per-lesson mode dialog so only Study Mode remains
- [X] T021 [US1] Update `features/curriculum/components/QuizRunner.tsx` to accept `scope?: "lesson" | "term"` and optional `lessonNumber?: number`, show `"Preparing your exam..."` loader when `loading && effectiveScope === "term"`, initialize term exams via `createTermExamSessionAction` and sync `?sessionId=...` via `window.history.replaceState`, notify if `actualCount < requestedCount`, render `{subject.code} • Quarterly Exam` / `Semester Exam` badge, enforce exam guardrails (hiding Study feedback, AI Tutor, and AI Study Prompts; passing `explanation: mode === "exam" ? "" : currentQ.explanation` to `batchTranslateAction`; allowing free navigation and submission with unanswered items)

**Checkpoint**: User Story 1 (MVP) is fully functional and independently verifiable.

---

## Phase 4: User Story 2 — Review Answers at the End of the Exam (Priority: P1)

**Goal**: Immediately upon exam submission (or deadline auto-finalization), students see their score and DepEd DO 015 s. 2026 transmuted grade followed by `<ExamReview />` showing every item with student choice (or `"No answer"` badge when blank), correct answer, source lesson badge, and explanation, plus a `"Wrong only"` filter powered by `useExamReviewStore`.  
**Allocated Skills (`plan.md` Matrix)**: `test-driven-development` (`C:\Users\Dell\.agents\skills\test-driven-development\SKILL.md`), `senior-backend` (`C:\Users\Dell\.agents\skills\senior-backend\SKILL.md`), `frontend-ui-engineering` (`C:\Users\Dell\.agents\skills\frontend-ui-engineering\SKILL.md`), `design-taste-frontend` (`C:\Users\Dell\.agents\skills\design-taste-frontend\SKILL.md`), `full-output-enforcement` (`C:\Users\Dell\.agents\skills\full-output-enforcement\SKILL.md`), `speckit-implement` (`c:\Users\Dell\Desktop\highschool-tutor\.agents\skills\speckit-implement\SKILL.md`)

**Independent Test**: Complete a term exam with right, wrong, and blank answers; verify score, DepEd DO 015 s. 2026 transmutation, and itemized `<ExamReview />` render within `< 2s` of submission with `"No answer"` marked incorrect, `"Wrong only"` filtering to wrong + unanswered items with original item numbers preserved, and 100% score displaying `"Perfect score! All items answered correctly."`.

### Tests for User Story 2 (TDD-First — Write & Verify RED Before Implementation) ⚠️

- [X] T022 [P] [US2] Create component and store unit tests in `tests/unit/exam-review.test.tsx` testing `useExamReviewStore` (`wrongOnly` toggle and `resetForSession` reset across session switches) and `<ExamReview />` (item breakdown counts `N Correct • M Incorrect • K Unanswered`, preserved 1-based `Item #N`, `Lesson N: Title` source badge, `"Correct"` / `"Incorrect"` / `"No answer"` badges, WCAG `>= 4.5:1` contrast markers, `"Wrong only"` filter hiding correct items, and 100% score empty-filter state with `"Show all items"`)
- [X] T023 [P] [US2] Extend `tests/unit/exam-mode-config.test.ts` and `tests/integration/term-exam-session.integration.test.ts` (US2 scenarios) asserting `submitQuizSessionAction` skips `recordQuizAttemptAction` when `session.scope === "term"`, persists `userAnswers`/`score`/`total`/`completedAt`, and returns full unstripped `questions` (`answer`, `explanation`, `sourceLessonNumber`, `sourceLessonTitle`), and that `getQuizSessionAction` returns full unstripped questions once `completedAt !== null`
- [X] T024 [P] [US2] Add Playwright E2E scenarios for US2 in `tests/e2e/quarterly-exam-review.spec.ts` covering answering + leaving an item blank, submitting, confirming DepEd DO 015 s. 2026 transmuted grade + full itemized review with `"No answer"` badge and source lesson, and toggling `"Wrong only"` filter

### Implementation for User Story 2

- [X] T025 [P] [US2] Create Zustand v5 UI store `features/curriculum/hooks/useExamReviewStore.ts` managing `activeSessionId: string | null`, `wrongOnly: boolean`, `setWrongOnly`, and `resetForSession(sessionId)` with zero `useEffect` server-state syncing
- [X] T026 [US2] Update `submitQuizSessionAction` in `features/curriculum/actions/quiz-session.actions.ts` to invoke `recordQuizAttemptAction` ONLY when `session.scope === "lesson"` (term exams stay solely in `QuizSession`) and return full unstripped `questions` (`answer`, `explanation`, `sourceLessonNumber`, `sourceLessonTitle`) immediately upon completion
- [X] T027 [US2] Create `features/curriculum/components/ExamReview.tsx` rendering the breakdown summary (`N Correct • M Incorrect • K Unanswered`), `"Wrong only"` toggle (`useExamReviewStore`), itemized cards preserving original 1-based `Item #N`, `Lesson {sourceLessonNumber}: {sourceLessonTitle}` badge, `"Correct"` / `"Incorrect"` / `"No answer"` status badge, `A–D` options (`MarkdownRenderer` + `formatMathAndUnicode` with WCAG `>= 4.5:1` contrast markers), explanation block, and 100% score empty-filter view (`"Perfect score! All items answered correctly."` + `"Show all items"`)
- [X] T028 [US2] Update `QuizRunner.tsx` completed view in `features/curriculum/components/QuizRunner.tsx` to display the DepEd DO 015 s. 2026 score & transmutation card (`"Retake Exam"` launching a fresh term attempt and `"Back to Lessons"`, omitting `"Change Options"`), mount `<ExamReview />` directly below using the immediate `submitQuizSessionAction` / `getQuizSessionAction` payload, and invalidate `["subject-exam-history", subject.slug]` and `["user-exam-history"]`

**Checkpoint**: User Stories 1 and 2 (complete P1 core exam + end-of-exam review flow) are verified and ready.

---

## Phase 5: User Story 3 — Exam History, Retakes, Past Reviews & Legacy Exam Hiding (Priority: P2)

**Goal**: Students can retake exams unlimited times with freshly randomized item sets, view Best Score and Latest Score per subject and across their Student Dashboard, reopen any completed attempt's full review from Exam History, and never see legacy per-lesson exam records (`QuizSession` where `mode = "exam", scope = "lesson"` or `QuizAttempt` where `mode = "exam"`) in any student-facing or admin-facing UI while retaining them in PostgreSQL.  
**Allocated Skills (`plan.md` Matrix)**: `test-driven-development` (`C:\Users\Dell\.agents\skills\test-driven-development\SKILL.md`), `senior-backend` (`C:\Users\Dell\.agents\skills\senior-backend\SKILL.md`), `security-and-hardening` (`C:\Users\Dell\.agents\skills\security-and-hardening\SKILL.md`), `frontend-ui-engineering` (`C:\Users\Dell\.agents\skills\frontend-ui-engineering\SKILL.md`), `design-taste-frontend` (`C:\Users\Dell\.agents\skills\design-taste-frontend\SKILL.md`), `speckit-implement` (`c:\Users\Dell\Desktop\highschool-tutor\.agents\skills\speckit-implement\SKILL.md`), `safe-refactor` (`C:\Users\Dell\.agents\skills\safe-refactor\SKILL.md`)

**Independent Test**: Take a subject's exam twice (verifying freshly drawn item sets), confirm Best & Latest scores display on `LessonList` and `StudentDashboardView`, reopen Attempt #1 via `"Review Answers"`, and confirm pre-existing legacy `(mode="exam", scope="lesson")` and `QuizAttempt (mode="exam")` records remain in PostgreSQL yet are excluded from active resumption, `getQuizSessionAction`, subject progress, weak points, targeted practice, user quiz attempts, student dashboard, landing stats, and `/api/v1/admin/{activity,metrics,students}`.

### Tests for User Story 3 (TDD-First — Write & Verify RED Before Implementation) ⚠️

- [X] T029 [P] [US3] Create unit tests in `tests/unit/exam-legacy-hiding.test.ts` verifying exclusion of legacy `QuizSession (mode="exam", scope="lesson")` and `QuizAttempt (mode="exam")` across ALL listed query sites (`getActiveQuizSessionAction`, `getQuizSessionAction`, `getSubjectExamHistoryAction`, `getUserExamHistoryAction`, `getSubjectProgressAction`, `getSubjectWeakPointsAction`, `getUserQuizAttemptsAction`, `createTargetedPracticeAction`, `getDashboardDataAction`, `getLandingStatsAction`, `GET /api/v1/admin/activity`, `GET /api/v1/admin/metrics`, `GET /api/v1/admin/students`) while verifying completed `scope="term"` `QuizSession` records ARE included in exam history, landing stats, and admin activity/metrics/students
- [X] T030 [P] [US3] Update existing unit & integration tests (`tests/unit/dashboard.test.ts` to use `mode: "study"` fixtures and assert `mode: { not: "exam" }` on `prisma.quizAttempt.findMany`; `tests/unit/quizPersistence.test.ts` to assert `NOT: { mode: "exam", scope: "lesson" }` in `getActiveQuizSessionAction` and test `scope: "term"` resumption; `tests/integration/public-config-sync.integration.test.ts` to mock `prisma.quizSession.count` and verify `examDistributionStrategy` in `/api/v1/config`)
- [X] T031 [P] [US3] Extend `tests/integration/term-exam-session.integration.test.ts` (US3 scenarios) testing `getSubjectExamHistoryAction` (Best Score tie-breaking by `transmutedGrade`, raw ratio, and `completedAt`; Latest Score), `getUserExamHistoryAction`, unlimited fresh-draw retakes, reopening completed attempt reviews, and legacy-exam isolation across student & admin endpoints
- [X] T032 [P] [US3] Add Playwright E2E scenarios for US3 in `tests/e2e/quarterly-exam-review.spec.ts` verifying Best & Latest scores in `ExamHistoryCard`, retaking an exam for a fresh attempt, reopening a past attempt's full `<ExamReview />` via `"Review Answers"`, and confirming zero legacy per-lesson exam records appear

### Implementation for User Story 3

- [X] T033 [US3] Implement `getSubjectExamHistoryAction` (query `where: { userId, subjectSlug, scope: "term", mode: "exam", completedAt: { not: null } }`, compute `calculateDepEdTransmutation` & `getDepEdTransmutationRemarks`, select `latestAttempt` and `bestAttempt` via max `transmutedGrade` -> raw ratio `score / total` -> most recent `completedAt`) and `getUserExamHistoryAction` in `features/curriculum/actions/quiz-session.actions.ts`, and enforce legacy hiding (`NOT: { mode: "exam", scope: "lesson" }` in `getActiveQuizSessionAction`; reject `session.mode === "exam" && session.scope === "lesson"` with `"Quiz session not found or no longer available"` in `getQuizSessionAction`)
- [X] T034 [P] [US3] Add `mode: { not: "exam" }` to `prisma.quizAttempt.findMany` in `getSubjectProgressAction`, `getSubjectWeakPointsAction`, and `getUserQuizAttemptsAction`, and add `NOT: { mode: "exam", scope: "lesson" }` to `prisma.quizSession.findMany` in `createTargetedPracticeAction` inside `features/curriculum/actions/curriculum.actions.ts`
- [X] T035 [P] [US3] Add `mode: { not: "exam" }` to `prisma.quizAttempt.findMany` in `getDashboardDataAction` inside `features/dashboard/actions/dashboard.actions.ts`
- [X] T036 [P] [US3] Update `getLandingStatsAction` in `features/landing/actions/get-landing-stats.action.ts` to count `prisma.quizAttempt.count({ where: { mode: { not: "exam" } } })` + `prisma.quizSession.count({ where: { scope: "term", mode: "exam", completedAt: { not: null } } })`
- [X] T037 [P] [US3] Update admin endpoints for legacy-exam hiding + completed term exam inclusion: `app/api/v1/admin/activity/route.ts` (`quizAttempt.findMany` `mode: { not: "exam" }` merged with completed `quizSession` `scope: "term", mode: "exam", completedAt: { not: null }`, plus clean offline fallback sample), `app/api/v1/admin/metrics/route.ts` (`totalQuizAttempts` = non-exam `quizAttempt` + completed term `quizSession`), and `app/api/v1/admin/students/route.ts` (per-student `quizAttemptsCount` summing non-exam `quizAttempt` + completed term `quizSession`)
- [X] T038 [P] [US3] Create TanStack Query v5 hooks `useSubjectExamHistoryQuery` (`["subject-exam-history", subjectSlug]`) and `useUserExamHistoryQuery` (`["user-exam-history"]`) in `features/curriculum/hooks/useExamHistory.ts`
- [X] T039 [US3] Create `features/curriculum/components/ExamHistoryCard.tsx` showing Best Score & Latest Score badges (raw score + DepEd DO 015 s. 2026 transmuted grade + remarks) and completed attempts with `"Review Answers"` (`/curriculum/${slug}/exam?sessionId=${attempt.sessionId}`) and `"Retake Exam"` (`/curriculum/${slug}/exam`), and integrate it into `features/curriculum/components/LessonList.tsx`
- [X] T040 [US3] Update `features/dashboard/components/StudentDashboardView.tsx` to use `useUserExamHistoryQuery` and render a Term Exam History card with `"Review Answers"` links while keeping Practice Test Transmutations Study-only

**Checkpoint**: User Story 3 (Exam History, Retakes, Past Reviews & Complete Legacy Hiding) is independently functional and verifiable.

---

## Phase 6: User Story 4 — Admin Configures Distribution Strategy (Priority: P2)

**Goal**: Super Administrators configure `examDistributionStrategy` (`"even"` default, `"melc_weighted"`, `"random"`) in `/admin/settings` and `/admin/quiz-config`; Standard Administrators view it read-only in `/admin/quiz-config` (with `"Super Admin Only"` badge) and receive `403 Forbidden` if attempting to `PATCH` `examDistributionStrategy`, while still able to save non-strategy quiz settings.  
**Allocated Skills (`plan.md` Matrix)**: `test-driven-development` (`C:\Users\Dell\.agents\skills\test-driven-development\SKILL.md`), `senior-backend` (`C:\Users\Dell\.agents\skills\senior-backend\SKILL.md`), `security-and-hardening` (`C:\Users\Dell\.agents\skills\security-and-hardening\SKILL.md`), `frontend-ui-engineering` (`C:\Users\Dell\.agents\skills\frontend-ui-engineering\SKILL.md`), `design-taste-frontend` (`C:\Users\Dell\.agents\skills\design-taste-frontend\SKILL.md`), `speckit-implement` (`c:\Users\Dell\Desktop\highschool-tutor\.agents\skills\speckit-implement\SKILL.md`)

**Independent Test**: Sign in as `SUPER_ADMIN`, change strategy to `"melc_weighted"` (`200 OK`), start a new student exam and verify MELC-weighted allocation (while in-progress sessions keep their original snapshot); sign in as Standard `ADMIN`, verify read-only control on `/admin/quiz-config`, confirm `PATCH /api/v1/admin/quiz-config/settings` with `examDistributionStrategy` returns `403 Forbidden`, and confirm saving `examModeQuestionCount` without `examDistributionStrategy` returns `200 OK`.

### Tests for User Story 4 (TDD-First — Write & Verify RED Before Implementation) ⚠️

- [X] T041 [P] [US4] Extend unit & integration tests in `tests/unit/exam-mode-config.test.ts` and `tests/integration/quiz-config-settings.integration.test.ts` validating `GET`/`PATCH /api/v1/admin/settings` (`requireSuperAdmin()`, persisting `examDistributionStrategy`), `GET /api/v1/admin/quiz-config/settings` (returning `examDistributionStrategy` to `ADMIN` & `SUPER_ADMIN`), and `PATCH /api/v1/admin/quiz-config/settings` (`403 Forbidden` when Standard `ADMIN` supplies `examDistributionStrategy`, `200 OK` when Standard `ADMIN` omits `examDistributionStrategy`, `200 OK` when `SUPER_ADMIN` saves `examDistributionStrategy`)
- [X] T042 [P] [US4] Add Playwright E2E scenarios for US4 in `tests/e2e/quarterly-exam-review.spec.ts` verifying `SUPER_ADMIN` updating strategy in `/admin/settings` or `/admin/quiz-config` applies to newly started exams (while in-progress sessions keep their snapshotted strategy) and Standard `ADMIN` sees read-only strategy controls

### Implementation for User Story 4

- [X] T043 [P] [US4] Update `app/api/v1/admin/settings/route.ts` (`DEFAULT_CONFIG` and `GET`/`PATCH` under `requireSuperAdmin()`) to default and persist `examDistributionStrategy: "even"`
- [X] T044 [P] [US4] Update `app/api/v1/admin/quiz-config/settings/route.ts` (`QUIZ_SETTINGS_DEFAULTS`, `GET` returning `examDistributionStrategy` under `requireAdmin()`, and `PATCH` checking `if (parsed.data.examDistributionStrategy !== undefined && !isSuperAdminRole(auth.user.role))` -> `403 Forbidden`)
- [X] T045 [P] [US4] Update `AdminSettingsData` and `AdminQuizGlobalSettings` interfaces to include `examDistributionStrategy: ExamDistributionStrategy` in `features/admin/hooks/useAdminPortal.ts`
- [X] T046 [US4] Update `features/admin/components/settings/AdminSettingsPage.tsx` to add the Exam Distribution Strategy selector (`Even (Default)`, `MELC-Weighted`, `Random`) inside `"Exam Mode Configuration (Admin-Locked)"`
- [X] T047 [US4] Update `features/admin/components/quiz-config/AdminQuizConfigPage.tsx` to display the Exam Distribution Strategy control inside `"Global Quiz & Exam Mode Configuration"` — editable for `isSuperAdmin === true`, disabled/read-only with a `"Super Admin Only"` badge for `isSuperAdmin === false`, and omitted from Standard Admin `PATCH` payloads

**Checkpoint**: All 4 user stories are complete and independently verifiable.

---

## Phase 7: Polish, 3-Tier Verification & Documentation Closure

**Purpose**: Verify full constitution & FDA compliance, execute all 3 test tiers plus static/build gates, update documentation, and record completion in `docs/tasks/` and `docs/backlog.md`.  
**Allocated Skills (`plan.md` Matrix)**: `verify-and-stop` (`C:\Users\Dell\.agents\skills\verify-and-stop\SKILL.md`), `code-review-and-quality` (`C:\Users\Dell\.agents\skills\code-review-and-quality\SKILL.md`), `systematic-debugging` (`C:\Users\Dell\.agents\skills\systematic-debugging\SKILL.md`), `atomic-commit` (`C:\Users\Dell\.gemini\config\skills\atomic-commit\SKILL.md`), `pr-creator` (`C:\Users\Dell\.gemini\config\skills\pr-creator\SKILL.md`), `task-implementation` (`C:\Users\Dell\.gemini\config\skills\task-implementation\SKILL.md`)

- [X] T048 Audit changed files against `specs/014-quarterly-exam-review/{spec.md,plan.md,research.md,data-model.md,contracts/*}` and `.specify/memory/constitution.md` (confirm `npx prisma migrate status` clean, zero `.env*` reads/writes, zero raw `fetch` bypassing TanStack Query, zero `useEffect` syncing TanStack Query to Zustand, zero leftover per-lesson Exam Mode triggers, WCAG `>= 4.5:1` contrast in light & dark mode)
- [X] T049 Run TypeScript type check and ESLint (`npx tsc --noEmit` and `npm run lint`) and resolve any errors or warnings to zero
- [X] T050 Run Tier 1 unit test suite (`npm run test:unit`) and Tier 2 integration test suite (`npm run test:integration`), confirming 100% pass with zero skipped or relaxed assertions
- [X] T051 Run Next.js production build (`npm run build`) and Tier 3 Playwright Chromium E2E test suite (`npm run test:e2e`), confirming 100% pass with zero skipped or relaxed assertions
- [X] T052 Update `docs/database-schema/prisma-schema-reference.md` and `docs/api-reference/api-endpoints.md` for `QuizSession.scope` / `AdminConfig.examDistributionStrategy` / `/curriculum/[slug]/exam` / exam history actions, check off verified items in `docs/tasks/TASK-043-quarterly-exam-review.md`, and append the completed Task 043 summary and exact verification outputs to `docs/backlog.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — start immediately.
- **Phase 2 (Foundational)**: Depends on Phase 1 schema/type alignment (`T002`–`T005`) — **BLOCKS** all user story phases (`US1`–`US4`).
- **Phase 3 (US1 — P1 🎯 MVP)**: Depends on Phase 2 (`T006`–`T008`).
- **Phase 4 (US2 — P1)**: Depends on Phase 2 and integrates with US1's `QuizRunner` and `quiz-session.actions.ts` (`T015`, `T016`, `T021`).
- **Phase 5 (US3 — P2)**: Depends on Phase 2; server-side legacy hiding (`T033`–`T037`) and `ExamHistoryCard` (`T038`–`T040`) can proceed immediately after Phase 2/3, with `Review Answers` linking to `/curriculum/[slug]/exam?sessionId=...` (US1+US2).
- **Phase 6 (US4 — P2)**: Depends on Phase 1 (`T004`, `T005`) and Phase 2 (`T006`, `T007`); runs independently of US2/US3.
- **Phase 7 (Polish & Verification)**: Depends on all desired user stories (`US1`–`US4`) completing.

### Within Each User Story

1. Write failing tests FIRST (TDD RED) and observe expected failures.
2. Implement pure utilities / Server Actions / API routes (TDD GREEN).
3. Implement UI hooks, Zustand/TanStack Query wiring, and components.
4. Refactor cleanly while keeping tests green before advancing.

---

## Parallel Opportunities

- **Phase 1**: `T001`, `T002`, `T003`, `T004`, `T005` operate on separate files and run in parallel (run `T001` tests first to observe RED).
- **Phase 3 (US1)**:
  - All 4 test tasks (`T009`, `T010`, `T011`, `T012`) run in parallel.
  - Route & resumption UI (`T017`, `T018`, `T019`) run in parallel once `T015`–`T016` interfaces are settled.
- **Phase 4 (US2)**:
  - All 3 test tasks (`T022`, `T023`, `T024`) run in parallel.
  - `T025` (`useExamReviewStore.ts`) runs in parallel with `T026` (`submitQuizSessionAction`).
- **Phase 5 (US3)**:
  - All 4 test tasks (`T029`, `T030`, `T031`, `T032`) run in parallel.
  - Legacy-hiding query updates across separate files (`T034`, `T035`, `T036`, `T037`) and `T038` (`useExamHistory.ts`) run in parallel.
- **Phase 6 (US4)**:
  - Both test tasks (`T041`, `T042`) run in parallel.
  - `T043`, `T044`, and `T045` run in parallel across distinct API/hook files.

### Parallel Example: User Story 3 Legacy-Hiding & History Batch

```text
# Launch all US3 TDD tests together (RED):
- T029: tests/unit/exam-legacy-hiding.test.ts
- T030: tests/unit/dashboard.test.ts, quizPersistence.test.ts, public-config-sync.integration.test.ts
- T031: tests/integration/term-exam-session.integration.test.ts (US3)
- T032: tests/e2e/quarterly-exam-review.spec.ts (US3)

# Launch independent query-site filters & hook in parallel (GREEN):
- T034: features/curriculum/actions/curriculum.actions.ts
- T035: features/dashboard/actions/dashboard.actions.ts
- T036: features/landing/actions/get-landing-stats.action.ts
- T037: app/api/v1/admin/{activity,metrics,students}/route.ts
- T038: features/curriculum/hooks/useExamHistory.ts
```

---

## Implementation Strategy

### Suggested MVP Scope

- **Minimum Viable Product (Core MVP)**: **Phase 1 + Phase 2 + Phase 3 (User Story 1 — `T001`–`T021`)**, or **P1 Complete Core Loop (US1 + US2 — `T001`–`T028`)** so Philippine students can take a quarter/semester-wide exam AND review every answer and explanation immediately at submission.
- **Incremental Delivery**:
  1. Complete **Setup + Foundational (`T001`–`T008`)** — types, Zod schemas, single tracked Prisma migration.
  2. Deliver **US1 (`T009`–`T021`)** — `/curriculum/[slug]/exam`, top subject CTA, Study-only per-lesson dialog, bounded-concurrency pool generation, distribution engine, pre-submit answer concealment, auto-submit & resumption (MVP!).
  3. Deliver **US2 (`T022`–`T028`)** — DepEd DO 015 transmutation + `<ExamReview />` + `"Wrong only"` filter.
  4. Deliver **US3 (`T029`–`T040`)** — Exam History, unlimited retakes, Best/Latest scores, past review reopening, and complete legacy per-lesson exam hiding across all 12 query sites.
  5. Deliver **US4 (`T041`–`T047`)** — Super Admin distribution strategy controls & Standard Admin read-only enforcement.
  6. Execute **Phase 7 (`T048`–`T052`)** — 3-tier tests (`test:unit`, `test:integration`, `test:e2e`), static/build gates (`tsc`, `lint`, `build`), and documentation/`docs/backlog.md` closure.
