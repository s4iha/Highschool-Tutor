---
description: "Actionable, dependency-ordered task list for Paginated Exam Review, Dedicated Exam History, Comprehensive Downloadable Lessons & Mobile-Friendly Polish"
---

# Tasks: Paginated Exam Review, Dedicated Exam History, Comprehensive Downloadable Lessons & Mobile-Friendly Polish

**Input**: Design documents from `/specs/015-exam-review-lessons-mobile/`  
**Prerequisites**: `plan.md` (required), `spec.md` (required), `research.md`, `data-model.md`, `contracts/`, `quickstart.md`

**Tests**: TDD-first is **MANDATORY** per `.specify/memory/constitution.md` (Principle V) and project `GEMINI.md` (§4). Within every phase/story, write failing unit/integration/E2E tests and watch them fail (RED) BEFORE implementing production code (GREEN).

**Organization**: Tasks are grouped by user story (`[US1]` through `[US4]`) so each story is an independently testable increment, preceded by Setup and Foundational phases and followed by Polish, Documentation & 3-Tier Verification. Zero Prisma schema migrations are required for this feature.

## Format: `[ID] [P?] [Story?] Description with file path`

- **[P]**: Can run in parallel (different files, no dependency on incomplete tasks in the same phase)
- **[Story]**: User story mapping (`[US1]`, `[US2]`, `[US3]`, `[US4]`) — used on User Story phases only
- Every task includes exact file paths and verbatim schema/validation constraints from `data-model.md` and `contracts/`

---

## Phase 1: Setup (Shared Constants & Zod Schemas)

**Purpose**: Establish shared version separation constants (`CURRENT_LESSON_MATERIAL_VERSION = "melcs-v2"` vs `CURRENT_MELC_VERSION = "melcs-v1"`) and Zod v4 validation schemas required across backend and UI stories.  
**Allocated Skills (`plan.md` Matrix)**: `speckit-implement` (`c:\Users\Dell\Desktop\highschool-tutor\.agents\skills\speckit-implement\SKILL.md`), `lean-build` (`C:\Users\Dell\.agents\skills\lean-build\SKILL.md`), `test-driven-development` (`C:\Users\Dell\.agents\skills\test-driven-development\SKILL.md`), `senior-backend` (`C:\Users\Dell\.agents\skills\senior-backend\SKILL.md`)

> **TDD Gate (RED)**: Write and run schema tests first (`T001`); confirm they fail before editing schemas (`T003`).

- [X] T001 [P] Add TDD-RED unit tests in `tests/unit/curriculum-schema.test.ts` asserting `quizSessionProgressBodySchema` accepts `activeQuestionIndex` integer `0..500` and `userAnswers` records with keys matching `/^\d+$/` mapped to `"A" | "B" | "C" | "D"`, and rejects negative/float/over-500 `activeQuestionIndex`, non-numeric keys (e.g. `"-1"`, `"abc"`), and invalid answer letters
- [X] T002 [P] Add `export const CURRENT_LESSON_MATERIAL_VERSION = "melcs-v2" as const;` while keeping `export const CURRENT_MELC_VERSION = "melcs-v1" as const;` unchanged for `CachedLesson`, `CachedQuiz`, and `scripts/build-melcs-index.ts` in `features/curriculum/types/melcs.types.ts`
- [X] T003 Add `quizSessionProgressBodySchema` (`activeQuestionIndex: z.number().int().min(0).max(500)`, `userAnswers: z.record(z.string().regex(/^\d+$/, "Question index key must be a non-negative integer string"), z.enum(["A", "B", "C", "D"]))`) in `features/curriculum/schemas/curriculum.schema.ts` (automatically re-exported via `features/curriculum/schemas/curriculum.schemas.ts`; depends on `T001`)

---

## Phase 2: Foundational (Pure Lesson Utilities, Global Print/Math Styles & Markdown Renderer)

**Purpose**: Implement zero-dependency Markdown section parsing/export helpers, global `.katex-display` mobile containment, `@media print` forced light-mode PDF handout CSS, and `MarkdownRenderer` heading anchor/table wrappers before User Story work begins.  
**Allocated Skills (`plan.md` Matrix)**: `test-driven-development` (`C:\Users\Dell\.agents\skills\test-driven-development\SKILL.md`), `frontend-ui-engineering` (`C:\Users\Dell\.agents\skills\frontend-ui-engineering\SKILL.md`), `design-taste-frontend` (`C:\Users\Dell\.agents\skills\design-taste-frontend\SKILL.md`), `color-theory` (`C:\Users\Dell\.agents\skills\color-theory\SKILL.md`), `dark-mode-generation` (`C:\Users\Dell\.agents\skills\dark-mode-generation\SKILL.md`), `safe-refactor` (`C:\Users\Dell\.agents\skills\safe-refactor\SKILL.md`)

> **TDD Gate (RED)**: Author and verify RED tests in `T004` before implementing `T005`.

- [X] T004 Create TDD-RED unit test suite in `tests/unit/lesson-export-and-sections.test.ts` validating `slugifyLessonHeading`, `parseLessonSections` (extracting `id`, cleaned `heading`, `level: 2 | 3`, `kind: LessonSectionKind` across `"objectives" | "concepts" | "examples" | "pitfalls" | "takeaways" | "self-check" | "general"`, and `bodyMarkdown`), `buildLessonMarkdownFilename` (kebab-case `.md` filename from `subjectSlug`, `lessonNumber`, `lessonTitle`), and `buildLessonMarkdownDownload` (DepEd subject metadata header, CG codes, official MELCs, full lesson content, and non-duplicated Key Takeaways)
- [X] T005 [P] Implement pure Markdown section parser (`LessonSectionKind`, `ParsedLessonSection`, `slugifyLessonHeading`, `parseLessonSections`) in `features/curriculum/utils/lesson-sections.ts` and pure Markdown export formatter (`buildLessonMarkdownFilename`, `buildLessonMarkdownDownload`) in `features/curriculum/utils/lesson-export.ts` (verify `T004` passes GREEN)
- [X] T006 [P] Update `app/globals.css` with `.katex-display { overflow-x: auto; overflow-y: hidden; max-width: 100%; }` horizontal containment and comprehensive `@media print` PDF handout rules (`@page { margin: 16mm; }`; hiding `header`, `aside`, `nav`, `footer`, `.no-print`, and FABs; forcing light print colors `color: #000 !important; background: #fff !important;` and light CSS variables even when `.dark` is active; preserving `.katex` math in `#000`; `break-inside: avoid` on callout/example cards), and update `shared/components/ui/MarkdownRenderer.tsx` with optional heading anchor IDs (`enableHeadingIds?: boolean` aligned with `slugifyLessonHeading`) plus `overflow-x-auto max-w-full` wrappers on `table` and `pre` blocks

**Checkpoint**: Setup & Foundational prerequisites are complete — User Stories `US1`–`US4` can now proceed.

---

## Phase 3: User Story 1 — Paginated Exam Answer Review & Accidental Tab-Close Recovery (Priority: P1) 🎯 MVP

**Goal**: Paginate completed `ExamReview` at 5 items per page (`EXAM_REVIEW_PAGE_SIZE = 5`) with `Previous`/`Next` controls, windowed numbered page buttons, a quick item-jump `<select>` preserving original 1-based `Item #N` numbers, and `"Wrong only"` resetting `currentPage` to `1`. Eliminate lost answers on sudden tab close/hide via a dedicated `POST /api/v1/curriculum/quiz-sessions/[sessionId]/progress` keepalive/sendBeacon endpoint, `pagehide`/`visibilitychange` synchronous flushing, conditional `beforeunload` warning while unsubmitted, and Study Mode `sessionId` URL sync for reload recovery.  
**Allocated Skills (`plan.md` Matrix)**: `test-driven-development` (`C:\Users\Dell\.agents\skills\test-driven-development\SKILL.md`), `senior-backend` (`C:\Users\Dell\.agents\skills\senior-backend\SKILL.md`), `security-and-hardening` (`C:\Users\Dell\.agents\skills\security-and-hardening\SKILL.md`), `frontend-ui-engineering` (`C:\Users\Dell\.agents\skills\frontend-ui-engineering\SKILL.md`), `design-taste-frontend` (`C:\Users\Dell\.agents\skills\design-taste-frontend\SKILL.md`), `color-theory` (`C:\Users\Dell\.agents\skills\color-theory\SKILL.md`), `dark-mode-generation` (`C:\Users\Dell\.agents\skills\dark-mode-generation\SKILL.md`), `full-output-enforcement` (`C:\Users\Dell\.agents\skills\full-output-enforcement\SKILL.md`), `speckit-implement` (`c:\Users\Dell\Desktop\highschool-tutor\.agents\skills\speckit-implement\SKILL.md`), `lean-build` (`C:\Users\Dell\.agents\skills\lean-build\SKILL.md`)

**Independent Test**: Complete a 15-item exam, verify Page 1 shows items 1–5 with page controls (`1`, `2`, `3`), jump to Page 3, toggle `"Wrong only"` and verify pagination recalculates and resets to Page 1 while keeping original 1-based `Item #N` numbers. Start another quiz/exam, answer an item, immediately hide/close or reload the tab, and verify the answer and question index survive; submit and close the tab, then reopen the attempt from Exam History.

### Tests for User Story 1 (TDD-First — Write & Verify RED Before Implementation) ⚠️

- [X] T007 [P] [US1] Extend unit tests in `tests/unit/exam-review.test.tsx` verifying `EXAM_REVIEW_PAGE_SIZE = 5`, `useExamReviewStore` (`currentPage` default `1`, `setCurrentPage` clamping `>= 1`, `setWrongOnly` resetting `currentPage` to `1`, `resetForSession` resetting both `wrongOnly: false` and `currentPage: 1`), `ExamReview` rendering max 5 items/page, `Previous`/`Next` disabled boundaries, windowed page buttons (`aria-current="page"`), quick item-jump `<select aria-label="Jump to item">` navigating across pages, `"Wrong only"` resetting from Page 3 to Page 1 while preserving original 1-based `Item #N`, and hiding pagination controls when `visibleItems.length <= 5`
- [X] T008 [P] [US1] Create integration tests (US1 beacon section) in `tests/integration/quiz-progress-beacon-and-lesson-upgrade.integration.test.ts` testing `POST /api/v1/curriculum/quiz-sessions/[sessionId]/progress`: `401` unauthenticated, `404` unknown session, `403` wrong user ownership, `400` malformed JSON or invalid Zod `quizSessionProgressBodySchema` body, `200 { success: true }` for both `application/json` and `text/plain` `sendBeacon` bodies (clamping `activeQuestionIndex` to `[0, Math.max(0, session.questionCount - 1)]` and filtering `userAnswers` keys to `0 <= Number(k) < session.questionCount`), and `200 { success: true, ignored: true, reason: "already_completed" }` when `completedAt !== null` without mutating answers or score
- [X] T009 [P] [US1] Extend Playwright E2E tests (US1 scenarios) in `tests/e2e/quarterly-exam-review.spec.ts` covering 15-item `ExamReview` pagination (5 items/page, `Previous`/`Next`, numbered page buttons, quick item-jump, `"Wrong only"` reset from Page 3 to Page 1), immediate `pagehide`/`visibilitychange` beacon flush on answer selection before reload/close, Study Mode `?sessionId=...` URL sync reload recovery, conditional `beforeunload` warning while unsubmitted, and reopening a just-submitted attempt from Exam History

### Implementation for User Story 1

- [X] T010 [P] [US1] Export `EXAM_REVIEW_PAGE_SIZE = 5 as const` and extend `ExamReviewStoreState` in `features/curriculum/hooks/useExamReviewStore.ts` with `currentPage: number` (default `1`), `setWrongOnly: (wrongOnly) => set({ wrongOnly, currentPage: 1 })`, `setCurrentPage: (page) => set({ currentPage: Math.max(1, Math.floor(page)) })`, and `resetForSession` resetting `{ activeSessionId: sessionId, wrongOnly: false, currentPage: 1 }` on session change
- [X] T011 [P] [US1] Create Next.js 16 Route Handler `POST /api/v1/curriculum/quiz-sessions/[sessionId]/progress` in `app/api/v1/curriculum/quiz-sessions/[sessionId]/progress/route.ts` with async `params: Promise<{ sessionId: string }>`, raw `await req.text()` + `JSON.parse` supporting `application/json` and `text/plain` `sendBeacon` payloads, `getCurrentUser()` `401` guard, `prisma.quizSession.findUnique` `404` check, `session.userId === sessionUser.id` `403` check, `quizSessionProgressBodySchema` `400` validation, `session.completedAt !== null` `200 { success: true, ignored: true, reason: "already_completed" }` guard, server-side clamping/filtering to `[0, questionCount - 1]`, and `prisma.quizSession.update`
- [X] T012 [US1] Update `features/curriculum/components/ExamReview.tsx` (depends on `T010`) to read `currentPage` and `setCurrentPage` from `useExamReviewStore`, clamp `safePage` to `1..totalPages`, slice `visibleItems` by `EXAM_REVIEW_PAGE_SIZE = 5`, render `Showing {start}–{end} of {visibleItems.length} items` + quick item-jump `<select aria-label="Jump to item">` (switching page and scrolling `#exam-review-item-{originalNumber}` into view), render pagination bar (`Previous`, windowed page numbers with `aria-current="page"`, `Next`) with `min-h-[44px] sm:min-h-9` mobile targets only when `visibleItems.length > 5`, and hide pagination cleanly when `<= 5` or 100% `"Wrong only"` empty state
- [X] T013 [US1] Update `features/curriculum/components/QuizRunner.tsx` (depends on `T011`) to maintain synchronous `latestProgressRef` on option selection and question navigation, track `isSubmittingRef` and cancel the pending 300ms `saveQuizProgressAction` debounce timer when `handleSubmitExam` begins, invoke `flushProgressBeacon()` (`navigator.sendBeacon` `Blob` with `fetch(..., { method: "POST", keepalive: true })` fallback) on `pagehide` and `visibilitychange` (`document.visibilityState === "hidden"`), register conditional `beforeunload` warning when `sessionId && !isSubmitted && !loading && !isSubmittingRef.current && Object.keys(latestProgressRef.current.userAnswers).length > 0`, and sync Study Mode `sessionId` into browser history via `window.history.replaceState` upon `createQuizSessionAction` success

**Checkpoint**: User Story 1 (MVP — paginated review + tab-close recovery) is functional and independently testable.

---

## Phase 4: User Story 2 — Dedicated Exam History Page & Aligned Subject Header CTA (Priority: P1)

**Goal**: Remove the inline `<ExamHistoryCard />` from `LessonList.tsx`, align the subject header action bar on a single desktop row (`"Take Quarterly Exam"` / `"Take Semester Exam"`, compact `"Exam History"` button with attempt/best score pill, `"Upgrade Plan"` when unsubscribed, and `"Sync"`) with item count & duration as subtle caption metadata, and launch a dedicated `/curriculum/[slug]/exam/history` route backed by `ExamHistoryView` (`10` attempts/page pagination, Best Score, Latest Score, DepEd DO 015 s. 2026 transmuted grades, `"Review Answers"`, and `"Retake Exam"`).  
**Allocated Skills (`plan.md` Matrix)**: `test-driven-development` (`C:\Users\Dell\.agents\skills\test-driven-development\SKILL.md`), `frontend-ui-engineering` (`C:\Users\Dell\.agents\skills\frontend-ui-engineering\SKILL.md`), `design-taste-frontend` (`C:\Users\Dell\.agents\skills\design-taste-frontend\SKILL.md`), `color-theory` (`C:\Users\Dell\.agents\skills\color-theory\SKILL.md`), `dark-mode-generation` (`C:\Users\Dell\.agents\skills\dark-mode-generation\SKILL.md`), `full-output-enforcement` (`C:\Users\Dell\.agents\skills\full-output-enforcement\SKILL.md`), `speckit-implement` (`c:\Users\Dell\Desktop\highschool-tutor\.agents\skills\speckit-implement\SKILL.md`), `safe-refactor` (`C:\Users\Dell\.agents\skills\safe-refactor\SKILL.md`)

**Independent Test**: Open a JHS and SHS subject page on desktop and mobile; verify `"Take Quarterly Exam"` / `"Take Semester Exam"`, `"Exam History"`, and `"Sync"` align cleanly with subtle item/duration caption and no inline `ExamHistoryCard` cluttering the lesson list. Click `"Exam History"` to navigate to `/curriculum/[slug]/exam/history`, verify Best Score, Latest Score, DepEd transmuted grades, 10/page pagination when >10 attempts, `"Review Answers"`, and `"Retake Exam"`.

### Tests for User Story 2 (TDD-First — Write & Verify RED Before Implementation) ⚠️

- [X] T014 [P] [US2] Create unit tests in `tests/unit/exam-history-and-header.test.tsx` asserting `<ExamHistoryView />` renders Best Score & Latest Score cards with DepEd DO 015 s. 2026 transmutation grades, paginates attempt rows at `10` per page (`Previous`/`Next`), links `"Review Answers"` to `/curriculum/${slug}/exam?sessionId=${sessionId}`, enforces `isEntitledToExam` on `"Retake Exam"` (opening `UpgradeModal` when locked), renders encouraging empty state when `attempts.length === 0`, and asserting `<LessonList />` removes inline `<ExamHistoryCard />`, renders concise `"Take Quarterly Exam"` / `"Take Semester Exam"` CTA + `"Exam History"` link button + subtle caption metadata
- [X] T015 [P] [US2] Extend Playwright E2E scenarios (US2 scenarios) in `tests/e2e/quarterly-exam-review.spec.ts` verifying desktop (`1280×800`) single-row header alignment (`Take Quarterly/Semester Exam`, `Exam History`, `Sync`) and mobile (`390×844`) clean wrapping, absence of inline `ExamHistoryCard` on `/curriculum/[slug]`, and `/curriculum/[slug]/exam/history` displaying Best/Latest scores, past attempt list, `"Review Answers"` navigation into paginated `ExamReview`, and `"Retake Exam"`

### Implementation for User Story 2

- [X] T016 [P] [US2] Create `features/curriculum/components/ExamHistoryView.tsx` querying `useSubjectExamHistoryQuery(subject.slug)`, displaying Back to `{subject.name}` breadcrumb, Best Score & Latest Score summary cards (raw `score/total`, DepEd DO 015 s. 2026 `transmutedGrade`, `remarks`, timestamp), `10`-per-page paginated attempt list (`Previous`/`Next` when `attempts.length > 10`) with `"Review Answers"` links (`/curriculum/${subject.slug}/exam?sessionId=${attempt.sessionId}`), `"Retake Exam"` / `"Take Quarterly Exam"` / `"Take Semester Exam"` CTA (navigating to `/curriculum/${subject.slug}/exam` if entitled or opening `UpgradeModal`), and encouraging empty state when `attempts.length === 0`
- [X] T017 [US2] Create Next.js 16 page route `app/(dashboard)/curriculum/[slug]/exam/history/page.tsx` (depends on `T016`) with async `params: Promise<{ slug: string }>`, `generateMetadata`, `SUBJECT_BY_SLUG.get(slug)` -> `notFound()`, server resolution of `getCurrentUser()`, `isAdmin`, active `Subscription`, `AdminConfig.trialDurationDays`, and `isEntitledToExam = canAccessExamMode(isSubscribed, isAdmin, trialStatus.isTrialActive)`, rendering `<CurriculumGuard><ExamHistoryView subject={subject} isEntitledToExam={isEntitledToExam} /></CurriculumGuard>`
- [X] T018 [US2] Update `features/curriculum/components/LessonList.tsx` to remove `<ExamHistoryCard />`, align `"Take Quarterly Exam"` (JHS) / `"Take Semester Exam"` (SHS), compact `"Exam History"` link (`/curriculum/${subject.slug}/exam/history` with attempt count or best score pill from `useSubjectExamHistoryQuery`), `"Upgrade Plan"` (when `!effectiveIsSubscribed`), and `"Sync"` onto a single desktop row (`min-h-[44px] sm:min-h-9` on mobile), and move `{examModeQuestionCount} Items • {examModeTimeLimitMinutes > 0 ? "${examModeTimeLimitMinutes} mins" : "Untimed"}` into a subtle caption beneath the action row (delete orphaned `features/curriculum/components/ExamHistoryCard.tsx` once unreferenced)

**Checkpoint**: User Stories 1 and 2 are functional and independently testable.

---

## Phase 5: User Story 3 — Comprehensive MELCs Study Lessons (`melcs-v2`), Full-Page Lesson Reader & Downloads (Priority: P1)

**Goal**: Replace the cramped `LessonReaderModal` with a dedicated full-page Lesson Reader (`/curriculum/[slug]/lesson/[lesson]`, `LessonReaderView.tsx`) featuring DepEd MELCs alignment header, Table of Contents / section jump nav, styled section callouts, `"Take Practice Quiz"` Study Mode CTA, `"Download PDF Handout"` (`window.print()` + `@media print`), and `"Download Markdown"` (`.md` via `lesson-export.ts`). Upgrade lesson generation (`melcs-v2`) to comprehensive 6-section MELCs modules and auto-upgrade uncurated `"melcs-v1"` `LessonMaterial` rows on next view while leaving `isAdminCurated: true` lessons and `CachedLesson`/`CachedQuiz` (`"melcs-v1"`) untouched.  
**Allocated Skills (`plan.md` Matrix)**: `test-driven-development` (`C:\Users\Dell\.agents\skills\test-driven-development\SKILL.md`), `senior-backend` (`C:\Users\Dell\.agents\skills\senior-backend\SKILL.md`), `security-and-hardening` (`C:\Users\Dell\.agents\skills\security-and-hardening\SKILL.md`), `frontend-ui-engineering` (`C:\Users\Dell\.agents\skills\frontend-ui-engineering\SKILL.md`), `design-taste-frontend` (`C:\Users\Dell\.agents\skills\design-taste-frontend\SKILL.md`), `color-theory` (`C:\Users\Dell\.agents\skills\color-theory\SKILL.md`), `dark-mode-generation` (`C:\Users\Dell\.agents\skills\dark-mode-generation\SKILL.md`), `full-output-enforcement` (`C:\Users\Dell\.agents\skills\full-output-enforcement\SKILL.md`), `speckit-implement` (`c:\Users\Dell\Desktop\highschool-tutor\.agents\skills\speckit-implement\SKILL.md`), `safe-refactor` (`C:\Users\Dell\.agents\skills\safe-refactor\SKILL.md`)

**Independent Test**: Click `"View Lesson"` on Lesson 1 of any subject to open `/curriculum/[slug]/lesson/1`; confirm comprehensive 6-section content, MELCs alignment header, Table of Contents jump links, `"Take Practice Quiz"`, `"Download Markdown"`, and `"Download PDF Handout"` (light ink print CSS even in dark mode). Verify an unentitled user visiting `/curriculum/[slug]/lesson/4` redirects to `/curriculum/[slug]?upgrade=true&lesson=4`, and verify uncurated `"melcs-v1"` `LessonMaterial` upgrades to `"melcs-v2"` while `isAdminCurated: true` rows stay preserved.

### Tests for User Story 3 (TDD-First — Write & Verify RED Before Implementation) ⚠️

- [X] T019 [P] [US3] Update unit tests in `tests/unit/melcs-prompts.test.ts` (asserting the 6 comprehensive `buildLessonContentPrompt` sections: `## 1. Learning Objectives & MELC Targets`, `## 2. Core Concepts & Detailed Explanations`, `## 3. Philippine-Context Worked Examples` with >= 3 examples, `## 4. Common Pitfalls & Study Tips`, `## 5. Key Takeaways`, `## 6. Self-Check Questions` with 3–5 items & answer keys), `tests/unit/curation-protection.test.ts` (updating expected `LessonMaterial` version assertions from `"melcs-v1"` to `CURRENT_LESSON_MATERIAL_VERSION = "melcs-v2"` and proving uncurated `"melcs-v1"` upgrades while `isAdminCurated: true` skips untouched), and `tests/unit/singleFlightAndCacheShortCircuit.test.ts` (aligning `LessonMaterial` short-circuit fixture to `"melcs-v2"`, keeping `CachedLesson`/`CachedQuiz` at `"melcs-v1"`, and asserting legacy uncurated `"melcs-v1"` `LessonMaterial` triggers upgrade)
- [X] T020 [P] [US3] Extend `tests/integration/quiz-progress-beacon-and-lesson-upgrade.integration.test.ts` (US3 section) verifying `getLessonMaterialAction` auto-upgrades an uncurated `melcVersion: "melcs-v1"` `LessonMaterial` row to `CURRENT_LESSON_MATERIAL_VERSION = "melcs-v2"`, preserves an `isAdminCurated: true` (`melcVersion: "melcs-v1"`) row with zero AI calls, and enforces `LOCKED_LESSON` / `TRIAL_EXPIRED` entitlement gates for unentitled students on Lesson 4+
- [X] T021 [P] [US3] Create Playwright E2E tests (US3 scenarios) in `tests/e2e/lesson-reader-and-mobile-audit.spec.ts` verifying `"View Lesson"` navigates from `/curriculum/[slug]` to `/curriculum/[slug]/lesson/1`, `LessonReaderView` renders MELCs header, TOC jump links, section callouts, `"Take Practice Quiz"` modal, `"Download Markdown"` `.md` trigger, `"Download PDF Handout"` print stylesheet (including dark mode ink override), and unentitled access to `/curriculum/[slug]/lesson/4` redirects to `/curriculum/${slug}?upgrade=true&lesson=4`

### Implementation for User Story 3

- [X] T022 [P] [US3] Upgrade `buildLessonContentPrompt` in `features/curriculum/api/gemini-service.ts` to inject `LessonMelcBundle` standards, CG codes, and competencies and instruct Gemini to emit `# ${lessonTitle}`, `**Overview & DepEd Learning Targets**`, `## 1. Learning Objectives & MELC Targets`, `## 2. Core Concepts & Detailed Explanations`, `## 3. Philippine-Context Worked Examples` (at least 3 step-by-step worked examples), `## 4. Common Pitfalls & Study Tips`, `## 5. Key Takeaways`, and `## 6. Self-Check Questions` (3–5 practice items with concise answer keys)
- [X] T023 [US3] Update `features/curriculum/actions/lesson-material.actions.ts` (depends on `T002`, `T022`) to align `LessonMaterial` exclusively with `CURRENT_LESSON_MATERIAL_VERSION = "melcs-v2"` (`dbMaterial.isAdminCurated === true || dbMaterial.melcVersion === CURRENT_LESSON_MATERIAL_VERSION`, removing legacy `"melcs-v1"` / `undefined` bypasses so uncurated `"melcs-v1"` and `null` rows auto-upgrade on next view), resolve `maxFreeLessons` and `trialDurationDays` from `AdminConfig` in the entitlement check, persist `melcVersion: CURRENT_LESSON_MATERIAL_VERSION` in `getLessonMaterialAction`, `saveLessonMaterialAction` (`create`), and `generateLessonMaterialAiAction`, keep `CachedLesson` checks in `regenerateSubjectLessonsMelcsAction` on `CURRENT_MELC_VERSION` (`"melcs-v1"`), and upgrade `buildMelcStudyGuideFallback` to emit all 6 comprehensive sections (`melcVersion: null` on fallback)
- [X] T024 [P] [US3] Update `scripts/pregenerate-melcs-lessons.ts` so `LessonMaterial` staleness checks and upserts use `CURRENT_LESSON_MATERIAL_VERSION` (`"melcs-v2"`) while `CachedLesson` and `CachedQuiz` remain on `CURRENT_MELC_VERSION` (`"melcs-v1"`) and `isAdminCurated: true` continues skipping unless `--force-curated`, and update `features/admin/components/lessons/AdminLessonsPage.tsx` badge checks to compare against `CURRENT_LESSON_MATERIAL_VERSION` (`"MELCs v2"` vs `"Legacy / v1"` vs `"Admin Curated"`)
- [X] T025 [US3] Create `features/curriculum/components/LessonReaderView.tsx` (depends on `T005`, `T006`, `T023`) querying `["lesson-material", subject.slug, lessonNumber]` (`getLessonMaterialAction`) and `["lessons", subject.slug]` (`getLessonsAction`), rendering breadcrumb `Back to ${subject.name}`, action toolbar (`"Download PDF Handout"` invoking `window.print()`, `"Download Markdown"` downloading `.md` Blob via `lesson-export.ts`, `"Take Practice Quiz"` opening the Study Mode question-count selector `5, 10, 15, 20` Qs -> `/curriculum/${subject.slug}/quiz/${lessonNumber}?mode=study&count=${count}`, and `"AI Study Prompts"`), print-only DepEd header (`hidden print:block`), official DepEd MELCs alignment header card, `lg:grid-cols-12` reading workspace (`lg:col-span-3` sticky desktop TOC + `lg:hidden` collapsible mobile TOC via `parseLessonSections`, `lg:col-span-9` styled section callout cards with `MarkdownRenderer` `enableHeadingIds`), comprehensive loading skeleton, and bottom `Previous Lesson` / `Next Lesson` stepper
- [X] T026 [US3] Create Next.js 16 page route `app/(dashboard)/curriculum/[slug]/lesson/[lesson]/page.tsx` (depends on `T025`) with async `params: Promise<{ slug: string; lesson: string }>`, `generateMetadata`, validating `SUBJECT_BY_SLUG.get(slug)` and `1 <= lessonNumber <= 30` (`notFound()`), checking `getCurrentUser()`, `isAdmin`, active `Subscription`, `AdminConfig` (`maxFreeLessons`, `trialDurationDays`), and `canAccessLesson(lessonNumber, isSubscribed, maxFreeLessons, trialStatus.isTrialActive, trialStatus.isExpired)` (redirecting locked lessons to `/curriculum/${slug}?upgrade=true&lesson=${lessonNumber}`), and rendering `<CurriculumGuard><LessonReaderView subject={subject} lessonNumber={lessonNumber} /></CurriculumGuard>`
- [X] T027 [US3] Update `features/curriculum/components/LessonList.tsx` (sequential after `T018`; depends on `T026`) to remove `<LessonReaderModal />` and `selectedLessonForReading` state, and navigate unlocked lesson card clicks and `"View Lesson"` links directly to `/curriculum/${subject.slug}/lesson/${lesson.number}` while preserving `"Take Quiz"` Study Mode modal, locked lesson `UpgradeModal` interception, and `?reconfigure=` handling (delete orphaned `features/curriculum/components/LessonReaderModal.tsx` once unreferenced)

**Checkpoint**: User Stories 1, 2, and 3 (all P1 features) are complete and independently testable.

---

## Phase 6: User Story 4 — Site-Wide `390×844` Mobile-Friendly Audit & Polish (Priority: P2)

**Goal**: Audit and fix every core public, auth, student, and admin route—Landing, Login/Register/Auth, Student Dashboard, Curriculum Catalog, Subject Page, Full-Page Lesson Reader, Quiz/Exam Runner, Paginated Answer Review, Exam History, and Admin Portal—at `390×844` mobile viewport for zero horizontal overflow (`scrollWidth <= 390`), zero overlapping header/ThemeToggle elements, contained scrollable tables/KaTeX equations, and `>= 44px` (`min-h-11` / `size-11`) mobile touch targets.  
**Allocated Skills (`plan.md` Matrix)**: `redesign-existing-projects` (`C:\Users\Dell\.agents\skills\redesign-existing-projects\SKILL.md`), `frontend-ui-engineering` (`C:\Users\Dell\.agents\skills\frontend-ui-engineering\SKILL.md`), `design-taste-frontend` (`C:\Users\Dell\.agents\skills\design-taste-frontend\SKILL.md`), `color-theory` (`C:\Users\Dell\.agents\skills\color-theory\SKILL.md`), `dark-mode-generation` (`C:\Users\Dell\.agents\skills\dark-mode-generation\SKILL.md`), `surgical-patch` (`C:\Users\Dell\.agents\skills\surgical-patch\SKILL.md`), `test-driven-development` (`C:\Users\Dell\.agents\skills\test-driven-development\SKILL.md`)

**Independent Test**: Run Playwright across all audited public, auth, student, and admin routes at `390×844` viewport; verify `document.documentElement.scrollWidth <= window.innerWidth`, zero overlapping `ThemeToggle` or clipped action buttons, internal horizontal scroll inside `.katex-display` and table wrappers, and `>= 44px` height on primary mobile interactive controls.

### Tests for User Story 4 (TDD-First — Write & Verify RED Before Implementation) ⚠️

- [X] T028 [P] [US4] Extend Playwright E2E suite in `tests/e2e/lesson-reader-and-mobile-audit.spec.ts` (US4 `390×844` mobile audit) asserting `document.documentElement.scrollWidth <= window.innerWidth`, zero overlap/clipping on `AuthPage` `ThemeToggle` vs `"Register"`/`"Log In"`, and `boundingBox().height >= 44` on primary mobile interactive controls across `/`, `/login`, `/register`, `/dashboard`, `/curriculum`, `/curriculum/g7-q1-math`, `/curriculum/g7-q1-math/lesson/1`, `/curriculum/g7-q1-math/quiz/1`, `/curriculum/g7-q1-math/exam`, `/curriculum/g7-q1-math/exam/history`, and Admin Portal routes (`/admin`, `/admin/students`, `/admin/lessons`, `/admin/quiz-config`, `/admin/announcements`, `/admin/team`, `/admin/settings`)

### Implementation for User Story 4

- [X] T029 [P] [US4] Polish Landing & Public Catalog mobile layouts (`390×844`): update `shared/components/layout/Navbar.tsx` (`size-11 lg:hidden` mobile menu button), `features/landing/components/HeroSection.tsx` (`max-w-full whitespace-normal text-center` eyebrow badge wrapping and bounding floating cards/glows inside `overflow-x-clip`), `features/landing/components/MelcsAlignmentSection.tsx` (badge wrapping), `features/landing/components/TrialNoticeSection.tsx` (`min-h-11` CTA & blur containment), `features/landing/components/Footer.tsx` (mobile spacing/wrapping), and `features/curriculum/components/PublicSubjectCatalog.tsx` (`min-h-11 sm:min-h-9` mobile filter controls)
- [X] T030 [P] [US4] Polish Auth mobile layouts (`390×844`): update `features/auth/components/AuthPage.tsx` (add `pt-14 sm:pt-4` header clearance from fixed `ThemeToggle` so `"Register"` / `"Log In"` never collide, `h-11 sm:h-10` inputs & submit/OAuth buttons, `min-h-11 sm:min-h-auto` link tap target), and verify `h-11 sm:h-10` controls & zero overflow in `features/auth/components/ForgotPasswordForm.tsx`, `features/auth/components/ResetPasswordForm.tsx`, and `features/auth/components/VerifyEmailView.tsx`
- [X] T031 [P] [US4] Polish Dashboard & Curriculum Catalog mobile layouts (`390×844`): update `features/dashboard/components/DashboardHeader.tsx` (`min-h-11 min-w-11 sm:min-h-0 sm:min-w-0` menu toggle & `w-10 h-10 sm:w-9 sm:h-9` header buttons), `features/dashboard/components/DashboardSidebar.tsx` (`min-h-11` mobile nav items), `features/dashboard/components/StudentDashboardView.tsx` (stack Exam History cards `flex-col sm:flex-row sm:items-center`, `min-h-11 sm:min-h-8` `"Review Answers"`, `pb-24 sm:pb-6` FAB bottom clearance), `features/curriculum/components/ActiveQuizResumptionCard.tsx` (`min-h-11 sm:min-h-8` action buttons), and `features/curriculum/components/SubjectCatalog.tsx` (`grid grid-cols-3 sm:inline-flex` segmented level switch and `w-full sm:w-auto min-h-11 sm:min-h-9` `<select>` filters)
- [X] T032 [P] [US4] Polish Subject, Lesson, Quiz/Exam Runner, Answer Review & Exam History mobile controls (`390×844`; sequential after `US1`–`US3` component work): update `features/curriculum/components/GradeTermPicker.tsx` & `features/curriculum/components/SubjectWeakPointsCard.tsx` (`min-h-11 sm:min-h-8` buttons & wrap safety), `features/curriculum/components/QuizRunner.tsx` (`h-11 sm:h-8` sticky mobile bottom `Previous`/`Next`/`Finish & Submit` footer buttons, `min-h-11` option buttons, `min-h-11 sm:min-h-8` Row 2 AI controls), `features/curriculum/components/TranslationControls.tsx` (`h-11 sm:h-8` mobile selector container), `features/curriculum/components/AITutorDrawer.tsx` (`w-full sm:max-w-lg` sheet width & overflow containment), and verify `LessonList.tsx`, `LessonReaderView.tsx`, `ExamReview.tsx`, and `ExamHistoryView.tsx` enforce `min-h-11 sm:min-h-9` primary mobile touch targets and zero overflow
- [X] T033 [P] [US4] Polish Admin Portal mobile layouts & tables (`390×844`): update `features/admin/components/AdminHeader.tsx` (`min-h-11 min-w-11 sm:min-h-0 sm:min-w-0` sidebar toggle), `features/admin/components/AdminSidebarLayout.tsx` (`min-w-0 overflow-x-clip` main wrapper & drawer bounds), and audit `features/admin/components/students/AdminStudentsPage.tsx`, `features/admin/components/team/AdminTeamPage.tsx`, `features/admin/components/team/RbacAuditLogTable.tsx`, `features/admin/components/announcements/AdminAnnouncementsPage.tsx`, `features/admin/components/lessons/AdminLessonsPage.tsx`, `features/admin/components/quiz-config/AdminQuizConfigPage.tsx`, and `features/admin/components/settings/AdminSettingsPage.tsx` so every flex/grid container sets `min-w-0`, every `<table>` wrapper enforces `w-full max-w-full overflow-x-auto`, and mobile tabs/selects/pagination buttons use `min-h-11 sm:min-h-8`

**Checkpoint**: All 4 user stories (US1–US4) are implemented and mobile-audited at `390×844`.

---

## Phase 7: Polish, Documentation Updates & 3-Tier QA Verification

**Purpose**: Synchronize project documentation (`docs/`), verify architectural/security compliance, pass all 3 testing tiers plus static checks (`tsc`, `lint`, `build`), validate `quickstart.md` scenarios, and record completion in `TASK-045` & `docs/backlog.md`.  
**Allocated Skills (`plan.md` Matrix)**: `verify-and-stop` (`C:\Users\Dell\.agents\skills\verify-and-stop\SKILL.md`), `code-review-and-quality` (`C:\Users\Dell\.agents\skills\code-review-and-quality\SKILL.md`), `systematic-debugging` (`C:\Users\Dell\.agents\skills\systematic-debugging\SKILL.md`), `atomic-commit` (`C:\Users\Dell\.gemini\config\skills\atomic-commit\SKILL.md`), `pr-creator` (`C:\Users\Dell\.gemini\config\skills\pr-creator\SKILL.md`)

- [X] T034 [P] Update project documentation: add `POST /api/v1/curriculum/quiz-sessions/[sessionId]/progress` contract to `docs/api-reference/api-endpoints.md`; document `CURRENT_LESSON_MATERIAL_VERSION = "melcs-v2"` vs `CURRENT_MELC_VERSION = "melcs-v1"` separation, unload keepalive/sendBeacon recovery, full-page Lesson Reader + PDF/Markdown export, and dedicated Exam History route in `docs/architecture/system-architecture.md`; update `LessonMaterial.melcVersion` version reference to `"melcs-v2"` (while noting `CachedLesson`/`CachedQuiz` remain `"melcs-v1"`) in `docs/database-schema/prisma-schema-reference.md`
- [X] T035 Run 5-axis code review (`code-review-and-quality`) across all changed files verifying strict FDA boundaries, zero `useEffect` TanStack-Query-to-Zustand sync, zero `.env*` exposure, `isAdminCurated: true` preservation, legacy per-lesson exam exclusion, and zero leftover references to removed `ExamHistoryCard` / `LessonReaderModal`
- [X] T036 Execute full automated verification suite sequentially after final edits and resolve any failures via `systematic-debugging`: `npx tsc --noEmit`, `npm run lint`, `npm run test:unit`, `npm run test:integration`, `npm run build`, and `npm run test:e2e` (verifying desktop + `390×844` mobile assertions)
- [X] T037 Validate `specs/015-exam-review-lessons-mobile/quickstart.md` end-to-end scenarios, mark verification checkboxes in `docs/tasks/TASK-045-exam-review-lessons-mobile.md`, and append a dated completion entry summarizing changes, modified/added files, and exact observed verification counts to `docs/backlog.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — start immediately (`T001` [P] & `T002` [P] -> `T003`).
- **Phase 2 (Foundational)**: Depends on Phase 1 completion (`T004` RED -> `T005` [P], `T006` [P]). Blocks `US1`–`US4` until complete.
- **Phase 3 (US1 — P1 MVP)**: Depends on Phase 1 & Phase 2 (`T003`, `T006`). Independent of `US2`, `US3`, `US4`.
- **Phase 4 (US2 — P1)**: Depends on Phase 1 & Phase 2. `T018` (`LessonList.tsx`) updates the subject header and removes `ExamHistoryCard`.
- **Phase 5 (US3 — P1)**: Depends on Phase 1 & Phase 2 (`T002`, `T005`, `T006`). `T027` (`LessonList.tsx`) runs sequentially after `T018` (`US2`) to avoid merge conflicts on `LessonList.tsx`.
- **Phase 6 (US4 — P2)**: Runs after `US1`–`US3` component modifications (`T012`, `T013`, `T016`, `T018`, `T025`, `T027`) complete so mobile polish (`T032` on `QuizRunner.tsx`, `ExamReview.tsx`, `LessonList.tsx`, `LessonReaderView.tsx`, `ExamHistoryView.tsx`) applies cleanly without overwrite races; `T029`, `T030`, `T031`, `T033` touch disjoint domain files and can execute in parallel with `T032`.
- **Phase 7 (Polish & 3-Tier QA)**: Depends on all desired user stories (`US1`–`US4`) being complete (`T034` [P] & `T035` -> `T036` -> `T037`).

### Parallel Opportunities

- **Setup & Foundational**: `T001` & `T002` run in parallel; `T005` & `T006` run in parallel after `T004`.
- **US1**: `T007`, `T008`, `T009` (all 3 test files) run in parallel; `T010` (`useExamReviewStore.ts`) & `T011` (`progress/route.ts`) run in parallel; `T012` (`ExamReview.tsx`) & `T013` (`QuizRunner.tsx`) run in parallel once `T010` & `T011` finish.
- **US2**: `T014` & `T015` (tests) run in parallel; `T016` (`ExamHistoryView.tsx`) runs independently before `T017` (`history/page.tsx`).
- **US3**: `T019`, `T020`, `T021` (tests) run in parallel; `T022` (`gemini-service.ts`) & `T024` (`pregenerate-melcs-lessons.ts` + `AdminLessonsPage.tsx`) run in parallel; `T025` -> `T026` -> `T027` complete the full-page reader pipeline.
- **US4**: `T028` (E2E mobile test) runs first RED, then `T029` (Landing/Public), `T030` (Auth), `T031` (Dashboard/Catalog), `T032` (Curriculum Runner/Review/Reader/History), and `T033` (Admin Portal) execute in parallel across 5 disjoint file groups.
- **Cross-Story Parallelism**: After Phase 2, `US1` (`T007`–`T013`), `US2` (`T014`–`T018`), and `US3` backend/reader (`T019`–`T026`) can execute concurrently across developers, synchronizing only on `LessonList.tsx` (`T018` before `T027`).

### Parallel Example: User Story 1 & User Story 4

```text
# US1 Parallel Test Wave (RED):
- T007: tests/unit/exam-review.test.tsx
- T008: tests/integration/quiz-progress-beacon-and-lesson-upgrade.integration.test.ts
- T009: tests/e2e/quarterly-exam-review.spec.ts

# US1 Parallel Implementation Wave 1 (GREEN):
- T010: features/curriculum/hooks/useExamReviewStore.ts
- T011: app/api/v1/curriculum/quiz-sessions/[sessionId]/progress/route.ts

# US4 Parallel Mobile Polish Wave (5 disjoint domain surfaces):
- T029: Landing & Public Catalog components
- T030: Auth components (AuthPage ThemeToggle clearance + forms)
- T031: Dashboard & SubjectCatalog components
- T032: Curriculum Runner, Review, Reader & History components
- T033: Admin Portal header, layout & table wrappers
```

---

## Implementation Strategy

### Suggested MVP Scope (User Story 1 Only)

1. Complete **Phase 1: Setup** (`T001`–`T003`) and **Phase 2: Foundational** (`T004`–`T006` — or at minimum `T001`, `T003`, `T006` CSS containment for US1).
2. Complete **Phase 3: User Story 1** (`T007`–`T013`) to ship paginated 5-item `ExamReview` + `useExamReviewStore` + keepalive/sendBeacon tab-close recovery + Study Mode URL sync.
3. **STOP & VALIDATE**: Run `npm run test:unit -- tests/unit/exam-review.test.tsx tests/unit/curriculum-schema.test.ts`, `npm run test:integration -- tests/integration/quiz-progress-beacon-and-lesson-upgrade.integration.test.ts`, and US1 E2E scenarios in `tests/e2e/quarterly-exam-review.spec.ts`.

### Incremental Delivery

1. **Increment 1 (MVP)**: Phase 1 + Phase 2 + **US1** (`T001`–`T013`) → Paginated Exam Review & zero-loss tab-close recovery.
2. **Increment 2**: **US2** (`T014`–`T018`) → Dedicated `/curriculum/[slug]/exam/history` route & clean single-row subject header CTAs.
3. **Increment 3**: **US3** (`T019`–`T027`) → Comprehensive `melcs-v2` study modules (auto-upgrading uncurated `"melcs-v1"` while preserving `isAdminCurated`), full-page Lesson Reader, PDF Print Handout, and Markdown download.
4. **Increment 4**: **US4** (`T028`–`T033`) + **Phase 7** (`T034`–`T037`) → Site-wide `390×844` mobile audit fixes, docs sync, full 3-Tier QA pass, and `docs/backlog.md` completion log.

---

## Notes

- Zero Prisma schema modifications are required (`LessonMaterial.melcVersion` and `QuizSession` indexes/columns already exist). Never run `prisma db push`.
- Never read or write `.env*` files.
- `ExamHistoryCard.tsx` and `LessonReaderModal.tsx` are retired once `T018` and `T027` replace them with `/curriculum/[slug]/exam/history` and `/curriculum/[slug]/lesson/[lesson]`.
- Format validation: all 37 tasks (`T001`–`T037`) follow `- [ ] [TaskID] [P?] [Story?] Description with file path`.
