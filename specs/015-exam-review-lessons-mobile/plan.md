# Implementation Plan: Paginated Exam Review, Dedicated Exam History, Comprehensive Downloadable Lessons & Mobile-Friendly Polish

**Branch**: `015-exam-review-lessons-mobile` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/015-exam-review-lessons-mobile/spec.md`

---

## Summary

Upgrade the assessment review, lesson delivery, and mobile usability experience across four cohesive tracks without modifying the PostgreSQL schema:

1. **Paginated Exam Answer Review (`ExamReview` + `useExamReviewStore`)**: Paginate completed exam review at **5 items per page** (`EXAM_REVIEW_PAGE_SIZE = 5`) with Previous/Next controls, windowed page number buttons, and a quick item-jump `<select>` preserving original 1-based `Item #N` numbers. Store `currentPage` alongside `wrongOnly` in Zustand (`useExamReviewStore`) so toggling **"Wrong only"** atomically resets to page `1` and switching sessions resets both.
2. **Accidental Tab-Close Recovery**: Add a lightweight keepalive/beacon endpoint `POST /api/v1/curriculum/quiz-sessions/[sessionId]/progress` (auth-checked via `getCurrentUser`, Zod-validated, session-ownership verified, gracefully returning `200 { ignored: true }` for already-completed sessions). Invoke it synchronously on `pagehide` / `visibilitychange` (`hidden`) via `navigator.sendBeacon` (with `fetch(..., { keepalive: true })` fallback) from `QuizRunner`, pair it with a conditional `beforeunload` warning while unsubmitted, sync Study Mode `sessionId` into URL history for hard-reload recovery, and keep the existing 300ms debounced `saveQuizProgressAction`.
3. **Dedicated Exam History Route & Aligned Subject CTA**: Remove inline `<ExamHistoryCard />` from `LessonList` and introduce Next.js 16 route `app/(dashboard)/curriculum/[slug]/exam/history/page.tsx` backed by `ExamHistoryView` (displaying Best Score, Latest Score, DepEd DO 015 s. 2026 transmuted grades, paginated attempts, **"Review Answers"**, and **"Retake Exam"**). Realign the `LessonList` header into one desktop row (**"Take Quarterly Exam"** / **"Take Semester Exam"**, compact **"Exam History"** button with attempt/best score pill, **"Upgrade Plan"** when unsubscribed, and **"Sync"**) with item count and time limit moved into a subtle caption.
4. **Full-Page Comprehensive MELCs Lesson Reader, Auto-Upgrade (`melcs-v2`), Downloads & Mobile Audit (`390×844`)**:
   - Introduce `app/(dashboard)/curriculum/[slug]/lesson/[lesson]/page.tsx` (Next.js 16 async `params`) with server-side `canAccessLesson` guardrail redirecting locked lessons to `/curriculum/${slug}?upgrade=true&lesson=${lessonNumber}`, rendering `LessonReaderView` with DepEd MELCs alignment header, sticky/collapsible Table of Contents, styled section callouts, **"Take Practice Quiz"** CTA, **"Download PDF Handout"** (`window.print()` + dedicated `@media print` CSS forcing black-on-white typography, preserved KaTeX math, DepEd header, zero chrome), and **"Download Markdown"** (`.md` Blob download).
   - Add `CURRENT_LESSON_MATERIAL_VERSION = "melcs-v2"` in `features/curriculum/types/melcs.types.ts` used exclusively by `LessonMaterial` (`lesson-material.actions.ts`, `scripts/pregenerate-melcs-lessons.ts`, `AdminLessonsPage.tsx`) while keeping `CachedLesson` and `CachedQuiz` cached at `CURRENT_MELC_VERSION = "melcs-v1"` (**zero Prisma schema migration needed**). Upgrade `buildLessonContentPrompt` in `gemini-service.ts` (and deterministic fallback) to generate rich, self-contained MELCs modules while preserving `isAdminCurated: true` lessons untouched.
   - Audit and fix Landing, Auth, Dashboard, Curriculum Catalog, Subject Page, Lesson Reader, Quiz/Exam Runner, Answer Review, Exam History, and Admin sidebar/tables at `390×844` for zero horizontal overflow, `>= 44px` mobile touch targets, and horizontally contained tables and KaTeX blocks.

---

## Technical Context

**Language/Version**: TypeScript 5 (strict mode) on React 19.2.8 & Next.js 16.3.3 (App Router, webpack build)  
**Primary Dependencies**: Next.js 16 (App Router, Server Actions, Route Handlers with async `params`/`searchParams`), Prisma ORM 7.9.1 (`@prisma/adapter-pg`, `pg.Pool`), Zod 4.5.4, TanStack Query 5.102.8, Zustand 5.0.15, Tailwind CSS v4, Shadcn UI / Radix UI, `react-markdown` 10.1.0, `remark-math` 6.0.0, `rehype-katex` 7.0.1, `katex` 0.18.7, Lucide React, Sonner, Google Gemini (`@google/genai` 2.20.0)  
**Storage**: PostgreSQL 15+ via Prisma ORM; existing `LessonMaterial` (`melcVersion String?`, `isAdminCurated Boolean`) and `QuizSession` (`userAnswers Json?`, `activeQuestionIndex Int`, `completedAt DateTime?`) support all requirements with **zero schema migrations**  
**Testing**: Jest 30 (`npm run test:unit` for `tests/unit/**/*.test.ts*`, `npm run test:integration` for `tests/integration/**/*.integration.test.ts`), Playwright 1.65.2 (`npm run test:e2e` for `tests/e2e/**/*.spec.ts`)  
**Target Platform**: Web application (Desktop & Mobile responsive browser UI, `390×844` iPhone mobile target, Print-to-PDF browser dialog, Node.js Next.js server runtime)  
**Project Type**: Full-stack Feature-Driven Architecture (FDA) Next.js web application  
**Performance Goals**: Instant (`< 100ms`) client pagination & jump across up to 100 review items; non-blocking unload progress flush (`sendBeacon` / `keepalive`) within browser teardown budget; zero cache invalidation on 228 subject `CachedLesson` outlines and `CachedQuiz` banks  
**Constraints**: Zero Prisma schema migration; zero unapproved npm packages (no `jspdf`/`remark-gfm` installation required); strict `isAdminCurated: true` preservation; no `.env*` access; WCAG `>= 4.5:1` contrast in light/dark/print outputs  
**Scale/Scope**: 228 canonical JHS/SHS subjects (`128` JHS quarters + `100` SHS semesters), 1–30 lessons per subject, 10–100 exam items per attempt, all public/auth/student/admin routes audited at `390×844`

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### Pre-Design & Post-Design Gate Evaluation (against `.specify/memory/constitution.md` v1.1.0)

| Principle / Constraint | Gate Status | Compliance Verification |
|---|---|---|
| **I. Feature-Driven Architecture (FDA) Modularity** | PASS | All domain code lives in `features/curriculum/{actions,api,components,hooks,schemas,types,utils}`, `features/dashboard/components/`, `features/auth/components/`, `features/landing/components/`, `features/admin/components/`, and `shared/components/`. New App Router files (`app/(dashboard)/curriculum/[slug]/lesson/[lesson]/page.tsx`, `app/(dashboard)/curriculum/[slug]/exam/history/page.tsx`, `app/api/v1/curriculum/quiz-sessions/[sessionId]/progress/route.ts`) handle routing, auth/entitlement guards, Zod boundary checks, and rendering only. |
| **II. Strict State Management & Unidirectional Flow** | PASS | Server state (`useSubjectExamHistoryQuery`, `getLessonMaterialAction` via `useQuery(["lesson-material", slug, lesson])`, `getLessonsAction`) remains strictly in TanStack Query v5. Ephemeral UI state (`wrongOnly`, `currentPage` in `useExamReviewStore`, mobile sidebars) stays strictly in Zustand v5 with zero `useEffect` sync from TanStack Query. Client data fetching uses query hooks/Server Actions; the sole raw client endpoint call is the mandatory `navigator.sendBeacon` / `fetch(..., { keepalive: true })` unload beacon (since Server Actions cannot use `sendBeacon`/`keepalive` during tab teardown). |
| **III. DepEd MATATAG Curriculum Compliance (DepEd DO 015, s. 2026)** | PASS | Exam History and Answer Review reuse `calculateDepEdTransmutation` and `getDepEdTransmutationRemarks` (`features/curriculum/utils/transmutation.ts`). Lesson generation (`melcs-v2`) grounds 100% of modules in `getLessonMelcBundle` official MELCs, CG codes, Content Standards, and Performance Standards. |
| **IV. Socratic AI Tutoring Integrity & Multi-Dialect Accessibility** | PASS | Comprehensive lesson generation validates Gemini structured output via Zod (`lessonContentSchema`) and includes self-check scaffolding without violating Study Mode Socratic tutor rules (`buildTutorSystemPrompt`). Exam Mode continues hiding AI Tutor & Study Prompts during active attempts. |
| **V. Zero-Mock Quality Assurance & Production Verification** | PASS | Zero schema changes needed (verified against `prisma/schema.prisma`). No swallowed errors or fallback masks (`buildMelcStudyGuideFallback` preserves structured MELCs delivery on transient AI outage while recording `melcVersion: null` so next access retries AI). Full 3-tier verification (`test:unit`, `test:integration`, `test:e2e`) + `tsc --noEmit`, `lint`, and `build` scheduled. |
| **Tech Stack & Workflow Gates** | PASS | Verified Next.js 16 async `params`/`searchParams` in `node_modules/next/dist/docs/`. No unapproved npm packages added. Task tracking (`docs/tasks/TASK-XXX-...md`) and `docs/backlog.md` logging scheduled for implementation phase. |

**Post-Design Re-Check**: All Phase 1 artifacts (`research.md`, `data-model.md`, `contracts/*`, `quickstart.md`) satisfy all constitutional gates with zero violations.

---

## Project Structure

### Documentation (this feature)

```text
specs/015-exam-review-lessons-mobile/
├── spec.md                              # Feature specification & grill-me clarifications
├── checklists/
│   └── requirements.md                  # Spec quality checklist
├── plan.md                              # This file (/speckit-plan output)
├── research.md                          # Phase 0 research & technical decisions
├── data-model.md                        # Phase 1 entity mapping, state transitions & Zod schemas
├── quickstart.md                        # Phase 1 validation & verification guide
├── contracts/                           # Phase 1 API, export & UI route contracts
│   ├── quiz-progress-api.md
│   ├── lesson-material-and-export.md
│   └── ui-routes-and-components.md
└── tasks.md                             # Phase 2 output (/speckit-tasks - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
app/
├── globals.css                                              # UPDATED: @media print PDF handout rules, .katex-display horizontal overflow containment
├── (dashboard)/curriculum/[slug]/
│   ├── exam/
│   │   └── history/
│   │       └── page.tsx                                     # NEW: Dedicated Exam History page (Next.js 16 async params)
│   └── lesson/
│       └── [lesson]/
│           └── page.tsx                                     # NEW: Full-Page Lesson Reader route (async params + canAccessLesson guardrail)
└── api/v1/curriculum/quiz-sessions/[sessionId]/progress/
    └── route.ts                                             # NEW: Keepalive/sendBeacon progress flush endpoint (auth, Zod, ownership, completed-guard)

features/
├── curriculum/
│   ├── actions/
│   │   └── lesson-material.actions.ts                       # UPDATED: Use CURRENT_LESSON_MATERIAL_VERSION ("melcs-v2"); preserve isAdminCurated; upgrade fallback structure
│   ├── api/
│   │   └── gemini-service.ts                                # UPDATED: Upgrade buildLessonContentPrompt for comprehensive 6-section MELCs modules
│   ├── components/
│   │   ├── ExamReview.tsx                                   # UPDATED: 5/page pagination, Prev/Next, numbered pages, quick item-jump bar, mobile polish
│   │   ├── ExamHistoryView.tsx                              # NEW: Dedicated Exam History view (Best/Latest, paginated attempts, Review Answers, Retake)
│   │   ├── LessonList.tsx                                   # UPDATED: Remove inline ExamHistoryCard & modal; aligned header CTA row; link "View Lesson" to /lesson/[n]
│   │   ├── LessonReaderView.tsx                             # NEW: Full-page lesson reader, DepEd MELCs header, TOC, callouts, PDF print, .md download, quiz CTA
│   │   ├── QuizRunner.tsx                                   # UPDATED: sendBeacon/keepalive flush on pagehide/visibilitychange, beforeunload guard, Study sessionId URL sync, mobile polish
│   │   ├── GradeTermPicker.tsx                              # UPDATED: Mobile touch target polish (>= 44px)
│   │   ├── SubjectCatalog.tsx                               # UPDATED: Mobile filter bar & segmented control polish (390x844)
│   │   ├── PublicSubjectCatalog.tsx                         # UPDATED: Mobile filter & card polish (390x844)
│   │   ├── TranslationControls.tsx                          # UPDATED: Mobile touch target polish
│   │   └── AITutorDrawer.tsx                                # UPDATED: Mobile sheet width & overflow safety
│   ├── hooks/
│   │   └── useExamReviewStore.ts                            # UPDATED: Add currentPage + EXAM_REVIEW_PAGE_SIZE=5; reset currentPage to 1 on wrongOnly/session change
│   ├── schemas/
│   │   └── curriculum.schema.ts                             # UPDATED: Add quizSessionProgressBodySchema
│   ├── types/
│   │   └── melcs.types.ts                                   # UPDATED: Add CURRENT_LESSON_MATERIAL_VERSION = "melcs-v2" (keep CURRENT_MELC_VERSION = "melcs-v1")
│   └── utils/
│       ├── lesson-sections.ts                               # NEW: Pure Markdown heading/section parser for TOC & structured callout cards
│       └── lesson-export.ts                                 # NEW: Pure Markdown download formatter & filename generator
├── dashboard/components/
│   ├── DashboardHeader.tsx                                  # UPDATED: Mobile >= 44px menu toggle & truncation
│   └── StudentDashboardView.tsx                             # UPDATED: Mobile card stacking for exam history, metrics spacing, FAB clearance
├── auth/components/
│   └── AuthPage.tsx                                         # UPDATED: Mobile header clearance from ThemeToggle & >= 44px controls
├── landing/components/
│   ├── HeroSection.tsx                                      # UPDATED: Mobile eyebrow badge wrapping & floating card bounds
│   ├── MelcsAlignmentSection.tsx                            # UPDATED: Mobile badge wrapping
│   └── TrialNoticeSection.tsx                               # UPDATED: Mobile spacing/overflow verification
├── admin/components/
│   ├── AdminHeader.tsx                                      # UPDATED: Mobile >= 44px menu toggle
│   ├── AdminSidebarLayout.tsx                               # UPDATED: Mobile drawer & min-w-0 containment
│   ├── lessons/AdminLessonsPage.tsx                         # UPDATED: Compare against CURRENT_LESSON_MATERIAL_VERSION ("melcs-v2"); mobile header wrap
│   ├── students/AdminStudentsPage.tsx                       # UPDATED: Contained table wrapper & mobile >= 44px controls
│   ├── team/AdminTeamPage.tsx                               # UPDATED: Mobile tab wrap, table wrapper & >= 44px controls
│   ├── team/RbacAuditLogTable.tsx                           # UPDATED: Contained table wrapper & mobile pagination targets
│   ├── announcements/AdminAnnouncementsPage.tsx             # UPDATED: Contained table wrapper & mobile header/filter wrap
│   └── quiz-config/AdminQuizConfigPage.tsx                  # UPDATED: Mobile header & toolbar wrap
└── shared/components/
    ├── layout/Navbar.tsx                                    # UPDATED: Mobile toggle >= 44px
    └── ui/MarkdownRenderer.tsx                              # UPDATED: Heading anchor IDs (optional prop), table/code/KaTeX overflow-x-auto wrappers

scripts/
└── pregenerate-melcs-lessons.ts                             # UPDATED: LessonMaterial checks CURRENT_LESSON_MATERIAL_VERSION; CachedLesson/CachedQuiz stay CURRENT_MELC_VERSION

tests/
├── unit/
│   ├── exam-review.test.tsx                                 # UPDATED: 5/page pagination, Prev/Next, quick jump, wrongOnly -> page 1 reset
│   ├── lesson-export-and-sections.test.ts                   # NEW: Pure tests for lesson-sections parser & lesson-export Markdown builder
│   ├── curation-protection.test.ts                          # UPDATED: Verify melcs-v1 -> melcs-v2 auto-upgrade vs isAdminCurated=true preservation
│   ├── melcs-prompts.test.ts                                # UPDATED: Verify comprehensive 6-section MELCs prompt contract
│   └── singleFlightAndCacheShortCircuit.test.ts             # UPDATED: Align LessonMaterial fixture to CURRENT_LESSON_MATERIAL_VERSION
├── integration/
│   └── quiz-progress-beacon-and-lesson-upgrade.integration.test.ts # NEW: Beacon API auth/401/403/400/completed-no-op, lesson v2 auto-upgrade & curation protection
└── e2e/
    ├── quarterly-exam-review.spec.ts                        # UPDATED: Paginated ExamReview, Exam History route, header alignment, beacon recovery
    └── lesson-reader-and-mobile-audit.spec.ts               # NEW: Full-page Lesson Reader, locked lesson redirect, .md download, print styles, 390x844 site-wide overflow audit
```

**Structure Decision**: Strictly follows the workspace's declared **Feature-Driven Architecture (FDA)** (`features/<domain>/{actions,api,components,hooks,schemas,types,utils}` + thin Next.js 16 `app/` routes). No new top-level directories or external packages introduced.

---

## Complexity Tracking

> No Constitution Check violations exist. Zero complexity exceptions required.

---

## 3-Tier Verification Strategy

1. **Tier 1 — Unit (`npm run test:unit`)**:
   - `tests/unit/exam-review.test.tsx`: Verify `EXAM_REVIEW_PAGE_SIZE = 5` pagination, Previous/Next navigation, numbered page buttons, quick item-jump preserving 1-based `Item #N`, hiding pagination when `<= 5`, and `"Wrong only"` resetting `currentPage` back to `1`.
   - `tests/unit/lesson-export-and-sections.test.ts`: Verify section parser extracts headings, anchor IDs, and section types cleanly; verify `.md` export includes subject/MELC metadata and generates clean kebab-case filenames.
   - `tests/unit/curation-protection.test.ts`, `tests/unit/melcs-prompts.test.ts`, `tests/unit/singleFlightAndCacheShortCircuit.test.ts`: Verify `CURRENT_LESSON_MATERIAL_VERSION = "melcs-v2"` upgrades non-curated `"melcs-v1"` `LessonMaterial`, preserves `isAdminCurated: true`, leaves `CURRENT_MELC_VERSION = "melcs-v1"` intact for `CachedLesson`/`CachedQuiz`, and verifies comprehensive 6-section prompt output.
2. **Tier 2 — Integration (`npm run test:integration`)**:
   - `tests/integration/quiz-progress-beacon-and-lesson-upgrade.integration.test.ts`:
     - `POST /api/v1/curriculum/quiz-sessions/[sessionId]/progress`: tests `401` unauthenticated, `403` wrong user, `404` unknown session, `400` malformed JSON / invalid Zod payload, `200` persisted `activeQuestionIndex` & `userAnswers` (with out-of-bounds clamping), and `200 { ignored: true }` when `completedAt !== null`.
     - `getLessonMaterialAction`: verifies `"melcs-v1"` non-curated row triggers AI regeneration and upgrades to `"melcs-v2"`, while `"melcs-v1"` `isAdminCurated: true` row short-circuits with zero AI calls.
     - Existing `term-exam-session.integration.test.ts` continues passing.
3. **Tier 3 — Browser E2E (`npm run test:e2e`)**:
   - `tests/e2e/quarterly-exam-review.spec.ts` & `tests/e2e/lesson-reader-and-mobile-audit.spec.ts`:
     - Subject header alignment (`Take Quarterly/Semester Exam`, `Exam History`, `Sync`, no inline `ExamHistoryCard`), dedicated `/curriculum/[slug]/exam/history` Best/Latest & attempts list, paginated 5-item `ExamReview` with `"Wrong only"` page-1 reset, and `beforeunload`/`pagehide` recovery.
     - Full-page Lesson Reader (`/curriculum/[slug]/lesson/1`), locked lesson redirect (`/lesson/4` -> `?upgrade=true&lesson=4` when unentitled), TOC navigation, `.md` download trigger, and `@media print` dark-mode-override styles.
     - Site-wide `390×844` mobile audit asserting `document.documentElement.scrollWidth <= window.innerWidth` and `>= 44px` primary interactive target heights across Landing, Auth, Dashboard, Curriculum Catalog, Subject Page, Lesson Reader, Quiz/Exam Runner, Answer Review, Exam History, and Admin Portal.
4. **Build, Lint & Typecheck Gates**: `npx tsc --noEmit`, `npm run lint`, and `npm run build` must all pass cleanly with zero errors.

---

## Skills Allocation Matrix

Inspected across `C:\Users\Dell\.gemini\skills`, `C:\Users\Dell\.agents\skills`, `C:\Users\Dell\.gemini\config\skills`, and project `.agents/skills`:

| Workflow Phase | Target Scope / Deliverables | Primary Skill(s) | Exact Skill Path(s) |
|---|---|---|---|
| **Phase 0–1: Spec & Planning** | `research.md`, `data-model.md`, `contracts/*`, `quickstart.md`, `plan.md` | `speckit-plan` | `c:\Users\Dell\Desktop\highschool-tutor\.agents\skills\speckit-plan\SKILL.md` |
| **Phase 2: Task Breakdown & Tracking** | `specs/015-exam-review-lessons-mobile/tasks.md`, cross-artifact consistency, `docs/tasks/TASK-XXX-...md` | `speckit-tasks`, `speckit-analyze`, `task-implementation` | `c:\Users\Dell\Desktop\highschool-tutor\.agents\skills\speckit-tasks\SKILL.md`, `c:\Users\Dell\Desktop\highschool-tutor\.agents\skills\speckit-analyze\SKILL.md`, `C:\Users\Dell\.gemini\config\skills\task-implementation\SKILL.md` |
| **Phase 3a: Keepalive API, Prompt & Versioning Backend** | `POST /api/v1/curriculum/quiz-sessions/[sessionId]/progress`, `melcs.types.ts` (`melcs-v2`), `lesson-material.actions.ts`, `gemini-service.ts`, `pregenerate-melcs-lessons.ts` | `test-driven-development`, `senior-backend`, `security-and-hardening` | `C:\Users\Dell\.agents\skills\test-driven-development\SKILL.md`, `C:\Users\Dell\.agents\skills\senior-backend\SKILL.md`, `C:\Users\Dell\.agents\skills\security-and-hardening\SKILL.md` |
| **Phase 3b: Exam Review, Exam History & Lesson Reader UI** | `ExamReview.tsx`, `useExamReviewStore.ts`, `QuizRunner.tsx` beacon recovery, `ExamHistoryView.tsx`, `/exam/history/page.tsx`, `LessonReaderView.tsx`, `/lesson/[lesson]/page.tsx`, `LessonList.tsx`, `globals.css` print rules | `frontend-ui-engineering`, `design-taste-frontend`, `full-output-enforcement` | `C:\Users\Dell\.agents\skills\frontend-ui-engineering\SKILL.md`, `C:\Users\Dell\.agents\skills\design-taste-frontend\SKILL.md`, `C:\Users\Dell\.agents\skills\full-output-enforcement\SKILL.md` |
| **Phase 3c: Site-Wide `390×844` Mobile Polish** | Landing, Auth, Dashboard, Curriculum, Lesson Reader, Quiz/Exam, Answer Review, Exam History, Admin sidebar & tables mobile audit fixes | `redesign-existing-projects`, `frontend-ui-engineering`, `surgical-patch` | `C:\Users\Dell\.agents\skills\redesign-existing-projects\SKILL.md`, `C:\Users\Dell\.agents\skills\frontend-ui-engineering\SKILL.md`, `C:\Users\Dell\.agents\skills\surgical-patch\SKILL.md` |
| **Phase 4: Implementation Orchestration & Scope Control** | Executing `tasks.md` cleanly without schema drift or Study/Exam regressions | `speckit-implement`, `safe-refactor`, `lean-build` | `c:\Users\Dell\Desktop\highschool-tutor\.agents\skills\speckit-implement\SKILL.md`, `C:\Users\Dell\.agents\skills\safe-refactor\SKILL.md`, `C:\Users\Dell\.agents\skills\lean-build\SKILL.md` |
| **Phase 5: 3-Tier Verification, Review & Ship** | `test:unit`, `test:integration`, `test:e2e`, `tsc`, `lint`, `build`, `docs/backlog.md`, commits/PR | `verify-and-stop`, `code-review-and-quality`, `systematic-debugging`, `atomic-commit`, `pr-creator` | `C:\Users\Dell\.agents\skills\verify-and-stop\SKILL.md`, `C:\Users\Dell\.agents\skills\code-review-and-quality\SKILL.md`, `C:\Users\Dell\.agents\skills\systematic-debugging\SKILL.md`, `C:\Users\Dell\.gemini\config\skills\atomic-commit\SKILL.md`, `C:\Users\Dell\.gemini\config\skills\pr-creator\SKILL.md` |
