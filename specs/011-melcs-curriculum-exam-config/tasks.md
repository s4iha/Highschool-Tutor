# Tasks: DepEd MELCs Curriculum Alignment & Admin Exam Mode Configuration

**Input**: Design documents from `/specs/011-melcs-curriculum-exam-config/`

**Prerequisites**: `plan.md` (required), `spec.md` (required), `research.md`, `data-model.md`, `contracts/melcs-and-exam-config.contract.md`, `quickstart.md`

**Tests**: Included following mandatory Test-Driven Development (TDD) cycles (`test-driven-development` skill) — write failing tests FIRST (RED), implement minimal passing code (GREEN), and refactor cleanly.

**Organization**: Tasks are grouped by user story (`US1`–`US5`) in priority order (P1 → P2) so each story is independently implementable and testable.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps task to user story from `spec.md` (`[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`)
- Exact repository file paths and verbatim data-model constraints are included in every task

---

## Skills Allocation Matrix

| Skill Name | Path | Assigned Responsibility in This Feature |
| :--- | :--- | :--- |
| `migration` | `C:\Users\Dell\.agents\skills\migration\SKILL.md` | Compatibility-safe additive Prisma schema changes and formal SQL migration with preservation of existing `QuizAttempt` and curated records |
| `senior-backend` | `C:\Users\Dell\.gemini\skills\senior-backend\SKILL.md` | MELCs markdown ingestion compiler, O(1) registry, Server Actions, HTTP API route updates, and resumable CLI batch pre-generator |
| `prompt-engineer` | `C:\Users\Dell\.gemini\skills\prompt-engineer\SKILL.md` | Strict MELCs prompt architecture for Lesson Outline, Lesson Material, Quiz Maker, and Socratic AI Tutor |
| `prompt-engineering-patterns` | `C:\Users\Dell\.gemini\skills\prompt-engineering-patterns\SKILL.md` | Structured JSON output schemas, 15-item batched MCQ generation, negative-constraint anti-duplication prompts, and quiz-ready lesson scaffolding |
| `security-and-hardening` | `C:\Users\Dell\.gemini\skills\security-and-hardening\SKILL.md` | Tamper-proof server-side Exam Mode count/timer enforcement, `SUPER_ADMIN`-only settings PATCH RBAC, 30-second deadline grace validation, and idempotent submission |
| `frontend-ui-engineering` | `C:\Users\Dell\.gemini\skills\frontend-ui-engineering\SKILL.md` | Accessible Student & Admin UI components (`LessonList`, `LessonReaderModal`, `QuizRunner` timer, `AdminSettingsPage`, `AdminQuizConfigPage`, `AdminLessonsPage`, `AiPromptsHelpModal`) |
| `design-taste-frontend` | `C:\Users\Dell\.gemini\skills\design-taste-frontend\SKILL.md` | Clean, anti-generic academic hierarchy for MELC code badges, locked Exam Mode indicators, and Admin configuration panels |
| `color-theory` | `C:\Users\Dell\.gemini\skills\color-theory\SKILL.md` | Semantic status palette harmony for MELC alignment badges, countdown warning states (amber < 5m, red < 1m), and curation badges |
| `dark-mode-generation` | `C:\Users\Dell\.gemini\skills\dark-mode-generation\SKILL.md` | WCAG-compliant light/dark theme contrast across new MELC alignment callouts, Exam Mode locked pills, countdown badges, and admin banners |
| `test-driven-development` | `C:\Users\Dell\.gemini\skills\test-driven-development\SKILL.md` | Strict Red-Green-Refactor Jest unit/contract test suites across all 5 user stories |
| `verify-and-stop` | `C:\Users\Dell\.agents\skills\verify-and-stop\SKILL.md` | Focused verification gates (`npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`, `quickstart.md` checks) |

---

## Phase 1: Setup (Shared Infrastructure & Task Tracking)

**Purpose**: Initialize task tracking, MELCs domain types, and CLI script wiring.

- [X] T001 Create task tracking file `docs/tasks/TASK-038-melcs-curriculum-and-exam-mode-config.md` listing all allocated skills and verification checklist, and add initial task placeholder in `docs/backlog.md`
- [X] T002 [P] Create DepEd MELCs domain types (`MelcEntry`, `LessonMelcBundle`, `MelcIndexFile`, `CURRENT_MELC_VERSION = "melcs-v1"`) in `features/curriculum/types/melcs.types.ts`
- [X] T003 [P] Add `melcs:build` (`tsx scripts/build-melcs-index.ts`) and `melcs:pregenerate` (`tsx scripts/pregenerate-melcs-lessons.ts`) scripts to `package.json` (confirm `package.json` edit with user per workspace rule 6 before modifying, or invoke via `npx tsx` directly)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core database schema migration, shared Zod schemas, and the compiled 16-file DepEd MELCs registry that ALL user stories depend on.

**⚠️ CRITICAL**: No user story implementation can begin until this phase is complete.

- [X] T004 Extend `prisma/schema.prisma` with additive fields: `AdminConfig.examModeQuestionCount Int @default(30)`, `AdminConfig.examModeTimeLimitMinutes Int @default(60)`, `QuizSession.timeLimitMinutes Int?`, `QuizSession.expiresAt DateTime?`, `CachedLesson.{melcVersion String?, isAdminCurated Boolean @default(false), updatedAt DateTime @default(now()) @updatedAt}`, `LessonMaterial.{melcCodes Json?, melcCompetencies Json?, melcVersion String?, isAdminCurated Boolean @default(false)}`, and `CachedQuiz.{melcVersion String?, isAdminCurated Boolean @default(false), updatedAt DateTime @default(now()) @updatedAt}`
- [X] T005 Create formal additive SQL migration in `prisma/migrations/20261203183000_add_melcs_alignment_and_exam_mode_config/migration.sql` matching `data-model.md`, apply it via `npx prisma migrate deploy`, and regenerate Prisma Client via `npx prisma generate` (depends on T004)
- [X] T006 [P] Extend `Lesson` interface in `features/curriculum/types/curriculum.types.ts` and `lessonSchema` / `askTutorInputSchema` in `features/curriculum/schemas/curriculum.schema.ts` with optional `melcCodes`, `melcCompetencies`, `contentStandards`, `weekRange`, `component`, and `lessonNumber` fields
- [X] T007 [P] Author deterministic parent GAS strand mappings (`GASHUM1`, `GASSOC1`, `GASDRRR`, `GASHUM2`, `GASECON`, `GASELECT`, `GASCULM`) and official DepEd CG / TESDA competency fallbacks for specialized TVL/immersion subjects in `features/curriculum/utils/melcs-fallback-catalog.ts`
- [X] T008 Implement deterministic 16-file DepEd MELCs markdown parser and compiler in `scripts/build-melcs-index.ts` that parses `docs/resources/MELCS/*.md`, strips PDF page-break artifacts, carries forward Quarter/Content/Performance Standards across split tables, aggregates MAPEH (`Music`, `Arts`, `Physical Education`, `Health`), maps TLE/TVL & SHS subjects, writes `features/curriculum/data/melcs-index.json`, and exits non-zero if any canonical `SUBJECTS` slug resolves to 0 competencies (depends on T002, T007)
- [X] T009 Execute `npx tsx scripts/build-melcs-index.ts` to generate `features/curriculum/data/melcs-index.json` and verify 100% coverage across all canonical JHS (Grades 7–10, Quarters 1–4) and SHS subjects (depends on T008)
- [X] T010 Implement runtime MELCs lookup (`getMelcsForSubject`), MAPEH 4-component balanced merger, sequential week/content-standard lesson grouper (`groupMelcsIntoLessons`), `getSubjectLessonMelcBundles`, `getLessonMelcBundle`, and `formatMelcPromptBlock` in `features/curriculum/utils/melcs-registry.ts` (depends on T002, T007, T009)

**Checkpoint**: Database schema migrated and 100% DepEd MELCs registry compiled and queryable in O(1) time. User story implementation can now proceed.

---

## Phase 3: User Story 1 - MELCs-Grounded Study Lessons for Every Subject (Priority: P1) 🎯 MVP

**Goal**: Every JHS and SHS subject resolves to a sequentially grouped MELCs lesson outline (100% period MELCs covered, 4-component MAPEH integrated) and delivers quiz-ready MELCs study lessons in the Lesson Reader (served instantaneously when cached, generated on demand with MELCs when absent or stale).

**Independent Test**: Open `/curriculum/g7-q1-math`, `/curriculum/g9-q1-mapeh`, and `/curriculum/g12-s2-abmeco`; verify 100% of that period's official MELCs are mapped into lessons and clicking "View Lesson" renders a complete, quiz-ready MELCs study guide (never generic placeholder stubs).

### Tests for User Story 1 (TDD — Write FIRST & Verify FAIL)

- [X] T011 [P] [US1] Write failing unit tests in `tests/unit/melcs-registry.test.ts` verifying 100% canonical `SUBJECTS` coverage (JHS G7–G10 Q1–Q4 + all SHS tracks/strands), MAPEH 4-component aggregation, GAS parent-strand resolution, 100% period MELC assignment with zero omitted rows, and no fabricated filler lessons when MELC count is below target

### Implementation for User Story 1

- [X] T012 [US1] Upgrade `getLessonsAction` in `features/curriculum/actions/curriculum.actions.ts` to resolve `getSubjectLessonMelcBundles(subjectSlug)`, serve `CachedLesson` when `isAdminCurated === true` or `melcVersion === "melcs-v1"`, otherwise generate MELCs-backed lessons with deterministic `LessonMelcBundle` fallback (zero generic stubs) and upsert with `melcVersion: "melcs-v1"`
- [X] T013 [US1] Upgrade `getLessonMaterialAction` in `features/curriculum/actions/lesson-material.actions.ts` to serve cached `LessonMaterial` immediately when `isAdminCurated === true` or `melcVersion === "melcs-v1"`, otherwise auto-generate a quiz-ready MELCs lesson on demand using `getLessonMelcBundle()` and upsert with `melcVersion: "melcs-v1"`, `isAdminCurated: false`, `melcCodes`, and `melcCompetencies` (falling back to a rich structured MELCs competency guide on transient AI failure without caching as `"melcs-v1"`)
- [X] T014 [US1] Extend `LessonMaterialData` interface and `getSubjectLessonMaterialsAction` in `features/curriculum/actions/lesson-material.actions.ts` to select and return `melcCodes`, `melcCompetencies`, `melcVersion`, and `isAdminCurated`
- [X] T015 [US1] Run `npx jest tests/unit/melcs-registry.test.ts` and confirm all US1 tests pass (GREEN)

**Checkpoint**: User Story 1 (MVP) delivers authentic MELCs-grounded lessons across every subject with instant cache hits and on-demand MELCs fallback.

---

## Phase 4: User Story 2 - Strictly MELCs-Aligned AI Lesson, Quiz, and Tutor Generation (Priority: P1)

**Goal**: Replace/upgrade all 4 Gemini prompts (Lesson Outline, Lesson Study Material, Quiz Maker with 15-item batching & dedup top-up, and AI Tutor) to strictly inject official DepEd MELCs, Content/Performance Standards, and CG codes.

**Independent Test**: Run unit tests and live/mocked prompt invocations for all 4 Gemini generators and confirm every prompt injects exact DepEd MELCs + CG codes, Quiz Maker batches 15 items per call to produce 30+ unique non-duplicate questions, and AI Tutor stays Socratic while reinforcing the target MELC.

### Tests for User Story 2 (TDD — Write FIRST & Verify FAIL)

- [X] T016 [P] [US2] Write failing unit tests in `tests/unit/melcs-prompts.test.ts` verifying that `generateLessonsForSubject`, `generateLessonContentWithGemini`, `generateQuizForLesson` (15-item batched generation for 30+ items, `existingQuestionStems` top-up, and `normalizeStem()` deduplication), and `buildTutorSystemPrompt` strictly inject official MELCs & CG codes while preserving Socratic answer-hiding guardrails

### Implementation for User Story 2

- [X] T017 [US2] Replace `generateLessonsForSubject` and `generateLessonContentWithGemini` prompts in `features/curriculum/api/gemini-service.ts` to strictly consume `LessonMelcBundle` (Content Standards, Performance Standards, official MELCs, CG codes, grade/term) and enforce the quiz-ready study lesson structure (Objectives/MELCs, Core Concepts, Worked Philippine Examples, Common Quiz Traps, Pre-Quiz Review Checklist)
- [X] T018 [US2] Replace `generateQuizForLesson` in `features/curriculum/api/gemini-service.ts` to strictly ground every MCQ stem, distractors, and explanation in `LessonMelcBundle`, generate in 15-question batches until `targetCount` (default `>= 30`) unique questions are collected, accept `existingQuestionStems: string[]` for top-ups, and deduplicate via `normalizeStem()`
- [X] T019 [US2] Upgrade `buildTutorSystemPrompt` and `generateTutorReply` in `features/curriculum/api/gemini-service.ts` to accept and inject `melcCodes?: string[]` and `melcCompetencies?: string[]` while preserving strict Socratic, Comprehensive, and Exam-Prep persona rules
- [X] T020 [US2] Update `getQuizAction` (adding `minRequiredCount = 30`, stale `melcVersion` refresh, and unique top-up merging while preserving `isAdminCurated`) and `askTutorAction` (resolving lesson MELCs server-side) in `features/curriculum/actions/curriculum.actions.ts`, and pass `lessonNumber` from `features/curriculum/components/AITutorDrawer.tsx`
- [X] T021 [US2] Run `npx jest tests/unit/melcs-prompts.test.ts` and confirm all US2 tests pass (GREEN)

**Checkpoint**: All 4 AI generators strictly use official DepEd MELCs as their source of truth, and quiz banks scale cleanly to 30–100 unique questions.

---

## Phase 5: User Story 3 - Super Administrator Configuration & Enforcement of Exam Mode (Priority: P1)

**Goal**: Super Administrators configure global Exam Mode `examModeQuestionCount` (default `30`, bounds `10..100`) and `examModeTimeLimitMinutes` (default `60`, bounds `0..240`, `0` = untimed) in `/admin/settings`; Standard Admins get read-only visibility in `/admin/quiz-config`; students cannot alter Exam Mode count/timer in UI or via tampered requests; sessions auto-top-up question banks, show a skew-free live countdown, and auto-submit on expiry with 30-second server-side deadline grace validation.

**Independent Test**: Update Exam Mode to `35` items / `45` mins as `SUPER_ADMIN`; verify `ADMIN` sees read-only banner and gets `403` on settings PATCH; navigate directly to `/curriculum/g7-q1-math/quiz/1?mode=exam&count=5` as subscribed student and confirm session launches with `35` unique items and a live `45:00` countdown that auto-submits at `00:00`.

### Tests for User Story 3 (TDD — Write FIRST & Verify FAIL)

- [X] T022 [P] [US3] Write failing unit tests in `tests/unit/exam-mode-config.test.ts` asserting `AdminConfigUpdateSchema` validation (`examModeQuestionCount` `10..100`, `examModeTimeLimitMinutes` `0..240`), `SUPER_ADMIN`-only PATCH RBAC (`403` for `ADMIN`/`STUDENT`), `createQuizSessionAction` ignoring tampered client count in Exam Mode and snapshotting `timeLimitMinutes`/`expiresAt`, auto-top-up when `CachedQuiz` has fewer items than locked count, mid-session snapshot immutability, server-side auto-finalization past `expiresAt + 30_000` ms, and idempotent `submitQuizSessionAction`

### Implementation for User Story 3

- [X] T023 [P] [US3] Extend `AdminConfigUpdateSchema` in `features/admin/schemas/adminSchemas.ts` with `examModeQuestionCount: z.number().int().min(10).max(100).optional()` and `examModeTimeLimitMinutes: z.number().int().min(0).max(240).optional()`, and extend `PublicConfig` / `DEFAULT_PUBLIC_CONFIG` in `features/settings/types/config.types.ts` with `examModeQuestionCount: 30` and `examModeTimeLimitMinutes: 60`
- [X] T024 [P] [US3] Update `DEFAULT_CONFIG` and response payloads in `app/api/v1/admin/settings/route.ts` (preserving `GET` via `requireAdmin()` and `PATCH` via `requireSuperAdmin()`) and `app/api/v1/config/route.ts` to persist and expose `examModeQuestionCount` (`30`) and `examModeTimeLimitMinutes` (`60`)
- [X] T025 [P] [US3] Update `AdminSettingsData` in `features/admin/hooks/useAdminPortal.ts` and add **Exam Mode Configuration** inputs (`Exam Mode Item Count (Locked for Students)` `10–100`, `Exam Mode Time Limit (Minutes, 0 = Untimed)` `0–240`) inside `features/admin/components/settings/AdminSettingsPage.tsx` with WCAG-compliant light/dark styling
- [X] T026 [P] [US3] Add a read-only **Exam Mode Policy Banner** in `features/admin/components/quiz-config/AdminQuizConfigPage.tsx` showing current locked `examModeQuestionCount` and `examModeTimeLimitMinutes`, displaying a `"Configure in Settings"` link to `/admin/settings` for `SUPER_ADMIN` and a `"Read-Only · Managed by Super Admin"` badge for Standard `ADMIN`
- [X] T027 [US3] Enforce tamper-proof Exam Mode in `features/curriculum/actions/quiz-session.actions.ts`: in `createQuizSessionAction`, ignore `input.count` when `mode === "exam"`, read `examModeQuestionCount` (default `30`) & `examModeTimeLimitMinutes` (default `60`) from `AdminConfig`, compute `expiresAt`, call `getQuizAction(subjectSlug, lessonNum, false, lockedCount)` for automatic top-up, and persist immutable `timeLimitMinutes` & `expiresAt`; in `getQuizSessionAction`, return `timeLimitMinutes`, `expiresAt`, and `serverNow` and auto-finalize expired unsubmitted exam sessions past `expiresAt + 30_000` ms using server-saved answers; in `submitQuizSessionAction`, ensure idempotency if already completed and evaluate server-saved `session.userAnswers` if submitted past `expiresAt + 30_000` ms
- [X] T028 [US3] Update the Quiz Setup dialog in `features/curriculum/components/LessonList.tsx` to label the question-count picker strictly for **Study Mode**, display fixed read-only Exam Mode badges (`Fixed {examModeQuestionCount} Items`, `{examModeTimeLimitMinutes} mins` or `Untimed`, `Set by Admin`), and link Exam Mode to `/curriculum/${subject.slug}/quiz/${lesson.number}?mode=exam` without a student-editable count parameter
- [X] T029 [US3] Implement skew-free live Exam Mode countdown (`MM:SS`, amber warning `< 5 mins`, destructive red `< 1 min`) using `expiresAt` and `serverNow` in `features/curriculum/components/QuizRunner.tsx`, trigger guarded single-fire auto-submit at `00:00`, preserve countdown across reloads, and pass `lessonNumber` to `AITutorDrawer`
- [X] T030 [US3] Update `app/api/v1/admin/quiz-config/[slug]/[lesson]/route.ts` so manual `PATCH` sets `isAdminCurated: true` and `GET` returns `melcVersion`, `isAdminCurated`, and `updatedAt`
- [X] T031 [US3] Run `npx jest tests/unit/exam-mode-config.test.ts` and confirm all US3 tests pass (GREEN)

**Checkpoint**: Exam Mode is globally configurable by `SUPER_ADMIN`, read-only for `ADMIN`, tamper-proof for students, auto-topped-up to 30–100 unique questions, and enforced with server-backed timed auto-submission.

---

## Phase 6: User Story 4 - Pre-Generation, Bulk Refresh, and Protection of Manually Curated Content (Priority: P2)

**Goal**: Provide a resumable CLI batch pre-generation script and an Admin `/admin/lessons` bulk MELCs generation workflow that upgrades uncached and legacy AI lessons to `"melcs-v1"` while strictly protecting manually edited (`isAdminCurated: true`) lessons unless explicitly confirmed.

**Independent Test**: Manually save Lesson 1 in `/admin/lessons`, trigger bulk MELCs regeneration for the subject (and CLI `--dry-run` / live run), verify Lesson 1 is skipped as preserved while unaligned lessons upgrade to `"melcs-v1"`, and verify single-lesson "AI Gen" on Lesson 1 prompts for confirmation before overwriting.

### Tests for User Story 4 (TDD — Write FIRST & Verify FAIL)

- [X] T032 [P] [US4] Write failing unit tests in `tests/unit/curation-protection.test.ts` verifying `saveLessonMaterialAction` sets `isAdminCurated: true`, `generateLessonMaterialAiAction` returns `{ success: false, requiresConfirmation: true, error: "CURATED_OVERWRITE_REQUIRED" }` when `isAdminCurated === true` without `forceOverwriteCurated`, and `regenerateSubjectLessonsMelcsAction` skips curated lessons while regenerating missing/legacy lessons

### Implementation for User Story 4

- [X] T033 [US4] Update `saveLessonMaterialAction` (setting `isAdminCurated: true` and preserving `melcCodes`/`melcCompetencies`), update `generateLessonMaterialAiAction` (adding `forceOverwriteCurated?: boolean` guard returning `CURATED_OVERWRITE_REQUIRED`), and implement `regenerateSubjectLessonsMelcsAction` in `features/curriculum/actions/lesson-material.actions.ts`
- [X] T034 [US4] Add `useRegenerateSubjectLessonsMelcsMutation` and update `useGenerateLessonMaterialMutation` (exposing `requiresConfirmation` / `forceOverwriteCurated`) in `features/admin/hooks/useAdminPortal.ts`
- [X] T035 [US4] Upgrade `features/admin/components/lessons/AdminLessonsPage.tsx` and `features/admin/components/lessons/LessonEditorModal.tsx` with alignment status badges (`MELCs v1`, `Admin Curated`, `Legacy Cache`, `Not Generated`), a `"Generate All MELCs Lessons"` bulk button with result toast summary, official DepEd MELCs reference panel inside the editor, and a `ConfirmDialog` warning before overwriting manually curated lessons
- [X] T036 [US4] Implement resumable CLI batch pre-generation script in `scripts/pregenerate-melcs-lessons.ts` supporting `--subject=<slug>`, `--level=jhs|shs`, `--include-quizzes`, `--force-ai`, `--force-curated`, `--concurrency=<n>` (default `2`), and `--dry-run`, skipping legacy `-t1/-t2/-t3` aliases and `isAdminCurated` rows by default, with transient retry backoff and summary output
- [X] T037 [US4] Run `npx jest tests/unit/curation-protection.test.ts` and validate `npx tsx scripts/pregenerate-melcs-lessons.ts --subject=g7-q1-math --dry-run` (GREEN)

**Checkpoint**: Batch pre-generation and Admin bulk MELCs tools work reliably with 100% protection of manually curated content.

---

## Phase 7: User Story 5 - Visible DepEd MELCs Attribution & MELCs-Aligned Study Prompts (Priority: P2)

**Goal**: Surface official DepEd MELC Curriculum Guide code badges and competency statements directly on Lesson cards and inside the Lesson Reader, and inject the active lesson's DepEd MELCs into the student-facing `AiPromptsHelpModal`.

**Independent Test**: Open any JHS or SHS subject, verify DepEd MELC CG code badges on lesson cards and the dedicated DepEd MELCs alignment section inside `LessonReaderModal`, and click "AI Prompts for this Lesson" to verify copied prompts embed the subject, grade/quarter, lesson title, and specific DepEd MELCs.

### Implementation for User Story 5

- [X] T038 [P] [US5] Extend `useAiPromptsModalStore` in `shared/hooks/useAiPromptsModalStore.ts` to store optional `subjectName`, `grade`, `term`, `melcCodes`, and `melcCompetencies` alongside `topic` while maintaining full backwards compatibility with `openModal(topic)`
- [X] T039 [US5] Upgrade `shared/components/ui/AiPromptsHelpModal.tsx` to display active DepEd MELC code chips when present and interpolate subject, grade/term, topic, and specific DepEd MELCs into all 10 copyable study prompt templates
- [X] T040 [US5] Render accessible DepEd MELCs CG code badges on lesson cards in `features/curriculum/components/LessonList.tsx` and add a dedicated **DepEd MELCs Alignment** section in `features/curriculum/components/LessonReaderModal.tsx` passing full subject/grade/term/MELCs context into `openPromptsModal(...)`
- [X] T041 [US5] Verify contrast, typography, and light/dark visual polish across `features/curriculum/components/LessonList.tsx`, `features/curriculum/components/LessonReaderModal.tsx`, `features/curriculum/components/QuizRunner.tsx`, `shared/components/ui/AiPromptsHelpModal.tsx`, and `features/admin/components/` panels

**Checkpoint**: All 5 user stories are independently complete, tested, and visually verified.

---

## Phase 8: Polish, Verification Gates & Documentation

**Purpose**: End-to-end verification, zero-error build/lint/test proof, and project documentation updates.

- [X] T042 Run full verification gates: `npx tsc --noEmit`, `npm run lint`, `npm test`, and `npm run build`, resolving any TypeScript, ESLint, test, or Next.js build issues
- [X] T043 Execute `specs/011-melcs-curriculum-exam-config/quickstart.md` validation scenarios (verify migration status, `melcs-index.json` 100% catalog coverage, single-subject dry-run pre-generation, and Exam Mode enforcement tests)
- [X] T044 Update `docs/tasks/TASK-038-melcs-curriculum-and-exam-mode-config.md` (check off all verified items) and log completed summary, modified files, and verification results in `docs/backlog.md`
- [X] T045 [P] Update `docs/database-schema/prisma-schema-reference.md` and `docs/api-reference/api-endpoints.md` with new `AdminConfig`, `QuizSession`, cache alignment columns, and Exam Mode API contract details

---

## Dependencies & Execution Order

### Phase Dependencies
- **Phase 1 (Setup)**: Starts immediately (`T001–T003`).
- **Phase 2 (Foundational)**: Depends on Phase 1 (`T002`) — **BLOCKS** all user stories (`T004–T010`).
- **Phase 3 (US1 - P1)**, **Phase 4 (US2 - P1)**, and **Phase 5 (US3 - P1)**: All depend on Phase 2 completion. Recommended sequential execution order for single implementer: **US1 → US2 → US3** (US2's upgraded Gemini prompts immediately enhance US1's on-demand generation; US3's `createQuizSessionAction` builds directly on US2's `getQuizAction` auto-top-up).
- **Phase 6 (US4 - P2)** and **Phase 7 (US5 - P2)**: Depend on Phase 2 + US1/US2 (`T012–T020`). Can execute in parallel across separate files (`scripts/` + `features/admin/components/lessons/` vs `shared/` + `features/curriculum/components/`).
- **Phase 8 (Polish)**: Depends on completion of all user stories (`T042–T045`).

### Parallel Execution Examples

```bash
# Phase 2 parallel foundation tasks after T004/T005:
T006: Extend Lesson & Zod schemas in features/curriculum/{types,schemas}/
T007: Author fallback catalog in features/curriculum/utils/melcs-fallback-catalog.ts

# Phase 5 (US3) parallel schema, API, and admin UI tasks:
T022: Write failing unit tests in tests/unit/exam-mode-config.test.ts
T023: Extend AdminConfigUpdateSchema & PublicConfig types
T024: Update /api/v1/admin/settings and /api/v1/config routes
T025: Add Exam Mode inputs to AdminSettingsPage.tsx
T026: Add read-only Exam Mode Policy Banner to AdminQuizConfigPage.tsx
```

### Implementation Strategy (MVP First, Incremental Delivery)
1. **MVP Increment (Phases 1–3)**: Migrate schema, compile 100% DepEd MELCs index, and ship US1 so every JHS/SHS subject displays real MELCs-grouped lessons and quiz-ready study materials.
2. **Core Selling Point Increment (Phase 4 / US2)**: Upgrade all 4 Gemini prompts + 15-item batched quiz bank generation & top-up.
3. **Exam Integrity Increment (Phase 5 / US3)**: Ship Super Admin Exam Mode configuration (default 30 items, 60 mins) with tamper-proof server enforcement and live countdown auto-submit.
4. **Operations & Polish Increment (Phases 6–8 / US4 & US5)**: Ship batch pre-generation, Admin bulk refresh with curation protection, visible MELC CG badges, MELCs-injected study prompts, and full build/lint/test verification.
