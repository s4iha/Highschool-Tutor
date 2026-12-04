# Phase 0 Research: AI Concurrency Hardening, Cache Stampede Protection & Model Tier Routing

**Feature**: [spec.md](file:///c:/Users/Dell/Desktop/highschool-tutor/specs/012-ai-concurrency-reliability/spec.md)  
**Date**: 2026-12-04  
**Status**: Complete (all design decisions resolved via codebase inspection and `/grill-me` interview)

---

## 1. Deployment Topology & Single-Flight Coordination

- **Decision**: Use a `globalThis`-anchored in-process `Map<string, Promise<unknown>>` single-flight coordinator (`features/curriculum/utils/single-flight.ts`) paired with a post-lock PostgreSQL re-check inside the leader task before invoking external AI.
- **Rationale**:
  - HighSchool Tutor runs as a single Node.js server / Docker container in its target deployment.
  - Anchoring the in-flight map on `globalThis` survives Next.js dev HMR module reloads without losing track of active promises.
  - Coalescing in-process delivers microsecond overhead with zero new external services (no Redis or Upstash infrastructure required).
  - Re-checking Prisma inside the single-flight callback eliminates the narrow race condition between the initial DB miss and acquiring the in-flight slot (or right after a prior run commits).
- **Alternatives Considered**:
  - *PostgreSQL advisory locks (`pg_advisory_xact_lock`) or lock table*: Rejected as unnecessary DB round-trips/connection-pool pressure for a single-instance deployment, and would require raw SQL (`pg_advisory_lock`) contrary to Prisma-only conventions.
  - *External Redis / Upstash*: Rejected because it adds infrastructure, billing, and operational complexity unnecessary for a single Node.js container.

---

## 2. DB-First Short-Circuiting in `getLessonMaterialAction`

- **Decision**: Reorder `getLessonMaterialAction` (`features/curriculum/actions/lesson-material.actions.ts`) so that **after** session/trial/subscription access checks and subject enrollment, it queries `prisma.lessonMaterial.findUnique` immediately **before** invoking `getLessonsAction(subjectSlug)`.
- **Rationale**:
  - Previously, `getLessonMaterialAction` called `getLessonsAction(subjectSlug)` unconditionally on line 128 before querying `prisma.lessonMaterial`. If `CachedLesson` had not yet been stamped with `melcVersion = "melcs-v1"` (or only `LessonMaterial` was pre-populated/curated), opening a pregenerated lesson triggered a `generateLessonsForSubject` Gemini call anyway — surfacing `503 UNAVAILABLE` during demand spikes.
  - Missing `melcCodes` or `melcCompetencies` on stored rows can be enriched locally in memory from `getLessonMelcBundle(subjectSlug, num)` without any AI or `CachedLesson` dependency.
  - Auth/trial/subscription checks stay strictly at the very top of `getLessonMaterialAction`, preserving monetization and RBAC guardrails.
- **Alternatives Considered**:
  - *Require `CachedLesson` to be pregenerated alongside `LessonMaterial`*: Rejected because admin-curated `LessonMaterial` records created independently would still trigger unnecessary outline AI calls.

---

## 3. Split AI Model Routing Tiers & Timeout Policy

- **Decision**: Split `callGemini` (`features/curriculum/api/gemini-service.ts`) into two explicit workload profiles via `tier?: "interactive" | "batch"` (default `"interactive"`):
  - **`interactive` tier** (used by `askTutorAction` and live student on-demand curriculum/quiz fallbacks):
    - Primary model: `GEMINI_INTERACTIVE_MODEL` → `GEMINI_MODEL` → `"gemini-3.5-flash-lite"`
    - Secondary fallback: `GEMINI_FALLBACK_MODEL` → `"gemini-3.6-flash"`
    - Timeout budget: `30_000` ms for plain text Socratic Tutor turns; `90_000` ms when `responseSchema` (structured JSON lesson outline / lesson content / quiz batch) is requested.
  - **`batch` tier** (used by `scripts/pregenerate-melcs-lessons.ts` and admin bulk/single regeneration actions):
    - Primary model: `GEMINI_BATCH_MODEL` → `GEMINI_MODEL` → `"gemini-3.6-flash"`
    - Secondary fallback: `GEMINI_FALLBACK_MODEL` → `"gemini-3.5-flash-lite"`
    - Timeout budget: `90_000` ms for all structured generation.
- **Rationale**:
  - Live testing on `gemini-3.6-flash` showed ~34s latency for lesson content and ~35–80s latency for 15-item quiz JSON batches (causing attempt 1/3 to abort at the previous `45_000` ms limit).
  - Live Socratic tutor replies cannot be cached ahead of time and require sub-6s responses and high RPM capacity (`gemini-3.5-flash-lite`), whereas offline pre-generation tolerates higher latency in exchange for `gemini-3.6-flash` richness.
  - Raising `REQUEST_TIMEOUT_MS` to `90_000` ms for structured JSON eliminates wasted duplicate retry attempts triggered solely by tight client aborts.
- **Alternatives Considered**:
  - *Single model (`gemini-3.6-flash`) everywhere*: Rejected for live AI Tutor latency (~10–34s) and lower concurrent RPM headroom under 100+ classroom spikes.
  - *Single model (`gemini-3.5-flash-lite`) everywhere*: Rejected for offline batch generation where `gemini-3.6-flash` depth is preferred.

---

## 4. Optional OpenRouter Tertiary Fallback (`openrouter/free`)

- **Decision**: Add an optional OpenRouter Chat Completions fallback (`callOpenRouterFallback` via native `fetch` to `https://openrouter.ai/api/v1/chat/completions`) invoked **only** when:
  1. Both Gemini primary and Gemini fallback models exhaust retryable failures (`429`/`5xx`/network timeouts — never on fatal `400`/`401`/`403` client errors), AND
  2. `process.env.OPENROUTER_API_KEY` is non-empty.
  - Applies across all 4 AI touchpoints (AI Tutor, Lesson Outline, Lesson Material, Quiz Maker), defaulting to `"openrouter/free"` (override `OPENROUTER_FALLBACK_MODEL`).
  - For structured JSON calls (`responseSchema` provided), appends explicit JSON formatting constraints to the OpenRouter system prompt and passes returned text through existing markdown-fence stripping, JSON parsing, and Zod validation (`lessonSchema`, `quizQuestionSchema`, structured content validation).
- **Rationale**:
  - User explicitly chose keeping Gemini as primary (strict native `responseSchema` reliability and higher paid/workspace throughput) while wiring `openrouter/free` as a zero-install safety net against temporary Gemini outages (`503 UNAVAILABLE`).
  - Keeping OpenRouter optional avoids breaking environments without `OPENROUTER_API_KEY` and adds zero npm packages.
- **Alternatives Considered**:
  - *Replace Gemini with OpenRouter `:free` as primary*: Rejected due to ~20 RPM free-tier throttling, shared congestion `429`/`503` failures, and weaker native JSON schema enforcement.
  - *Restrict OpenRouter fallback to AI Tutor only*: Rejected per `/grill-me` Q3 decision in favor of covering all 4 AI touchpoints with strict Zod post-validation.

---

## 5. Exam Mode Quiz Batching & Per-Student AI Tutor Burst Rate Limiter

- **Decision**:
  - **Uncached Exam Mode Quiz Pool**: Keep sequential 15-item batches with `existingQuestionStems` deduplication, wrapped in `runSingleFlight("quiz:" + subjectSlug + ":" + lessonNumber, ...)` and `90_000` ms structured timeout; student on-demand calls pass `tier: "interactive"` while `scripts/pregenerate-melcs-lessons.ts` passes `tier: "batch"`.
  - **Per-Student AI Tutor Burst Rate Limiter**: Implement `features/curriculum/utils/tutor-rate-limiter.ts` anchored on `globalThis`:
    - Keyed by authenticated `userId` (falling back safely to `"anon:" + subjectSlug` only when unauthenticated).
    - Concurrency guard: max `1` in-flight tutor request per key (`IN_FLIGHT_CONCURRENCY`).
    - Sliding 60-second window: configurable via `TUTOR_RATE_LIMIT_PER_MIN` (default `10` requests/min for students, `30` requests/min for `ADMIN` / `SUPER_ADMIN`).
    - Evaluated **after** educational validation and **before** `checkAndConsumeAiCredit`, guaranteeing `0` AI credits consumed on rejected bursts.
    - Returns `{ success: false, rateLimited: true, retryAfterSeconds, error }` so `AITutorDrawer.tsx` restores the student's drafted message back into the input box (instead of discarding it) and pops only the optimistic user bubble cleanly with a friendly cooldown notice.
- **Rationale**:
  - Prevents double-clicks and rapid chat spamming from exhausting daily AI quotas or Gemini RPM for classmates, while preserving the student's typed question and daily AI credits.
- **Alternatives Considered**:
  - *Parallel 15-item quiz batches on Exam Mode miss*: Rejected because firing two concurrent 15-item batches removes cross-batch `existingQuestionStems` awareness (higher duplicate rate) and doubles instantaneous RPM bursts under cold-cache traffic.
  - *Database-backed rate limit table*: Rejected to avoid unnecessary Prisma migrations and extra DB writes per tutor turn.
