# Quickstart Validation Guide: Quarter/Semester-Wide Exam & Review

**Feature**: `014-quarterly-exam-review`  
**Prerequisites**:
- PostgreSQL 15+ running (local Docker or configured `DATABASE_URL` — never read/modify `.env*` directly).
- Dependencies installed (`npm install`).

---

## 1. Database Migration & Prisma Client Sync

1. Apply the single tracked Prisma migration creating `QuizSession.scope`, nullable `QuizSession.lessonNumber`, `QuizSession.distributionStrategy`, index `[userId, subjectSlug, scope, completedAt]`, and `AdminConfig.examDistributionStrategy`:
   ```powershell
   npx prisma migrate deploy
   npx prisma generate
   ```
2. Verify schema parity without using `db push`:
   ```powershell
   npx prisma migrate status
   ```
   **Expected**: All migrations applied, zero pending drift.

---

## 2. Automated Verification Gates (3-Tier TDD Pyramid)

Run all mandatory project verification gates in order:

```powershell
# 1. Static type check & lint
npx tsc --noEmit
npm run lint

# 2. Tier 1: Isolated Unit Tests (distribution algorithm, schemas, legacy hiding)
npm run test:unit

# 3. Tier 2: Integration Tests (session creation, answer stripping, RBAC, legacy hiding)
npm run test:integration

# 4. Production build check
npm run build

# 5. Tier 3: Real-browser Playwright E2E tests
npm run test:e2e
```

**Expected**:
- All unit, integration, and E2E suites pass with 0 skipped/relaxed assertions.
- `npx tsc --noEmit`, `npm run lint`, and `npm run build` exit with code `0`.

---

## 3. End-to-End Validation Scenarios

### Scenario A: Per-Lesson Exam Removal & Subject Exam Entry Point (US1)
1. Open a JHS subject (e.g., `/curriculum/g8-q2-sci`) and an SHS subject (e.g., `/curriculum/g11-s2-chem1`).
2. Confirm **"Take Quarterly Exam"** appears at the top of the JHS subject page and **"Take Semester Exam"** appears at the top of the SHS subject page.
3. Click **Take Quiz** on any individual lesson and confirm only **Study Mode** is offered (no Exam Mode option).
4. Visit `/curriculum/g8-q2-sci/quiz/1?mode=exam` directly and verify it redirects to `/curriculum/g8-q2-sci/exam`.

### Scenario B: Exam Execution, Parallel Generation & Anti-Inspection (US1, FR-007, FR-013)
1. Click **Take Quarterly Exam** on a subject whose lessons have missing cached quizzes.
2. Confirm the **"Preparing your exam..."** loader appears while bounded-concurrency generation populates missing lesson pools.
3. Inspect the network payload returned by `getQuizSessionAction` while the exam is in progress:
   - `answer` is `""`, `explanation` is `""`, and no `sourceLessonNumber`/`sourceLessonTitle` is exposed.
   - Neither instant feedback nor AI Tutor / AI Study Prompts buttons are visible.
4. Answer several items, leave at least one item blank, refresh the browser tab mid-exam, and verify the countdown timer and saved answers resume at the exact active question.

### Scenario C: Submission, DepEd Transmutation & Wrong-Only Review (US2)
1. Submit the exam (or wait for countdown expiry auto-submission).
2. Confirm score and DepEd DO 015 s. 2026 transmuted grade render above the itemized `ExamReview` list within 2 seconds.
3. Verify every item displays student choice (or **"No answer"** badge if blank), correct answer, source lesson badge, and explanation.
4. Toggle **"Wrong only"** and confirm only incorrect and unanswered items remain visible with original item numbers preserved.

### Scenario D: Retakes, Best/Latest Scores, Exam History & Legacy Hiding (US3, FR-014)
1. Return to `/curriculum/[slug]` and verify **Best Score**, **Latest Score**, and the **Exam History** list display the completed attempt.
2. Click **Take Quarterly Exam** (or **Retake Exam**) to complete a second attempt with a newly randomized question set.
3. Open the first attempt from Exam History via **Review Answers** and confirm its original questions, answers, and explanations render accurately.
4. Confirm pre-existing legacy per-lesson exam records (`mode = "exam"`, `scope = "lesson"`) are absent from subject progress, weak points, active resumption, student dashboard, and admin activity/metrics/students views.

### Scenario E: Super Admin Distribution Strategy & Standard Admin Read-Only (US4)
1. Sign in as `SUPER_ADMIN`, navigate to `/admin/settings` and `/admin/quiz-config`, set distribution strategy to **MELC-weighted**, and save (`200 OK`).
2. Start a new exam and verify items allocate proportionally to each lesson's mapped DepEd MELCs count.
3. Sign in as Standard `ADMIN`, open `/admin/quiz-config`, confirm distribution strategy is visible as **read-only**, and confirm `PATCH /api/v1/admin/quiz-config/settings` with `examDistributionStrategy` returns `403 Forbidden`.
