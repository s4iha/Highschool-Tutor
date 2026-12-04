# Phase 0 Research: DepEd MELCs Curriculum Alignment & Admin Exam Mode Configuration

**Feature**: `011-melcs-curriculum-exam-config` | **Date**: 2026-12-03

## Research Findings & Architectural Decisions

### 1. MELCs Source Ingestion & Runtime Indexing Strategy
- **Decision**: Build a deterministic TypeScript compiler script (`scripts/build-melcs-index.ts`) that parses all 16 official DepEd MELCs markdown files in `docs/resources/MELCS/` into a normalized, versioned JSON index (`features/curriculum/data/melcs-index.json`), queried at runtime through `features/curriculum/utils/melcs-registry.ts`.
- **Rationale**:
  - The 16 markdown documents total ~900 KB and contain PDF-conversion artifacts (`![]()228`, `![][image5]501`, split tables across page breaks, inconsistent header casing like `**Subject Title:**` vs `**Subjects :**`, and carried-forward empty Quarter/Content Standard cells).
  - Pre-compiling to a clean JSON module eliminates runtime filesystem I/O, avoids missing `docs/` files in Next.js Docker standalone builds, provides O(1) lookup by `subjectSlug`, and lets Jest unit tests validate 100% subject catalog coverage deterministically in CI.
- **Alternatives considered**:
  - *Runtime markdown parsing*: Too slow per Server Action call and fragile in containerized production builds.
  - *Storing all raw MELC rows in PostgreSQL*: Adds migration/seeding overhead and empty-DB failure modes for static official curriculum tables that change only when DepEd publishes new curriculum orders.

### 2. Multi-Component JHS Subjects (MAPEH & TLE) and Unmapped SHS/TVL Subjects
- **Decision**:
  - **MAPEH**: Aggregate `MUSIC MELC.md`, `ARTS MELCS.md`, `PE MELCS.md`, and `HEALTH MELC.md` per grade and quarter, tagging each MELC entry with `component: "Music" | "Arts" | "Physical Education" | "Health"`. When grouping into 8 lessons, distribute evenly (2 lessons per component) so all 4 MAPEH strands are represented every quarter.
  - **TLE (JHS)**: Map exploratory Grade 7/8 and specialization Grade 9/10 modules from `EPP_TLE MELC.md` across Quarters 1–4.
  - **Composite GAS Subjects**: Map `GASHUM1`, `GASSOC1`, `GASDRRR`, `GASHUM2`, `GASECON`, `GASELECT`, and `GASCULM` deterministically to their parent HUMSS/ABM/STEM/Applied MELC entries (e.g., `GASDRRR` → `Disaster Readiness and Risk Reduction`).
  - **Remaining Specialized/TVL Subjects** (e.g., Pre-Calculus, Bread & Pastry, FBS, Tourism, Housekeeping, Aquaculture, Animal Production, Agricultural Crops, ICT Programming/Animation, Work Immersion if absent from the 16 files): Provide deterministic curated DepEd CG / TESDA Training Regulation competency entries in `features/curriculum/utils/melcs-fallback-catalog.ts`, tagged with `source: "deped-cg-fallback"`, guaranteeing 100% of the ~226 canonical slugs in `SUBJECTS` have authentic competencies.
- **Rationale**: Prevents any catalog subject from falling back to generic placeholder templates (SC-001).
- **Alternatives considered**:
  - *Leaving unmapped subjects on old generic templates*: Explicitly violates Requirements #1 and #3 and SC-001.

### 3. Deterministic Grouping of MELCs into Lessons
- **Decision**: Implement `groupMelcsIntoLessons(entries, targetLessons)` in `features/curriculum/utils/melcs-registry.ts` to group a subject-term's ordered MELCs sequentially by Week / Content Standard (or by component for MAPEH).
  - If a period has $N \le \text{targetLessons}$ MELC rows (e.g., 4 rows), create $N$ focused lessons rather than inventing off-syllabus filler.
  - If $N > \text{targetLessons}$, partition contiguously preserving Week & Content Standard boundaries as closely as possible so **100% of MELC rows** appear in exactly one lesson.
- **Rationale**: Satisfies FR-004 and SC-002 (zero omitted MELC rows, zero fabricated filler topics) while keeping lesson counts predictable (typically 4–12, aligned with `AdminConfig.targetLessonsPerSubject`).
- **Alternatives considered**:
  - *Asking Gemini to freely invent 8–12 lessons from raw markdown*: Risk of silently dropping MELC rows or hallucinating topics outside the quarter.

### 4. Quiz Bank Generation & Auto Top-Up for 30–100 Item Exam Mode
- **Decision**:
  - Upgrade `generateQuizForLesson` to accept `targetCount` (default `Math.max(30, examModeQuestionCount)`) and optional `existingQuestionStems: string[]`.
  - Generate in reliable **batches of 15 MCQs** per Gemini call (e.g., 2 calls for 30 items, 3 calls for 45 items) using structured JSON output (`responseSchema`), passing previously generated question stems into each subsequent batch to prevent duplicates, and applying `normalizeStem()` deduplication before saving.
  - In `getQuizAction(subjectSlug, lessonNumber, refresh, minRequiredCount)`: if an existing `CachedQuiz` has fewer unique items than `minRequiredCount` (e.g., legacy 24 items when Exam Mode needs 30, or 30 items after Super Admin raises Exam Mode to 40), automatically call the batch top-up generator for the shortfall (plus small dedup buffer), merge uniquely into `CachedQuiz.questions`, and persist—while preserving any existing manually curated questions in the bank!
- **Rationale**: Single-call generation of 30–50 rich MCQs with 4 options + explanations routinely exceeds Gemini's `maxOutputTokens: 8192` limit and truncates JSON. 15-item batches fit comfortably (~3,500–4,500 tokens), yield higher question quality, and seamlessly support auto top-up up to 100 items.
- **Alternatives considered**:
  - *Generating 50+ questions in a single Gemini call*: High risk of JSON truncation and degraded distractor quality.
  - *Capping Exam Mode at 24 questions*: Directly contradicts the user's 30-item default requirement.

### 5. Cache Versioning & Protection of Manually Curated Admin Content
- **Decision**: Add `melcVersion: String?` (current value `"melcs-v1"`) and `isAdminCurated: Boolean @default(false)` to `CachedLesson`, `LessonMaterial`, and `CachedQuiz` (plus `melcCodes: Json?` and `melcCompetencies: Json?` on `LessonMaterial`).
  - Manual saves (`saveLessonMaterialAction`, `PATCH /api/v1/admin/quiz-config/[slug]/[lesson]`) set `isAdminCurated = true`.
  - Automated batch pre-generation, bulk subject regeneration, and on-demand student refreshes strictly check `if (existing?.isAdminCurated && !forceOverwriteCurated)` and skip/require confirmation.
  - Uncurated records with `melcVersion !== "melcs-v1"` are treated as stale and eligible for MELCs regeneration.
- **Rationale**: Satisfies FR-008, FR-009, and SC-007 with clean, backwards-compatible nullable/defaulted SQL columns and zero data loss.
- **Alternatives considered**:
  - *Wiping all cached tables in a migration*: Destroys intentional manual admin edits and causes cold-start latency spikes.

### 6. Tamper-Proof Exam Mode Configuration, RBAC & Server-Side Timer Enforcement
- **Decision**:
  - Extend `AdminConfig` with `examModeQuestionCount Int @default(30)` (validated `10..100`) and `examModeTimeLimitMinutes Int @default(60)` (validated `0..240`, where `0` = untimed).
  - Keep `app/(admin)/admin/settings/page.tsx` and `PATCH /api/v1/admin/settings` strictly guarded by `requireSuperAdminPage()` / `requireSuperAdmin()`. Expose a read-only **Exam Mode Policy Banner** on `/admin/quiz-config` (accessible to both `ADMIN` and `SUPER_ADMIN`) with a `"Configure in Settings"` link visible only to `SUPER_ADMIN`, giving Standard `ADMIN`s read-only visibility without weakening Settings RBAC.
  - Extend `QuizSession` with `timeLimitMinutes Int?` and `expiresAt DateTime?`.
  - When `createQuizSessionAction` runs with `mode === "exam"`: ignore `input.count`, read `examModeQuestionCount` and `examModeTimeLimitMinutes` from `AdminConfig`, snapshot them onto `QuizSession`, compute `expiresAt = timeLimitMinutes > 0 ? new Date(Date.now() + timeLimitMinutes * 60_000) : null`, and ensure the question bank has at least `examModeQuestionCount` unique items.
  - In `getQuizSessionAction`: return `timeLimitMinutes`, `expiresAt`, and `serverNow` so `QuizRunner` computes a skew-free live countdown (`remainingMs = expiresAt - serverNow - clientElapsed`). If an unsubmitted timed session is loaded past `expiresAt + 30_000` ms, auto-finalize it server-side using its saved `userAnswers`.
  - In `submitQuizSessionAction`: make submission idempotent (return already-completed score if already finalized) and enforce the `expiresAt + 30_000` ms deadline grace buffer (evaluating server-saved `session.userAnswers` if submitted past deadline).
- **Rationale**: Guarantees 100% tamper-proof item counts and exam durations (FR-016–FR-021, SC-005), handles tab closures/network interruptions cleanly, and preserves existing in-progress exam sessions when an admin updates settings mid-exam.
- **Alternatives considered**:
  - *Client-only countdown without `expiresAt` on `QuizSession`*: Trivially bypassed by refreshing the tab or altering system clock.
