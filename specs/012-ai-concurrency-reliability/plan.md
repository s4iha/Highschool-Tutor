# Implementation Plan: AI Concurrency Hardening, Cache Stampede Protection & Model Tier Routing

**Branch**: `012-ai-concurrency-reliability` | **Date**: 2026-12-04 | **Spec**: [spec.md](file:///c:/Users/Dell/Desktop/highschool-tutor/specs/012-ai-concurrency-reliability/spec.md)

**Input**: Feature specification from `/specs/012-ai-concurrency-reliability/spec.md` and design decisions settled during `/grill-me`.

---

## Summary

Harden HighSchool Tutor's AI curriculum, quiz, and tutoring pipelines so 100+ simultaneous students do not overwhelm upstream AI quotas, trigger redundant calls, or lose messages during transient demand spikes:
1. **Storage-First Short-Circuiting**: Update `getLessonMaterialAction` to enforce trial/subscription access controls and then check `prisma.lessonMaterial.findUnique` *before* calling `getLessonsAction(subjectSlug)`, serving aligned/curated lessons with zero AI calls and zero outline cache dependence.
2. **Single-Flight Stampede Protection**: Add a `globalThis`-anchored in-process single-flight coordinator (`features/curriculum/utils/single-flight.ts`) wrapping uncached/stale outline (`getLessonsAction`), study guide (`getLessonMaterialAction`), and quiz bank/top-up (`getQuizAction`) generations, combined with a post-lock PostgreSQL re-check.
3. **Split AI Tier Routing, 90s Structured Timeout & OpenRouter Tertiary Fallback**: Split Gemini routing into `"interactive"` (`gemini-3.5-flash-lite` -> `gemini-3.6-flash`, 30s chat / 90s JSON) and `"batch"` (`gemini-3.6-flash` -> `gemini-3.5-flash-lite`, 90s JSON) profiles, with an optional OpenRouter tertiary fallback (`openrouter/free` when `OPENROUTER_API_KEY` is configured) triggered across all 4 AI touchpoints only after both Gemini tiers exhaust retryable errors.
4. **Per-Student AI Tutor Burst Rate Limiting**: Enforce 1 concurrent active turn + 10 requests/min sliding window (30/min for admins) per student *before* deducting daily `AiCreditUsage`, returning `rateLimited` + `retryAfterSeconds` so `AITutorDrawer.tsx` preserves the student's typed draft.

---

## Technical Context

**Language/Version**: TypeScript (strict mode) on Node.js runtime with Next.js 16 (App Router) and React 19  
**Primary Dependencies**: Next.js Server Actions, Prisma ORM 7.9 (`@prisma/adapter-pg`), Zod v4, Native `fetch`, Sonner / Shadcn UI, `tsx` (CLI scripts)  
**Storage**: PostgreSQL 15+ (existing `CachedLesson`, `LessonMaterial`, `CachedQuiz`, `AiCreditUsage` tables; **no schema changes**) + `globalThis` in-process `Map` registries for single-flight & burst rate windows  
**Testing**: Jest (`npm test`) with unit & 100-caller concurrency simulation suites (`tests/unit/*.test.ts`), `tsc --noEmit`, ESLint (`npm run lint`), Next.js production build (`npm run build`)  
**Target Platform**: Single-instance Node.js / Docker server container  
**Project Type**: Full-stack Next.js FDA web application + admin CLI tools  
**Performance Goals**: `< 500 ms` p95 DB-hit delivery (0 AI calls); `1` upstream AI generation across 100 simultaneous cache misses (`99%` duplicate elimination); `< 6 s` typical live AI Tutor response on Interactive tier; `90 s` structured JSON timeout budget eliminating premature 15-item quiz aborts  
**Constraints**: Zero new npm dependencies; zero Prisma migrations; zero AI credit consumption on rate-limited Tutor bursts; preserve `isAdminCurated: true` locks; preserve secret `.env*` isolation and sanitized error boundaries  
**Scale/Scope**: 228 canonical DepEd subjects × 8–12 lessons; tested against 100+ concurrent student load patterns

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Pre-Design Check | Post-Design Check | Verification |
| --- | --- | --- | --- |
| **I. Feature-Driven Architecture (FDA)** | PASS | PASS | All new concurrency/rate-limit helpers reside in `features/curriculum/utils/`, AI routing in `features/curriculum/api/`, Server Actions in `features/curriculum/actions/`, UI in `features/curriculum/components/`. Zero business logic in `app/`. |
| **II. Strict State Management** | PASS | PASS | Zero Zustand/TanStack Query anti-patterns; `AITutorDrawer.tsx` uses existing local component state & Server Action return fields cleanly without `useEffect` sync. |
| **III. DepEd MATATAG Compliance** | PASS | PASS | Enriches cached lessons directly from `getLessonMelcBundle` (`melcs-v1`), preserves DepEd MELCs prompts, DO 015 s. 2026 grading, and sequential 15-item quiz pool integrity. |
| **IV. Socratic AI Integrity & Multi-Dialect** | PASS | PASS | Interactive tier (`gemini-3.5-flash-lite`) preserves `GLOBAL_EDUCATIONAL_GUARDRAIL`, Socratic system instructions, Zod validation, and all multi-dialect prompts; explicitly matches the constitution's Gemini 3.5 Flash Lite designation for live tutoring! |
| **V. Zero-Mock Quality Assurance** | PASS | PASS | Uses real Prisma models (`LessonMaterial`, `CachedLesson`, `CachedQuiz`), strict Zod validation on all Gemini & OpenRouter JSON outputs, no swallowed exceptions without sanitized error propagation or structured fallback, verified via `tsc`, `lint`, Jest, and `build`. |

---

## Project Structure

### Documentation (this feature)

```text
specs/012-ai-concurrency-reliability/
├── spec.md                                           # Feature specification
├── checklists/
│   └── requirements.md                               # 16/16 spec validation checklist
├── plan.md                                           # This file (/speckit-plan output)
├── research.md                                       # Phase 0 architectural decisions
├── data-model.md                                     # Runtime coordination & routing state entities
├── contracts/
│   └── ai-concurrency-and-routing.contract.md        # Exact TypeScript & behavior contracts
└── quickstart.md                                     # Runnable validation scenarios
```

### Source Code (repository root)

```text
features/curriculum/
├── api/
│   └── gemini-service.ts                             # [MODIFY] Split interactive/batch tiers, 90s JSON timeout, optional OpenRouter tertiary fallback
├── actions/
│   ├── curriculum.actions.ts                         # [MODIFY] Single-flight outlines & quiz pools/top-ups, interactive tier calls, Tutor burst limiter pre-credit guard
│   └── lesson-material.actions.ts                    # [MODIFY] DB-first short-circuit before getLessonsAction, single-flight materials, batch tier for admin regen
├── components/
│   └── AITutorDrawer.tsx                             # [MODIFY] Draft preservation & clean rollback + cooldown toast/notice on rateLimited responses
└── utils/
    ├── single-flight.ts                              # [NEW] globalThis-backed runSingleFlight<T> coordinator with finally cleanup
    └── tutor-rate-limiter.ts                         # [NEW] globalThis-backed per-student concurrency + sliding-window burst limiter

scripts/
└── pregenerate-melcs-lessons.ts                      # [MODIFY] Explicitly pass { tier: "batch" } on bulk generation calls

docs/
├── architecture/system-architecture.md               # [MODIFY] Document single-flight, tiered AI routing & OpenRouter fallback
└── api-reference/api-endpoints.md                    # [MODIFY] Document askTutorAction rateLimited contract fields

tests/unit/
├── geminiResilience.test.ts                          # [MODIFY] Test interactive vs. batch tier routing, 90s structured timeout, & OpenRouter fallback
├── singleFlightAndCacheShortCircuit.test.ts          # [NEW] Test DB-first short-circuit + 100-caller stampede coalescing + lock release on error
└── tutorRateLimiter.test.ts                          # [NEW] Test concurrent lock, 10 req/min sliding window, admin cap, and 0-credit deduction
```

**Structure Decision**: Strictly follows the workspace Feature-Driven Architecture (FDA) declared in `GEMINI.md` and `.specify/memory/constitution.md`, keeping all domain utilities (`single-flight.ts`, `tutor-rate-limiter.ts`) cleanly scoped under `features/curriculum/utils/` and leaving `app/` and `prisma/` untouched.

---

## Complexity Tracking

| Deviation / Addition | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| Optional OpenRouter tertiary fallback (`openrouter/free` via native `fetch` when `OPENROUTER_API_KEY` set) | Prevents complete classroom outages when both primary and fallback Gemini models experience temporary `503 UNAVAILABLE` / `429` spikes across Google endpoints. | Relying solely on Gemini endpoints leaves no cross-provider safety net during Google upstream `503` incidents; keeping it env-gated (`OPENROUTER_API_KEY`) and zero-dependency keeps normal setups zero-config. |
