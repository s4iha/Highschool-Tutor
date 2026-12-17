# Task 043 - Quarter/Semester-Wide Exam with End-of-Exam Answer Review

**Skills to be used**: `speckit-tasks`, `speckit-analyze`, `speckit-implement`, `task-implementation`, `migration`, `senior-backend`, `test-driven-development`, `security-and-hardening`, `frontend-ui-engineering`, `design-taste-frontend`, `color-theory`, `dark-mode-generation`, `full-output-enforcement`, `safe-refactor`, `lean-build`, `verify-and-stop`, `code-review-and-quality`, `systematic-debugging`, `atomic-commit`, `pr-creator`

## Description

Implement feature `014-quarterly-exam-review` per `specs/014-quarterly-exam-review/{spec.md,plan.md,research.md,data-model.md,contracts/*,tasks.md}`:

1. **Per-Lesson Exam Removal & Subject Term Exam Entry Point (FR-001, FR-002, FR-015)**:
   - Remove Exam Mode from the per-lesson quiz mode dialog in `LessonList.tsx` (leaving Study Mode only) and redirect `/curriculum/[slug]/quiz/[lesson]?mode=exam` to `/curriculum/[slug]/exam`.
   - Add a prominent `"Take Quarterly Exam"` (JHS) / `"Take Semester Exam"` (SHS) button at the top of `LessonList.tsx` alongside the grade/term heading, preserving existing `canAccessExamMode` subscription/trial entitlement guardrails.
2. **Single Tracked Prisma Migration & Term Exam Persistence (FR-003, FR-004, FR-016)**:
   - Extend `QuizSession` (`scope = "lesson" | "term"`, nullable `lessonNumber`, `distributionStrategy`, composite index `[userId, subjectSlug, scope, completedAt]`) and `AdminConfig` (`examDistributionStrategy`, default `"even"`) via one tracked Prisma migration (`npx prisma migrate dev --name add_term_exam_scope_and_distribution_strategy`; never `prisma db push`).
   - Implement `exam-distributor.ts` (`even`, `melc_weighted` using DepEd MELCs counts, `random`, cross-lesson stem deduplication, shortfall redistribution, and bounded concurrency `3` generation via `getQuizAction`) and `createTermExamSessionAction`.
   - Reuse `QuizRunner.tsx` (`scope="term"`, `"Preparing your exam..."` loader, `?sessionId=...` URL sync, active-exam concealment of answers/explanations/source lessons/AI Tutor/AI Study Prompts, skew-compensated countdown auto-submission, and `ActiveQuizResumptionCard` resumption).
3. **End-of-Exam Itemized Answer Review (FR-007, FR-009, FR-010)**:
   - Return full unstripped questions (`answer`, `explanation`, `sourceLessonNumber`, `sourceLessonTitle`) on `submitQuizSessionAction` and completed `getQuizSessionAction`.
   - Build `ExamReview.tsx` + `useExamReviewStore.ts` (Zustand `"Wrong only"` filter) displaying DepEd DO 015 s. 2026 transmuted grade, item breakdown, `"No answer"` badges for blanks, source lesson tags, WCAG `>= 4.5:1` contrast markers, and explanations.
4. **Exam History, Retakes & Legacy Per-Lesson Exam Hiding (FR-011, FR-012, FR-014)**:
   - Add `getSubjectExamHistoryAction`, `getUserExamHistoryAction`, `useExamHistory.ts`, and `ExamHistoryCard.tsx` showing Best Score & Latest Score with `"Review Answers"` and `"Retake Exam"` actions (also surfaced on `StudentDashboardView.tsx`).
   - Retain legacy per-lesson exam records (`QuizSession` `mode="exam", scope="lesson"` and `QuizAttempt` `mode="exam"`) in PostgreSQL while excluding them from all student-facing and admin-facing queries (`quiz-session.actions.ts`, `curriculum.actions.ts`, `dashboard.actions.ts`, `get-landing-stats.action.ts`, and `/api/v1/admin/{activity,metrics,students}`).
5. **Super Admin Distribution Strategy Configuration (FR-005)**:
   - Expose `examDistributionStrategy` in `/api/v1/config`, `/api/v1/admin/settings` (`SUPER_ADMIN` only), and `/api/v1/admin/quiz-config/settings` (read-only `GET` for `ADMIN`, `403` on `ADMIN` `PATCH` of `examDistributionStrategy`, editable for `SUPER_ADMIN`), plus UI selectors in `AdminSettingsPage.tsx` and `AdminQuizConfigPage.tsx`.

## Verification Checklist

- [x] Single tracked Prisma migration applied cleanly (`npx prisma migrate dev --name add_term_exam_scope_and_distribution_strategy`, `npx prisma generate`, `npx prisma migrate status` with zero drift; never `prisma db push`)
- [x] Per-lesson dialog offers Study Mode only; top `"Take Quarterly Exam"` / `"Take Semester Exam"` CTA and `/curriculum/[slug]/exam` route enforce entitlements and redirect `/quiz/[lesson]?mode=exam`
- [x] Distribution engine supports `even`, `melc_weighted` (0-MELC fallback = `1`), `random`, cross-lesson stem dedup, shortfall redistribution, and bounded concurrency (`3`) pool generation
- [x] Active exams conceal answers, explanations, source lesson metadata, and AI Tutor/Prompts until submission or deadline auto-finalization; submitted/completed exams render DepEd DO 015 s. 2026 transmutation and `<ExamReview />` with `"Wrong only"` filter and `"No answer"` markers
- [x] Unlimited retakes draw fresh item sets, Best & Latest scores + past review links appear in `ExamHistoryCard` and `StudentDashboardView`, and legacy per-lesson exam records are excluded across all 12 student, landing, and admin query sites
- [x] `SUPER_ADMIN` can configure `examDistributionStrategy`; Standard `ADMIN` sees read-only controls and receives `403` when attempting to `PATCH` `examDistributionStrategy`
- [x] `npx tsc --noEmit`, `npm run lint`, `npm run test:unit`, `npm run test:integration`, `npm run build`, and `npm run test:e2e` pass cleanly without errors or skipped assertions, and `docs/backlog.md` is updated
