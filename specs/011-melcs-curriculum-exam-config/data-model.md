# Data Model: DepEd MELCs Curriculum Alignment & Admin Exam Mode Configuration

**Feature**: `011-melcs-curriculum-exam-config` | **Date**: 2026-12-03

## 1. Prisma Schema Changes (`prisma/schema.prisma`)

All changes are strictly additive with safe defaults/nullability so production migrations via `prisma migrate deploy` execute cleanly with zero data loss.

### 1.1 `AdminConfig` (Extended)
| Field | Type | Default | Constraints / Purpose |
|---|---|---|---|
| `examModeQuestionCount` | `Int` | `30` | Locked Exam Mode item count (Zod: `10..100`). Non-editable by students; enforced server-side. |
| `examModeTimeLimitMinutes` | `Int` | `60` | Global Exam Mode duration in minutes (Zod: `0..240`; `0` = untimed). |

### 1.2 `QuizSession` (Extended)
| Field | Type | Default | Constraints / Purpose |
|---|---|---|---|
| `timeLimitMinutes` | `Int?` | `null` | Immutable snapshot of `AdminConfig.examModeTimeLimitMinutes` captured at Exam Mode session creation (`null` for Study Mode or untimed). |
| `expiresAt` | `DateTime?` | `null` | Immutable server-computed UTC deadline (`createdAt + timeLimitMinutes * 60_000`) for timed Exam Mode sessions (`null` if untimed). |

### 1.3 `CachedLesson` (Extended)
| Field | Type | Default | Constraints / Purpose |
|---|---|---|---|
| `melcVersion` | `String?` | `null` | Curriculum alignment tag (e.g., `"melcs-v1"`). `null` indicates legacy pre-MELCs outline. |
| `isAdminCurated` | `Boolean` | `false` | Protects manually edited outlines from automated overwrite unless explicitly confirmed. |
| `updatedAt` | `DateTime` | `now()` (`@updatedAt`) | Tracks last outline update/regeneration timestamp. |

### 1.4 `LessonMaterial` (Extended)
| Field | Type | Default | Constraints / Purpose |
|---|---|---|---|
| `melcCodes` | `Json?` | `null` | `string[]` of official DepEd K–12 CG codes assigned to this lesson (e.g., `["M7NS-Ic-1", "M7NS-Ic-d-1"]`). |
| `melcCompetencies` | `Json?` | `null` | `string[]` of official DepEd MELC competency statements covered by this lesson. |
| `melcVersion` | `String?` | `null` | Curriculum alignment tag (`"melcs-v1"`). `null` marks legacy non-MELCs study material. |
| `isAdminCurated` | `Boolean` | `false` | Set to `true` on manual save via `saveLessonMaterialAction`; protects from batch/on-demand overwrite. |

### 1.5 `CachedQuiz` (Extended)
| Field | Type | Default | Constraints / Purpose |
|---|---|---|---|
| `melcVersion` | `String?` | `null` | Curriculum alignment tag (`"melcs-v1"`). `null` marks legacy non-MELCs quiz bank. |
| `isAdminCurated` | `Boolean` | `false` | Set to `true` on manual save via `PATCH /api/v1/admin/quiz-config/[slug]/[lesson]`. |
| `updatedAt` | `DateTime` | `now()` (`@updatedAt`) | Tracks last quiz bank generation, top-up, or admin edit timestamp. |

### Formal SQL Migration (`prisma/migrations/<timestamp>_add_melcs_alignment_and_exam_mode_config/migration.sql`)
- `ALTER TABLE "admin_config" ADD COLUMN "examModeQuestionCount" INTEGER NOT NULL DEFAULT 30, ADD COLUMN "examModeTimeLimitMinutes" INTEGER NOT NULL DEFAULT 60;`
- `ALTER TABLE "quiz_sessions" ADD COLUMN "timeLimitMinutes" INTEGER, ADD COLUMN "expiresAt" TIMESTAMP(3);`
- `ALTER TABLE "cached_lessons" ADD COLUMN "melcVersion" TEXT, ADD COLUMN "isAdminCurated" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;`
- `ALTER TABLE "lesson_materials" ADD COLUMN "melcCodes" JSONB, ADD COLUMN "melcCompetencies" JSONB, ADD COLUMN "melcVersion" TEXT, ADD COLUMN "isAdminCurated" BOOLEAN NOT NULL DEFAULT false;`
- `ALTER TABLE "cached_quizzes" ADD COLUMN "melcVersion" TEXT, ADD COLUMN "isAdminCurated" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;`

---

## 2. Static MELCs Index & Domain Types (`features/curriculum/types/melcs.types.ts`)

### `MelcEntry`
```ts
export interface MelcEntry {
  id: string;                      // Deterministic slug-row key
  subjectKey: string;              // Canonical subject key (e.g., "g7-q1-math", "g12-s2-abmeco")
  gradeLevel: string;              // e.g., "Grade 7", "Grade 11", "Grade 11/12"
  quarter: string;                 // e.g., "Quarter 1", "Quarter 2", "Semester 1"
  component?: string;              // For MAPEH ("Music"|"Arts"|"Physical Education"|"Health") or TLE
  contentStandard: string;         // Official DepEd Content Standard
  performanceStandard: string;     // Official DepEd Performance Standard
  competency: string;              // Official MELC statement
  duration?: string;               // e.g., "Week 1", "Week 3 to 4"
  cgCode?: string;                 // e.g., "M7NS-Ic-1", "ABM_BF12-IIIa-1"
}
```

### `LessonMelcBundle`
```ts
export interface LessonMelcBundle {
  lessonNumber: number;
  suggestedTitle: string;
  component?: string;
  weekRange?: string;
  contentStandards: string[];
  performanceStandards: string[];
  melcs: MelcEntry[];
  melcCompetencies: string[];      // Deduplicated competency strings
  melcCodes: string[];             // Non-empty unique CG codes
  source: "deped-melcs-file" | "parent-melcs-map" | "deped-cg-fallback";
}
```

### Extended `Lesson` Type (`features/curriculum/types/curriculum.types.ts`)
Adds optional backwards-compatible fields to `Lesson`:
- `melcCodes?: string[]`
- `melcCompetencies?: string[]`
- `contentStandards?: string[]`
- `weekRange?: string`
- `component?: string`

---

## 3. State Transitions & Invariants

### 3.1 Lesson Material Cache Lifecycle
1. **Absent** (`no row`) → Student opens Lesson Reader OR Admin runs batch/bulk/AI Gen → Generates with MELCs prompt → Stored as `{ melcVersion: "melcs-v1", isAdminCurated: false }`.
2. **Legacy Uncurated** (`melcVersion: null, isAdminCurated: false`) → Treated as stale → Automatically refreshed on batch run, bulk action, or first student view → Upgraded to `{ melcVersion: "melcs-v1", isAdminCurated: false }`.
3. **Aligned AI** (`melcVersion: "melcs-v1", isAdminCurated: false`) → Served directly from DB (< 2s); skipped by resumable batch pre-generation unless `--force-ai`.
4. **Admin Curated** (`isAdminCurated: true`) → Served directly from DB; **NEVER overwritten** by batch pre-generation, bulk refresh, or on-demand refresh unless an admin explicitly confirms overwrite (`forceOverwriteCurated: true`).

### 3.2 Exam Mode Session Lifecycle
1. **Created**: `mode = "exam"`, `questionCount = AdminConfig.examModeQuestionCount` (min 10, default 30), `timeLimitMinutes = AdminConfig.examModeTimeLimitMinutes` (default 60), `expiresAt = timeLimitMinutes > 0 ? createdAt + timeLimitMinutes : null`, `completedAt = null`.
2. **In Progress**: Student answers auto-save via `saveQuizProgressAction`; `getQuizSessionAction` strips `answer` & `explanation` and returns `expiresAt` + `serverNow`. Mid-session changes to `AdminConfig` do NOT mutate this session.
3. **Auto-Finalized / Submitted**:
   - Manual submit before `expiresAt + 30s` grace window: grades submitted `userAnswers`, sets `completedAt`, records `QuizAttempt`, returns full answers + explanations.
   - Auto-submit at `00:00` or late resume past `expiresAt + 30s`: server evaluates `userAnswers` (using server-saved `session.userAnswers` if past grace window), sets `completedAt`, records `QuizAttempt`, returns finalized results idempotently.
