# HighSchool Tutor — System Architecture

## 1. Feature-Driven Architecture (FDA)

HighSchool Tutor organizes code by domain feature modules under Next.js App Router:

- `features/<domain>/{actions, api, components, hooks, schemas, types, utils}` — Self-contained domain logic (`curriculum`, `admin`, `auth`, `settings`, etc.)
- `shared/` — Cross-cutting Shadcn UI primitives, layouts, stores, and Markdown/LaTeX renderers
- `app/` — Pure Next.js routing (`page.tsx`, `layout.tsx`) and REST route handlers (`/api/v1/*`) delegating business rules to feature modules
- `prisma/` — PostgreSQL 15+ schema and SQL migrations managed through `@prisma/adapter-pg` + `pg.Pool`

---

## 2. AI Curriculum Caching, Stampede Protection & Tiered Routing

### 2.1 Storage-First Short-Circuiting & `melcs-v2` Lesson Material Separation
- `getLessonMaterialAction` evaluates authentication, trial/subscription gates (`canAccessLesson`, resolving `AdminConfig.maxFreeLessons` and `trialDurationDays`), and enrollment first, then checks `prisma.lessonMaterial.findUnique` **before** calling `getLessonsAction`.
- Aligned (`melcVersion = CURRENT_LESSON_MATERIAL_VERSION = "melcs-v2"`) or admin-curated (`isAdminCurated = true`) materials return directly from PostgreSQL with **0 AI requests** and **0 outline table queries**, enriching missing DepEd CG codes/competencies locally from `features/curriculum/data/melcs-index.json` via `getLessonMelcBundle`. Uncurated `"melcs-v1"` or `null` `LessonMaterial` rows automatically upgrade to comprehensive 6-section `"melcs-v2"` modules on next view while leaving `CachedLesson`/`CachedQuiz` (`CURRENT_MELC_VERSION = "melcs-v1"`) and `isAdminCurated: true` rows untouched.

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

---

## 3. Paginated Exam Review, Dedicated History, Unload Beacon & Full-Page Lesson Reader

- **Paginated Exam Review (`ExamReview.tsx` + `useExamReviewStore.ts`)**: Paginates completed term exam reviews at `EXAM_REVIEW_PAGE_SIZE = 5` items per page with windowed page navigation (`aria-current="page"`), quick item-jump `<select>`, and `"Wrong only"` filter resetting `currentPage` to `1` while preserving original 1-based item numbers.
- **Unload-Safe Progress Recovery (`QuizRunner.tsx` + `POST /api/v1/curriculum/quiz-sessions/[sessionId]/progress`)**: Synchronous `latestProgressRef` flushes via `navigator.sendBeacon` / `fetch(..., { keepalive: true })` on `pagehide` and `visibilitychange` (`hidden`), conditional `beforeunload` warning while unsubmitted with answers, and `window.history.replaceState` URL `?sessionId=...` sync for Study Mode F5 recovery.
- **Dedicated Exam History (`/curriculum/[slug]/exam/history`)**: Moves subject attempt history out of the catalog/lesson header into `ExamHistoryView.tsx` with Best Score & Latest Score summary cards, DepEd DO 015 s. 2026 grades, `10`-per-page pagination, `"Review Answers"`, and `"Retake Exam"`.
- **Full-Page Lesson Reader & Exports (`/curriculum/[slug]/lesson/[lesson]`)**: Replaces `LessonReaderModal` with `LessonReaderView.tsx` featuring sticky desktop / collapsible mobile TOC (`parseLessonSections`), section callout cards, Study Mode quiz launcher, `.md` download (`lesson-export.ts`), and print-ready PDF handout styling (`@media print` forced light mode in `app/globals.css`).

---

## 4. Dual Free-Tier Entitlement Mode & Mobile UI Consolidation

- **`StudentTierMode` Pipeline (`tier-guardrails.ts` + `tier-access.server.ts`)**: Parameterizes `getTrialStatus` and `getTierEntitlements` on `AdminConfig.allowFreeTierAllAccess`:
  - `true` (Full-Access Trial Mode): Unsubscribed students receive `"full_trial"` for `trialDurationDays` and transition to `"trial_expired"` (`isHardLocked: true`) upon expiration.
  - `false` (Limited Free Tier Mode): Unsubscribed students (including >30-day accounts and `EXPIRED` trial records) resolve `"limited_free"` (`isHardLocked: false`) with non-expiring access to Lessons `1..maxFreeLessons` across up to `maxTrialSubjects` enrolled subjects (`ensureSubjectEnrolledAction`), while Lesson `maxFreeLessons+1+`, additional un-enrolled subjects, Official Exam Mode (`EXAM_MODE_LOCKED`), and non-English/Taglish dialects (`DIALECT_PREMIUM_REQUIRED`) require a Pass.
- **`@base-ui/react/menu` 4-Toolbar Consolidation (`shared/components/ui/dropdown-menu.tsx`)**: Standardizes Lesson Reader, Study Mode Quiz Bar, Quiz/Exam Completion Footer, and Subject Catalog Header toolbars on desktop and mobile to **1 Primary CTA + 1 `"Actions"` `DropdownMenu`** with `min-h-[44px] sm:min-h-9` touch targets and `collisionPadding={12}`.
- **Mobile Modal Gutters & Viewport Centering**: Hardens `DialogContent` (`shared/components/ui/dialog.tsx`) and `AlertDialogContent` (`components/ui/alert-dialog.tsx`) with `max-sm:w-[calc(100vw-2rem)]`, `max-h-[calc(100dvh-2rem)]`, `overflow-y-auto`, and `p-4 sm:p-6`, and centers `QuizRunner` loading and completion views (`[data-testid="quiz-loading-card"]`, `[data-testid="quiz-completion-card"]`, `[data-testid="score-fraction"]`) optically in mobile viewports.
