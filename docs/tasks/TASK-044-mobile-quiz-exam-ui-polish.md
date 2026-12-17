# Task 044 - Mobile Quiz & Exam UI Polish (iPhone Viewport)

**Skills to be used**: `frontend-ui-engineering`, `surgical-patch`, `verify-and-stop`, `task-implementation`

## Description

Polish the mobile (`390x844` iPhone) UI for quizzes, term exams, dialect translation, and end-of-exam review:

1. **Fix iOS `<select>` icon overlap in `TranslationControls.tsx`**:
   - Place the `Languages` icon inside a styled flex wrapper alongside a native `<select className="appearance-none ...">` + chevron so iOS WebKit never overlaps `"English"` with the icon.
2. **Reorganize `QuizRunner.tsx` mobile header, scrolling, and sticky bottom bar**:
   - Remove triple-nested mobile horizontal padding in `app/(dashboard)/curriculum/[slug]/exam/page.tsx` and `quiz/[lesson]/page.tsx` (`px-0 sm:px-6`) and tighten card padding on mobile (`px-3.5 sm:px-6`).
   - Compact 2-row top bar: Row 1 has Back + Timer + Mode pills; Row 2 has `TranslationControls` + `Ask AI Tutor` + `AI Study Prompts` (moved out of the card header so nothing clips on 390px screens).
   - Keep the subject/lesson badge single-line (`whitespace-nowrap truncate max-w-full`) inside the card header.
   - Let the page scroll naturally on mobile (removing fixed `h-[calc(100dvh-5.5rem)]` below `sm:` while keeping it on `sm+`) and pin `Previous` / `Next` / `Finish & Submit` as a sticky bottom bar on mobile with safe-area padding (`pb-[env(safe-area-inset-bottom)]`).
3. **Polish `ExamReview.tsx`, `ExamHistoryCard.tsx`, and `LessonList.tsx` for mobile**:
   - Wrap option status tags (`Your answer` / `Correct answer`) cleanly below option text on mobile (`flex-col items-start sm:flex-row sm:items-center`) so long choices are never squeezed.
   - Ensure `LessonList.tsx` top `"Take Quarterly Exam"` / `"Take Semester Exam"` button wraps cleanly and stays full-width or well-proportioned on 390px screens.
4. **Verification**:
   - Add a `390x844` iPhone viewport test in `tests/e2e/quarterly-exam-review.spec.ts` verifying zero horizontal overflow, no clipped controls, and clean `<select>` layout.
   - Run `npx tsc --noEmit`, `npm run lint`, `npm run test:unit`, `npm run test:integration`, `npm run build`, and `npm run test:e2e`, and log results in `docs/backlog.md`.

## Verification Checklist

- [x] `TranslationControls` renders icon + text without overlap on iOS/WebKit (`appearance-none` + flex container)
- [x] `QuizRunner` mobile layout has zero clipped buttons, single-line badge, natural mobile scroll, and sticky bottom navigation bar
- [x] `ExamReview`, `ExamHistoryCard`, and `LessonList` render cleanly on `390x844` without squeezed option text or horizontal overflow
- [x] `npx tsc --noEmit`, `npm run lint`, `npm run test:unit`, `npm run test:integration`, `npm run build`, and `npm run test:e2e` pass cleanly
