# Interface & Behavioral Contracts: AI Concurrency, Stampede Protection & Tier Routing

**Feature**: [spec.md](file:///c:/Users/Dell/Desktop/highschool-tutor/specs/012-ai-concurrency-reliability/spec.md)  
**Date**: 2026-12-04

---

## 1. Single-Flight Coordinator (`features/curriculum/utils/single-flight.ts`)

```ts
export interface SingleFlightResult<T> {
  value: T;
  coalesced: boolean;
}

/**
 * Ensures at most one in-flight execution of `fn` per `key` within this Node.js runtime.
 * Guaranteed to remove `key` from the registry on resolve or reject via `finally`.
 */
export async function runSingleFlight<T>(
  key: string,
  fn: () => Promise<T>
): Promise<SingleFlightResult<T>>;

export function getInFlightCount(): number;
export function clearSingleFlightForTests(): void;
```

**Behavioral Guarantees**:
- First caller for `key` invokes `fn()`, returns `{ value, coalesced: false }`.
- Concurrent callers arriving while `fn()` is pending await the identical underlying `Promise<T>` and return `{ value, coalesced: true }`.
- On rejection, all waiting callers receive the same rejection and `key` is removed cleanly before any promise settles so the next retry starts fresh.

---

## 2. Student AI Tutor Rate Limiter (`features/curriculum/utils/tutor-rate-limiter.ts`)

```ts
export type TutorLimitReason = "CONCURRENT_IN_FLIGHT" | "RATE_LIMIT_EXCEEDED";

export interface TutorSlotRequest {
  key: string; // e.g., sessionUser?.id ?? `anon:${subjectSlug}`
  isAdmin?: boolean;
  nowMs?: number;
  maxPerMinute?: number;
}

export interface TutorSlotDecision {
  allowed: boolean;
  reason?: TutorLimitReason;
  retryAfterSeconds?: number;
  release: () => void; // No-op if allowed === false; idempotent reset of inFlight flag if allowed === true
}

export function acquireTutorSlot(req: TutorSlotRequest): TutorSlotDecision;
export function resetTutorRateLimiterForTests(): void;
```

**Ordering Invariant inside `askTutorAction`**:
1. Validate Zod payload (`askTutorInputSchema`).
2. Verify session, 30-day trial / active subscription gate.
3. Validate educational guardrail (`validateEducationalQuery`).
4. **Call `acquireTutorSlot(...)`** — if rejected, return immediately:
   ```ts
   {
     success: false,
     rateLimited: true,
     retryAfterSeconds: decision.retryAfterSeconds,
     error: decision.reason === "CONCURRENT_IN_FLIGHT"
       ? "Please wait for your previous tutor question to finish before sending another."
       : `You are sending messages too quickly. Please wait ${decision.retryAfterSeconds}s before asking again.`,
   }
   ```
   **Zero** call to `checkAndConsumeAiCredit`.
5. Inside `try { ... } finally { decision.release(); }`:
   - Consume daily AI credit (`checkAndConsumeAiCredit`).
   - Resolve DepEd MELCs context & invoke `generateTutorReply(..., { tier: "interactive" })`.

**Client UI Contract (`features/curriculum/components/AITutorDrawer.tsx`)**:
- `askTutorAction` return type adds `rateLimited?: boolean; retryAfterSeconds?: number;`.
- When `res.rateLimited` is `true`:
  - Remove the just-appended optimistic `userMessage` from `conversation` OR append no broken error bubble inside chat history if restoring draft (specifically: roll back optimistic `userMessage` from `conversation`, restore `messageText` back into `input` when `!textToSend`, and show a clean warning toast / inline banner so the student never loses their typed question).

---

## 3. Gemini Tiered Routing & Optional OpenRouter Fallback (`features/curriculum/api/gemini-service.ts`)

```ts
export type AiTier = "interactive" | "batch";

export interface CallGeminiOptions {
  tier?: AiTier;              // default: "interactive"
  timeoutMs?: number;         // default: 90_000 when responseSchema set, 30_000 for interactive plain text
  baseDelayMs?: number;       // default: 1000
  fetchFn?: typeof fetch;
}

export async function callGemini(
  contents: GeminiContent[],
  systemInstruction?: string,
  responseSchema?: Record<string, unknown>,
  maxRetries?: number,
  options?: CallGeminiOptions
): Promise<string>;
```

**Model Resolution Rules**:
- If `tier === "batch"`:
  - `primaryModel = process.env.GEMINI_BATCH_MODEL?.trim() || process.env.GEMINI_MODEL?.trim() || "gemini-3.6-flash"`
  - `fallbackModel = process.env.GEMINI_FALLBACK_MODEL?.trim() || "gemini-3.5-flash-lite"`
- If `tier === "interactive"` (default):
  - `primaryModel = process.env.GEMINI_INTERACTIVE_MODEL?.trim() || process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite"`
  - `fallbackModel = process.env.GEMINI_FALLBACK_MODEL?.trim() || "gemini-3.6-flash"`

**Optional OpenRouter Tertiary Fallback (`callOpenRouterFallback`)**:
- Runs **only** if both Gemini `primaryModel` and `fallbackModel` exhaust `shouldFallback === true` **and** `process.env.OPENROUTER_API_KEY?.trim()` is non-empty.
- `openRouterModel = process.env.OPENROUTER_FALLBACK_MODEL?.trim() || "baidu/ernie-5.5-flash-preview"`.
- Maps `contents` (`{ role, parts }`) + `systemInstruction` into OpenAI-compatible `messages` (`system`, `user`, `assistant`) for `POST https://openrouter.ai/api/v1/chat/completions` (`Authorization: Bearer $OPENROUTER_API_KEY`).
- When `responseSchema` is present, appends strict schema/JSON-only instructions (and `response_format: { type: "json_object" }` when `responseSchema.type === "OBJECT"`) and validates parsed JSON output cleanly through callers' existing Zod schemas (`lessonSchema`, `quizQuestionSchema`, structured content JSON extraction).
- Returns parsed `choices[0].message.content` (string) or logs truncated non-secret warning and throws the sanitized friendly error message on total failure.

**Caller Tier Mapping**:
- Interactive (`tier: "interactive"`):
  - `generateTutorReply(...)`
  - `translateContentBatch(...)`
  - `getLessonsAction` (live student request)
  - `getLessonMaterialAction` (live student on-demand request)
  - `getQuizAction` (live student quiz request)
- Batch (`tier: "batch"`):
  - `scripts/pregenerate-melcs-lessons.ts` (`generateLessonsForSubject`, `generateLessonContentWithGemini`, `generateQuizForLesson` accept optional `{ tier?: AiTier }`)
  - `generateLessonMaterialAiAction` (Admin Portal single lesson)
  - `regenerateSubjectLessonsMelcsAction` (Admin Portal bulk subject regeneration)

---

## 4. Storage-First Short-Circuit Contract (`features/curriculum/actions/lesson-material.actions.ts`)

`getLessonMaterialAction(subjectSlug, lessonNumber)` execution order:
1. Validate `lessonNumber`.
2. Enforce trial / subscription lock (`canAccessLesson(...)`) for non-admin authenticated users.
3. Best-effort `ensureSubjectEnrolledAction(subjectSlug)`.
4. **Immediate DB Check**: `prisma.lessonMaterial.findUnique({ where: { subjectSlug_lessonNumber: { subjectSlug, lessonNumber } } })`.
   - If `dbMaterial` exists and (`dbMaterial.isAdminCurated === true` OR `dbMaterial.melcVersion === CURRENT_MELC_VERSION` OR `dbMaterial.melcVersion === undefined`):
     - Compute `melcBundle = getLessonMelcBundle(subjectSlug, num)` locally (O(1) memory lookup, zero AI, zero `CachedLesson` DB query needed) to backfill missing `melcCodes`/`melcCompetencies`.
     - Return immediately (**0 AI calls**, `CachedLesson` bypassed).
5. Only on cache miss / stale `melcVersion`: wrap generation inside `runSingleFlight("material:" + subjectSlug + ":" + num, async () => { ... })`:
   - Re-check `prisma.lessonMaterial.findUnique` inside the slot (in case a concurrent runner just finished).
   - Call `getLessonsAction(subjectSlug)` (itself single-flight protected by `"outline:" + subjectSlug`) for aligned lesson metadata.
   - Generate via `generateLessonContentWithGemini(..., { melcBundle, tier: "interactive" })`, upsert DB, or serve `buildMelcStudyGuideFallback` on total outage.
