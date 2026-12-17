# Research & Technical Decisions: Quarter/Semester-Wide Exam with End-of-Exam Answer Review

**Feature**: `014-quarterly-exam-review`  
**Date**: 2026-12-16  
**Spec**: [spec.md](./spec.md)

---

## 1. Schema Reuse & Legacy Record Isolation

### Decision
Reuse the existing `QuizSession` (`quiz_sessions`) table rather than creating a separate `ExamSession` table:
- Add `scope String @default("lesson")` (`"lesson" | "term"`).
- Make `lessonNumber Int?` nullable (`null` when `scope = "term"`).
- Add `distributionStrategy String?` (`"even" | "melc_weighted" | "random" | null`) to snapshot the admin distribution strategy at exam start (satisfying FR-004).
- Tag each question item stored inside `QuizSession.questions` JSON with `sourceLessonNumber?: number` and `sourceLessonTitle?: string`.
- Add `examDistributionStrategy String @default("even")` to `AdminConfig` (`admin_config`).
- Add composite index `@@index([userId, subjectSlug, scope, completedAt])` on `QuizSession`.
- Apply all schema changes in **one tracked Prisma migration** under `prisma/migrations/` (never `prisma db push`).

### Rationale
- `QuizSession` already supports server-locked `questionCount`, `timeLimitMinutes`, `expiresAt`, `activeQuestionIndex`, `userAnswers`, `score`, `total`, `completedAt`, and PostgreSQL Row Level Security policies (`quiz_session_admin_all` and `quiz_session_self_all` from `20260915120000_add_tutoring_persona_and_quiz_sessions`).
- Making `lessonNumber` nullable and adding `scope` with default `"lesson"` preserves 100% of existing rows as `(mode = "exam" | "study", scope = "lesson")` with zero destructive backfill.
- Term exams write their final score, answers, and completion timestamp directly to `QuizSession` (`scope = "term"`, `mode = "exam"`) and do **not** insert into `QuizAttempt` (`quiz_attempts`), because `QuizAttempt.lessonNumber` is a non-nullable per-lesson `Int` powering per-lesson mastery badges (`getSubjectProgressAction`, `getSubjectWeakPointsAction`).

### Alternatives Considered
- **Creating a standalone `TermExamSession` table**: Rejected — duplicates timer enforcement, progress auto-save, RLS policies, and resumption logic already hardened on `QuizSession`.
- **Making `QuizAttempt.lessonNumber` nullable and storing term exams in `QuizAttempt`**: Rejected — breaks `QuizAttempt`'s per-lesson indexing contract and mixes whole-term exams with per-lesson mastery percentages.

---

## 2. Complete Inventory of Legacy Per-Lesson Exam Queries (FR-014)

### Decision
Retain all legacy per-lesson exam records (`QuizSession` with `mode = "exam", scope = "lesson"`, and `QuizAttempt` with `mode = "exam"`) untouched in PostgreSQL, while excluding them from **every** student-facing and admin-facing query:

| File | Function / Endpoint | Filter / Change Required |
|---|---|---|
| `features/curriculum/actions/quiz-session.actions.ts` | `getActiveQuizSessionAction` | Add `NOT: { mode: "exam", scope: "lesson" }` so legacy in-progress lesson exams never appear in `ActiveQuizResumptionCard`. |
| `features/curriculum/actions/quiz-session.actions.ts` | `getQuizSessionAction` | If `session.mode === "exam" && session.scope === "lesson"`, return `{ success: false, error: "Quiz session not found or no longer available" }`. |
| `features/curriculum/actions/quiz-session.actions.ts` | `getSubjectExamHistoryAction`, `getUserExamHistoryAction` | Query strictly `where: { userId, scope: "term", mode: "exam", completedAt: { not: null } }`. |
| `features/curriculum/actions/curriculum.actions.ts` | `getSubjectProgressAction` | Filter `quizAttempt.findMany` with `mode: { not: "exam" }`. |
| `features/curriculum/actions/curriculum.actions.ts` | `getSubjectWeakPointsAction` | Filter `quizAttempt.findMany` with `mode: { not: "exam" }`. |
| `features/curriculum/actions/curriculum.actions.ts` | `getUserQuizAttemptsAction` | Filter `quizAttempt.findMany` with `mode: { not: "exam" }`. |
| `features/curriculum/actions/curriculum.actions.ts` | `createTargetedPracticeAction` | Filter `quizSession.findMany` with `NOT: { mode: "exam", scope: "lesson" }`. |
| `features/dashboard/actions/dashboard.actions.ts` | `getDashboardDataAction` | Filter `quizAttempt.findMany` with `mode: { not: "exam" }`. |
| `app/api/v1/admin/activity/route.ts` | `GET` | Filter `quizAttempt.findMany` with `mode: { not: "exam" }` and merge with completed `quizSession` (`scope: "term", mode: "exam", completedAt: { not: null }`); update offline fallback sample to avoid legacy lesson-exam records. |
| `app/api/v1/admin/metrics/route.ts` | `GET` | Sum `quizAttempt.count({ where: { mode: { not: "exam" } } })` + `quizSession.count({ where: { scope: "term", mode: "exam", completedAt: { not: null } } })`. |
| `app/api/v1/admin/students/route.ts` | `GET` | Count `quizAttempts: { where: { mode: { not: "exam" } } }` + `quizSessions: { where: { scope: "term", mode: "exam", completedAt: { not: null } } }`. |
| `features/landing/actions/get-landing-stats.action.ts` | `getLandingStatsAction` | Count `quizAttempt.count({ where: { mode: { not: "exam" } } })` + `quizSession.count({ where: { scope: "term", mode: "exam", completedAt: { not: null } } })`. |

### Rationale
Auditing both `QuizSession` and `QuizAttempt` ensures zero leakage of pre-migration per-lesson exam records into lesson progress cards, diagnostic weak points, dashboard transmutations, or admin executive dashboards. Existing unit tests (`tests/unit/dashboard.test.ts`, `tests/unit/exam-mode-config.test.ts`) that mocked `mode: "exam"` on per-lesson records will be updated alongside new legacy-hiding assertions.

### Alternatives Considered
- **Deleting or soft-deleting legacy rows in migration**: Explicitly rejected by spec clarification and locked decision #4 ("retained in storage").

---

## 3. Distribution Algorithm & Parallel Question Generation

### Decision
Implement a pure, deterministic distribution module `features/curriculum/utils/exam-distributor.ts` paired with bounded-concurrency pool preparation in `createTermExamSessionAction`:

1. **Pre-generation & Pool Preparation**:
   - Load all subject lessons via `getLessonsAction(subjectSlug)` and official DepEd MELCs bundles via `getSubjectLessonMelcBundles(subjectSlug, lessons.length)`.
   - Determine per-lesson target fetch counts before drawing:
     - For `even` / `melc_weighted`: compute exact quotas using `computeExamQuotas(lessons, targetCount, strategy)`.
     - For `random`: set per-lesson minimum baseline pool to `Math.max(5, Math.ceil(targetCount / lessons.length))` so uncached lessons are populated and every lesson contributes to the combined random pool.
   - Fetch all existing `CachedQuiz` rows for `(subjectSlug, lessonNumber IN lessonNumbers)` in a single Prisma query.
   - Identify lessons whose cached pool is missing, unaligned (not `isAdminCurated` and `melcVersion !== CURRENT_MELC_VERSION`), or smaller than their required quota/baseline.
   - Invoke `getQuizAction(subjectSlug, lessonNumber, false, minRequired)` across missing/short lessons using a bounded-concurrency worker pool (`CONCURRENCY = 3`) via `runWithConcurrency`. Each task catches per-lesson AI errors and falls back to any existing aligned/curated questions so a single lesson failure never blocks exam creation.
2. **Cross-Lesson Deduplication**:
   - Normalize question stems using `normalizeQuestionStem` (`features/curriculum/api/gemini-service.ts` / shared helper) so duplicate questions across lessons cannot appear twice in one attempt.
   - When duplicates occur, preserve the question in the lesson with the smaller available pool (maximizing coverage) and remove duplicates from larger pools.
3. **Quota Allocation Strategies**:
   - **`even`** (default):
     - If `targetCount >= lessons.length`: base `Math.floor(targetCount / lessons.length)` per lesson; remainder `targetCount % lessons.length` distributed +1 across a Fisher-Yates shuffled subset of lessons.
     - If `targetCount < lessons.length`: shuffle lessons and pick `targetCount` lessons with quota `1` each (per spec Edge Case).
   - **`melc_weighted`**:
     - Lesson weight = `Math.max(1, melcCount)` (per spec Edge Case: lessons with 0 mapped MELCs weight as `1`).
     - Apportion via Hamilton / Largest Remainder method (`floor((w_i / W) * targetCount)`, then distribute remaining slots +1 to highest fractional remainders with randomized tie-breaking).
   - **`random`**:
     - Combine all deduplicated tagged items into a single pool, Fisher-Yates shuffle, and slice `min(targetCount, pool.length)`.
4. **Shortfall Redistribution & Final Shuffle**:
   - For `even` and `melc_weighted`: draw `min(quota[i], available[i])` shuffled items from each lesson; compute `deficit = targetCount - drawn.length`.
   - Redistribute `deficit` round-robin (or prioritizing lessons with fewest drawn items) across lessons that still have unused unique items until `deficit === 0` or all pools are exhausted.
   - Tag every selected item with `{ sourceLessonNumber, sourceLessonTitle }` and apply a final Fisher-Yates shuffle over the entire exam array (FR-006).
   - If `selected.length < targetCount` after generation + redistribution, still create the session with `selected.length` items and return `{ actualCount, requestedCount }` so the UI notifies the student (spec Edge Case).

### Rationale
- Bounded concurrency (`3`) respects Gemini rate limits while cutting 8-lesson cold-start generation latency by ~3x compared to sequential awaits.
- Separating `exam-distributor.ts` as pure functions enables exhaustive unit testing without mocking Prisma or Gemini.
- `runSingleFlight` inside `getQuizAction` already coalesces concurrent requests for the same `(subjectSlug, lessonNumber)` if multiple students start exams simultaneously.

### Alternatives Considered
- **Unbounded `Promise.all` across all lessons**: Rejected — risks 429 burst errors on Gemini API for 12-lesson subjects.
- **Sequential `for..of` generation**: Rejected — up to 8×15s = 120s cold start, risking request timeout.
- **Generating a separate term-level cached exam bank**: Rejected — `CachedQuiz` is per-lesson and admin-curatable at `/admin/quiz-config`; generating per-lesson keeps admin edits and Study Mode pools unified.

---

## 4. Next.js 16 Routing, QuizRunner Reuse & ExamReview Architecture

### Decision
- Add route `app/(dashboard)/curriculum/[slug]/exam/page.tsx` using Next.js 16 async `params: Promise<{ slug: string }>` and `searchParams: Promise<{ session?: string; sessionId?: string }>` (verified in `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/page.md`).
- Server-side page checks `SUBJECT_BY_SLUG`, user session, `AdminConfig.trialDurationDays`, and `canAccessExamMode(isSubscribed, isAdmin, trialStatus.isTrialActive)` — redirecting unentitled users to `/curriculum/${slug}?upgrade=true&exam=true` (matching `redirecting.md` pattern).
- Update `app/(dashboard)/curriculum/[slug]/quiz/[lesson]/page.tsx`: if `searchParams.mode === "exam"`, redirect to `/curriculum/${slug}/exam` so no per-lesson exam URL entry point remains usable.
- Restrict `createQuizSessionAction` to `mode: "study"` (`scope: "lesson"`). Add `createTermExamSessionAction(subjectSlug)` for `scope: "term"`, `mode: "exam"`.
- Reuse `QuizRunner` (`features/curriculum/components/QuizRunner.tsx`) by adding optional `scope?: "lesson" | "term"` (making `lessonNumber` optional when `scope === "term"`):
  - Shows `"Preparing your exam..."` loader for `scope === "term"`.
  - Syncs newly created `sessionId` into the browser URL via `window.history.replaceState` (`?sessionId=...`) so mid-exam refreshes resume the exact server session seamlessly.
  - Fixes `batchTranslateAction` schema (`batchTranslateQuizInputSchema.explanation` changed from `.min(1)` to `.default("")`) and skips translating empty explanations during an active exam so dialect translation works without leaking or failing Zod validation.
  - On submission or when opening a completed term exam (`?sessionId=...`), renders the score/transmutation header card followed by `<ExamReview />` (`features/curriculum/components/ExamReview.tsx`).
- `<ExamReview />`:
  - Uses a lightweight Zustand UI store (`features/curriculum/hooks/useExamReviewStore.ts`) for the `"Wrong only"` filter toggle (reset cleanly on session change), adhering strictly to Constitution Principle II & GEMINI.md §8.2.
  - Renders full itemized list with original question index, source lesson badge (`Lesson N: Title`), status (`Correct`, `Incorrect`, `No answer`), chosen option, correct option (WCAG `>= 4.5:1` contrast classes matching existing admin quiz contrast rules), and explanation (`MarkdownRenderer` + `formatMathAndUnicode`).

### Rationale
Reusing `QuizRunner` preserves the battle-tested skew-compensated countdown timer, 300ms debounced auto-save (`saveQuizProgressAction`), dialect translation controls, and DepEd DO 015 s. 2026 transmutation card while keeping `/curriculum/[slug]/exam` cleanly separated from per-lesson Study Mode.

### Alternatives Considered
- **Building a completely separate `ExamRunner` component**: Rejected by locked decision #2 and code quality anti-duplication guidelines.

---

## 5. Admin Distribution Strategy Configuration & RBAC Isolation

### Decision
- Add `examDistributionStrategy: z.enum(["even", "melc_weighted", "random"]).optional()` to `AdminConfigUpdateSchema` and `QuizGlobalSettingsSchema` in `features/admin/schemas/adminSchemas.ts`.
- Expose `examDistributionStrategy` (default `"even"`) in:
  - `GET / PATCH /api/v1/admin/settings` (`requireSuperAdmin()` — editable by `SUPER_ADMIN`).
  - `GET /api/v1/admin/quiz-config/settings` (`requireAdmin()` — visible to both `ADMIN` and `SUPER_ADMIN`).
  - `PATCH /api/v1/admin/quiz-config/settings` (`requireAdmin()` — rejects with `403 Forbidden` if `examDistributionStrategy !== undefined && !isSuperAdminRole(auth.user.role)`).
  - `GET /api/v1/config` & `getPublicPlatformConfig()` (`PublicConfig` includes `examDistributionStrategy`).
- In `AdminSettingsPage.tsx`: add Exam Distribution Strategy selector inside "Exam Mode Configuration (Admin-Locked)".
- In `AdminQuizConfigPage.tsx`: render Exam Distribution Strategy selector alongside Item Count and Time Limit — editable when `isSuperAdmin === true`, and read-only/disabled with a `"Super Admin Only"` badge when `isSuperAdmin === false` (omitting `examDistributionStrategy` from Standard Admin's `PATCH` payload so Standard Admins can still update item count/time limit without triggering `403`).

### Rationale
Satisfies US4 ("A Super Administrator selects the exam item distribution strategy... Standard Administrators can view but not change it") and preserves existing `ADMIN` permissions on `/admin/quiz-config` verified in `tests/integration/quiz-config-settings.integration.test.ts`.
