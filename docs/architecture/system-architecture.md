# HighSchool Tutor — System Architecture

## 1. Feature-Driven Architecture (FDA)

HighSchool Tutor organizes code by domain feature modules under Next.js App Router:

- `features/<domain>/{actions, api, components, hooks, schemas, types, utils}` — Self-contained domain logic (`curriculum`, `admin`, `auth`, `settings`, etc.)
- `shared/` — Cross-cutting Shadcn UI primitives, layouts, stores, and Markdown/LaTeX renderers
- `app/` — Pure Next.js routing (`page.tsx`, `layout.tsx`) and REST route handlers (`/api/v1/*`) delegating business rules to feature modules
- `prisma/` — PostgreSQL 15+ schema and SQL migrations managed through `@prisma/adapter-pg` + `pg.Pool`

---

## 2. AI Curriculum Caching, Stampede Protection & Tiered Routing

### 2.1 Storage-First Short-Circuiting
- `getLessonMaterialAction` evaluates authentication, trial/subscription gates (`canAccessLesson`), and enrollment first, then checks `prisma.lessonMaterial.findUnique` **before** calling `getLessonsAction`.
- Aligned (`melcVersion = "melcs-v1"`) or admin-curated (`isAdminCurated = true`) materials return directly from PostgreSQL with **0 AI requests** and **0 outline table queries**, enriching missing DepEd CG codes/competencies locally from `features/curriculum/data/melcs-index.json` via `getLessonMelcBundle`.

### 2.2 Single-Flight Stampede Protection (`features/curriculum/utils/single-flight.ts`)
- Cache misses across `getLessonsAction` (`outline:<slug>`), `getLessonMaterialAction` (`material:<slug>:<lesson>`), and `getQuizAction` (`quiz:<slug>:<lesson>`) pass through a `globalThis`-anchored `Map<string, Promise<unknown>>` coordinator (`runSingleFlight`).
- 100+ simultaneous student misses collapse onto a single shared leader promise, perform a post-lock PostgreSQL re-check inside the leader before calling AI, persist atomically, and unconditionally release the slot inside `.finally(...)` on resolve or error.

### 2.3 Split AI Model Tiers & Optional OpenRouter Fallback (`features/curriculum/api/gemini-service.ts`)
- **`interactive` tier** (live student AI Tutor, translations, and on-demand cache fallbacks):
  - Primary: `GEMINI_INTERACTIVE_MODEL` -> `GEMINI_MODEL` -> `gemini-3.5-flash-lite`
  - Fallback: `GEMINI_FALLBACK_MODEL` -> `gemini-3.6-flash`
  - Timeouts: `30_000 ms` for unstructured chat turns; `90_000 ms` for structured JSON (`responseSchema`)
- **`batch` tier** (offline `scripts/pregenerate-melcs-lessons.ts` & admin regeneration actions):
  - Primary: `GEMINI_BATCH_MODEL` -> `GEMINI_MODEL` -> `gemini-3.6-flash`
  - Fallback: `GEMINI_FALLBACK_MODEL` -> `gemini-3.5-flash-lite`
  - Timeout: `90_000 ms`
- **Optional OpenRouter Tertiary Fallback**:
  - Activated **only** when both Gemini primary and fallback exhaust retryable errors (`429`/`5xx`/network timeout — never on client `400`/`401`/`403`) AND `OPENROUTER_API_KEY` is configured.
  - Posts OpenAI-compatible requests to `https://openrouter.ai/api/v1/chat/completions` using `OPENROUTER_FALLBACK_MODEL` (default `"baidu/ernie-5.5-flash-preview"`), strips Markdown fences via `extractJsonPayload`, and validates outputs through Zod schemas.

### 2.4 Per-Student AI Tutor Burst Rate Limiter (`features/curriculum/utils/tutor-rate-limiter.ts`)
- Evaluated inside `askTutorAction` **after** educational moderation and **before** `checkAndConsumeAiCredit`, guaranteeing `0` AI credit deduction when throttled.
- Enforces `1` concurrent active request + `10` req/min sliding window per student (configurable `TUTOR_RATE_LIMIT_PER_MIN` clamped `[1, 120]`; `30` req/min for admins) and restores rejected drafts seamlessly inside `AITutorDrawer.tsx`.
