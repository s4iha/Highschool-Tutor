# API Endpoints & Server Actions Reference

This document outlines all Next.js App Router Route Handlers (`app/api/...`) and Server Actions (`features/*/actions/...`) available in the HighSchool Tutor system.

---

## 1. Administrative Route Handlers (API v1)

### 1.1 `GET /api/v1/admin/metrics`

Retrieves aggregated platform KPI metrics and student activity summary.

- **Access**: `ADMIN` role
- **Response**:
  ```json
  {
    "success": true,
    "data": {
      "totalStudents": 1240,
      "activeSubscriptions": 382,
      "revenuePhp": 284500,
      "pendingPayments": 14,
      "totalQuizAttempts": 8920,
      "conversionRate": "30.8%",
      "monthlyGrowth": "+18.4%"
    }
  }
  ```

### 1.2 `GET /api/v1/admin/students`, `PATCH /api/v1/admin/students` & `POST /api/v1/admin/students/enroll`

Fetches paginated student subscriber records, updates subscription status, or creates manual enrollments (`requireSuperAdmin()` — `SUPER_ADMIN` only; returns `403` for regular `ADMIN`).

- **Query Parameters (`GET`)**:
  - `page` (number, default: 1)
  - `limit` (number, default: 10)
  - `search` (string, student name or email)
  - `status` (string: `all` | `ACTIVE` | `TRIAL` | `PENDING` | `EXPIRED`)
- **Response**:
  ```json
  {
    "success": true,
    "data": {
      "students": [
        {
          "id": "usr_01",
          "name": "Juan Dela Cruz",
          "email": "juan.delacruz@manilashs.edu.ph",
          "gradeLevel": "Grade 11 STEM",
          "school": "Manila Science High School",
          "subscriptionStatus": "ACTIVE",
          "plan": "ANNUAL",
          "trialSubjectsCount": 8,
          "quizAttemptsCount": 42,
          "joinedAt": "2026-08-15T08:30:00.000Z"
        }
      ],
      "pagination": {
        "page": 1,
        "limit": 10,
        "total": 1,
        "totalPages": 1
      }
    }
  }
  ```

### 1.3 `PATCH /api/v1/admin/students`

Updates a student's subscription status.

- **Payload**:
  ```json
  {
    "userId": "usr_01",
    "status": "ACTIVE",
    "plan": "ANNUAL"
  }
  ```
- **Response**:
  ```json
  {
    "success": true,
    "message": "Subscription status updated to ACTIVE for user usr_01"
  }
  ```

### 1.4 `GET /api/v1/admin/settings` & `PATCH /api/v1/admin/settings`

Reads and updates (`requireSuperAdmin()` — `SUPER_ADMIN` only on both `GET` and `PATCH`) SaaS pricing, free-tier guardrail limits, trial duration, and global Exam Mode settings. Triggers path revalidation for `/`, `/tracks`, `/subjects`, and `/terms`.

- **Payload (PATCH)**:
  ```json
  {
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
    "mayaReceiverNumber": "0918-999-8765"
  }
  ```

### 1.5 `GET /api/v1/config`

Dynamic public configuration endpoint (`export const dynamic = "force-dynamic"`, `Cache-Control: no-store`) exposing non-sensitive pricing (`monthlyPricePhp`, `annualPricePhp`), trial guardrails (`trialDurationDays`, `maxTrialSubjects`, `maxFreeLessons`), `targetLessonsPerSubject`, `availableQuestionCounts`, `examModeQuestionCount`, and `examModeTimeLimitMinutes` to landing and student UIs so changes take effect immediately.

### 1.6 `GET / PATCH / DELETE /api/v1/admin/quiz-config/[slug]/[lesson]`

Reads, updates, or clears the cached quiz bank for a specific subject lesson (`requireAdmin()` — `ADMIN` and `SUPER_ADMIN`).

- `GET` returns `questions`, `melcVersion`, `isAdminCurated`, `createdAt`, and `updatedAt`.
- `PATCH` persists admin-curated quiz items and sets `isAdminCurated: true` so batch/auto MELCs regeneration will not silently overwrite manual edits.

### 1.7 `GET / PATCH /api/v1/admin/quiz-config/settings`

Reads or updates quiz-scoped delivery knobs (`availableQuestionCounts`, `examModeQuestionCount`, `examModeTimeLimitMinutes`, and `examDistributionStrategy`) directly from the Quiz Config workspace (`requireAdmin()` — `ADMIN` and `SUPER_ADMIN`). Standard `ADMIN` can inspect `examDistributionStrategy` on `GET` and update non-strategy fields, while `PATCH`ing `examDistributionStrategy` requires `SUPER_ADMIN` (returns `403 Forbidden` for Standard `ADMIN`). Updates sync directly into `AdminConfig` without exposing pricing or payment controls.

### 1.8 `GET / PATCH / DELETE /api/v1/admin/lesson-config`

Manages global default `targetLessonsPerSubject` and per-subject overrides (`SubjectLessonOverride`, bounds `1..30`) (`requireAdmin()` — `ADMIN` and `SUPER_ADMIN`).

- `GET ?subjectSlug=<slug>` returns `{ globalTargetLessons, effectiveTargetLessons, overrideTargetLessons, isOverride }`.
- `PATCH` with `{ subjectSlug, targetLessons }` upserts a per-subject override or with `{ targetLessonsPerSubject }` updates the global default; selectively sets `melcVersion: null` on mismatched non-curated `CachedLesson` rows (`isAdminCurated: false`) while preserving `isAdminCurated: true` outlines.
- `DELETE ?subjectSlug=<slug>` removes a per-subject override so the subject reverts to the global default.

---

## 2. Curriculum, Material & Quiz Session Server Actions

### 2.1 `curriculum.actions.ts`

| Action                                                     | Parameters                                                         | Description                                                                                             |
| ---------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `getLessonsAction(subjectSlug)`                            | `subjectSlug: string`                                              | Fetches MELCs-aligned outline (`melcs-v1`) or coalesces cache-miss generation via `runSingleFlight`.     |
| `getQuizAction(subjectSlug, lessonNumber, ...)`            | `subjectSlug, lessonNumber, refresh?, minRequiredCount?`           | Coalesces generation/shortfall top-ups via `runSingleFlight`, preserving `isAdminCurated` & resilient fallback. |
| `getSubjectProgressAction(subjectSlug)`                    | `subjectSlug: string`                                              | Aggregates learner attempt scores and passing mastery status.                                           |
| `recordQuizAttemptAction(input)`                           | `RecordAttemptInput`                                               | Records score, total questions, and mode (`study` \| `exam`).                                           |
| `askTutorAction(rawInput)`                                 | `AskTutorInput`                                                    | Interactive-tier Socratic AI tutor grounded in MELCs with pre-credit burst limiter (`rateLimited`, `retryAfterSeconds`). |
| `batchTranslateAction(rawInput)`                           | `BatchTranslateQuizInput`                                          | Interactive-tier multi-dialect translation preserving mathematical notation and English MCQ options.    |
| `translateAction(rawInput)`                                | `TranslateInput`                                                   | Single-string multi-dialect translation via Gemini interactive routing.                                 |
| `createTargetedPracticeAction(rawInput)`                   | `TargetedPracticeInput`                                            | Creates a Study Mode targeted practice session prioritizing missed questions and lesson key concepts.    |

### 2.2 `lesson-material.actions.ts`

| Action                                                     | Parameters                                                                | Description                                                                                             |
| ---------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `getLessonMaterialAction(subjectSlug, lessonNumber)`       | `subjectSlug: string, lessonNumber: number`                               | Checks auth/trial gate, short-circuits on aligned/curated `LessonMaterial` (`0` AI calls), or coalesces via `runSingleFlight`. |
| `getSubjectLessonMaterialsAction(subjectSlug)`             | `subjectSlug: string`                                                     | Lists cached/curated materials per lesson for Admin Portal.                                             |
| `saveLessonMaterialAction(input)`                          | `SaveLessonMaterialSchema`                                                | Saves admin edits and marks `isAdminCurated: true` and `melcVersion: "melcs-v1"`.                       |
| `generateLessonMaterialAiAction(slug, num, title, opts)`   | `subjectSlug, lessonNumber, lessonTitle, { forceOverwriteCurated? }`      | Batch-tier MELCs lesson generator; returns `CURATED_OVERWRITE_REQUIRED` if curated.                     |
| `regenerateSubjectLessonsMelcsAction(subjectSlug, opts)`   | `subjectSlug, { overwriteCurated?, forceAi? }`                            | Batch-tier bulk subject regenerator skipping `isAdminCurated` unless explicitly confirmed.              |

### 2.3 `quiz-session.actions.ts`

| Action                                         | Parameters                          | Description                                                                                             |
| ---------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `createQuizSessionAction(input)`               | `CreateQuizSessionInput`            | Per-lesson Study Mode only (`mode === "exam"` rejected; replaced by quarter/semester exams).            |
| `createTermExamSessionAction(rawInput)`        | `{ subjectSlug }`                   | Creates quarter/semester Exam Mode session (`/curriculum/[slug]/exam`), generating missing pools with bounded concurrency (`3`), enforcing `AdminConfig` count/time/distribution strategy. |
| `getQuizSessionAction(sessionId)`              | `sessionId: string`                 | Hides legacy `(mode="exam", scope="lesson")` sessions; strips answers/explanations/source lessons until completion; auto-finalizes expired timed exams. |
| `submitQuizSessionAction(sessionId, answers)`  | `sessionId, Record<number, string>` | Idempotent grading with 30s grace period (`EXAM_DEADLINE_GRACE_MS`), `QuizAttempt` write for Study Mode only, returning full unstripped questions for `ExamReview`. |
| `saveQuizProgressAction(rawInput)`             | `SaveQuizProgressInput`             | Auto-saves active question index and draft answers on non-expired sessions.                             |
| `getActiveQuizSessionAction(subjectSlug?)`     | `subjectSlug?: string`              | Resumes newest uncompleted Study or Term Exam session (excluding legacy per-lesson exams).              |
| `getSubjectExamHistoryAction(subjectSlug)`     | `subjectSlug: string`               | Returns completed term exam attempts plus Best Score & Latest Score with DepEd DO 015 s. 2026 grades.   |
| `getUserExamHistoryAction(limit?)`             | `limit?: number`                    | Returns recent completed term exam attempts across all subjects for the Student Dashboard.              |
| `discardQuizSessionAction(sessionId)`          | `sessionId: string`                 | Deletes an in-progress session owned by the current student.                                            |

---

## 3. Tier Guardrail Rules & Enforcements

| Rule                | Free Tier Limit                                | Premium Tier               |
| ------------------- | ---------------------------------------------- | -------------------------- |
| Trial Subjects      | Up to 3 subjects (`TrialSubject` table)        | Unlimited 130+ subjects    |
| Lesson Access       | Lessons 1, 2, and 3                            | All lessons (1 through 12) |
| Locked Interception | Triggers `UpgradeModal` + Sonner warning toast | Direct access granted      |

---

## 4. Billing, Checkout & Partner Referral Route Handlers (API v1)

### 4.1 `POST /api/v1/billing/checkout/create-session`

Creates an automated PayMongo Hosted Checkout Session (`/v2/checkout_sessions`) with server-calculated integer centavos pricing.

- **Access**: Authenticated Student/Parent (`getCurrentUser()`)
- **Request Body**:
  ```json
  {
    "planId": "MONTHLY" | "ANNUAL",
    "referralCode": "SGWS-A001"
  }
  ```
- **Response**:
  ```json
  {
    "success": true,
    "checkoutUrl": "https://checkout.paymongo.com/cs_...",
    "sessionId": "cs_...",
    "referenceNumber": "SGWS-highschool-tutor-SGWS-A001-1729340000000",
    "amountCentavos": 249900,
    "planId": "ANNUAL",
    "referralCode": "SGWS-A001"
  }
  ```

### 4.2 `GET /api/v1/billing/checkout/verify-session`

Reconciles status of a checkout session and verifies active subscription status.

- **Query Parameters**: `session_id` (string, required)
- **Access**: Authenticated Student owner or `ADMIN`
- **Response**:
  ```json
  {
    "success": true,
    "sessionId": "cs_...",
    "status": "PAID",
    "referenceNumber": "HST-DIRECT-1729340000000",
    "plan": "ANNUAL",
    "amountPhp": 2499,
    "paidAt": "2026-10-26T03:00:00.000Z",
    "subscriptionActive": true,
    "subscriptionExpiresAt": "2027-10-26T03:00:00.000Z"
  }
  ```

### 4.3 `POST /api/v1/referrals/validate`

Public proxy endpoint validating inbound affiliate codes against the SGWS Affiliates Portal with an `AbortController` 2,500ms timeout guardrail.

- **Access**: Public
- **Request Body**:
  ```json
  {
    "referralCode": "SGWS-A001",
    "productSlug": "highschool-tutor"
  }
  ```
- **Response**:
  ```json
  {
    "valid": true,
    "affiliate": {
      "code": "SGWS-A001",
      "name": "Teacher Ana Santos",
      "type": "educator"
    },
    "reason": null
  }
  ```

### 4.4 `POST /api/v1/webhooks/paymongo`

Public cryptographic webhook receiver verifying HMAC-SHA256 signatures with 300-second replay window protection, performing atomic fulfillment, and stacking subscription periods.

- **Access**: Public / PayMongo Webhook Service
- **Headers**: `paymongo-signature: t=timestamp,te=test_hash,li=live_hash`
- **Response**:
  ```json
  {
    "received": true,
    "alreadyFulfilled": false,
    "transactionId": "tx_..."
  }
  ```

### 4.5 `POST /api/v1/curriculum/quiz-sessions/[sessionId]/progress`

Unload-safe keepalive / `navigator.sendBeacon` endpoint that persists in-progress Quiz/Exam state synchronously on `pagehide` or `visibilitychange` (`hidden`) to prevent lost answers if a student closes or reloads their browser tab before the 300ms Server Action debounce finishes.

- **Access**: Authenticated Student (`QuizSession.userId === sessionUser.id`)
- **Content-Type**: Supports both `application/json` and `text/plain` (`sendBeacon`) raw text bodies
- **Request Body (`quizSessionProgressBodySchema`)**:
  ```json
  {
    "activeQuestionIndex": 4,
    "userAnswers": {
      "0": "A",
      "1": "C"
    }
  }
  ```
- **Behavior**:
  - Validates ownership (`401` unauthenticated, `404` unknown session, `403` wrong user, `400` invalid JSON/Zod payload).
  - If `completedAt !== null`, returns `200 { "success": true, "ignored": true, "reason": "already_completed" }` without mutating completed answers or score.
  - Otherwise clamps `activeQuestionIndex` to `[0, Math.max(0, questionCount - 1)]`, filters `userAnswers` keys to valid indices `[0, questionCount - 1]`, updates `QuizSession`, and returns `200 { "success": true }`.

### 4.6 Free Tier All-Access Mode Config & Cron Sync (`allowFreeTierAllAccess`)

- **`GET /api/v1/config`** (`features/settings/lib/public-config.server.ts`): Exposes `allowFreeTierAllAccess` (`boolean`, defaulting to `true`) alongside `trialDurationDays`, `maxTrialSubjects`, `maxFreeLessons`, and `examDistributionStrategy` with `force-dynamic`.
- **`GET / PATCH /api/v1/admin/settings`** (`requireSuperAdmin` only — standard `ADMIN` receives `403`): Persists `allowFreeTierAllAccess: z.boolean().optional()` via `AdminConfigUpdateSchema` and revalidates `/`, `/tracks`, `/subjects`, and `/terms`. `QuizGlobalSettingsSchema` (`PATCH /api/v1/admin/quiz-config/settings`) strictly excludes and strips `allowFreeTierAllAccess`.
- **`POST|GET /api/cron/trial-reminders`** (`app/api/cron/trial-reminders/route.ts`): Selects `allowFreeTierAllAccess` and immediately returns `200 { "success": true, "skippedAll": true, "sentCount": 0, "skippedCount": 0 }` when `allowFreeTierAllAccess === false` so zero trial-expiry reminders are sent during Limited Free Tier mode.

