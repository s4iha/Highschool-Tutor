# Phase 0 Research: Paginated Exam Review, Dedicated Exam History, Comprehensive Downloadable Lessons & Mobile-Friendly Polish

**Feature**: `015-exam-review-lessons-mobile`  
**Date**: 2026-12-16  
**Spec**: [spec.md](./spec.md)

---

## 1. Paginated Exam Answer Review & Zustand Store Design

- **Decision**: Extend `useExamReviewStore` (`features/curriculum/hooks/useExamReviewStore.ts`) with `currentPage: number` (1-based, default `1`) alongside `wrongOnly: boolean`, and paginate `ExamReview.tsx` at a fixed constant `EXAM_REVIEW_PAGE_SIZE = 5` items per page with Previous/Next buttons, windowed numbered page buttons, and a quick item-jump `<select>` bar. Toggling `setWrongOnly(next)` atomically updates `{ wrongOnly: next, currentPage: 1 }`; `resetForSession(sessionId)` resets `{ activeSessionId: sessionId, wrongOnly: false, currentPage: 1 }`.
- **Rationale**:
  - Keeping both `wrongOnly` and `currentPage` in Zustand satisfies Constitution Principle II (pure ephemeral client UI state in Zustand, zero `useEffect` syncing from TanStack Query) and ensures switching pages or jumping to an item never loses filter state across re-renders while resetting cleanly across sessions.
  - A `<select>` quick item-jump bar (`Item #N — Correct/Incorrect/No answer`) scales cleanly from 10 to 100 items on a `390px` mobile viewport without creating a horizontal pill strip that overflows the screen.
  - Windowed page number rendering (showing `1`, ellipsis, `safePage - 1..safePage + 1`, ellipsis, `totalPages` when `totalPages > 7`) prevents pagination buttons from wrapping awkwardly on mobile.
  - Hiding the pagination footer when `visibleItems.length <= 5` satisfies the edge case for small quizzes/filtered wrong lists.
- **Alternatives Considered**:
  - *URL query params (`?reviewPage=2`)*: Rejected because `ExamReview` mounts inline inside `QuizRunner` right after `submitQuizSessionAction` and inside `?sessionId=...` history views; mutating URL query params on every filter/page click adds unnecessary Next.js router churn and risks remounting or conflicting with `window.history.replaceState`.
  - *Horizontal scrollable chip bar for 30–100 items*: Rejected for `390×844` mobile ergonomics and visual clutter; `<select>` jump menu + numbered page buttons gives both instant item targeting and clean page traversal.

---

## 2. Accidental Tab-Close Recovery (Beacon API + `beforeunload` Guard)

- **Decision**: Add a dedicated Next.js 16 Route Handler `POST /api/v1/curriculum/quiz-sessions/[sessionId]/progress` (`app/api/v1/curriculum/quiz-sessions/[sessionId]/progress/route.ts`) invoked by `QuizRunner.tsx` on `pagehide` and `visibilitychange` (`document.visibilityState === "hidden"`) via `navigator.sendBeacon` (with `fetch(..., { keepalive: true })` fallback), paired with a conditional `beforeunload` prompt while unsubmitted (`!isSubmitted && !isSubmittingRef.current`) and existing 300ms debounced `saveQuizProgressAction`. Additionally, sync Study Mode `sessionId` into the browser URL via `window.history.replaceState` on session creation (matching Term Exam's existing `replaceState` pattern) so hard page reload (`F5`) resumes the exact same `QuizSession`.
- **Rationale**:
  - Next.js Server Actions (`saveQuizProgressAction`) use `fetch` without `keepalive` and are debounced by 300ms; closing a tab immediately after clicking an answer cancels in-flight or pending Server Actions. `navigator.sendBeacon` / `fetch(..., { keepalive: true })` is specifically designed by browsers to survive tab teardown.
  - Reading raw request text in the Route Handler (`await req.text()` + `JSON.parse`) ensures compatibility with both `navigator.sendBeacon` `Blob` (`application/json`) and `text/plain` fallbacks as well as `fetch(..., { keepalive: true })`.
  - Authenticating via `getCurrentUser()` (`401` if unauthenticated), verifying `session.userId === sessionUser.id` (`403` on mismatch), validating payload with Zod, and returning `200 OK { success: true, ignored: true }` if `session.completedAt !== null` eliminates race-condition errors when an unload beacon fires right after `submitQuizSessionAction`.
  - Using `latestProgressRef` updated synchronously inside answer selection and question navigation ensures unload handlers never capture stale React state from an earlier render.
- **Alternatives Considered**:
  - *`localStorage` draft cache*: Rejected as primary recovery because `QuizSession` in PostgreSQL is already the server source of truth used by `ActiveQuizResumptionCard` across devices/tabs; `localStorage` risks stale divergence or leaking exam state across users on shared devices.
  - *Removing the 300ms Server Action debounce*: Rejected because keeping the debounced Server Action handles normal in-app saves cleanly while `pagehide`/`visibilitychange` beacon handles sudden exits without flooding the database on rapid clicks.

---

## 3. Dedicated Exam History Page & Subject Header Alignment

- **Decision**: Remove `<ExamHistoryCard />` from `features/curriculum/components/LessonList.tsx`, add a new dedicated Next.js 16 route `app/(dashboard)/curriculum/[slug]/exam/history/page.tsx` backed by `ExamHistoryView` (`features/curriculum/components/ExamHistoryView.tsx`) reusing `useSubjectExamHistoryQuery(subject.slug)`, and redesign the subject header CTA group in `LessonList.tsx` into a single aligned desktop row (`"Take Quarterly Exam"` / `"Take Semester Exam"`, `"Exam History"` with attempt count/best score pill, `"Upgrade Plan"` when unsubscribed, and `"Sync"`) with exam item count & duration moved to a subtle caption below the row.
- **Rationale**:
  - Inline exam history above the lesson list pushed lessons below the fold on mobile and crowded the subject page. Moving it to `/curriculum/[slug]/exam/history` gives Best Score, Latest Score, DepEd DO 015 s. 2026 transmuted grades, strategy/time metadata, and paginated attempts (`10` per page) a dedicated, scalable home.
  - Shortening the primary CTA from `"Take Quarterly Exam (30 Items • 60 mins)"` to `"Take Quarterly Exam"` / `"Take Semester Exam"` fixes the oversized, misaligned button and keeps existing E2E selector compatibility (`getByRole("link", { name: /Take Quarterly Exam/i })`).
  - Reusing `getSubjectExamHistoryAction` and `useSubjectExamHistoryQuery` avoids duplicating backend queries or breaking cache invalidation (`["subject-exam-history", subject.slug]`).
- **Alternatives Considered**:
  - *Modal dialog for Exam History*: Rejected by user decision in favor of a dedicated bookmarkable URL `/curriculum/[slug]/exam/history` that scales with pagination and mobile scrolling.

---

## 4. Full-Page Lesson Reader, Print-to-PDF Handout & Markdown Download

- **Decision**: Replace `LessonReaderModal` launch in `LessonList.tsx` with navigation to a dedicated Next.js 16 page `app/(dashboard)/curriculum/[slug]/lesson/[lesson]/page.tsx` enforcing server-side `canAccessLesson` guardrails (redirecting locked lessons to `/curriculum/${slug}?upgrade=true&lesson=${lessonNumber}`), rendering `LessonReaderView` (`features/curriculum/components/LessonReaderView.tsx`). Export **"Download PDF Handout"** via `window.print()` backed by comprehensive `@media print` rules in `app/globals.css`, and export **"Download Markdown"** via client-side `Blob` download (`.md` file with MELCs metadata header).
- **Rationale**:
  - Full-page reading layout (`lg:grid-cols-12` with sticky TOC on `lg:` and collapsible section jump bar on mobile) gives spacious typography, clear MELCs alignment cards, styled section callouts, and an unobstructed `"Take Practice Quiz"` flow (opening the Study Mode count selector modal or linking directly to Study Mode).
  - Browser native `window.print()` + `@media print` CSS preserves complex KaTeX mathematical notation (`rehype-katex` + `katex.min.css`), renders crisp vector typography and tables in forced light ink (`color: #000 !important; background: #fff !important` even when `.dark` is active), hides all dashboard/nav chrome (`.no-print`, `<header>`, `<aside>`, `<footer>`, FABs), and injects a clean print-only DepEd MELCs header—avoiding heavy client-side PDF generators (`html2canvas`/`jspdf` rasterization artifacts on KaTeX) and avoiding adding any unapproved dependencies (Constitution / Global Rule #6).
  - Markdown `.md` export uses a pure formatter (`buildLessonMarkdownDownload`) generating clean YAML/metadata header + full Markdown body + Key Takeaways so students or teachers can save notes offline.
  - Note on GFM Markdown tables: `package.json` includes `react-markdown`, `remark-math`, and `rehype-katex` (no `remark-gfm`). Rather than introducing an unapproved npm dependency, `LessonReaderView` / `MarkdownRenderer` can either parse standard Markdown sections into structured cards/lists and include a lightweight, zero-dependency Markdown pipe-table block helper (or render structured lists cleanly), while `globals.css` enforces `.katex-display` and `table`/`pre` horizontal containment (`overflow-x: auto; max-width: 100%`) on mobile.
- **Alternatives Considered**:
  - *Installing `jspdf` / `html2canvas` or `remark-gfm`*: Rejected because `jspdf` is not installed in `package.json` (despite `GEMINI.md` mention) and renders KaTeX poorly unless rasterized; Global Rule #6 forbids installing new packages without user approval, and `window.print()` produces sharper vector PDFs with full KaTeX fidelity.

---

## 5. Comprehensive MELCs Lesson Upgrade (`melcs-v2`) Without Schema Migration

- **Decision**: Introduce a dedicated `export const CURRENT_LESSON_MATERIAL_VERSION = "melcs-v2" as const;` in `features/curriculum/types/melcs.types.ts` while keeping `CURRENT_MELC_VERSION = "melcs-v1"` untouched for `CachedLesson` and `CachedQuiz` (and `scripts/build-melcs-index.ts`). Update `features/curriculum/actions/lesson-material.actions.ts`, `scripts/pregenerate-melcs-lessons.ts`, and `features/admin/components/lessons/AdminLessonsPage.tsx` to align `LessonMaterial` against `CURRENT_LESSON_MATERIAL_VERSION`. Upgrade `buildLessonContentPrompt` (`features/curriculum/api/gemini-service.ts`) and `buildMelcStudyGuideFallback` (`lesson-material.actions.ts`) to produce comprehensive, self-contained DepEd MELCs modules with 6 required sections.
- **Rationale**:
  - `LessonMaterial.melcVersion` in `prisma/schema.prisma` is already `String?`, so separating `CURRENT_LESSON_MATERIAL_VERSION = "melcs-v2"` requires **zero Prisma schema migration** and triggers automatic on-demand upgrade on next student view for any non-curated (`isAdminCurated: false`) `LessonMaterial` row stored with `"melcs-v1"` or `null`.
  - Leaving `CURRENT_MELC_VERSION = "melcs-v1"` untouched guarantees zero unintended mass regeneration of the 228 subject outlines (`CachedLesson`) and question banks (`CachedQuiz`).
  - `isAdminCurated === true` continues to short-circuit before any version check in `getLessonMaterialAction`, `generateLessonMaterialAiAction`, `regenerateSubjectLessonsMelcsAction`, and `pregenerate-melcs-lessons.ts`, guaranteeing 100% preservation of admin-curated lessons.
  - Note on existing unit tests discovered during audit:
    - `tests/unit/melcs-prompts.test.ts` asserts old prompt heading strings (`"Common Quiz Traps & Misconceptions"`, `"Pre-Quiz Review Checklist"`).
    - `tests/unit/curation-protection.test.ts` asserts `forced.material?.melcVersion === "melcs-v1"` and uses `melcVersion: "melcs-v1"` for already-aligned mock rows.
    - `tests/unit/singleFlightAndCacheShortCircuit.test.ts` uses `melcVersion: "melcs-v1"` in short-circuit test fixtures.
    These existing unit tests will be updated to assert `CURRENT_LESSON_MATERIAL_VERSION` (`"melcs-v2"`) and the new comprehensive prompt section titles, plus add explicit tests proving `"melcs-v1"` non-curated rows auto-upgrade while `"melcs-v1"` `isAdminCurated: true` rows stay untouched.
- **Alternatives Considered**:
  - *Bumping `CURRENT_MELC_VERSION` globally to `"melcs-v2"`*: Rejected because it would invalidate all 228 subject outlines and all `CachedQuiz` banks unnecessarily, wasting Gemini quota and slowing quiz launch.

---

## 6. Site-Wide Mobile-Friendly Audit (`390×844`)

- **Decision**: Audit and patch all 10 core route groups at `390×844` iPhone viewport to guarantee `document.documentElement.scrollWidth <= window.innerWidth`, `>= 44px` (`min-h-[44px]` / `size-11`) touch targets on primary interactive mobile controls, readable non-overlapping headers/badges, and contained horizontal scrolling on tables and KaTeX equations.
- **Concrete Audit Findings from Codebase Inspection**:
  1. **Auth (`features/auth/components/AuthPage.tsx`)**: Fixed `ThemeToggle` at `top-3 right-3` can crowd or collide with the top-right `"Register"` / `"Log In"` link inside the auth card on `390px` when `p-2`; adding top clearance (`pt-14 sm:pt-4`) or integrating theme toggle spacing + `h-11 sm:h-10` mobile control heights resolves overlap and touch target size.
  2. **Landing (`Navbar.tsx`, `HeroSection.tsx`, `MelcsAlignmentSection.tsx`, `TrialNoticeSection.tsx`, `Footer.tsx`)**: Navbar mobile toggle (`size-9` -> `size-11 sm:size-9`), Hero eyebrow pill wrapping (`max-w-full whitespace-normal text-center`), Hero Floating Card 1 positioning inside `390px` bounds, and `Badge` long labels wrapping cleanly without horizontal push.
  3. **Dashboard (`DashboardHeader.tsx`, `StudentDashboardView.tsx`, `ActiveQuizResumptionCard.tsx`)**: Header menu toggle (`min-h-11 min-w-11 sm:min-h-0 sm:min-w-0`), Exam History summary cards stacking (`flex-col sm:flex-row`) so long subject names don't squash `"Review Answers"`, `AiPromptsFab` bottom clearance (`pb-24 sm:pb-6` on main containers where FAB is active), and `min-h-[44px]` buttons on mobile.
  4. **Curriculum Catalog (`SubjectCatalog.tsx`, `PublicSubjectCatalog.tsx`)**: Segmented level switch (`All`, `Junior High`, `Senior High`) wraps or uses a 3-column grid on narrow mobile (`< sm`) with `min-h-11 sm:min-h-9` `<select>` controls and search clear button.
  5. **Subject Page (`LessonList.tsx`, `GradeTermPicker.tsx`, `SubjectWeakPointsCard.tsx`)**: Concise single-row desktop CTA bar (`Take Quarterly/Semester Exam`, `Exam History`, `Upgrade Plan`, `Sync`), tidy wrapping on `390px`, `min-h-11 sm:min-h-8` on `"View Lesson"`, `"Take Quiz"`, and grade/quarter buttons.
  6. **Lesson Reader, Quiz/Exam Runner, Answer Review, Exam History**:
     - `app/globals.css`: `.katex-display { overflow-x: auto; overflow-y: hidden; max-width: 100%; }` + table wrapper `overflow-x-auto`.
     - `QuizRunner.tsx`: sticky bottom mobile nav buttons (`h-11 sm:h-8`), option buttons (`min-h-11`), Row 2 dialect/AI controls (`min-h-11 sm:h-8` or clean `gap-2 flex-wrap`).
     - `AITutorDrawer.tsx`: `SheetContent` constrained with `w-full sm:max-w-lg`.
  7. **Admin Portal (`AdminSidebarLayout.tsx`, `AdminHeader.tsx`, `AdminStudentsPage.tsx`, `AdminTeamPage.tsx`, `RbacAuditLogTable.tsx`, `AdminAnnouncementsPage.tsx`, `AdminLessonsPage.tsx`, `AdminQuizConfigPage.tsx`, `AdminSettingsPage.tsx`)**:
     - `AdminHeader.tsx`: sidebar toggle `min-h-11 min-w-11 sm:min-h-0 sm:min-w-0`.
     - `AdminStudentsPage`, `AdminTeamPage`, `RbacAuditLogTable`, `AdminAnnouncementsPage`: ensure parent flex/grid containers have `min-w-0` and table wrappers enforce `w-full max-w-full overflow-x-auto` so tables scroll internally rather than widening `document.documentElement.scrollWidth` past `390px`; make mobile tabs/buttons/pagination/selects `min-h-11 sm:min-h-8`.
- **Alternatives Considered**:
  - *Converting admin tables to completely separate mobile card lists*: Unnecessary maintenance duplication when clean `min-w-0` + `overflow-x-auto` table wrappers + responsive headers/controls already keep `document.documentElement.scrollWidth <= 390` while preserving dense admin workflows.
