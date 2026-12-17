# Data Model: Quarter/Semester-Wide Exam with End-of-Exam Answer Review

**Feature**: `014-quarterly-exam-review`  
**Date**: 2026-12-16  
**Schema File**: `prisma/schema.prisma`

---

## 1. Prisma Schema Modifications (Single Tracked Migration)

All database changes MUST be applied via a single formal Prisma migration (`npx prisma migrate dev --name add_term_exam_scope_and_distribution_strategy`) committed alongside `prisma/schema.prisma`. Never use `prisma db push`.

### 1.1 `QuizSession` (`quiz_sessions`)

Reuses the existing `QuizSession` model for both per-lesson Study Mode drills and quarter/semester-wide Exam Mode attempts:

| Field | Type | Constraints / Default | Purpose |
|---|---|---|---|
| `id` | `String` | `@id @default(cuid())` | Primary session identifier |
| `userId` | `String?` | FK -> `user.id` (`onDelete: Cascade`) | Authenticated student owner (nullable for legacy compatibility) |
| `subjectSlug` | `String` | Required | Subject quarter (JHS) or semester (SHS) slug (e.g., `g8-q2-sci`, `g11-s2-chem1`) |
| `scope` *(NEW)* | `String` | `@default("lesson")` | `"lesson"` (per-lesson Study Mode or legacy per-lesson exam) \| `"term"` (quarter/semester exam) |
| `lessonNumber` *(MODIFIED)* | `Int?` | Nullable (was `Int`) | Lesson number `1..30` when `scope = "lesson"`; `null` when `scope = "term"` |
| `lessonTitle` | `String` | `@default("")` | Lesson title for `"lesson"` scope, or `"Quarterly Exam"` / `"Semester Exam"` for `"term"` scope |
| `mode` | `String` | `@default("study")` | `"study"` \| `"exam"` |
| `distributionStrategy` *(NEW)* | `String?` | Nullable | Snapshot of `AdminConfig.examDistributionStrategy` (`"even"` \| `"melc_weighted"` \| `"random"`) at term exam start; `null` for study sessions |
| `questionCount` | `Int` | `@default(10)` | Actual number of unique items stored in `questions` |
| `timeLimitMinutes` | `Int?` | Nullable | Snapshot of `AdminConfig.examModeTimeLimitMinutes` (`0` or `null` = untimed) |
| `expiresAt` | `DateTime?` | Nullable | Server-computed exam deadline (`createdAt + timeLimitMinutes * 60_000`) |
| `activeQuestionIndex` | `Int` | `@default(0)` | Last viewed question index for mid-exam resumption |
| `questions` | `Json` | Required | Snapshot array of `QuizQuestion` items (with `sourceLessonNumber` & `sourceLessonTitle` for `scope = "term"`) |
| `userAnswers` | `Json?` | Nullable | Map `{ [index: string]: "A" \| "B" \| "C" \| "D" }` |
| `score` | `Int?` | Nullable | Server-verified raw score upon completion |
| `total` | `Int?` | Nullable | Total item count upon completion |
| `completedAt` | `DateTime?` | Nullable | Completion timestamp (`null` = in progress) |
| `createdAt` | `DateTime` | `@default(now())` | Session creation timestamp |

**Indexes**:
- Existing: `@@index([userId, createdAt])`, `@@index([userId, completedAt, createdAt])`, `@@index([subjectSlug, lessonNumber])`
- Added *(NEW)*: `@@index([userId, subjectSlug, scope, completedAt])` (supports fast per-subject exam history, best/latest score lookups, and active exam checks)

**Row Level Security**:
- Existing RLS policies on `quiz_sessions` (`quiz_session_admin_all`, `quiz_session_self_all`) remain intact and cover all new columns automatically.

---

### 1.2 `AdminConfig` (`admin_config`)

Adds global distribution strategy configuration alongside existing exam item count and time limit:

| Field | Type | Constraints / Default | Purpose |
|---|---|---|---|
| `examModeQuestionCount` *(EXISTING)* | `Int` | `@default(30)` (bounds `10..100`) | Global target item count per exam |
| `examModeTimeLimitMinutes` *(EXISTING)* | `Int` | `@default(60)` (bounds `0..240`) | Global exam time limit (`0` = untimed) |
| `examDistributionStrategy` *(NEW)* | `String` | `@default("even")` | `"even"` \| `"melc_weighted"` \| `"random"` — Super Admin configurable |

---

### 1.3 `QuizAttempt` (`quiz_attempts`) — Unchanged Schema, Filtered Queries

`QuizAttempt` retains its existing non-nullable `lessonNumber Int` schema for per-lesson Study Mode mastery tracking.
- **Write rule**: Term exams (`scope = "term"`) do **not** insert rows into `quiz_attempts`; their canonical record is `QuizSession` (`scope = "term"`, `mode = "exam"`).
- **Read rule**: All `quizAttempt` queries powering student progress, weak points, dashboard metrics/history, landing stats, and admin activity/metrics/students MUST filter `mode: { not: "exam" }` so legacy per-lesson exam records are hidden everywhere while retained in storage.

---

## 2. JSON & TypeScript Domain Shapes

### 2.1 `QuizQuestion` (Stored inside `QuizSession.questions`)

```ts
export type QuizAnswerKey = "A" | "B" | "C" | "D";

export type QuizQuestion = {
  question: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  answer: QuizAnswerKey | ""; // "" only when stripped in uncompleted Exam Mode payload
  explanation: string;        // "" only when stripped in uncompleted Exam Mode payload
  sourceLessonNumber?: number; // Populated for scope === "term"
  sourceLessonTitle?: string;  // Populated for scope === "term"
};
```

**Anti-Inspection Invariant (FR-007 / SC-002)**:
- When `session.mode === "exam"` and `session.completedAt === null`:
  - `answer` MUST be stripped to `""` before returning `session.questions` to the client.
  - `explanation` MUST be stripped to `""`.
  - `sourceLessonNumber` and `sourceLessonTitle` MUST also be withheld (`undefined`) during the active exam so topic hints are not leaked via network payloads; they are included once `completedAt !== null`.

### 2.2 `ExamDistributionStrategy`

```ts
export type ExamDistributionStrategy = "even" | "melc_weighted" | "random";
```

### 2.3 `TermExamHistorySummary` (Derived Read Model)

```ts
export interface TermExamAttemptSummary {
  sessionId: string;
  subjectSlug: string;
  subjectCode: string;
  subjectName: string;
  scopeLabel: "Quarterly Exam" | "Semester Exam";
  score: number;
  total: number;
  transmutedGrade: number; // DepEd DO 015, s. 2026
  remarks: string;         // getDepEdTransmutationRemarks(transmutedGrade)
  distributionStrategy: ExamDistributionStrategy;
  timeLimitMinutes: number | null;
  completedAt: string;
}

export interface SubjectExamHistory {
  attempts: TermExamAttemptSummary[];
  bestAttempt: TermExamAttemptSummary | null;
  latestAttempt: TermExamAttemptSummary | null;
}
```

---

## 3. Zod Validation Rules (`features/admin/schemas/adminSchemas.ts` & `features/curriculum/schemas/curriculum.schema.ts`)

- `examDistributionStrategySchema`: `z.enum(["even", "melc_weighted", "random"])`
- `examScopeSchema`: `z.enum(["lesson", "term"])`
- `createTermExamSessionInputSchema`: `z.object({ subjectSlug: z.string().min(1) })` (ignores any client-supplied count, time limit, or strategy)
- `batchTranslateQuizInputSchema`: `explanation: z.string().default("")` (allows translating questions during active Exam Mode without sending or failing on an empty explanation)
- `AdminConfigUpdateSchema` & `QuizGlobalSettingsSchema`: include optional `examDistributionStrategy: examDistributionStrategySchema.optional()`

---

## 4. State Transitions (`QuizSession` where `scope = "term"`, `mode = "exam"`)

```text
[Not Started]
   │  createTermExamSessionAction({ subjectSlug })
   │  - Validates entitlement (canAccessExamMode)
   │  - Snapshots AdminConfig (questionCount, timeLimitMinutes, distributionStrategy)
   │  - Generates missing lesson pools (bounded concurrency = 3)
   │  - Distributes & shuffles deduplicated items with sourceLessonNumber/Title
   ▼
[In Progress] (completedAt = null, expiresAt = now + timeLimit | null)
   ├── saveQuizProgressAction() ──► updates activeQuestionIndex & userAnswers (if completedAt === null)
   ├── getQuizSessionAction()   ──► strips answers/explanations/sourceLesson; auto-finalizes if Date.now() > expiresAt + 30s grace
   ├── discardQuizSessionAction() ──► deletes uncompleted session (if owned by student)
   └── submitQuizSessionAction() OR deadline expiry auto-finalization
          │
          ▼
[Completed / Reviewable] (completedAt != null, score & total persisted, immutable)
   ├── getQuizSessionAction()   ──► returns full unstripped questions + userAnswers + score + total
   ├── submitQuizSessionAction() ──► idempotent return of persisted score, total, full questions
   └── Reopen anytime via Exam History -> /curriculum/[slug]/exam?sessionId=<id>
```

**Legacy Isolation Invariant**:
- Records with `(mode = "exam", scope = "lesson")` in `QuizSession` and `(mode = "exam")` in `QuizAttempt` remain immutable in PostgreSQL and are filtered out of all student and admin list/count/progress/resumption/history endpoints.
