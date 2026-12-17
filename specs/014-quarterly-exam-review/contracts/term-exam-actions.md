# Contract: Term Exam, Quiz Session & Progress Server Actions

**Feature**: `014-quarterly-exam-review`  
**Modules**:
- `features/curriculum/actions/quiz-session.actions.ts`
- `features/curriculum/actions/curriculum.actions.ts`
- `features/dashboard/actions/dashboard.actions.ts`

---

## 1. `createTermExamSessionAction(rawInput)`

Creates a quarter/semester-wide Exam Mode `QuizSession` (`scope = "term"`, `mode = "exam"`, `lessonNumber = null`).

- **Input (Zod validated)**: `{ subjectSlug: string }` (client-supplied counts, time limits, or strategies are ignored/rejected).
- **Authorization & Entitlements**:
  - Checks `SUBJECT_BY_SLUG.get(subjectSlug)`.
  - Evaluates `getCurrentUser()`, active subscription, `AdminConfig.trialDurationDays`, and `canAccessExamMode(isSubscribed, isAdmin, isTrialActive)`.
  - If unentitled: returns `{ success: false, error: "EXAM_MODE_LOCKED" }`.
  - If authenticated: calls `ensureSubjectEnrolledAction(subjectSlug)`.
- **Server Snapshot & Pool Preparation**:
  - Reads `AdminConfig`: `examModeQuestionCount` (clamped `10..100`, default `30`), `examModeTimeLimitMinutes` (clamped `0..240`, default `60`), `examDistributionStrategy` (`"even" | "melc_weighted" | "random"`, default `"even"`).
  - Loads all lessons via `getLessonsAction(subjectSlug)` and MELCs counts via `getSubjectLessonMelcBundles(subjectSlug, lessons.length)`.
  - Fetches cached quizzes for all lessons; generates missing/short lesson pools via `getQuizAction` with bounded concurrency (`3`), catching per-lesson errors so shortfall redistribution can cover gaps.
  - Runs `distributeExamQuestions(...)` with deduplication and shortfall redistribution.
- **Persistence**:
  - Inserts `QuizSession` with `scope: "term"`, `lessonNumber: null`, `lessonTitle: isSHS ? "Semester Exam" : "Quarterly Exam"`, `mode: "exam"`, `distributionStrategy`, `questionCount: sampled.length`, `timeLimitMinutes`, `expiresAt`, `questions: sampled`.
- **Output**:
  ```ts
  {
    success: boolean;
    sessionId?: string;
    requestedCount?: number;
    actualCount?: number;
    distributionStrategy?: ExamDistributionStrategy;
    error?: string;
  }
  ```

---

## 2. `createQuizSessionAction(input)` *(Updated: Study Mode Only)*

Per-lesson `QuizSession` creation (`scope = "lesson"`).
- Rejects or disallows `mode === "exam"` for per-lesson scope: if `input.mode === "exam"`, returns `{ success: false, error: "Per-lesson Exam Mode has been replaced by the Quarter/Semester Exam." }`.
- Always creates `{ scope: "lesson", mode: "study", lessonNumber, ... }`.

---

## 3. `getQuizSessionAction(sessionId)` *(Updated)*

Retrieves a `QuizSession` for active taking, resumption, auto-finalization, or post-submission review.
- **Legacy Hiding**: If `session.mode === "exam" && session.scope === "lesson"`, returns `{ success: false, error: "Quiz session not found or no longer available" }`.
- **Authorization**: If `session.userId` is set and does not match `sessionUser?.id`, returns `{ success: false, error: "Unauthorized access to quiz session" }`.
- **Deadline Auto-Finalization**:
  - If `session.mode === "exam" && !completedAt && session.expiresAt && Date.now() > session.expiresAt.getTime() + 30_000`:
    - Grades `savedAnswers` against stored `session.questions`, updates `QuizSession` (`score`, `total`, `completedAt`).
    - Calls `recordQuizAttemptAction` **only if** `session.scope === "lesson"` (never for `scope === "term"`).
- **Pre-Submission Concealment**:
  - While `session.mode === "exam" && !completedAt`: strips `answer = ""`, `explanation = ""`, and omits `sourceLessonNumber` / `sourceLessonTitle` on each item.
- **Post-Submission Reveal**:
  - When `completedAt !== null`: returns full `questions` (including `answer`, `explanation`, `sourceLessonNumber`, `sourceLessonTitle`), `userAnswers`, `score`, `total`, `distributionStrategy`, `scope`, `lessonNumber` (`number | null`).

---

## 4. `submitQuizSessionAction(sessionId, userAnswers)` *(Updated)*

Grades and finalizes an active quiz/exam session idempotently.
- Enforces `EXAM_DEADLINE_GRACE_MS` (30s): submissions past deadline grade server-persisted `userAnswers`.
- Updates `QuizSession` (`userAnswers`, `score`, `total`, `completedAt`).
- Calls `recordQuizAttemptAction` **only when** `session.scope === "lesson"` (term exams stay exclusively in `QuizSession`).
- Returns `{ success: true, score, total, questions }` with full unstripped `questions` (`answer`, `explanation`, `sourceLessonNumber`, `sourceLessonTitle`) so `ExamReview` renders immediately without an extra round trip.

---

## 5. `getActiveQuizSessionAction(subjectSlug?)` *(Updated)*

- Queries `prisma.quizSession.findFirst` with `where: { userId, completedAt: null, NOT: { mode: "exam", scope: "lesson" }, ...(subjectSlug ? { subjectSlug } : {}) }`.
- Returns `scope: "lesson" | "term"` and `lessonNumber: number | null` inside `activeSession` so `ActiveQuizResumptionCard` links `"term"` sessions to `/curriculum/${subjectSlug}/exam?sessionId=${id}` and `"lesson"` sessions to `/curriculum/${subjectSlug}/quiz/${lessonNumber}?sessionId=${id}&mode=study`.

---

## 6. `getSubjectExamHistoryAction(subjectSlug)` *(New)*

Fetches all completed term exam attempts for the authenticated user and given subject.
- **Query**: `prisma.quizSession.findMany({ where: { userId, subjectSlug, scope: "term", mode: "exam", completedAt: { not: null } }, orderBy: { completedAt: "desc" } })`.
- **Computation**:
  - Computes DepEd DO 015 s. 2026 `transmutedGrade = calculateDepEdTransmutation(score, total)` and `remarks = getDepEdTransmutationRemarks(transmutedGrade)` per attempt.
  - Selects `latestAttempt = attempts[0] ?? null`.
  - Selects `bestAttempt` as max `transmutedGrade` (tie-break: highest raw ratio `score / total`, then most recent `completedAt`).
- **Output**: `{ success: boolean; history: SubjectExamHistory; error?: string }`.

---

## 7. `getUserExamHistoryAction(limit = 20)` *(New)*

Fetches recent completed term exam attempts across all subjects for the Student Dashboard.
- **Query**: `prisma.quizSession.findMany({ where: { userId, scope: "term", mode: "exam", completedAt: { not: null } }, orderBy: { completedAt: "desc" }, take: limit })`.
- **Output**: `{ success: boolean; attempts: TermExamAttemptSummary[]; error?: string }`.

---

## 8. Legacy-Filtered Progress & Dashboard Actions *(Updated)*

- `getSubjectProgressAction(subjectSlug)`: adds `mode: { not: "exam" }` to `prisma.quizAttempt.findMany`.
- `getSubjectWeakPointsAction(subjectSlug)`: adds `mode: { not: "exam" }` to `prisma.quizAttempt.findMany`.
- `getUserQuizAttemptsAction(limit)`: adds `mode: { not: "exam" }` to `prisma.quizAttempt.findMany`.
- `createTargetedPracticeAction(rawInput)`: adds `NOT: { mode: "exam", scope: "lesson" }` to `prisma.quizSession.findMany`.
- `getDashboardDataAction()`: adds `mode: { not: "exam" }` to `prisma.quizAttempt.findMany`.
