# Contract: UI Routes, Components & Mobile Audit Matrix

**Feature**: `015-exam-review-lessons-mobile`  
**Date**: 2026-12-16

---

## 1. Paginated `ExamReview` (`features/curriculum/components/ExamReview.tsx`)

- **Page Size**: `EXAM_REVIEW_PAGE_SIZE = 5`.
- **Store Integration**: Reads `wrongOnly`, `currentPage`, `setWrongOnly`, `setCurrentPage`, `resetForSession` from `useExamReviewStore`.
- **Toolbar Controls**:
  - Item breakdown counts (`N Correct • M Incorrect • K Unanswered`)
  - Range indicator (`Showing {start}–{end} of {visibleItems.length} items`)
  - `"Wrong only"` toggle (`aria-pressed={wrongOnly}`) — toggling resets `currentPage` to `1`
  - Quick item-jump `<select aria-label="Jump to item">` listing visible items by original 1-based item number (`Item #1`, `Item #2`, ...) and status; selecting an item switches `currentPage` to that item's page and scrolls `#exam-review-item-{originalNumber}` into view
- **Pagination Bar** (rendered when `visibleItems.length > 5`):
  - `Previous` button (disabled on page `1`)
  - Windowed page number buttons (`aria-current="page"` on active page)
  - `Next` button (disabled on `totalPages`)
  - Touch target `min-h-[44px] sm:min-h-9` on mobile
- **Edge Cases**:
  - `<= 5` visible items: hides pagination bar cleanly.
  - `wrongOnly === true` and `0` wrong items: hides pagination bar and shows `"Perfect score! All items answered correctly."` + `"Show all items"` button.

---

## 2. Subject Header CTA Alignment & Dedicated Exam History Route

### 2.1 `LessonList` (`features/curriculum/components/LessonList.tsx`)

- **Removed**: Inline `<ExamHistoryCard />` and `<LessonReaderModal />`.
- **Header Action Row**:
  - Desktop (`md:`): single aligned horizontal row containing:
    1. `"Take Quarterly Exam"` (JHS) or `"Take Semester Exam"` (SHS) — concise label without inline item/duration text; links to `/curriculum/${subject.slug}/exam` (or opens `UpgradeModal` if unentitled)
    2. `"Exam History"` link button to `/curriculum/${subject.slug}/exam/history` displaying compact pill badge (e.g. `{attempts.length}` or `Best {bestAttempt.transmutedGrade}%` when attempts exist)
    3. `"Upgrade Plan"` button (only when `!effectiveIsSubscribed`)
    4. `"Sync"` button
  - Mobile (`390px`): clean wrapping row (`flex-wrap gap-2`), `min-h-[44px]` touch targets on primary action buttons.
  - Metadata caption beneath/beside action row: `{examModeQuestionCount} Items • {examModeTimeLimitMinutes > 0 ? "${examModeTimeLimitMinutes} mins" : "Untimed"}`.
- **Lesson Card Navigation**:
  - Clicking an unlocked lesson card or its `"View Lesson"` link navigates to `/curriculum/${subject.slug}/lesson/${lesson.number}`.
  - Clicking a locked lesson card or `"Unlock Lesson"` opens `UpgradeModal`.

### 2.2 Dedicated Route: `app/(dashboard)/curriculum/[slug]/exam/history/page.tsx`

- **Next.js 16 Signature**:
  ```ts
  interface ExamHistoryPageProps {
    params: Promise<{ slug: string }>;
  }
  ```
- **Server Guards**:
  - `const { slug } = await params;` -> `SUBJECT_BY_SLUG.get(slug)` -> `notFound()` if invalid.
  - Resolves `isSubscribed`, `isAdmin`, `trialStatus` and passes `isEntitledToExam = canAccessExamMode(isSubscribed, isAdmin, trialStatus.isTrialActive)` to `ExamHistoryView`.
- **Component: `ExamHistoryView` (`features/curriculum/components/ExamHistoryView.tsx`)**:
  - Queries `useSubjectExamHistoryQuery(subject.slug)` via TanStack Query.
  - Back link to `/curriculum/${subject.slug}`.
  - Summary cards: **Best Score** and **Latest Score** (raw `score/total`, DepEd DO 015 s. 2026 transmuted grade, remarks, timestamp).
  - Paginated attempt list (`10` attempts per page with Previous/Next when `attempts.length > 10`):
    - Each row shows attempt timestamp, raw score, transmuted grade & remarks, strategy, time limit, and `"Review Answers"` button linking to `/curriculum/${subject.slug}/exam?sessionId=${attempt.sessionId}`.
  - `"Retake Exam"` / `"Take Quarterly Exam"` / `"Take Semester Exam"` CTA (navigates to `/curriculum/${subject.slug}/exam` if entitled, otherwise opens `UpgradeModal`).
  - Encouraging empty state when `attempts.length === 0`.

---

## 3. Full-Page Lesson Reader Route

### 3.1 Route: `app/(dashboard)/curriculum/[slug]/lesson/[lesson]/page.tsx`

- **Next.js 16 Signature**:
  ```ts
  interface LessonReaderPageProps {
    params: Promise<{ slug: string; lesson: string }>;
  }
  ```
- **Server Guardrail**:
  1. `const { slug, lesson } = await params;`
  2. Validate `subject = SUBJECT_BY_SLUG.get(slug)` and `lessonNumber = parseInt(lesson, 10)` (`1 <= lessonNumber <= 30`); otherwise `notFound()`.
  3. Resolve `getCurrentUser()`, `isAdmin`, active `Subscription`, `AdminConfig` (`maxFreeLessons`, `trialDurationDays`), and `trialStatus`.
  4. Enforce `canAccessLesson(lessonNumber, isSubscribed, maxFreeLessons, trialStatus.isTrialActive, trialStatus.isExpired)`: if `false`, `redirect(\`/curriculum/${slug}?upgrade=true&lesson=${lessonNumber}\`)`.
  5. Render `<CurriculumGuard><LessonReaderView subject={subject} lessonNumber={lessonNumber} /></CurriculumGuard>`.

### 3.2 Component: `LessonReaderView` (`features/curriculum/components/LessonReaderView.tsx`)

- **Data Fetching**: TanStack Query `["lesson-material", subject.slug, lessonNumber]` (`getLessonMaterialAction`) + `["lessons", subject.slug]` (`getLessonsAction`).
- **Layout**:
  - Top breadcrumb (`Back to {subject.name}`) + Action toolbar (`"Download PDF Handout"`, `"Download Markdown"`, `"Take Practice Quiz"`, `"AI Study Prompts"`).
  - Official DepEd MELCs alignment header card (CG codes, Content/Performance Standards, Competencies, Duration/Component).
  - Responsive 2-column reading workspace (`lg:grid-cols-12`):
    - `lg:col-span-3`: Sticky Table of Contents (`hidden lg:block no-print`) + Mobile collapsible TOC bar (`lg:hidden no-print`).
    - `lg:col-span-9`: Structured section cards (`Learning Objectives`, `Core Concepts`, `Philippine-Context Worked Examples`, `Common Pitfalls & Study Tips`, `Key Takeaways`, `Self-Check Questions`), rendered with `MarkdownRenderer` (`remark-math`, `rehype-katex`), `scroll-mt-24` section anchors, and `min-h-[44px]` mobile buttons.
  - Bottom lesson stepper (`Previous Lesson` / `Next Lesson`) and `"Take Practice Quiz"` launch modal (Study Mode question count selector: 5, 10, 15, 20 Qs).

---

## 4. Site-Wide `390×844` Mobile Audit Matrix

| Route / Surface | Target Files | Mobile Polish Requirements |
|---|---|---|
| **Landing & Public** | `Navbar.tsx`, `HeroSection.tsx`, `MelcsAlignmentSection.tsx`, `TrialNoticeSection.tsx`, `PublicSubjectCatalog.tsx`, `Footer.tsx` | Mobile menu button `min-h-11 min-w-11`; eyebrow badges wrap cleanly (`max-w-full whitespace-normal`); no floating hero card or blur blob overflow (`scrollWidth <= 390`). |
| **Auth** | `AuthPage.tsx`, `ForgotPasswordForm.tsx`, `ResetPasswordForm.tsx`, `VerifyEmailView.tsx` | Clearance above auth card header (`pt-14 sm:pt-4`) so `ThemeToggle` never overlaps `"Register"`/`"Log In"`; inputs & submit buttons `h-11 sm:h-10`; `scrollWidth <= 390`. |
| **Dashboard** | `DashboardHeader.tsx`, `DashboardSidebar.tsx`, `StudentDashboardView.tsx`, `ActiveQuizResumptionCard.tsx` | Sidebar toggle `min-h-11 min-w-11` on mobile; Exam History cards stack cleanly (`flex-col sm:flex-row`); `AiPromptsFab` bottom padding clearance; table wrapped in `overflow-x-auto`. |
| **Curriculum Catalog** | `SubjectCatalog.tsx` | Level segmented control wraps/grids cleanly on `< sm`; `<select>` filters `w-full sm:w-auto min-h-11 sm:min-h-9`; `scrollWidth <= 390`. |
| **Subject Page** | `LessonList.tsx`, `GradeTermPicker.tsx`, `SubjectWeakPointsCard.tsx` | Aligned header action bar (`Take Quarterly/Semester Exam`, `Exam History`, `Upgrade Plan`, `Sync`); `min-h-11` mobile tap targets on lesson actions & grade/quarter pickers. |
| **Lesson Reader** | `LessonReaderView.tsx`, `MarkdownRenderer.tsx`, `app/globals.css` | Collapsible mobile TOC; `min-h-11` download/quiz buttons; `.katex-display`, `pre`, and `table` contained in `overflow-x-auto max-w-full`; `@media print` forced light theme. |
| **Quiz / Exam Runner** | `QuizRunner.tsx`, `TranslationControls.tsx`, `AITutorDrawer.tsx` | Sticky footer buttons `h-11 sm:h-8`; option buttons `min-h-11`; Row 2 controls wrap without clipping; `AITutorDrawer` `w-full sm:max-w-lg`; `.katex-display` horizontal containment. |
| **Answer Review** | `ExamReview.tsx` | `"Wrong only"` toggle, item jump `<select>`, Prev/Next/page buttons `min-h-11 sm:min-h-9`; option choice chips & KaTeX equations wrap/scroll cleanly inside `390px`. |
| **Exam History** | `ExamHistoryView.tsx` | Stacked Best/Latest cards on `< sm`, stacked attempt rows, `min-h-11` `"Review Answers"` and `"Retake Exam"` buttons. |
| **Admin Portal** | `AdminSidebarLayout.tsx`, `AdminHeader.tsx`, `AdminStudentsPage.tsx`, `AdminTeamPage.tsx`, `RbacAuditLogTable.tsx`, `AdminAnnouncementsPage.tsx`, `AdminLessonsPage.tsx`, `AdminQuizConfigPage.tsx`, `AdminSettingsPage.tsx` | Mobile drawer toggle `min-h-11 min-w-11`; `min-w-0` on flex parents + `w-full max-w-full overflow-x-auto` around all data tables; tabs, selects, and action buttons `min-h-11 sm:min-h-8` on mobile. |
