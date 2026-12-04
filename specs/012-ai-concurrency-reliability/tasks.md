---

description: "Actionable, dependency-ordered tasks for AI Concurrency Hardening, Cache Stampede Protection & Model Tier Routing"
---

# Tasks: AI Concurrency Hardening, Cache Stampede Protection & Model Tier Routing

**Input**: Design documents from `/specs/012-ai-concurrency-reliability/`  
**Prerequisites**: [plan.md](file:///c:/Users/Dell/Desktop/highschool-tutor/specs/012-ai-concurrency-reliability/plan.md), [spec.md](file:///c:/Users/Dell/Desktop/highschool-tutor/specs/012-ai-concurrency-reliability/spec.md), [research.md](file:///c:/Users/Dell/Desktop/highschool-tutor/specs/012-ai-concurrency-reliability/research.md), [data-model.md](file:///c:/Users/Dell/Desktop/highschool-tutor/specs/012-ai-concurrency-reliability/data-model.md), [ai-concurrency-and-routing.contract.md](file:///c:/Users/Dell/Desktop/highschool-tutor/specs/012-ai-concurrency-reliability/contracts/ai-concurrency-and-routing.contract.md), [quickstart.md](file:///c:/Users/Dell/Desktop/highschool-tutor/specs/012-ai-concurrency-reliability/quickstart.md)

**Tests**: Explicitly requested — Test-Driven Development (failing tests before implementation) is enforced for concurrency coalescing, storage short-circuiting, AI tier routing / OpenRouter fallback, and per-student rate limiting.

**Organization**: Tasks are grouped by user story in priority order (`P1` -> `P2` -> `P3`) so each slice is independently testable and deliverable.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can execute in parallel (independent files, no dependency on incomplete sibling tasks)
- **[Story]**: User story label (`US1`, `US2`, `US3`, `US4`) required for User Story phases

---

## Phase 1: Setup (Task Tracking)

**Purpose**: Initialize project task tracking and backlog entry per workspace rules.

- [X] T001 Create task tracking file `docs/tasks/TASK-039-ai-concurrency-reliability.md` (with allocated skills and verification checklist) and append an In Progress placeholder entry under `## [2026-12-04]` in `docs/backlog.md`

---

## Phase 2: Foundational (Blocking In-Memory Coordination & Rate-Limit Primitives)

**Purpose**: Core runtime single-flight registry and per-student burst limiter primitives required before user story integration. Zero Prisma schema changes.

**⚠️ CRITICAL**: Complete this phase before User Story implementation.

- [X] T002 [P] Write failing unit tests for `runSingleFlight`, `getInFlightCount`, and `clearSingleFlightForTests` (concurrent deduplication returning `coalesced: true` for waiters, independent concurrent distinct keys, deterministic `finally` removal on rejected promise) in `tests/unit/singleFlightAndCacheShortCircuit.test.ts`
- [X] T003 [P] Write failing unit tests for `acquireTutorSlot` and `resetTutorRateLimiterForTests` (`CONCURRENT_IN_FLIGHT` max `1` concurrent active turn, sliding 60s window defaulting to `10` req/min for students and `30` req/min for admins, `TUTOR_RATE_LIMIT_PER_MIN` env clamp `[1, 120]`, `RATE_LIMIT_EXCEEDED` with `retryAfterSeconds >= 1`, idempotent `release()`, isolated per-student keys) in `tests/unit/tutorRateLimiter.test.ts`
- [X] T004 [P] Implement `globalThis.__hstSingleFlight` `Map<string, Promise<unknown>>` coordinator exporting `runSingleFlight<T>`, `getInFlightCount`, and `clearSingleFlightForTests` with unconditional `finally` cleanup in `features/curriculum/utils/single-flight.ts` and verify `T002` tests pass
- [X] T005 [P] Implement `globalThis` per-student sliding-window burst limiter (`DEFAULT_STUDENT_RPM = 10` clamped `[1, 120]` via `TUTOR_RATE_LIMIT_PER_MIN`, `ADMIN_RPM = 30`, `inFlight` mutex flag, timestamp pruning within `[now - 60_000, now]`, periodic stale-entry sweep when map size exceeds `500`, idempotent `release()`) in `features/curriculum/utils/tutor-rate-limiter.ts` and verify `T003` tests pass

**Checkpoint**: Foundational concurrency and rate-limit utilities tested and passing independently.

---

## Phase 3: User Story 1 — Instant Zero-AI Delivery of Pregenerated & Curated Lessons (Priority: P1) 🎯 MVP

**Goal**: Eliminate unnecessary outline/AI calls when opening an already-aligned or administrator-curated lesson study guide while keeping trial/subscription access checks intact.

**Independent Test**: Request `getLessonMaterialAction("g7-q1-math", 1)` with an aligned (`melcVersion: "melcs-v1"`) or `isAdminCurated: true` `LessonMaterial` row while `CachedLesson` is null/stale and verify `0` calls to `prisma.cachedLesson` or Gemini.

- [X] T006 [P] [US1] Add failing unit tests asserting `getLessonMaterialAction` enforces trial/subscription `canAccessLesson` first, queries `prisma.lessonMaterial.findUnique` before `getLessonsAction`, enriches missing `melcCodes`/`melcCompetencies` locally via `getLessonMelcBundle`, and makes `0` Gemini calls on aligned or `isAdminCurated: true` rows even when `CachedLesson` is missing or stale in `tests/unit/singleFlightAndCacheShortCircuit.test.ts`
- [X] T007 [US1] Reorder `getLessonMaterialAction` in `features/curriculum/actions/lesson-material.actions.ts` to run auth/trial/enrollment checks first, then query and short-circuit on `prisma.lessonMaterial.findUnique` (preserving `isAdminCurated` and `CURRENT_MELC_VERSION = "melcs-v1"`) before invoking `getLessonsAction(subjectSlug)`, adding local `getLessonMelcBundle` enrichment and concise cache-hit logging
- [X] T008 [US1] Run `npx jest tests/unit/singleFlightAndCacheShortCircuit.test.ts` and confirm all US1 DB-first short-circuit tests pass

**Checkpoint**: Pregenerated and admin-curated lessons serve from PostgreSQL with 0 upstream AI calls.

---

## Phase 4: User Story 2 — Concurrent Request Coalescing / Stampede Protection (Priority: P1) 🎯 MVP

**Goal**: Prevent 100+ simultaneous cache misses for the same uncached lesson outline, study guide, or quiz bank from triggering duplicate upstream AI requests.

**Independent Test**: Fire 100 concurrent `Promise.all` calls on an uncached `getLessonsAction`, `getLessonMaterialAction`, or `getQuizAction` target and verify exactly `1` upstream Gemini invocation occurs, all 100 callers receive identical validated data, and error runs release slots immediately.

- [X] T009 [P] [US2] Add failing 100-caller concurrency & failure-recovery tests for `getLessonsAction("g7-q1-math")`, `getLessonMaterialAction("g7-q1-math", 1)`, and `getQuizAction("g7-q1-math", 1, false, 30)` (verifying 1 upstream AI call per resource, post-lock DB re-check skipping duplicate AI work, and immediate lock release on error) in `tests/unit/singleFlightAndCacheShortCircuit.test.ts`
- [X] T010 [US2] Wrap uncached/stale outline generation and `prisma.cachedLesson.upsert` in `getLessonsAction` (`features/curriculum/actions/curriculum.actions.ts`) using `runSingleFlight("outline:" + subjectSlug + (refresh ? ":refresh" : ""), ...)` with post-lock `prisma.cachedLesson.findUnique` re-check (preserving `isAdminCurated: true`) and operational coalescing logs
- [X] T011 [US2] Wrap uncached/stale quiz generation and shortfall top-up in `getQuizAction` (`features/curriculum/actions/curriculum.actions.ts`) using `runSingleFlight("quiz:" + subjectSlug + ":" + lessonNumber + (refresh ? ":refresh" : ""), ...)` with post-lock `prisma.cachedQuiz.findUnique` re-check (`cachedQuestions.length >= minRequiredCount`), preserving `isAdminCurated: true` and resilient cached fallback on top-up failure
- [X] T012 [US2] Wrap uncached/stale study guide generation and `prisma.lessonMaterial.upsert` in `getLessonMaterialAction` (`features/curriculum/actions/lesson-material.actions.ts`) using `runSingleFlight("material:" + subjectSlug + ":" + num, ...)` with post-lock `prisma.lessonMaterial.findUnique` re-check before calling `getLessonsAction` and `generateLessonContentWithGemini`
- [X] T013 [US2] Run `npx jest tests/unit/singleFlightAndCacheShortCircuit.test.ts __tests__/curriculum/quiz-generation-and-session.test.ts tests/unit/weakPoints.test.ts` and confirm all stampede protection and regression tests pass

**Checkpoint**: MVP (US1 + US2) complete — cached lessons never hit AI and 100 concurrent cache misses collapse to 1 AI call.

---

## Phase 5: User Story 3 — Separated Interactive vs. Offline Batch AI Routing Tiers & Optional OpenRouter Fallback (Priority: P2)

**Goal**: Route interactive student traffic through the low-latency/high-throughput tier (`gemini-3.5-flash-lite` -> `gemini-3.6-flash`, 30s chat / 90s structured JSON) while offline batch pre-generation and admin regeneration use `gemini-3.6-flash` (`batch` tier, 90s timeout), plus optional `baidu/ernie-5.5-flash-preview` tertiary fallback when `OPENROUTER_API_KEY` is configured.

**Independent Test**: Verify tier selection, env override precedence, `90_000 ms` structured timeout vs. `30_000 ms` interactive chat timeout, and OpenRouter tertiary fallback behavior deterministically via mocked `fetchFn` unit tests without live network dependency.

- [X] T014 [P] [US3] Extend `tests/unit/geminiResilience.test.ts` with failing tests covering `tier: "interactive"` (`gemini-3.5-flash-lite` -> `gemini-3.6-flash`, 30s chat vs. 90s `responseSchema` timeout), `tier: "batch"` (`gemini-3.6-flash` -> `gemini-3.5-flash-lite`, 90s timeout), env precedence (`GEMINI_INTERACTIVE_MODEL`, `GEMINI_BATCH_MODEL`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`), and optional OpenRouter tertiary fallback (`baidu/ernie-5.5-flash-preview` default, `OPENROUTER_FALLBACK_MODEL` override, JSON directive + `response_format` when `responseSchema` OBJECT passed, skipped when `OPENROUTER_API_KEY` unset, never called on Gemini 400/401/403)
- [X] T015 [US3] Implement `AiTier` (`"interactive" | "batch"`), tiered model resolution, `30_000 ms` vs. `90_000 ms` `timeoutMs` resolution, and `callOpenRouterFallback` (`https://openrouter.ai/api/v1/chat/completions`, default `baidu/ernie-5.5-flash-preview`, native `fetch`, strict JSON-only prompt injection when `responseSchema` provided, truncated non-secret logging) inside `callGemini` in `features/curriculum/api/gemini-service.ts`
- [X] T016 [US3] Thread optional `tier?: AiTier` (default `"interactive"`) through `generateLessonsForSubject`, `generateLessonContentWithGemini`, `generateQuizForLesson` (preserving sequential 15-item batching with `existingQuestionStems`), `generateTutorReply`, and `translateContentBatch` in `features/curriculum/api/gemini-service.ts`
- [X] T017 [P] [US3] Update offline pre-generation CLI calls (`generateLessonsForSubject`, `generateLessonContentWithGemini`, `generateQuizForLesson`) to explicitly pass `{ tier: "batch" }` in `scripts/pregenerate-melcs-lessons.ts`
- [X] T018 [P] [US3] Update admin regeneration actions (`generateLessonMaterialAiAction` and `regenerateSubjectLessonsMelcsAction`) in `features/curriculum/actions/lesson-material.actions.ts` to pass `{ tier: "batch" }`, while live student actions in `curriculum.actions.ts` and `lesson-material.actions.ts` route with `"interactive"`
- [X] T019 [US3] Run `npx jest tests/unit/geminiResilience.test.ts tests/unit/melcs-prompts.test.ts tests/unit/socraticPrompt.test.ts` and confirm all routing and prompt tests pass

**Checkpoint**: Interactive and batch workloads are cleanly isolated with extended structured timeouts and OpenRouter failover safety net.

---

## Phase 6: User Story 4 — Per-Student Burst Rate Limiting for Live AI Tutoring (Priority: P3)

**Goal**: Prevent double-clicks or per-student spam from exhausting shared live AI Tutor RPM or deducting student daily credits on throttled turns, while restoring unsent drafts cleanly in the UI.

**Independent Test**: Trigger concurrent and >10/min calls from one student identity to `askTutorAction` and verify `0` calls to `checkAndConsumeAiCredit`, clean `rateLimited: true` + `retryAfterSeconds` responses, slot cleanup in `finally` on errors, and uninterrupted tutoring for another student.

- [X] T020 [P] [US4] Add failing integration tests in `tests/unit/tutorRateLimiter.test.ts` verifying `askTutorAction` invokes `acquireTutorSlot` after educational validation and **before** `checkAndConsumeAiCredit` (`0` credits deducted on `CONCURRENT_IN_FLIGHT` or `RATE_LIMIT_EXCEEDED`), releases slot inside `finally` even when `generateTutorReply` rejects, sets `isAdmin` for `ADMIN`/`SUPER_ADMIN`, and isolates concurrent distinct students
- [X] T021 [US4] Wire `acquireTutorSlot` + `try / finally { decision.release(); }` into `askTutorAction` (`features/curriculum/actions/curriculum.actions.ts`), returning `{ success: false, rateLimited: true, retryAfterSeconds, error }` without calling `checkAndConsumeAiCredit`, and emit sanitized rate-limit operational logs (no raw student messages or secrets)
- [X] T022 [US4] Update `AITutorDrawer` in `features/curriculum/components/AITutorDrawer.tsx` to handle `res.rateLimited === true`: roll back the optimistic `userMessage` from `conversation`, restore `messageText` to `input` when `!textToSend`, clear loading cleanly, and display an accessible light/dark cooldown alert banner + Sonner warning toast showing `retryAfterSeconds`
- [X] T023 [US4] Run `npx jest tests/unit/tutorRateLimiter.test.ts` and verify all US4 rate-limit and credit-preservation tests pass

**Checkpoint**: Live AI Tutor is hardened against double-clicks and individual student bursts without penalizing credits or UX.

---

## Phase 7: Polish, Documentation & Full Quality Verification

**Purpose**: Update project documentation, run all static/build/test gates, execute quickstart scenarios, and log completion.

- [X] T024 [P] Update `docs/architecture/system-architecture.md` and `docs/api-reference/api-endpoints.md` documenting single-flight coalescing (`runSingleFlight`), DB-first `getLessonMaterialAction` short-circuiting, interactive vs. batch AI routing + optional OpenRouter fallback, and `askTutorAction` `rateLimited` / `retryAfterSeconds` contract
- [X] T025 Run full quality gates (`npx tsc --noEmit`, `npm run lint`, `npm test`, and `npm run build`) and resolve any TypeScript, ESLint, Jest, or Next.js build errors or warnings
- [X] T026 Execute validation scenarios in `specs/012-ai-concurrency-reliability/quickstart.md` (dedicated concurrency/routing/rate-limit Jest suites, `npm run melcs:pregenerate -- --subject=g7-q1-math --dry-run`, and `npx prisma migrate status`)
- [X] T027 Check off all verified items in `docs/tasks/TASK-039-ai-concurrency-reliability.md` and replace the In Progress entry in `docs/backlog.md` with the completed summary, modified file list, and observed verification results

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Starts immediately (`T001`).
- **Foundational (Phase 2)**: `T002`, `T003`, `T004`, `T005` have no external dependencies beyond TS/Jest setup and **block** US2 and US4. (`US1` DB-first reordering can technically start in parallel with `T002–T005`, but Phase 2 keeps `tests/unit/singleFlightAndCacheShortCircuit.test.ts` ordered cleanly).
- **User Story 1 (Phase 3 — P1)**: Depends on Phase 2 (`T002/T004` test file scaffolding). Modifies `lesson-material.actions.ts`.
- **User Story 2 (Phase 4 — P1)**: Depends on Phase 2 (`single-flight.ts`) and Phase 3 (`T007` ordering in `lesson-material.actions.ts`). Modifies `curriculum.actions.ts` and `lesson-material.actions.ts`.
- **User Story 3 (Phase 5 — P2)**: Independent of US1/US2/US4 except additive options passed in `curriculum.actions.ts` and `lesson-material.actions.ts`; executes cleanly right after Phase 4 without merge conflicts.
- **User Story 4 (Phase 6 — P3)**: Depends on Phase 2 (`tutor-rate-limiter.ts`); touches `askTutorAction` in `curriculum.actions.ts` and `AITutorDrawer.tsx`.
- **Polish (Phase 7)**: Runs once Phases 3–6 are complete.

### Parallel Opportunities

- Within **Phase 2**: `T002`, `T003`, `T004`, `T005` operate on distinct test and utility files (`single-flight.ts` vs `tutor-rate-limiter.ts`).
- Within **Phase 5**: `T017` (`scripts/pregenerate-melcs-lessons.ts`) and `T018` (`lesson-material.actions.ts`) run in parallel once `T015` & `T016` (`gemini-service.ts`) expose `{ tier }`.
- Within **Phase 7**: `T024` (docs updates) can run in parallel before final `T025–T027` gates.

### Parallel Example: Foundational Phase (Phase 2)

```bash
# Write failing TDD tests in parallel:
Task: "T002 [P] singleFlight tests in tests/unit/singleFlightAndCacheShortCircuit.test.ts"
Task: "T003 [P] tutorRateLimiter tests in tests/unit/tutorRateLimiter.test.ts"

# Implement both independent utilities cleanly:
Task: "T004 [P] features/curriculum/utils/single-flight.ts"
Task: "T005 [P] features/curriculum/utils/tutor-rate-limiter.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 + User Story 2)

1. Complete Phase 1 (`T001`) + Phase 2 (`T002–T005`).
2. Complete Phase 3 (`US1` — DB-first short-circuiting -> **0 AI calls** for pregenerated/curated lessons).
3. Complete Phase 4 (`US2` — 100-caller stampede coalescing across outlines, materials, and quizzes).
4. **Validate MVP**: Re-verify 0 AI calls on cached loads and 1 upstream AI call across 100 concurrent misses.

### Incremental Delivery

1. Deliver **MVP (`US1 + US2`)** -> eliminates cached-lesson leaks and duplicate stampede storms.
2. Deliver **US3** -> isolates interactive `gemini-3.5-flash-lite` traffic from `batch` `gemini-3.6-flash` jobs, raises structured timeouts to `90s`, and adds optional `openrouter/free` failover.
3. Deliver **US4** -> prevents student Tutor double-click/spam credit burn and restores drafts smoothly in `AITutorDrawer.tsx`.
4. Complete **Phase 7** -> docs updated, `tsc`, `lint`, `jest`, and `next build` verified green.
