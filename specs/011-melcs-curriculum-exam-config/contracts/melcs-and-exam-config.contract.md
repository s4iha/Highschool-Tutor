# Interface Contracts: DepEd MELCs & Exam Mode Configuration

**Feature**: `011-melcs-curriculum-exam-config` | **Date**: 2026-12-03

## 1. HTTP API Contracts

### 1.1 `GET /api/v1/config` (Public Platform Config)
- **Auth**: Public (cached `revalidate = 60`)
- **Response `200 OK` (`data`)** — additive fields:
  ```json
  {
    "success": true,
    "data": {
      "monthlyPricePhp": 299,
      "annualPricePhp": 2999,
      "maxTrialSubjects": 3,
      "maxFreeLessons": 3,
      "targetLessonsPerSubject": 8,
      "trialDurationDays": 30,
      "availableQuestionCounts": "5, 10, 15, 20",
      "examModeQuestionCount": 30,
      "examModeTimeLimitMinutes": 60,
      "gcashReceiverNumber": "0917-888-4321",
      "gcashAccountName": "HIGHSCHOOL TUTOR PH",
      "mayaReceiverNumber": "0918-999-8765",
      "mayaAccountName": "HIGHSCHOOL TUTOR PH",
      "enableAiTutorTrial": true,
      "promoDiscountPercent": 20
    }
  }
  ```

### 1.2 `GET /api/v1/admin/settings` & `PATCH /api/v1/admin/settings`
- **`GET`**: Requires `requireAdmin()` (`ADMIN` or `SUPER_ADMIN`). Returns full `AdminConfig` including `examModeQuestionCount` and `examModeTimeLimitMinutes`.
- **`PATCH`**: Requires `requireSuperAdmin()` (`SUPER_ADMIN` only; returns `403 Forbidden` for `ADMIN` or `STUDENT`).
- **Zod Request Payload Additions (`AdminConfigUpdateSchema`)**:
  - `examModeQuestionCount`: optional integer, `min(10)`, `max(100)`
  - `examModeTimeLimitMinutes`: optional integer, `min(0)`, `max(240)` (`0` = untimed)
- **Error `400 Bad Request`**: Returned when `examModeQuestionCount < 10 || > 100` or `examModeTimeLimitMinutes < 0 || > 240`.

### 1.3 `PATCH /api/v1/admin/quiz-config/[slug]/[lesson]`
- **Auth**: `requireAdmin()` (`ADMIN` or `SUPER_ADMIN`).
- **Behavior Addition**: Persists `isAdminCurated: true` and `updatedAt: new Date()` when an admin manually edits/saves a quiz bank.
- **`GET` Response Addition**: Includes `melcVersion`, `isAdminCurated`, and `updatedAt` metadata.

---

## 2. Server Action Contracts

### 2.1 `getLessonsAction(subjectSlug: string)` (`features/curriculum/actions/curriculum.actions.ts`)
- Resolves official MELC bundles via `getSubjectLessonMelcBundles(subjectSlug)`.
- If `CachedLesson` exists AND (`isAdminCurated === true` OR `melcVersion === "melcs-v1"`), returns cached lessons enriched with MELC codes/competencies.
- Otherwise generates MELCs-aligned outline via `generateLessonsForSubject(subject, melcBundles)` (falling back deterministically to `melcBundles` on AI error), persists with `melcVersion: "melcs-v1", isAdminCurated: false`, and returns `Lesson[]` including `melcCodes` and `melcCompetencies`.

### 2.2 `getLessonMaterialAction(subjectSlug: string, lessonNumber: number)` (`features/curriculum/actions/lesson-material.actions.ts`)
- Preserves existing 30-day trial / subscription paywall guardrails and auto-enrollment.
- If `LessonMaterial` exists AND (`isAdminCurated === true` OR `melcVersion === "melcs-v1"`), returns immediately.
- Otherwise resolves the lesson's `LessonMelcBundle`, generates a quiz-ready MELCs study lesson on demand via `generateLessonContentWithGemini`, upserts into `LessonMaterial` (`melcVersion: "melcs-v1"`, `isAdminCurated: false`, `melcCodes`, `melcCompetencies`), and returns it.
- On transient AI failure, synthesizes a structured MELCs competency study guide directly from `LessonMelcBundle` (never generic placeholder text) without caching it as `"melcs-v1"`.

### 2.3 `saveLessonMaterialAction(input)` (`features/curriculum/actions/lesson-material.actions.ts`)
- Auth: `isAdminRole(user.role)`.
- Sets `isAdminCurated: true`, preserves `melcCodes` / `melcCompetencies` from the lesson's MELC bundle.

### 2.4 `generateLessonMaterialAiAction(subjectSlug, lessonNumber, lessonTitleOverride?, forceOverwriteCurated?: boolean)`
- Auth: `isAdminRole(user.role)`.
- If existing `LessonMaterial.isAdminCurated === true` and `!forceOverwriteCurated`:
  - Returns `{ success: false, requiresConfirmation: true, error: "CURATED_OVERWRITE_REQUIRED" }`.
- Otherwise generates using the lesson's `LessonMelcBundle`, persists with `melcVersion: "melcs-v1"`, `isAdminCurated: false`, `melcCodes`, `melcCompetencies`.

### 2.5 `regenerateSubjectLessonsMelcsAction(subjectSlug: string, options?: { overwriteCurated?: boolean })`
- Auth: `isAdminRole(user.role)`.
- Refreshes subject `CachedLesson` outline (unless `isAdminCurated && !overwriteCurated`) and generates/upgrades all missing or legacy `LessonMaterial` rows for that subject.
- Returns:
  ```ts
  {
    success: boolean;
    generatedCount: number;
    skippedCuratedCount: number;
    skippedAlreadyAlignedCount: number;
    failedLessons: number[];
    error?: string;
  }
  ```

### 2.6 `getQuizAction(subjectSlug, lessonNumber, refresh = false, minRequiredCount = 30)`
- Resolves `LessonMelcBundle` for `(subjectSlug, lessonNumber)`.
- Checks `CachedQuiz`:
  - If `!refresh` and cached exists with `melcVersion === "melcs-v1"` (or `isAdminCurated === true`) AND `cached.questions.length >= minRequiredCount`: returns cached pool immediately.
  - If cached exists and `isAdminCurated === true` (or `melcVersion === "melcs-v1"`) BUT `cached.questions.length < minRequiredCount`: runs **top-up generation** (`generateQuizForLesson` with `targetCount = minRequiredCount - existing.length` and `existingQuestionStems`), deduplicates, appends new unique MELCs questions, updates `CachedQuiz`, and preserves `isAdminCurated`.
  - If `!cached` OR `refresh` OR (`!isAdminCurated && melcVersion !== "melcs-v1"`): generates fresh MELCs-aligned pool of `Math.max(30, minRequiredCount)` unique questions in 15-item batches and upserts with `melcVersion: "melcs-v1"`.

### 2.7 `createQuizSessionAction(input: CreateQuizSessionInput)` (`features/curriculum/actions/quiz-session.actions.ts`)
- Preserves existing lesson access and Exam Mode paid-pass/admin gating (`EXAM_MODE_LOCKED`).
- Reads `AdminConfig` (`availableQuestionCounts`, `examModeQuestionCount`, `examModeTimeLimitMinutes`).
- **Exam Mode (`mode === "exam"`)**:
  - Ignores `input.count` completely.
  - `lockedCount = config?.examModeQuestionCount ?? 30`.
  - `timeLimitMinutes = config?.examModeTimeLimitMinutes ?? 60`.
  - `expiresAt = timeLimitMinutes > 0 ? new Date(Date.now() + timeLimitMinutes * 60_000) : null`.
  - Calls `getQuizAction(input.subjectSlug, lessonNum, false, lockedCount)` to guarantee sufficient unique questions.
  - Samples `lockedCount` questions and creates immutable `QuizSession` with `questionCount: sampled.length`, `timeLimitMinutes`, `expiresAt`.
- **Study Mode (`mode === "study"`)**:
  - Validates `input.count` against `availableQuestionCounts` (fallback `10`).
  - `timeLimitMinutes = null`, `expiresAt = null`.

### 2.8 `getQuizSessionAction(sessionId: string)` & `submitQuizSessionAction(sessionId, userAnswers)`
- `getQuizSessionAction` returns `timeLimitMinutes`, `expiresAt` (ISO string | null), and `serverNow` (ISO string).
- If `session.mode === "exam" && !session.completedAt && session.expiresAt && Date.now() > session.expiresAt.getTime() + 30_000`: auto-finalizes session server-side using persisted `session.userAnswers` and returns the completed state with score + answers/explanations.
- `submitQuizSessionAction`:
  - Idempotent: if `session.completedAt` is already set, returns existing `{ success: true, score, total, questions }`.
  - If `session.mode === "exam" && session.expiresAt && Date.now() > session.expiresAt.getTime() + 30_000`: grades against server-saved `session.userAnswers` instead of late client payload.

### 2.9 `askTutorAction(rawInput)`
- Resolves the active lesson's `LessonMelcBundle` server-side from `input.subjectSlug` and optional `input.lessonNumber` (or title match) and passes `melcCodes` + `melcCompetencies` to `buildTutorSystemPrompt`.

---

## 3. CLI Batch Pre-Generation Contract

### `scripts/build-melcs-index.ts` (`npm run melcs:build`)
- Reads `docs/resources/MELCS/*.md`, parses all JHS & SHS tables, maps all canonical `SUBJECTS`, writes `features/curriculum/data/melcs-index.json`, and exits non-zero if any canonical subject slug resolves to 0 competencies.

### `scripts/pregenerate-melcs-lessons.ts` (`npm run melcs:pregenerate`)
- Flags:
  - `--subject=<slug>` (optional; process single subject)
  - `--level=jhs|shs` (optional; filter level)
  - `--include-quizzes` (optional; also pre-generate 30-item MELCs quiz banks)
  - `--force-ai` (optional; regenerate already `melcs-v1` AI caches)
  - `--force-curated` (optional; overwrite `isAdminCurated: true` records; default `false`)
  - `--concurrency=<n>` (default `2`)
  - `--dry-run` (log planned work without calling Gemini or writing DB)
- Resumable: skips already-aligned (`melcVersion === "melcs-v1"`) records by default and prints final summary table (`generated`, `skippedAligned`, `skippedCurated`, `failed`).
