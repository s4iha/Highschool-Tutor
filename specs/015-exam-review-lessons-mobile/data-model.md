# Data Model: Paginated Exam Review, Dedicated Exam History, Comprehensive Downloadable Lessons & Mobile-Friendly Polish

**Feature**: `015-exam-review-lessons-mobile`  
**Date**: 2026-12-16  
**Prisma Schema**: `prisma/schema.prisma` (**Zero schema migrations required**)

---

## 1. Database Persistence Analysis (Zero Schema Migration)

All required fields and indexes already exist in `prisma/schema.prisma`:

### 1.1 `LessonMaterial` (`lesson_materials` — Existing Model, No Changes)

| Column | Type | Usage in Feature `015` |
|---|---|---|
| `id` | `String @id` | Primary identifier |
| `subjectSlug` | `String` | Canonical subject slug (`g7-q1-math`, `g11-s1-genmath`, etc.) |
| `lessonNumber` | `Int` | Lesson index `1..30` |
| `lessonTitle` | `String` | Title displayed in `LessonReaderView`, PDF header, and `.md` export |
| `content` | `String @db.Text` | Full comprehensive Markdown + KaTeX study module |
| `summary` | `String? @db.Text` | Concise 2–3 sentence MELCs summary |
| `keyTakeaways` | `Json?` | `string[]` takeaways rendered in Key Takeaways card and `.md` export |
| `melcCodes` | `Json?` | `string[]` DepEd Curriculum Guide codes |
| `melcCompetencies` | `Json?` | `string[]` official DepEd MELCs statements |
| `melcVersion` | `String?` | Upgraded from `"melcs-v1"` to `CURRENT_LESSON_MATERIAL_VERSION = "melcs-v2"` on next student/admin generation for non-curated rows |
| `isAdminCurated` | `Boolean @default(false)` | Protection invariant: when `true`, automatic upgrades and bulk refreshes MUST skip/preserve the record untouched |
| `updatedAt` | `DateTime @updatedAt` | Last updated timestamp shown on Lesson Reader & PDF handout |

**Version Isolation Rule**:
- `CachedLesson.melcVersion` and `CachedQuiz.melcVersion` MUST continue validating against `CURRENT_MELC_VERSION = "melcs-v1"` so outlines and quiz banks across all 228 subjects are NOT invalidated.
- `LessonMaterial.melcVersion` MUST validate against `CURRENT_LESSON_MATERIAL_VERSION = "melcs-v2"`.

### 1.2 `QuizSession` (`quiz_sessions` — Existing Model, No Changes)

| Column | Type | Usage in Feature `015` |
|---|---|---|
| `id` | `String @id` | Session ID targeted by `POST /api/v1/curriculum/quiz-sessions/[sessionId]/progress` |
| `userId` | `String?` | Ownership check against `getCurrentUser().id` on progress flush, get, and submit |
| `subjectSlug` | `String` | Used by Exam History route (`/curriculum/[slug]/exam/history`) and resumption |
| `scope` | `String` | `"lesson"` (Study Mode) \| `"term"` (Quarterly/Semester Exam) |
| `lessonNumber` | `Int?` | `1..30` for `"lesson"`, `null` for `"term"` |
| `lessonTitle` | `String` | Lesson title or `"Quarterly Exam"` / `"Semester Exam"` |
| `mode` | `String` | `"study"` \| `"exam"` |
| `questionCount` | `Int` | Bounds validation ceiling for `activeQuestionIndex` (`0..questionCount - 1`) and answer keys |
| `activeQuestionIndex` | `Int @default(0)` | Last viewed 0-based question index persisted on 300ms debounce and unload beacon |
| `userAnswers` | `Json?` | `{ [index: string]: "A" \| "B" \| "C" \| "D" }` persisted on 300ms debounce and unload beacon |
| `score` / `total` | `Int?` | Server-verified score upon submission |
| `completedAt` | `DateTime?` | Guard flag: if non-null, progress flush API ignores updates (`200 { success: true, ignored: true }`); Exam History queries `completedAt: { not: null }` |

**Existing Indexes**:
- `@@index([userId, subjectSlug, scope, completedAt])` directly serves per-subject Exam History queries (`getSubjectExamHistoryAction`).

---

## 2. Domain TypeScript Types & Constants

### 2.1 `features/curriculum/types/melcs.types.ts`

```ts
export const CURRENT_MELC_VERSION = "melcs-v1" as const;
export const CURRENT_LESSON_MATERIAL_VERSION = "melcs-v2" as const;
```

### 2.2 `features/curriculum/hooks/useExamReviewStore.ts` (Ephemeral Client UI State)

```ts
export const EXAM_REVIEW_PAGE_SIZE = 5 as const;

export interface ExamReviewStoreState {
  activeSessionId: string | null;
  wrongOnly: boolean;
  currentPage: number; // 1-based page index
  setWrongOnly: (wrongOnly: boolean) => void; // Sets { wrongOnly, currentPage: 1 }
  setCurrentPage: (page: number) => void;      // Clamps >= 1
  resetForSession: (sessionId: string) => void; // Resets { activeSessionId, wrongOnly: false, currentPage: 1 }
}
```

### 2.3 `features/curriculum/utils/lesson-sections.ts` (Derived Lesson Reader Read Model)

Pure client/server parser splitting Markdown lesson content into structured sections for Table of Contents navigation and styled callout rendering:

```ts
export type LessonSectionKind =
  | "objectives"
  | "concepts"
  | "examples"
  | "pitfalls"
  | "takeaways"
  | "self-check"
  | "general";

export interface ParsedLessonSection {
  id: string;        // URL/anchor-safe slug, e.g., "section-2-core-concepts"
  heading: string;   // Cleaned heading text without leading "## "
  level: 2 | 3;      // Heading depth for TOC indentation
  kind: LessonSectionKind;
  bodyMarkdown: string;
}
```

---

## 3. Validation Schemas (`features/curriculum/schemas/curriculum.schema.ts`)

### 3.1 Quiz Session Progress Beacon Schema

```ts
export const quizSessionProgressBodySchema = z.object({
  activeQuestionIndex: z.number().int().min(0).max(500),
  userAnswers: z.record(
    z.string().regex(/^\d+$/, "Question index key must be a non-negative integer string"),
    z.enum(["A", "B", "C", "D"])
  ),
});
```

### 3.2 Lesson Material State Transitions

```text
[DB: Missing] ──────────────────────────────────────────────► Generate via Gemini (melcs-v2, isAdminCurated=false)
[DB: melcVersion="melcs-v1" | null, isAdminCurated=false] ──► Auto-upgrade on next view (melcs-v2, isAdminCurated=false)
[DB: melcVersion="melcs-v2", isAdminCurated=false] ─────────► Cache Hit (0 AI calls)
[DB: any version, isAdminCurated=true] ─────────────────────► Preserved Cache Hit (0 AI calls, untouched)
```

### 3.3 Exam Session Lifecycle & Tab-Close Recovery Transitions

```text
[Active (completedAt=null)]
   ├── Normal click/nav ──► 300ms debounce ──► saveQuizProgressAction (Server Action)
   ├── Tab hide / pagehide ─► immediate flush ─► POST /api/v1/curriculum/quiz-sessions/[sessionId]/progress (sendBeacon / keepalive)
   ├── Tab close attempt ───► beforeunload prompt (when answers > 0 & !isSubmitting)
   └── Submit ──────────────► isSubmitting=true, cancel debounce ──► submitQuizSessionAction ──► [Completed (completedAt != null)]
                                                                                                      │
                                              Unload beacon race? ──► Progress endpoint returns 200 { ignored: true }
                                              Tab closed after submit? ─► Reopen anytime via /curriculum/[slug]/exam/history
```
