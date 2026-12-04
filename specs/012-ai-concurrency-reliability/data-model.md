# Phase 1 Data Model: AI Concurrency Hardening, Cache Stampede Protection & Model Tier Routing

**Feature**: [spec.md](file:///c:/Users/Dell/Desktop/highschool-tutor/specs/012-ai-concurrency-reliability/spec.md)  
**Date**: 2026-12-04  
**Prisma Schema Impact**: **None** — Zero Prisma schema changes and zero SQL migrations required. Existing persistent models (`CachedLesson`, `LessonMaterial`, `CachedQuiz`, `AiCreditUsage`) remain unchanged structurally.

---

## 1. Runtime In-Memory Coordination Entities

### 1.1 `SingleFlightRegistry` (`globalThis` Map)

Manages deduplication of concurrent asynchronous generation tasks within a Node.js process.

| Field / Member | Type | Constraints / Invariants |
| --- | --- | --- |
| Registry store | `Map<string, Promise<unknown>>` | Stored on `globalThis.__hstSingleFlight` so dev/runtime imports share one map. |
| Slot Key (`key`) | `string` | Scoped per artifact kind & resource identifier (see Key Format Rules below). |
| Cleanup Guarantee | `finally` hook | Immediately executes `registry.delete(key)` upon resolve **or** reject so failed/aborted runs never leave stale locks. |

**Canonical Slot Key Format Rules**:
- Subject lesson outline: `outline:<subjectSlug>` (refreshing force key: `outline:<subjectSlug>:refresh`)
- Lesson study material: `material:<subjectSlug>:<lessonNumber>`
- Quiz bank generation / shortfall expansion: `quiz:<subjectSlug>:<lessonNumber>` (or `quiz:<subjectSlug>:<lessonNumber>:refresh` when forced)

**Validation & Race-Protection State Flow**:
1. Caller calls `runSingleFlight(key, leaderTask)`.
2. If `registry.has(key)`, return existing `Promise<T>` immediately (coalesced waiter — no new `leaderTask` invocation).
3. If absent, create `leaderPromise = leaderTask().finally(() => registry.delete(key))`, store in `registry`, and await it.
4. Inside `leaderTask`, perform a **post-lock DB re-check** (`prisma.*.findUnique`) before invoking Gemini, handling any commit that completed between the caller's pre-check and slot registration.

---

### 1.2 `AiRoutingProfile` (Workload Tier Policy)

Configures model ordering, fallback transitions, and timeout budgets inside `features/curriculum/api/gemini-service.ts`.

| Tier (`AiTier`) | Env Override | Default Primary Model | Default Gemini Fallback Model | Timeout (`timeoutMs`) | Intended Callers |
| --- | --- | --- | --- | --- | --- |
| `"interactive"` | `GEMINI_INTERACTIVE_MODEL` → `GEMINI_MODEL` | `gemini-3.5-flash-lite` | `GEMINI_FALLBACK_MODEL` → `gemini-3.6-flash` | `30_000` (plain text) / `90_000` (structured JSON `responseSchema`) | `askTutorAction`, student on-demand misses in `getLessonsAction`, `getLessonMaterialAction`, `getQuizAction`, `batchTranslateAction` |
| `"batch"` | `GEMINI_BATCH_MODEL` → `GEMINI_MODEL` | `gemini-3.6-flash` | `GEMINI_FALLBACK_MODEL` → `gemini-3.5-flash-lite` | `90_000` | `scripts/pregenerate-melcs-lessons.ts`, `generateLessonMaterialAiAction`, `regenerateSubjectLessonsMelcsAction`, Admin refresh calls |

---

### 1.3 `OpenRouterFallbackConfig` (Optional Tertiary Failover)

Read dynamically from environment variables; disabled silently when `OPENROUTER_API_KEY` is absent or blank.

| Attribute | Source / Default | Constraints |
| --- | --- | --- |
| `apiKey` | `process.env.OPENROUTER_API_KEY?.trim()` | Optional. Never logged or exposed to clients. |
| `model` | `process.env.OPENROUTER_FALLBACK_MODEL?.trim() \|\| "openrouter/free"` | Sent as OpenRouter Chat Completions `model`. |
| `endpoint` | `"https://openrouter.ai/api/v1/chat/completions"` | Called via native `fetch` with `AbortSignal.timeout(timeoutMs)`. |
| Activation Condition | Gemini primary + Gemini fallback both failed with retryable/unavailable status | Never triggered on Gemini client validation `400` or auth `401`/`403` errors. |

---

### 1.4 `StudentTutorRateWindow` & `TutorRateDecision`

In-memory per-student concurrency flag and sliding 60-second timestamp window (`features/curriculum/utils/tutor-rate-limiter.ts`).

| Entity / Field | Type | Rules & Lifecycle |
| --- | --- | --- |
| `StudentRateEntry.inFlight` | `boolean` | Set to `true` when slot acquired; reset to `false` unconditionally inside `release()` (`try / finally`). Prevents double-click parallel bursts. |
| `StudentRateEntry.timestamps` | `number[]` | Epoch ms timestamps of accepted requests within `[now - 60_000, now]`. Pruned on every `acquireTutorSlot()` call. |
| `DEFAULT_STUDENT_RPM` | `number` | Parsed from `process.env.TUTOR_RATE_LIMIT_PER_MIN`, clamped to `[1, 120]`, default `10`. |
| `ADMIN_RPM` | `number` | Higher burst cap (`30` req/min) when role is `ADMIN` or `SUPER_ADMIN` (for QA/testing). |
| `TutorRateDecision.allowed` | `boolean` | `false` if `entry.inFlight === true` or `entry.timestamps.length >= maxPerMinute`. |
| `TutorRateDecision.reason` | `"CONCURRENT_IN_FLIGHT" \| "RATE_LIMIT_EXCEEDED"` | Drives distinct student-facing message & telemetry log. |
| `TutorRateDecision.retryAfterSeconds` | `number` | Minimum `1`; when window full, `Math.max(1, Math.ceil((oldestTimestamp + 60_000 - now) / 1000))`. |
| `release` | `() => void` | Returned only when `allowed === true`; idempotent cleanup clearing `inFlight = false`. |

---

## 2. Existing Persistent Models Touched (Read / Upsert Flow Changes Only)

- **`LessonMaterial` (`lesson_materials`)**: Queried **first** in `getLessonMaterialAction` immediately after auth/trial/enrollment validation, prior to `getLessonsAction(subjectSlug)`. Curated records (`isAdminCurated === true`) or aligned records (`melcVersion === "melcs-v1"`) are served directly without touching AI.
- **`CachedLesson` (`cached_lessons`)**: Wrapped in `runSingleFlight("outline:<slug>", ...)` on miss or `melcVersion` staleness; preserves `isAdminCurated: true`.
- **`CachedQuiz` (`cached_quizzes`)**: Wrapped in `runSingleFlight("quiz:<slug>:<lesson>", ...)` on miss, shortfall top-up, or `melcVersion` staleness; merges and deduplicates stems before `upsert`; preserves `isAdminCurated: true`.
- **`AiCreditUsage` (`ai_credit_usage`)**: `checkAndConsumeAiCredit` is explicitly executed **only after** `acquireTutorSlot` succeeds, ensuring blocked bursts never consume daily student credits.
