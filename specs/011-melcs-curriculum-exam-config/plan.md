# Implementation Plan: DepEd MELCs Curriculum Alignment & Admin Exam Mode Configuration

**Branch**: `011-melcs-curriculum-exam-config` | **Date**: 2026-12-03 | **Spec**: [spec.md](file:///c:/Users/Dell/Desktop/highschool-tutor/specs/011-melcs-curriculum-exam-config/spec.md)

**Input**: Feature specification from `/specs/011-melcs-curriculum-exam-config/spec.md`

## Summary

This plan delivers authentic DepEd MELCs curriculum grounding across every JHS and SHS subject and tamper-proof Super Administrator Exam Mode configuration through six coordinated workstreams:
1. **DepEd MELCs Ingestion & Indexed Registry**: Compile all 16 official DepEd MELCs markdown files in `docs/resources/MELCS/` into a normalized, bundled JSON index (`features/curriculum/data/melcs-index.json`) with a runtime lookup & sequential week/content-standard lesson grouper (`features/curriculum/utils/melcs-registry.ts`), 4-component MAPEH aggregation, GAS parent-strand mapping, and DepEd/TESDA fallback coverage for 100% of catalog subjects.
2. **Database Schema & Formal Migration**: Add `examModeQuestionCount` (default `30`) and `examModeTimeLimitMinutes` (default `60`) to `AdminConfig`; `timeLimitMinutes` and `expiresAt` to `QuizSession`; and `melcVersion`, `isAdminCurated`, and MELC attribution metadata to `CachedLesson`, `LessonMaterial`, and `CachedQuiz` via a formal Prisma SQL migration.
3. **Strict MELCs Prompt Replacement**: Upgrade all 4 Gemini prompts (`generateLessonsForSubject`, `generateLessonContentWithGemini`, `generateQuizForLesson` with 15-item batching & unique top-up support, and `buildTutorSystemPrompt`) plus the copyable `AiPromptsHelpModal` to strictly ground every lesson, quiz question, and tutor hint in official DepEd MELCs and CG codes.
4. **Pre-Generation, Bulk Admin Refresh & Curation Protection**: Add a resumable CLI batch pre-generation script (`scripts/pregenerate-melcs-lessons.ts`), an Admin `/admin/lessons` bulk MELCs generation action, on-demand MELCs generation fallback in `getLessonMaterialAction`, and explicit overwrite protection for `isAdminCurated` records.
5. **Super Admin Exam Mode Configuration & Server-Side Enforcement**: Expose locked Exam Mode settings in `/admin/settings` (`SUPER_ADMIN` write-only) and read-only policy banner in `/admin/quiz-config`, lock Exam Mode item count & timer in `LessonList.tsx`, enforce `examModeQuestionCount` / `examModeTimeLimitMinutes` server-side in `createQuizSessionAction` with automatic quiz bank top-up, and implement a skew-free live countdown with server-enforced auto-submit in `QuizRunner.tsx`.
6. **Visible DepEd MELCs Attribution**: Display official DepEd MELC CG code badges and competency statements directly on Lesson cards (`LessonList.tsx`) and inside the Lesson Reader (`LessonReaderModal.tsx`).

## Technical Context

**Language/Version**: TypeScript 5 (strict mode), Next.js 16.3.3 (App Router), React 19.2.8  
**Primary Dependencies**: Prisma ORM 7.9.1 (`@prisma/adapter-pg`, `pg`), Zod 4.5.4, TanStack Query v5, Zustand v5, Tailwind CSS v4, Shadcn UI (Radix), Google Gemini REST API (`gemini-3.8-flash` / `gemini-3.5-flash-lite`), Lucide React, Sonner  
**Storage**: PostgreSQL 15+ (Docker) via Prisma ORM + compile-time bundled MELCs JSON index (`features/curriculum/data/melcs-index.json`)  
**Testing**: Jest 30.5.0 + `ts-jest` (`npm test`)  
**Target Platform**: Linux Docker container (`node:20-alpine`) deployed via GitHub Actions  
**Project Type**: Full-stack Next.js App Router web application (Feature-Driven Architecture)  
**Performance Goals**: Pre-generated MELCs lesson load `< 2s`; O(1) in-memory MELCs lookup `< 5ms`; batched quiz generation (15 items/batch) avoids LLM truncation  
**Constraints**: Formal Prisma SQL migration required (`prisma/migrations/`); zero secret file access; strict FDA & TanStack Query / Zustand boundaries; `SUPER_ADMIN`-only mutation on `/api/v1/admin/settings`; preserve 100% of existing `QuizAttempt` history and `isAdminCurated` records  
**Scale/Scope**: ~226 canonical JHS (Grades 7–10, Q1–Q4) & SHS (Grades 11–12, all tracks/strands) subjects, ~1,800+ lessons, Exam Mode 10–100 items (default 30) & 0–240 min timer (default 60)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Feature-Driven Architecture (FDA) Modularity**: **PASS**. MELCs registry, prompt builders, and lesson/quiz actions reside in `features/curriculum/{api,actions,components,data,schemas,types,utils}/`; Admin settings, quiz-config banner, and bulk lesson actions reside in `features/admin/{components,hooks,schemas}/`; public config types live in `features/settings/`; `app/api/v1/` remains thin route handlers.
- **II. Strict State Management & Unidirectional Flow**: **PASS**. Admin settings, public config, lesson outlines, lesson materials, and bulk regeneration use TanStack Query (`useQuery`, `useMutation`, cache invalidation) and Zod-validated Server Actions. `useAiPromptsModalStore` (Zustand) holds strictly ephemeral modal state (open/close + active topic/MELC preview context) with zero `useEffect` syncing from TanStack Query.
- **III. DepEd MATATAG Curriculum Compliance (DepEd DO 015, s. 2026)**: **PASS**. Official DepEd MELCs govern competency content and assessment alignment while preserving DepEd DO 015, s. 2026 transmutation and ≥ 75% mastery calculations unchanged.
- **IV. Socratic AI Tutoring Integrity & Multi-Dialect Accessibility**: **PASS**. Upgrading `buildTutorSystemPrompt` injects official MELCs while strictly keeping Socratic answer-hiding rules, multi-dialect support, and Zod schema validation intact.
- **V. Zero-Mock Quality Assurance & Production Verification**: **PASS**. Real Prisma schema & formal SQL migration, real parsed DepEd MELCs index (replacing old generic stub templates), Jest unit/contract tests, `npm run lint`, and `npm run build`.

*Post-Design Re-Check*: Confirmed zero Constitution violations across `research.md`, `data-model.md`, `contracts/melcs-and-exam-config.contract.md`, and `quickstart.md`.

## Project Structure

### Documentation (this feature)

```text
specs/011-melcs-curriculum-exam-config/
├── spec.md                                     # Feature specification
├── plan.md                                     # This file (/speckit-plan output)
├── research.md                                 # Phase 0 research & decisions
├── data-model.md                               # Phase 1 schema & invariants
├── quickstart.md                               # Phase 1 validation guide
├── checklists/
│   └── requirements.md                         # Specification quality checklist
├── contracts/
│   └── melcs-and-exam-config.contract.md       # API, Server Action & CLI contracts
└── tasks.md                                    # Phase 2 output (/speckit-tasks - NOT created here)
```

### Source Code (repository root)

```text
prisma/
├── schema.prisma                               # Extend AdminConfig, QuizSession, CachedLesson, LessonMaterial, CachedQuiz
└── migrations/
    └── <timestamp>_add_melcs_alignment_and_exam_mode_config/
        └── migration.sql                       # Formal additive SQL migration

scripts/
├── build-melcs-index.ts                        # Parses docs/resources/MELCS/*.md -> melcs-index.json + coverage audit
└── pregenerate-melcs-lessons.ts                # Resumable batch pre-generator for MELCs lessons (& optional quizzes)

features/
├── curriculum/
│   ├── types/
│   │   ├── melcs.types.ts                      # MelcEntry, LessonMelcBundle, MelcIndexFile types
│   │   └── curriculum.types.ts                 # Add melcCodes, melcCompetencies, contentStandards, weekRange, component to Lesson
│   ├── schemas/
│   │   └── curriculum.schema.ts                # Extend lessonSchema, askTutorInputSchema with optional MELCs fields
│   ├── data/
│   │   └── melcs-index.json                    # Generated authoritative DepEd MELCs index
│   ├── utils/
│   │   ├── melcs-fallback-catalog.ts           # Parent GAS mappings & DepEd/TESDA fallback entries for unmapped subjects
│   │   └── melcs-registry.ts                   # O(1) lookup, MAPEH 4-component merge, groupMelcsIntoLessons(), prompt formatter
│   ├── api/
│   │   └── gemini-service.ts                   # Upgrade all 4 prompts with MELCs + 15-item batched quiz gen & dedup top-up
│   ├── actions/
│   │   ├── curriculum.actions.ts               # MELCs-backed getLessonsAction, auto-top-up getQuizAction, MELCs askTutorAction
│   │   ├── lesson-material.actions.ts          # On-demand MELCs gen, curation protection, regenerateSubjectLessonsMelcsAction
│   │   └── quiz-session.actions.ts             # Locked Exam Mode count/timer enforcement, deadline auto-finalize, idempotent submit
│   └── components/
│       ├── LessonList.tsx                      # MELC code badges on cards, locked Exam Mode item/timer display
│       ├── LessonReaderModal.tsx               # DepEd MELCs alignment section + pass MELCs to AiPromptsHelpModal
│       ├── QuizRunner.tsx                      # Live skew-free Exam Mode countdown + auto-submit on expiry
│       └── AITutorDrawer.tsx                   # Pass lessonNumber for server-side MELCs lookup
├── admin/
│   ├── schemas/
│   │   └── adminSchemas.ts                     # Add examModeQuestionCount (10..100) & examModeTimeLimitMinutes (0..240)
│   ├── hooks/
│   │   └── useAdminPortal.ts                   # Add Exam Mode config fields, bulk MELCs regen mutation, curated overwrite flow
│   └── components/
│       ├── settings/AdminSettingsPage.tsx      # Add Exam Mode Configuration inputs (item count + time limit)
│       ├── quiz-config/AdminQuizConfigPage.tsx # Add read-only Exam Mode policy banner + SUPER_ADMIN link to /admin/settings
│       └── lessons/
│           ├── AdminLessonsPage.tsx            # Alignment badges, "Generate All MELCs Lessons" button, curated warning dialog
│           └── LessonEditorModal.tsx           # Show MELC competencies reference + curated overwrite confirmation
└── settings/
    └── types/config.types.ts                   # Add examModeQuestionCount (30) & examModeTimeLimitMinutes (60) to PublicConfig

shared/
├── hooks/useAiPromptsModalStore.ts             # Extend modal state with subject/grade/term/melcCodes/melcCompetencies
└── components/ui/AiPromptsHelpModal.tsx        # Inject active lesson's DepEd MELCs into copyable study prompts

app/api/v1/
├── config/route.ts                             # Expose examModeQuestionCount & examModeTimeLimitMinutes
└── admin/
    ├── settings/route.ts                       # Default & persist Exam Mode fields (GET: Admin, PATCH: Super Admin)
    └── quiz-config/[slug]/[lesson]/route.ts    # Persist isAdminCurated = true on manual save, expose alignment metadata

tests/unit/
├── melcs-registry.test.ts                      # Parser, 100% subject coverage, MAPEH merge, lesson grouping tests
├── melcs-prompts.test.ts                       # Verify all 4 prompt builders inject MELCs & batched dedup top-up works
├── exam-mode-config.test.ts                    # Server lock enforcement, RBAC, timer snapshot, expiry auto-finalize tests
└── curation-protection.test.ts                 # Verify isAdminCurated protection & overwrite confirmation
```

**Structure Decision**: Extends the existing Feature-Driven Architecture (`features/curriculum/`, `features/admin/`, `features/settings/`, `shared/`) and thin `app/api/v1/` handlers without introducing any new top-level frameworks or competing libraries.

## Skills Allocation Matrix

| Workstream / Phase | Assigned Skills | Purpose |
|---|---|---|
| **Database Schema & Formal SQL Migration** | `migration`, `senior-backend` | Additive Prisma schema changes (`AdminConfig`, `QuizSession`, `CachedLesson`, `LessonMaterial`, `CachedQuiz`) and formal `prisma/migrations/` SQL generation with zero data loss |
| **MELCs Markdown Parser, Index & Registry** | `senior-backend`, `test-driven-development` | Deterministic ingestion of all 16 `docs/resources/MELCS/*.md` files, 4-component MAPEH aggregation, GAS/TVL mappings, and 100% catalog coverage verification |
| **Strict MELCs Prompt Upgrades & Batch Quiz Engine** | `prompt-engineer`, `prompt-engineering-patterns`, `senior-backend` | Grounding Lesson Outline, Lesson Material, Quiz Maker (15-item batching + dedup top-up), and AI Tutor prompts strictly in DepEd MELCs & CG codes |
| **Exam Mode Admin Config, RBAC & Timer Security** | `security-and-hardening`, `senior-backend` | Tamper-proof server-side enforcement of locked item counts and countdown deadlines, `SUPER_ADMIN`-only mutation guards, idempotent submission |
| **Student & Admin UI Upgrades** | `frontend-ui-engineering` | MELC code badges on lesson cards/reader, locked Exam Mode modal UX, live Exam Mode countdown in `QuizRunner`, `/admin/settings` controls, `/admin/lessons` bulk MELCs workflow |
| **Verification, Testing & Task Tracking** | `test-driven-development`, `verify-and-stop`, `task-implementation` | Jest test suites, `npm run lint`, `npm run build`, task file `docs/tasks/TASK-038-...`, and `docs/backlog.md` logging |

## Complexity Tracking

No Constitution violations require justification.
