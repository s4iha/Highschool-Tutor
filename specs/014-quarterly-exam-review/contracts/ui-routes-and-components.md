# Contract: UI Routes & Component Interfaces

**Feature**: `014-quarterly-exam-review`  
**App Router & FDA Components**:
- `app/(dashboard)/curriculum/[slug]/exam/page.tsx`
- `app/(dashboard)/curriculum/[slug]/quiz/[lesson]/page.tsx`
- `features/curriculum/components/LessonList.tsx`
- `features/curriculum/components/QuizRunner.tsx`
- `features/curriculum/components/ExamReview.tsx` *(NEW)*
- `features/curriculum/components/ExamHistoryCard.tsx` *(NEW)*
- `features/curriculum/components/ActiveQuizResumptionCard.tsx`
- `features/curriculum/hooks/useExamReviewStore.ts` *(NEW)*
- `features/dashboard/components/StudentDashboardView.tsx`
- `features/admin/components/settings/AdminSettingsPage.tsx`
- `features/admin/components/quiz-config/AdminQuizConfigPage.tsx`

---

## 1. Route: `/curriculum/[slug]/exam` (`app/(dashboard)/curriculum/[slug]/exam/page.tsx`)

- **Next.js 16 Signature**:
  ```ts
  interface ExamPageProps {
    params: Promise<{ slug: string }>;
    searchParams?: Promise<{ session?: string; sessionId?: string }>;
  }
  ```
- **Server Guards**:
  1. `await params` -> lookup `SUBJECT_BY_SLUG.get(slug)` -> `notFound()` if invalid.
  2. Resolve current user, active subscription, `AdminConfig.trialDurationDays`, and `getTrialStatus(...)`.
  3. Enforce `canAccessExamMode(isSubscribed, isAdmin, trialStatus.isTrialActive)` -> if `false`, `redirect(\`/curriculum/${slug}?upgrade=true&exam=true\`)`.
  4. `await searchParams` -> extract `initialSessionId = resolvedSearchParams.session || resolvedSearchParams.sessionId`.
- **Render**:
  `<CurriculumGuard><QuizRunner subject={subject} scope="term" initialSessionId={initialSessionId} /></CurriculumGuard>`.

---

## 2. Route: `/curriculum/[slug]/quiz/[lesson]` (`app/(dashboard)/curriculum/[slug]/quiz/[lesson]/page.tsx`)

- If `resolvedSearchParams.mode === "exam"` and no `session`/`sessionId` is present:
  - `redirect(\`/curriculum/${slug}/exam\`)`.
- Otherwise enforces lesson access guardrail and renders `QuizRunner` in `scope="lesson"` Study Mode only.

---

## 3. Component: `LessonList` (`features/curriculum/components/LessonList.tsx`)

- **Top Exam Entry Point (FR-002, FR-015)**:
  - Placed prominently at the top of the subject page alongside the grade/quarter-or-semester heading (`{subject.grade} — {subject.term}`).
  - Label: `"Take Quarterly Exam"` when `subject.level === "Junior High School"`, `"Take Semester Exam"` when `subject.level === "Senior High School"`.
  - Displays configured `{examModeQuestionCount} Items` and `{examModeTimeLimitMinutes > 0 ? "${examModeTimeLimitMinutes} mins" : "Untimed"}` summary.
  - When entitled (`canAccessExamMode`): links to `/curriculum/${subject.slug}/exam`.
  - When not entitled: opens `UpgradeModal` for `"Official Exam Mode & Grade Transmutation"`.
  - Also opens `UpgradeModal` if `?upgrade=true&exam=true` query param is present on redirect.
- **Exam History & Scores (`ExamHistoryCard`)**:
  - Fetches `getSubjectExamHistoryAction(subject.slug)` via TanStack Query (`queryKey: ["subject-exam-history", subject.slug]`).
  - Displays **Best Score** and **Latest Score** badges (raw score + DepEd DO 015 s. 2026 transmuted grade) and a list of completed attempts with a **"Review Answers"** link (`/curriculum/${subject.slug}/exam?sessionId=${attempt.sessionId}`) plus a **"Retake Exam"** action (`/curriculum/${subject.slug}/exam`).
- **Per-Lesson Dialog (FR-001)**:
  - Exam Mode card and all Exam Mode copy/links are **removed**.
  - Dialog displays Study Mode Question Count selector and single `"Start Study Mode"` button (`/curriculum/${subject.slug}/quiz/${lesson.number}?mode=study&count=${selectedCount}`).

---

## 4. Component: `QuizRunner` (`features/curriculum/components/QuizRunner.tsx`)

- **Updated Props**:
  ```ts
  interface QuizRunnerProps {
    subject: Subject;
    lessonNumber?: number;
    scope?: "lesson" | "term";
    initialSessionId?: string;
  }
  ```
- **Term Exam Behaviors**:
  - Loader when `loading && effectiveScope === "term"`: displays `"Preparing your exam..."` title and term-exam subtitle.
  - Init & Retake: invokes `createTermExamSessionAction({ subjectSlug: subject.slug })`, syncs `?sessionId=...` via `window.history.replaceState` so page reload resumes the same attempt, and displays an informational notice if `actualCount < requestedCount`.
  - Header badge: `{subject.code} • Quarterly Exam` (JHS) or `{subject.code} • Semester Exam` (SHS).
  - Exam In-Progress Guardrails (FR-007): hides Study Mode instant feedback, explanations, AI Tutor button/drawer, and AI Study Prompts button/FAB; allows skipping/navigating freely between questions and submitting even with unanswered items (counting unanswered as wrong).
  - Submitted / Completed View: renders score + DepEd DO 015 s. 2026 transmutation card (with `"Retake Exam"` and `"Back to Lessons"` buttons; no `"Change Options"` button) and mounts `<ExamReview />` directly below; invalidates `["subject-exam-history", subject.slug]` alongside existing dashboard/progress keys.

---

## 5. Component: `ExamReview` (`features/curriculum/components/ExamReview.tsx`) *(NEW)*

- **Props**:
  ```ts
  interface ExamReviewProps {
    sessionId: string;
    questions: QuizQuestion[];
    userAnswers: Record<number, QuizAnswerKey>;
    examLabel: string;
  }
  ```
- **State**: Uses Zustand store `useExamReviewStore` (`wrongOnly: boolean`, `setWrongOnly`, `resetForSession(sessionId)`) so switching sessions resets the filter cleanly.
- **Rendering**:
  - Toolbar with item breakdown (`N Correct • M Incorrect • K Unanswered`) and `"Wrong only"` toggle switch/button.
  - Filtered itemized list preserving original 1-based item numbers (`Item #1`, `Item #2`, ...):
    - Source lesson badge (`Lesson {q.sourceLessonNumber}: {q.sourceLessonTitle}` if present).
    - Status badge: `"Correct"` (emerald), `"Incorrect"` (destructive), or `"No answer"` (amber/destructive, US2.3).
    - Question stem and 4 options (`A`, `B`, `C`, `D`) rendered via `MarkdownRenderer` + `formatMathAndUnicode` with WCAG `>= 4.5:1` contrast markers for student choice and correct answer.
    - Explanation block rendered below options.
  - Empty-filter state when `wrongOnly === true` and score is 100%: displays `"Perfect score! All items answered correctly."` and `"Show all items"` button.

---

## 6. Admin Settings & Quiz Config UI

- **`AdminSettingsPage.tsx`**: adds Exam Distribution Strategy selector (`Even (Default)`, `MELC-Weighted`, `Random`) inside Exam Mode Configuration (`SUPER_ADMIN` only).
- **`AdminQuizConfigPage.tsx`**: adds Exam Distribution Strategy control inside Global Quiz & Exam Mode Configuration:
  - Editable for `isSuperAdmin === true`.
  - Read-only / disabled with `"Super Admin Only"` badge for `isSuperAdmin === false`, and omitted from `PATCH` mutations initiated by Standard `ADMIN`.
