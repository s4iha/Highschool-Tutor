# Task 045 - Paginated Exam Review, Dedicated Exam History, Comprehensive Downloadable Lessons & Mobile Polish

**Skills to be used**: `speckit-tasks`, `speckit-analyze`, `speckit-implement`, `task-implementation`, `test-driven-development`, `senior-backend`, `security-and-hardening`, `frontend-ui-engineering`, `design-taste-frontend`, `color-theory`, `dark-mode-generation`, `full-output-enforcement`, `redesign-existing-projects`, `surgical-patch`, `safe-refactor`, `lean-build`, `verify-and-stop`, `code-review-and-quality`, `systematic-debugging`, `atomic-commit`, `pr-creator`

## Description

Implement feature `015-exam-review-lessons-mobile` per `specs/015-exam-review-lessons-mobile/{spec.md,plan.md,research.md,data-model.md,contracts/*,quickstart.md,tasks.md}` with zero Prisma schema migrations:

1. **Paginated Exam Answer Review & Accidental Tab-Close Recovery (US1)**:
   - Extend `useExamReviewStore.ts` with `EXAM_REVIEW_PAGE_SIZE = 5` and `currentPage` (1-based) so toggling `"Wrong only"` atomically resets `currentPage` to `1` and switching sessions resets both.
   - Paginate `ExamReview.tsx` at 5 items per page with `Previous`/`Next` controls, windowed page numbers, and a quick item-jump `<select>` preserving original 1-based `Item #N` numbers (hiding pagination when `<= 5` items or on 100% `"Wrong only"` empty state).
   - Add `POST /api/v1/curriculum/quiz-sessions/[sessionId]/progress` (`quizSessionProgressBodySchema` in `curriculum.schema.ts`) supporting `navigator.sendBeacon` (`application/json` & `text/plain`) and `fetch(..., { keepalive: true })` with `getCurrentUser()` (`401`), session lookup (`404`), ownership (`403`), Zod validation + index/key clamping (`400`/`200`), and completed-session idempotent no-op (`200 { success: true, ignored: true, reason: "already_completed" }`).
   - Update `QuizRunner.tsx` with synchronous `latestProgressRef`, `pagehide`/`visibilitychange` (`hidden`) beacon flushing, conditional `beforeunload` warning while unsubmitted, 300ms debounce timer cancellation on submit, and Study Mode `sessionId` URL sync via `window.history.replaceState` for reload recovery.

2. **Dedicated Exam History Page & Aligned Subject Header CTA (US2)**:
   - Create `app/(dashboard)/curriculum/[slug]/exam/history/page.tsx` and `features/curriculum/components/ExamHistoryView.tsx` reusing `useSubjectExamHistoryQuery` to display Best Score, Latest Score, DepEd DO 015 s. 2026 transmuted grades, 10-per-page paginated attempts, `"Review Answers"` links, `"Retake Exam"` CTA (enforcing `canAccessExamMode`), and empty state.
   - Remove inline `<ExamHistoryCard />` from `LessonList.tsx` and align `"Take Quarterly Exam"` / `"Take Semester Exam"`, compact `"Exam History"` button (with attempt/best pill), `"Upgrade Plan"` (when unsubscribed), and `"Sync"` onto a single desktop row with item count & time limit moved to a subtle caption.

3. **Comprehensive MELCs Study Lessons (`melcs-v2`), Full-Page Lesson Reader & Downloads (US3)**:
   - Add `CURRENT_LESSON_MATERIAL_VERSION = "melcs-v2"` in `melcs.types.ts` for `LessonMaterial` (`lesson-material.actions.ts`, `scripts/pregenerate-melcs-lessons.ts`, `AdminLessonsPage.tsx`) while keeping `CachedLesson` and `CachedQuiz` at `CURRENT_MELC_VERSION = "melcs-v1"`.
   - Upgrade `buildLessonContentPrompt` (`gemini-service.ts`) and `buildMelcStudyGuideFallback` (`lesson-material.actions.ts`) to emit 6 comprehensive MELCs-grounded sections (`Learning Objectives & MELC Targets`, `Core Concepts & Detailed Explanations`, `Philippine-Context Worked Examples`, `Common Pitfalls & Study Tips`, `Key Takeaways`, `Self-Check Questions`), auto-upgrading uncurated `"melcs-v1"` `LessonMaterial` rows on next view while preserving `isAdminCurated: true` rows untouched.
   - Create `app/(dashboard)/curriculum/[slug]/lesson/[lesson]/page.tsx` (enforcing `canAccessLesson` redirect to `?upgrade=true&lesson=${lessonNumber}`), `features/curriculum/components/LessonReaderView.tsx`, `lesson-sections.ts`, `lesson-export.ts`, `MarkdownRenderer.tsx` heading anchor/table wrappers, and `@media print` forced light-mode PDF handout CSS in `app/globals.css`. Replace `<LessonReaderModal />` in `LessonList.tsx` with direct navigation to `/curriculum/${slug}/lesson/${lessonNumber}`.

4. **Site-Wide `390×844` Mobile-Friendly Audit & Polish (US4)**:
   - Audit and fix Landing, Auth (`ThemeToggle` clearance on `AuthPage.tsx`), Dashboard (`StudentDashboardView.tsx`, `DashboardHeader.tsx`), Curriculum Catalog (`SubjectCatalog.tsx`), Subject Page (`LessonList.tsx`, `GradeTermPicker.tsx`, `SubjectWeakPointsCard.tsx`), Lesson Reader (`LessonReaderView.tsx`, `.katex-display` horizontal containment in `globals.css`), Quiz/Exam Runner (`h-11` sticky bottom controls, `TranslationControls.tsx`, `AITutorDrawer.tsx` `w-full sm:max-w-lg`), Answer Review, Exam History, and Admin Portal (`AdminHeader.tsx`, `AdminSidebarLayout.tsx`, `min-w-0` + `overflow-x-auto` table wrappers + `>= 44px` mobile controls) for zero horizontal overflow at `390×844`.

5. **Documentation & 3-Tier QA Verification**:
   - Update existing unit tests (`melcs-prompts.test.ts`, `curation-protection.test.ts`, `singleFlightAndCacheShortCircuit.test.ts`, `exam-review.test.tsx`, `curriculum-schema.test.ts`) and add new unit, integration, and Playwright E2E coverage.
   - Update `docs/api-reference/api-endpoints.md`, `docs/architecture/system-architecture.md`, `docs/database-schema/prisma-schema-reference.md`, and `docs/backlog.md`.

## Verification Checklist

- [x] `useExamReviewStore` & `ExamReview` paginate completed exam reviews at 5 items per page (`EXAM_REVIEW_PAGE_SIZE = 5`) with `Previous`/`Next`, windowed page numbers, item-jump `<select>`, and `"Wrong only"` resetting to Page 1 while preserving original 1-based item numbers
- [x] `POST /api/v1/curriculum/quiz-sessions/[sessionId]/progress` validates `401`/`403`/`404`/`400`, clamps indices/keys, safely no-ops completed sessions, and `QuizRunner` flushes via `sendBeacon`/`keepalive` on `pagehide`/`visibilitychange`, guards unsubmitted tabs with `beforeunload`, and syncs Study Mode `sessionId` to the URL
- [x] Inline `ExamHistoryCard` is removed from `LessonList.tsx`, the header action bar aligns `"Take Quarterly Exam"` / `"Take Semester Exam"`, `"Exam History"`, and `"Sync"` cleanly with subtle metadata caption, and `/curriculum/[slug]/exam/history` renders paginated `ExamHistoryView` (Best/Latest scores, DepEd DO 015 s. 2026 grades, `"Review Answers"`, `"Retake Exam"`)
- [x] `CURRENT_LESSON_MATERIAL_VERSION = "melcs-v2"` auto-upgrades uncurated `"melcs-v1"` `LessonMaterial` rows to comprehensive 6-section MELCs modules while preserving `isAdminCurated: true` rows and keeping `CachedLesson`/`CachedQuiz` at `"melcs-v1"`
- [x] Full-page `/curriculum/[slug]/lesson/[lesson]` (`LessonReaderView`) enforces `canAccessLesson` server-side, renders MELCs alignment header, TOC jump links, callouts, `"Take Practice Quiz"` CTA, `"Download Markdown"` (`.md`), and `"Download PDF Handout"` (`window.print()` with forced light-mode `@media print` CSS and preserved KaTeX math)
- [x] All audited public, auth, student, and admin routes pass `390×844` mobile checks with `document.documentElement.scrollWidth <= window.innerWidth`, contained `.katex-display`/tables, no `ThemeToggle` or header overlap, and `>= 44px` primary mobile controls
- [x] `npx tsc --noEmit`, `npm run lint`, `npm run test:unit`, `npm run test:integration`, `npm run build`, and `npm run test:e2e` pass cleanly without errors or skipped assertions, and `docs/` + `docs/backlog.md` are updated
