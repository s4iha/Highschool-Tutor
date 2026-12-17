# Implementation Plan: Quarter/Semester-Wide Exam with End-of-Exam Answer Review

**Branch**: `014-quarterly-exam-review` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/014-quarterly-exam-review/spec.md`

---

## Summary

Replace per-lesson Exam Mode with a quarter-wide (JHS: **"Take Quarterly Exam"**) and semester-wide (SHS: **"Take Semester Exam"**) exam launched from a dedicated `/curriculum/[slug]/exam` route and a prominent entry point at the top of `LessonList`. Reuse `QuizSession` (`scope = "lesson" | "term"`, nullable `lessonNumber`, snapshotted `distributionStrategy`, and per-item `sourceLessonNumber` / `sourceLessonTitle` inside `questions` JSON) and extend `AdminConfig` with `examDistributionStrategy` (`even | melc_weighted | random`, default `even`) via **one tracked Prisma migration**. At exam start, missing lesson quiz pools are generated in parallel with bounded concurrency (`3`) behind a **"Preparing your exam..."** loader, and shortfalls are redistributed across lessons. Correct answers, explanations, source lessons, and AI hints are withheld until submission/auto-finalization; upon completion (or when reopening past attempts from Exam History), `QuizRunner` renders DepEd DO 015 s. 2026 score transmutation followed by a new `ExamReview` component supporting full itemized review and a **"Wrong only"** filter (marking unanswered items as **"No answer"**). Legacy per-lesson exam records (`mode = "exam"`, `scope = "lesson"`, and legacy `QuizAttempt` `mode = "exam"` rows) remain in PostgreSQL but are filtered out of all student-facing and admin-facing UI queries.

---

## Technical Context

**Language/Version**: TypeScript 5 (strict mode) on React 19.2.8 & Next.js 16.3.3 (App Router)  
**Primary Dependencies**: Next.js 16 (App Router, Server Actions, async `params`/`searchParams`), Prisma ORM 7.9.1 (`@prisma/adapter-pg`, `pg.Pool`), Zod 4.5.4, TanStack Query 5, Zustand 5, Tailwind CSS v4, Shadcn UI / Radix UI, Lucide React, Sonner, Google Gemini (`@google/genai` 2.20.0)  
**Storage**: PostgreSQL 15+ (Docker local / production) via Prisma ORM; Row-Level Security (`quiz_session_admin_all`, `quiz_session_self_all`) preserved  
**Testing**: Jest 30 (`npm run test:unit` for `tests/unit/**/*.test.ts`, `npm run test:integration` for `tests/integration/**/*.integration.test.ts`), Playwright 1.65 (`npm run test:e2e` for `tests/e2e/**/*.spec.ts`)  
**Target Platform**: Web application (Desktop & Mobile responsive browser UI, Node.js Next.js server runtime)  
**Project Type**: Full-stack Feature-Driven Architecture (FDA) Next.js web application  
**Performance Goals**: End-of-exam `ExamReview` renders within `< 2s` of submission using the direct `submitQuizSessionAction` payload (zero extra fetch); bounded parallel generation (`CONCURRENCY = 3`) prevents Gemini API 429 bursts while accelerating cold-start term exam assembly  
**Constraints**: Zero leakage of answers/explanations/AI hints prior to completion (`SC-002`); zero visibility of legacy per-lesson exam records (`SC-005`, `FR-014`); single tracked Prisma migration (never `prisma db push`); no `.env*` access; strict `SUPER_ADMIN` RBAC on `examDistributionStrategy` edits  
**Scale/Scope**: 228 canonical JHS/SHS curriculum subjects (`128` JHS quarters + `100` SHS semesters), 1–30 lessons per subject, 10–100 exam items per attempt, unlimited retakes per student

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### Pre-Design & Post-Design Gate Evaluation (against `.specify/memory/constitution.md` v1.1.0)

| Principle / Constraint | Gate Status | Compliance Verification |
|---|---|---|
| **I. Feature-Driven Architecture (FDA) Modularity** | PASS | All new logic lives inside `features/curriculum/{actions,components,hooks,schemas,types,utils}`, `features/admin/{components,hooks,schemas}`, `features/dashboard/{actions,components}`, and `features/settings/`. `app/(dashboard)/curriculum/[slug]/exam/page.tsx` handles routing, auth/entitlement checks, and rendering only. Zero circular cross-feature imports. |
| **II. Strict State Management & Unidirectional Flow** | PASS | Exam history (`useSubjectExamHistoryQuery`, `useUserExamHistoryQuery`), public config, and admin settings use TanStack Query v5 (`["subject-exam-history", slug]`, `["user-exam-history"]`, `["admin", "quiz-config", "settings"]`). Ephemeral UI filter state (`wrongOnly` in `ExamReview`) uses Zustand v5 (`useExamReviewStore`), with zero `useEffect` sync from TanStack Query into Zustand and zero raw client `fetch` bypassing hooks/Server Actions. |
| **III. DepEd MATATAG Curriculum Compliance (DepEd DO 015, s. 2026)** | PASS | Exam scoring & transmutation reuse `calculateDepEdTransmutation` and `getDepEdTransmutationRemarks` (`features/curriculum/utils/transmutation.ts`). MELC-weighted distribution uses official DepEd MELCs index counts (`getSubjectLessonMelcBundles`). Legacy DO 8 s. 2015 is not used. |
| **IV. Socratic AI Tutoring Integrity & Multi-Dialect Accessibility** | PASS | AI Tutor drawer and AI Study Prompts remain strictly disabled/unmounted during `mode === "exam"` (`FR-007`). Missing quiz item generation reuses `generateQuizForLesson` (Zod-validated `quizQuestionSchema`). Multi-dialect `TranslationControls` remains safe during exams by skipping empty `explanation` translation (`batchTranslateQuizInputSchema` updated). |
| **V. Zero-Mock Quality Assurance & Production Verification** | PASS | Single tracked Prisma migration (`prisma/migrations/<ts>_add_term_exam_scope_and_distribution_strategy/migration.sql`). Full 3-tier test plan (`test:unit`, `test:integration`, `test:e2e`) plus `npx tsc --noEmit`, `npm run lint`, and `npm run build` gates defined. No swallowed errors, no dummy fallbacks masking failures, and legacy hiding verified against real query predicates. |
| **Tech Stack & Workflow Gates** | PASS | Next.js 16 async `params`/`searchParams` verified in `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/page.md`. Task file (`docs/tasks/TASK-XXX-...md`) and `docs/backlog.md` logging scheduled for implementation phase. |

**Post-Design Re-Check**: All Phase 1 artifacts (`research.md`, `data-model.md`, `contracts/*`, `quickstart.md`) adhere to every constitutional gate with zero violations.

---

## Project Structure

### Documentation (this feature)

```text
specs/014-quarterly-exam-review/
├── spec.md              # Feature specification & clarifications
├── checklists/
│   └── requirements.md  # Spec quality checklist
├── plan.md              # This file (/speckit-plan output)
├── research.md          # Phase 0 research & technical decisions
├── data-model.md        # Phase 1 schema, JSON shapes, Zod & state machine
├── quickstart.md        # Phase 1 validation & verification guide
├── contracts/           # Phase 1 API, Server Action & UI contracts
│   ├── term-exam-actions.md
│   ├── admin-exam-config-api.md
│   └── ui-routes-and-components.md
└── tasks.md             # Phase 2 output (/speckit-tasks - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
prisma/
├── schema.prisma                                      # QuizSession (scope, lessonNumber?, distributionStrategy?), AdminConfig (examDistributionStrategy)
└── migrations/
    └── <timestamp>_add_term_exam_scope_and_distribution_strategy/
        └── migration.sql                              # Single tracked migration

app/
├── (dashboard)/curriculum/[slug]/
│   ├── exam/
│   │   └── page.tsx                                   # NEW: Quarter/Semester Exam route (Next.js 16 async params/searchParams + entitlement guard)
│   └── quiz/[lesson]/
│       └── page.tsx                                   # UPDATED: Redirect ?mode=exam to /curriculum/[slug]/exam; Study Mode only
└── api/v1/
    ├── config/route.ts                                # UPDATED via public-config.server.ts
    └── admin/
        ├── settings/route.ts                          # UPDATED: expose/update examDistributionStrategy (SUPER_ADMIN)
        ├── quiz-config/settings/route.ts              # UPDATED: return examDistributionStrategy on GET; enforce SUPER_ADMIN on PATCH for strategy
        ├── activity/route.ts                          # UPDATED: hide legacy QuizAttempt mode=exam; include completed term QuizSessions
        ├── metrics/route.ts                           # UPDATED: exclude legacy QuizAttempt mode=exam; include completed term QuizSessions
        └── students/route.ts                          # UPDATED: exclude legacy QuizAttempt mode=exam; include completed term QuizSessions

features/
├── curriculum/
│   ├── actions/
│   │   ├── quiz-session.actions.ts                    # UPDATED: createTermExamSessionAction, Study-only createQuizSessionAction, legacy hiding, getSubjectExamHistoryAction, getUserExamHistoryAction
│   │   └── curriculum.actions.ts                      # UPDATED: filter mode!="exam" in progress/weak-points/user-attempts; filter legacy sessions in targeted practice
│   ├── components/
│   │   ├── LessonList.tsx                             # UPDATED: top "Take Quarterly/Semester Exam" CTA, ExamHistoryCard, Study-only per-lesson dialog
│   │   ├── QuizRunner.tsx                             # UPDATED: scope="term" support, "Preparing your exam..." loader, URL session sync, mount ExamReview on completion
│   │   ├── ExamReview.tsx                             # NEW: full itemized review, "Wrong only" filter, "No answer" badge, source lesson & explanation
│   │   ├── ExamHistoryCard.tsx                        # NEW: Best & Latest scores + completed attempt list with "Review Answers" & "Retake Exam"
│   │   └── ActiveQuizResumptionCard.tsx               # UPDATED: route term exams to /curriculum/[slug]/exam?sessionId=...
│   ├── hooks/
│   │   ├── useExamReviewStore.ts                      # NEW: Zustand UI store for wrongOnly filter toggle
│   │   └── useExamHistory.ts                          # NEW: TanStack Query hooks for subject & user exam history
│   ├── schemas/
│   │   └── curriculum.schema.ts                       # UPDATED: examDistributionStrategySchema, createTermExamSessionInputSchema, batchTranslateQuizInputSchema explanation default
│   ├── types/
│   │   ├── curriculum.types.ts                        # UPDATED: QuizQuestion sourceLessonNumber/sourceLessonTitle
│   │   └── quiz-session.types.ts                      # UPDATED: scope, nullable lessonNumber, ExamDistributionStrategy, TermExamAttemptSummary, SubjectExamHistory
│   └── utils/
│       ├── exam-distributor.ts                        # NEW: pure distribution (even, melc_weighted, random), cross-lesson stem dedup, shortfall redistribution, bounded concurrency helper
│       └── quiz-sampler.ts                            # REUSED: Fisher-Yates shuffle helpers
├── admin/
│   ├── components/
│   │   ├── settings/AdminSettingsPage.tsx             # UPDATED: Exam Distribution Strategy selector
│   │   └── quiz-config/AdminQuizConfigPage.tsx        # UPDATED: Exam Distribution Strategy (editable for SUPER_ADMIN, read-only for ADMIN)
│   ├── hooks/useAdminPortal.ts                        # UPDATED: examDistributionStrategy field in AdminSettingsData & AdminQuizGlobalSettings
│   └── schemas/adminSchemas.ts                        # UPDATED: examDistributionStrategy enum validation
├── dashboard/
│   ├── actions/dashboard.actions.ts                   # UPDATED: filter QuizAttempt mode!="exam"
│   └── components/StudentDashboardView.tsx            # UPDATED: display Term Exam History card with Review links; exclude legacy exam records
├── landing/
│   └── actions/get-landing-stats.action.ts            # UPDATED: exclude legacy QuizAttempt mode="exam"; count completed term exams
└── settings/
    ├── lib/public-config.server.ts                    # UPDATED: include examDistributionStrategy
    └── types/config.types.ts                          # UPDATED: include examDistributionStrategy

tests/
├── unit/
│   ├── exam-distributor.test.ts                       # NEW: Unit tests for even, melc_weighted, random, dedup, shortfall redistribution
│   ├── exam-legacy-hiding.test.ts                     # NEW: Unit tests for hiding legacy (mode=exam, scope=lesson) & QuizAttempt mode=exam
│   ├── exam-mode-config.test.ts                       # UPDATED: test createTermExamSessionAction & examDistributionStrategy RBAC/validation
│   └── dashboard.test.ts                              # UPDATED: study fixtures + verify legacy exam records excluded
├── integration/
│   └── term-exam-session.integration.test.ts          # NEW: session creation, answer/explanation stripping, legacy hiding, admin settings RBAC
└── e2e/
    └── quarterly-exam-review.spec.ts                  # NEW: start exam, submit, itemized review, wrong-only filter, history reopen, retake, per-lesson dialog check
```

**Structure Decision**: Strictly follows the workspace's declared **Feature-Driven Architecture (FDA)** (`features/<domain>/{actions,components,hooks,schemas,types,utils}` + thin Next.js 16 `app/` routes). No new top-level directories or competing libraries introduced.

---

## Complexity Tracking

> No Constitution Check violations exist. Zero complexity exceptions required.

---

## 3-Tier Verification Strategy

1. **Tier 1 — Unit (`npm run test:unit`)**:
   - `tests/unit/exam-distributor.test.ts`: Validates `even` (exact division, remainder spreading, `count < lessons.length`), `melc_weighted` (Hamilton largest remainder, 0-MELC fallback weight = `1`), `random` (uniform draw across combined pool), cross-lesson stem deduplication, shortfall redistribution across surplus lessons, partial-pool capping, and item order randomization.
   - `tests/unit/exam-mode-config.test.ts`: Validates `examDistributionStrategy` Zod bounds, `createTermExamSessionAction` config snapshotting (ignoring client overrides), bounded parallel generation fallback on single-lesson AI error, pre-submit answer/explanation/sourceLesson stripping, deadline auto-finalization, and idempotent submission.
   - `tests/unit/exam-legacy-hiding.test.ts` & updated `tests/unit/dashboard.test.ts`: Validates legacy `(mode="exam", scope="lesson")` and `QuizAttempt (mode="exam")` exclusion across resumption, progress, weak points, and dashboard aggregations.
2. **Tier 2 — Integration (`npm run test:integration`)**:
   - `tests/integration/term-exam-session.integration.test.ts`: Tests full server-action & API flows: multi-lesson `QuizSession` creation (`scope="term"`, `lessonNumber=null`, `sourceLessonNumber`/`sourceLessonTitle` persisted), strict answer concealment before `completedAt` and reveal on completion, legacy hiding across student & admin endpoints (`/api/v1/admin/activity`, `/api/v1/admin/metrics`, `/api/v1/admin/students`, `getSubjectExamHistoryAction`, `getSubjectProgressAction`), and `SUPER_ADMIN` vs `ADMIN` RBAC on `/api/v1/admin/quiz-config/settings` (`403` when Standard Admin attempts to change `examDistributionStrategy`, `200` on `GET` and non-strategy quiz settings).
3. **Tier 3 — Browser E2E (`npm run test:e2e`)**:
   - `tests/e2e/quarterly-exam-review.spec.ts`: End-to-end Playwright Chromium verification:
     - Top `"Take Quarterly Exam"` / `"Take Semester Exam"` CTA on `LessonList` and Study-Mode-only per-lesson dialog (`FR-001`, `FR-002`).
     - Start exam -> `"Preparing your exam..."` loader -> `/curriculum/[slug]/exam` without instant feedback or AI hints -> answer + leave blank -> submit -> score & DepEd transmutation + itemized `ExamReview` with `"No answer"` badge -> `"Wrong only"` filter toggle -> navigate back -> verify Best & Latest scores + reopen review from Exam History -> retake flow.
     - Unentitled user upgrade modal trigger & legacy hiding verification.

---

## Skills Allocation Matrix

Inspected across `C:\Users\Dell\.gemini\skills`, `C:\Users\Dell\.agents\skills`, `C:\Users\Dell\.gemini\config\skills`, and project `.agents/skills`:

| Workflow Phase | Target Scope / Deliverables | Primary Skill(s) | Exact Skill Path(s) |
|---|---|---|---|
| **Phase 0–1: Spec & Planning** | `research.md`, `data-model.md`, `contracts/*`, `quickstart.md`, `plan.md` | `speckit-plan` | `c:\Users\Dell\Desktop\highschool-tutor\.agents\skills\speckit-plan\SKILL.md` |
| **Phase 2: Task Breakdown & Tracking** | `specs/014-quarterly-exam-review/tasks.md`, cross-artifact consistency, `docs/tasks/TASK-XXX-...md` | `speckit-tasks`, `speckit-analyze`, `task-implementation` | `c:\Users\Dell\Desktop\highschool-tutor\.agents\skills\speckit-tasks\SKILL.md`, `c:\Users\Dell\Desktop\highschool-tutor\.agents\skills\speckit-analyze\SKILL.md`, `C:\Users\Dell\.gemini\config\skills\task-implementation\SKILL.md` |
| **Phase 3a: Database & Prisma Migration** | `prisma/schema.prisma`, single tracked SQL migration (`QuizSession` + `AdminConfig`) | `migration`, `senior-backend` | `C:\Users\Dell\.agents\skills\migration\SKILL.md`, `C:\Users\Dell\.agents\skills\senior-backend\SKILL.md` |
| **Phase 3b: Distribution Engine & Server Actions** | `exam-distributor.ts`, `quiz-session.actions.ts`, `curriculum.actions.ts`, `dashboard.actions.ts`, admin API routes | `test-driven-development`, `senior-backend`, `security-and-hardening` | `C:\Users\Dell\.agents\skills\test-driven-development\SKILL.md`, `C:\Users\Dell\.agents\skills\senior-backend\SKILL.md`, `C:\Users\Dell\.agents\skills\security-and-hardening\SKILL.md` |
| **Phase 3c: Next.js 16 Routes & FDA UI** | `/curriculum/[slug]/exam`, `LessonList`, `QuizRunner`, `ExamReview`, `ExamHistoryCard`, Admin settings/quiz-config UI | `frontend-ui-engineering`, `design-taste-frontend`, `full-output-enforcement` | `C:\Users\Dell\.agents\skills\frontend-ui-engineering\SKILL.md`, `C:\Users\Dell\.agents\skills\design-taste-frontend\SKILL.md`, `C:\Users\Dell\.agents\skills\full-output-enforcement\SKILL.md` |
| **Phase 4: Implementation Orchestration & Refactor Safety** | Executing `tasks.md` cleanly without regressing Study Mode or admin RBAC | `speckit-implement`, `safe-refactor`, `lean-build` | `c:\Users\Dell\Desktop\highschool-tutor\.agents\skills\speckit-implement\SKILL.md`, `C:\Users\Dell\.agents\skills\safe-refactor\SKILL.md`, `C:\Users\Dell\.agents\skills\lean-build\SKILL.md` |
| **Phase 5: 3-Tier Verification, Review & Ship** | `test:unit`, `test:integration`, `test:e2e`, `tsc`, `lint`, `build`, `docs/backlog.md`, commits/PR | `verify-and-stop`, `code-review-and-quality`, `systematic-debugging`, `atomic-commit`, `pr-creator` | `C:\Users\Dell\.agents\skills\verify-and-stop\SKILL.md`, `C:\Users\Dell\.agents\skills\code-review-and-quality\SKILL.md`, `C:\Users\Dell\.agents\skills\systematic-debugging\SKILL.md`, `C:\Users\Dell\.gemini\config\skills\atomic-commit\SKILL.md`, `C:\Users\Dell\.gemini\config\skills\pr-creator\SKILL.md` |
