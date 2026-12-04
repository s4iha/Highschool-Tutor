# Data Model & State Transitions: Platform UX, Strict RBAC, MELCs Alignment & Quality Overhaul

**Feature**: `013-platform-ux-rbac-melcs` | **Date**: 2026-12-04

---

## 1. Database Schema Changes (Prisma + PostgreSQL Migration)

All schema changes MUST be applied via a formal tracked migration (`npx prisma migrate dev --name add_subject_lesson_override_and_cache_count`), never `prisma db push` in production.

### 1.1 New Model: `SubjectLessonOverride`

Stores optional per-subject overrides for the number of structured lessons generated/displayed for a canonical subject, superseding `AdminConfig.targetLessonsPerSubject`.

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `subjectSlug` | `String` | `@id` | Canonical lowercase slug normalized via `normalizeMelcSubjectSlug()` (e.g., `g7-q1-math`, never `g7-t1-math`). |
| `targetLessons` | `Int` | Required, `1..30` | Validated by Zod before persistence. |
| `updatedById` | `String?` | Optional | Audit reference to the `ADMIN` or `SUPER_ADMIN` user ID who set the override. |
| `createdAt` | `DateTime` | `@default(now())` | Creation timestamp. |
| `updatedAt` | `DateTime` | `@updatedAt` | Last modification timestamp. |

Mapped table name: `subject_lesson_overrides`.

### 1.2 Updated Model: `CachedLesson`

Add optional `targetLessons Int?` column (`target_lessons`) to track the lesson count used when generating/curating the cached outline.

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `targetLessons` | `Int?` | Nullable | Null on legacy rows; populated on every save/regeneration (`lessons.length` or resolved target). |

### 1.3 Existing Models Referenced (Unchanged Schema)

- **`AdminConfig`** (`admin_config`): Global platform defaults including `targetLessonsPerSubject` (`Int @default(8)`), `trialDurationDays` (`Int @default(30)`), `monthlyPricePhp` (`Int @default(299)`), `annualPricePhp` (`Int @default(2499)`), `availableQuestionCounts` (`String @default("5, 10, 15, 20")`), `examModeQuestionCount` (`Int @default(30)`), `examModeTimeLimitMinutes` (`Int @default(60)`).
- **`User` / `Account` / `UserRole`** (`user`, `account`, `user_roles`): Used by Better Auth Google OAuth account linking and `AppRole` (`SUPER_ADMIN`, `ADMIN`, `STUDENT`).

---

## 2. Lesson Cache Invalidation & Resolution State Machine

### Effective Target Resolution Order
For any `subjectSlug`:
1. Normalize key: `canonicalSlug = normalizeMelcSubjectSlug(subjectSlug)`
2. Lookup `SubjectLessonOverride` where `subjectSlug = canonicalSlug` → if found, use `override.targetLessons`.
3. Otherwise read `AdminConfig.targetLessonsPerSubject` → fallback `8` if uninitialized.
4. Compute expected outline count:
   - If `melcsEntries.length > 0` and `melcsEntries.length < effectiveTarget` (e.g., a small subject with fewer MELCs than requested), `expectedLessonCount = melcsEntries.length` (never invent off-syllabus filler lessons).
   - Otherwise `expectedLessonCount = effectiveTarget`.

### `CachedLesson` Lifecycle States

```text
[Not Cached]
   │  (getLessonsAction generates MELC-grounded outline with targetLessons)
   ▼
[FRESH_AI_ALIGNED] (isAdminCurated=false, melcVersion="melcs-v1", lessons.length == expectedLessonCount)
   │
   ├── Admin updates global targetLessonsPerSubject or per-subject override
   │   where cached.lessons.length != newExpectedCount:
   │       └─► Server sets melcVersion = null on mismatched non-curated rows
   │           ──► [STALE_COUNT_MISMATCH]
   │                 │  (Next getLessonsAction detects melcVersion != CURRENT_MELC_VERSION
   │                 │   or lessons.length != expectedLessonCount)
   │                 └─► Regenerates fresh outline with new count ──► [FRESH_AI_ALIGNED]
   │
   └── Admin manually edits/curates outline:
       └─► [FRESH_CURATED] (isAdminCurated=true)
             │  (Global or per-subject count changes NEVER clear or overwrite curated outlines)
             └─► Remains [FRESH_CURATED] unless Admin explicitly clicks Regenerate
```

---

## 3. Validation Rules (Zod Schemas)

| Schema | Location | Rules |
|---|---|---|
| `QuizGlobalSettingsSchema` | `features/admin/schemas/adminSchemas.ts` | Picks `{ availableQuestionCounts, examModeQuestionCount, examModeTimeLimitMinutes }` from `AdminConfigUpdateSchema` (`examModeQuestionCount`: int 10–100; `examModeTimeLimitMinutes`: int 0–240; `availableQuestionCounts`: comma-separated positive ints). |
| `LessonConfigPatchSchema` | `features/admin/schemas/adminSchemas.ts` | `{ targetLessonsPerSubject?: int(1..30), subjectSlug?: string, subjectTargetLessons?: int(1..30) \| null }` (`null` clears a per-subject override back to global default). |
| `SaveLessonMaterialSchema` | `features/curriculum/actions/lesson-material.actions.ts` | Update `lessonNumber` upper bound from `.max(25)` to `.max(30)` to align with `targetLessons` max `30`. |
| `groupMelcsIntoLessons` | `features/curriculum/utils/melcs-registry.ts` | Raise clamp `Math.max(1, Math.min(30, targetLessons))` (was `20`). |

---

## 4. Runtime Domain Projections

### 4.1 Canonical Curriculum Projection
- `CANONICAL_SUBJECTS`: Exact subset of `SUBJECTS` excluding legacy `-t[1-3]-` JHS trimester aliases (`228` entries: `128` JHS Grade 7–10 Q1–Q4 + `100` SHS across 9 tracks).
- `CANONICAL_SUBJECT_COUNT = 228`
- `UNIQUE_SUBJECT_COUNT = 107` (8 unique JHS subjects + 99 unique SHS subject names across Core, Applied, STEM, ABM, HUMSS, GAS, Arts & Design, Sports, and TVL).
- `TOTAL_MELCS_COMPETENCIES`: Derived directly from `melcsIndex.totalEntries` (`3,878`).

### 4.2 Subject Domain Archetype & Prompt Context
```ts
export type SubjectDomainArchetype =
  | "quantitative_math"
  | "natural_science"
  | "language_literature"
  | "social_humanities"
  | "values_esp"
  | "applied_tvl_arts"
  | "general";

export interface PromptContextInput {
  subjectSlug?: string;
  subjectName?: string;
  lessonTitle?: string;
  questionText?: string;
  questionOptions?: Record<string, string>;
}
```
- **Classification precedence**: Explicit `subjectSlug` / normalized subject name keywords → `SubjectDomainArchetype`.
- **Quantitative cue detection (`detectQuestionQuantitativeCues`)**: Inspects `questionText` + `lessonTitle` for equations/symbols (`=`, `^`, `\frac`, `$...$`, `%`, units, calculation verbs like `compute`, `calculate`, `solve for`, `find the value`, `balance the equation`, `gross margin`). Used inside mixed-domain subjects (Economics, Earth Science, Practical Research 2, Statistics, Business Ethics) to show or suppress formula helpers per active question.
