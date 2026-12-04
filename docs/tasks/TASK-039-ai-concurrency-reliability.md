# Task 039 - AI Concurrency Hardening, Cache Stampede Protection & Model Tier Routing

**Skills to be used**: `senior-backend`, `security-and-hardening`, `test-driven-development`, `frontend-ui-engineering`, `design-taste-frontend`, `color-theory`, `dark-mode-generation`

## Description

Harden HighSchool Tutor's AI curriculum, quiz, and live tutoring workflows against 100+ concurrent student load:
1. Enforce DB-first short-circuiting in `getLessonMaterialAction` before outline resolution so aligned or admin-curated lessons execute zero AI calls.
2. Add a `globalThis`-anchored single-flight coordinator (`features/curriculum/utils/single-flight.ts`) across lesson outlines, study guides, and quiz pools/top-ups with post-lock DB re-checks and deterministic `finally` lock release.
3. Split Gemini routing into `"interactive"` (`gemini-3.5-flash-lite` -> `gemini-3.6-flash`, 30s chat / 90s JSON) and `"batch"` (`gemini-3.6-flash` -> `gemini-3.5-flash-lite`, 90s JSON) tiers, plus an optional OpenRouter tertiary fallback (`baidu/ernie-5.5-flash-preview` via `https://openrouter.ai/api/v1/chat/completions` when `OPENROUTER_API_KEY` is configured).
4. Add a `globalThis` per-student AI Tutor burst rate limiter (`1` active turn + `10` req/min student / `30` req/min admin) executed before `checkAndConsumeAiCredit`, preserving unsent drafts in `AITutorDrawer.tsx`.

## Verification Checklist

- [x] `single-flight.ts` and `tutor-rate-limiter.ts` unit tests pass via Jest TDD cycles
- [x] `getLessonMaterialAction` returns aligned/curated `LessonMaterial` before calling `getLessonsAction` (0 Gemini & 0 `cachedLesson` calls)
- [x] 100 concurrent cache misses coalesce to 1 upstream AI call across outlines, study materials, and quiz banks
- [x] Interactive vs. batch AI tier routing, 90s structured JSON timeout, and optional OpenRouter `baidu/ernie-5.5-flash-preview` fallback pass resilience tests
- [x] `askTutorAction` enforces burst limits before deducting AI credits and `AITutorDrawer` restores rejected drafts cleanly
- [x] Architecture and API reference documentation (`system-architecture.md`, `api-endpoints.md`) updated
- [x] `npx tsc --noEmit`, `npm run lint`, `npm test`, and `npm run build` pass cleanly with zero errors
