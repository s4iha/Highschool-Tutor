# Quickstart Validation Guide: AI Concurrency Hardening, Cache Stampede Protection & Model Tier Routing

**Feature**: [spec.md](file:///c:/Users/Dell/Desktop/highschool-tutor/specs/012-ai-concurrency-reliability/spec.md) | **Plan**: [plan.md](file:///c:/Users/Dell/Desktop/highschool-tutor/specs/012-ai-concurrency-reliability/plan.md)

---

## Prerequisites

- Node.js & project dependencies installed (`npm install`).
- PostgreSQL running locally (needed only if executing live CLI pre-generation / full app smoke tests; all Jest unit/concurrency checks mock DB & HTTP deterministically).
- No Prisma schema migration needed for this feature (`npx prisma migrate status` remains up to date).

---

## 1. Automated Concurrency, Routing & Rate-Limit Verification (Jest)

Run the dedicated verification suites introduced/updated for this feature:

```bash
npx jest tests/unit/singleFlightAndCacheShortCircuit.test.ts tests/unit/geminiResilience.test.ts tests/unit/tutorRateLimiter.test.ts
```

**Expected Outcomes**:
1. **DB-First Short-Circuit (`getLessonMaterialAction`)**:
   - Calling `getLessonMaterialAction("g7-q1-math", 1)` when `LessonMaterial` is `melcs-v1` aligned or `isAdminCurated: true` resolves cleanly even if `CachedLesson` is absent or stale, firing **0** calls to `generateLessonsForSubject` / `generateLessonContentWithGemini`.
2. **100-Caller Stampede Coalescing**:
   - Launching 100 concurrent `Promise.all` calls to `getLessonsAction`, `getLessonMaterialAction`, or `getQuizAction` on an uncached `(subjectSlug, lessonNumber)` triggers **exactly 1** upstream AI invocation and delivers identical resolved data to all 100 callers.
   - If the upstream AI call rejects, **100%** of slots clear immediately so a subsequent call triggers recovery cleanly.
3. **Interactive vs. Batch Tier Routing & OpenRouter Tertiary Fallback**:
   - `tier: "interactive"` routes to `gemini-3.5-flash-lite` first -> `gemini-3.6-flash` second.
   - `tier: "batch"` routes to `gemini-3.6-flash` first -> `gemini-3.5-flash-lite` second.
   - Structured JSON generation honors `90_000 ms` timeout budget without aborting early.
   - When both Gemini models fail (`503`/`502`/`429`) and `OPENROUTER_API_KEY` is present, `callOpenRouterFallback` routes to `openrouter/free` (or `OPENROUTER_FALLBACK_MODEL`) and succeeds; when `OPENROUTER_API_KEY` is absent, throws the existing sanitized user-friendly message without leaking HTML/keys.
4. **AI Tutor Burst Rate Limiter**:
   - Simultaneous second call from the same student returns `{ success: false, rateLimited: true }` and **never** invokes `checkAndConsumeAiCredit`.
   - Sending `11` sequential calls inside 60 seconds blocks the 11th with `retryAfterSeconds > 0` while allowing a second student (`student-B`) through normally.

---

## 2. Full Static, Lint, Test & Build Gates

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
```

**Expected Outcomes**:
- `npx tsc --noEmit`: 0 TypeScript errors.
- `npm run lint`: 0 ESLint errors and 0 warnings.
- `npm test`: All Jest suites pass cleanly with 0 failures.
- `npm run build`: Clean production Next.js App Router build with 0 errors.

---

## 3. Optional Live Operational Verification

Run single-subject dry-run and optional single-lesson live test when `.env.local` has valid API keys configured:

```bash
npm run melcs:pregenerate -- --subject=g7-q1-math --dry-run
```

Then visit any pregenerated lesson route (e.g. `/curriculum/g7-q1-math`) while inspecting server logs to verify zero Gemini HTTP requests occur when opening a stored lesson and AI Tutor burst clicks show a friendly cooldown notice without deducting credits.
