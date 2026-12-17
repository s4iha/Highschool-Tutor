# Prisma Schema & Database Reference

This document provides complete architectural specifications for all Prisma ORM entities, enums, relations, and indexes in the HighSchool Tutor platform.

---

## 1. Entity-Relationship Overview

```
 [User] 1 ──── 1 [Profile]
   │
   ├──── * [Account]
   ├──── * [Session]
   ├──── * [UserRole]
   ├──── * [Subscription] 1 ──── * [Payment]
   ├──── * [TrialSubject]
   ├──── * [QuizAttempt]
   ├──── 1 [NotificationSettings]
   └──── * [ReminderNotice]

 [CachedLesson]  (subjectSlug @unique)
 [CachedQuiz]    (@@unique([subjectSlug, lessonNumber]))
 [WebhookEvent]  (@@unique([provider, eventKey]))
```

---

## 2. Authentication & Core User Models

### 2.1 `User` (`users`)

Core user identity compatible with NextAuth.js v5.

- `id` (String, CUID, Primary Key)
- `name` (String, nullable)
- `email` (String, unique, nullable)
- `emailVerified` (DateTime, nullable)
- `image` (String, nullable)
- `createdAt` (DateTime, default `now()`)
- `updatedAt` (DateTime, auto-updated)

### 2.2 `UserRole` (`user_roles`)

Role assignment (`ADMIN`, `STUDENT`).

- `id` (String, CUID, Primary Key)
- `userId` (String, Foreign Key -> `users.id` on delete Cascade)
- `role` (`AppRole` enum: `ADMIN` | `STUDENT`, default `STUDENT`)
- `createdAt` (DateTime, default `now()`)
- `@@unique([userId, role])`

### 2.3 `Profile` (`profiles`)

Extended Philippine student profile.

- `id` (String, Primary Key -> `users.id` on delete Cascade)
- `fullName` (String, default `""`)
- `email` (String, default `""`)
- `school` (String, default `""`)
- `gradeLevel` (String, default `""`)
- `referralCode` (String, unique, CUID)
- `referrer` (String, default `""`)
- `referredById` (String, nullable, Foreign Key -> `profiles.id`)

---

## 3. Subscriptions & Payments

### 3.1 `Subscription` (`subscriptions`)

Tracks recurring or annual SaaS plan status.

- `id` (String, CUID, Primary Key)
- `userId` (String, Foreign Key -> `users.id` on delete Cascade)
- `plan` (`SubPlan` enum: `MONTHLY` | `ANNUAL`)
- `status` (`SubStatus` enum: `TRIAL` | `PENDING` | `ACTIVE` | `EXPIRED`, default `PENDING`)
- `amountPhp` (Int, e.g. 299 or 1499)
- `startedAt` (DateTime, nullable)
- `expiresAt` (DateTime, nullable)
- `@@index([userId])`

### 3.2 `Payment` (`payments`)

Payment receipts and GCash / Maya reference matching.

- `id` (String, CUID, Primary Key)
- `userId` (String, Foreign Key -> `users.id` on delete Cascade)
- `subscriptionId` (String, nullable, Foreign Key -> `subscriptions.id` on delete SetNull)
- `amountPhp` (Int)
- `method` (String, default `"gcash"`)
- `referenceNo` (String)
- `proofPath` (String, nullable)
- `status` (`PaymentStatus` enum: `PENDING` | `VERIFIED` | `REJECTED`, default `PENDING`)
- `paidAt` (DateTime, default `now()`)
- `verifiedAt` (DateTime, nullable)
- `adminNotes` (String, nullable)
- `@@index([userId])`

---

## 4. Curriculum, Caching & Quiz Engine

### 4.1 `TrialSubject` (`trial_subjects`)

Enforces the Free Tier guardrail constraint (Max 3 trial subjects).

- `id` (String, CUID, Primary Key)
- `userId` (String, Foreign Key -> `users.id` on delete Cascade)
- `subjectSlug` (String)
- `subjectLabel` (String, default `""`)
- `createdAt` (DateTime, default `now()`)
- `@@unique([userId, subjectSlug])`
- `@@index([userId])`

### 4.2 `CachedLesson` (`cached_lessons`)

Caches structured DepEd MELCs-aligned lesson outlines to minimize Google Gemini API token usage.

- `id` (String, CUID, Primary Key)
- `subjectSlug` (String, unique)
- `subjectLabel` (String)
- `lessons` (JSON: array of lesson objects with `number`, `title`, `summary`, `keyConcepts`, `melcCodes`, `melcCompetencies`, `contentStandards`, `weekRange`, `component`)
- `targetLessons` (Int, default `8` — records the lesson count used when generating/caching the outline)
- `melcVersion` (String?, nullable — `"melcs-v1"` when aligned to current DepEd MELCs index)
- `isAdminCurated` (Boolean, default `false` — protects admin-edited outlines from automatic/batch overwrite)
- `createdAt` (DateTime, default `now()`)
- `updatedAt` (DateTime, default `now()`, `@updatedAt`)

### 4.2b `SubjectLessonOverride` (`subject_lesson_overrides`)

Stores per-subject overrides for the target number of lesson modules (managed from `/admin/lessons` via `/api/v1/admin/lesson-config`, bounds `1..30`).

- `id` (String, CUID, Primary Key)
- `subjectSlug` (String, unique — canonical curriculum subject slug)
- `targetLessons` (Int — bounds `1..30`)
- `updatedBy` (String?, nullable — Admin user ID)
- `updatedAt` (DateTime, `@updatedAt`)
- `createdAt` (DateTime, default `now()`)

*Tracked Migration*: `prisma/migrations/20261204131000_add_subject_lesson_override_and_cache_count/migration.sql` adds both `subject_lesson_overrides` and `cached_lessons.target_lessons`.

### 4.3 `CachedQuiz` (`cached_quizzes`)

Caches generated multiple-choice quiz questions per subject and lesson.

- `id` (String, CUID, Primary Key)
- `subjectSlug` (String)
- `lessonNumber` (Int)
- `lessonTitle` (String)
- `questions` (JSON: array of 4-option question objects with explanations and optional `melcCode`)
- `melcVersion` (String?, nullable — `"melcs-v1"` when aligned to current DepEd MELCs index)
- `isAdminCurated` (Boolean, default `false` — protects manually curated quizzes from automatic/batch overwrite)
- `createdAt` (DateTime, default `now()`)
- `updatedAt` (DateTime, default `now()`, `@updatedAt`)
- `@@unique([subjectSlug, lessonNumber])`

### 4.3b `LessonMaterial` (`lesson_materials`)

Stores rich Markdown study guides and teacher/admin-curated instructional content per subject and lesson.

- `id` (String, CUID, Primary Key)
- `subjectSlug` (String)
- `lessonNumber` (Int)
- `lessonTitle` (String)
- `content` (Text, Markdown lesson body grounded in DepEd MELCs)
- `summary` (String?, Text)
- `keyTakeaways` (JSON?: array of concise bullet strings)
- `melcCodes` (JSON?: array of official DepEd MELC CG codes)
- `melcCompetencies` (JSON?: array of official DepEd MELC competency statements)
- `melcVersion` (String?, nullable — `"melcs-v2"` (`CURRENT_LESSON_MATERIAL_VERSION`) for comprehensive 6-section lesson guides; `CachedLesson` and `CachedQuiz` remain on `"melcs-v1"` (`CURRENT_MELC_VERSION`))
- `isAdminCurated` (Boolean, default `false` — set `true` when saved manually in Admin Portal)
- `createdAt` (DateTime, default `now()`)
- `updatedAt` (DateTime, `@updatedAt`)
- `@@unique([subjectSlug, lessonNumber])`
- `@@index([subjectSlug, lessonNumber])`

### 4.4 `QuizAttempt` (`quiz_attempts`)

Persistent learner drill attempt and score records.

- `id` (String, CUID, Primary Key)
- `userId` (String, nullable, Foreign Key -> `users.id` on delete Cascade)
- `subjectSlug` (String)
- `subjectCode` (String, default `""`)
- `lessonNumber` (Int)
- `lessonTitle` (String)
- `score` (Int)
- `total` (Int)
- `mode` (String, default `"study"`, `"exam"`)
- `createdAt` (DateTime, default `now()`)
- `@@index([userId, subjectSlug, lessonNumber])`
- `@@index([subjectSlug, lessonNumber])`

### 4.5 `QuizSession` (`quiz_sessions`)

Persists interactive Study Mode and Quarter/Semester Exam Mode quiz sessions with server-enforced question counts, distribution strategy snapshots, and optional exam deadlines.

- `id` (String, CUID, Primary Key)
- `userId` (String?, nullable, FK -> `User.id`)
- `subjectSlug` (String)
- `scope` (String, `"lesson"` | `"term"`, default `"lesson"`)
- `lessonNumber` (Int?, nullable — `1..30` for `"lesson"` scope, `null` for `"term"` scope)
- `lessonTitle` (String, default `""` — `"Quarterly Exam"` / `"Semester Exam"` for `"term"` scope)
- `mode` (String, `"study"` | `"exam"`, default `"study"`)
- `distributionStrategy` (String?, nullable — `"even"` | `"melc_weighted"` | `"random"` snapshotted on `"term"` exam creation)
- `questionCount` (Int, default `10`)
- `timeLimitMinutes` (Int?, nullable — snapshotted from `AdminConfig.examModeTimeLimitMinutes` on Exam Mode creation; `0` or `null` = untimed)
- `expiresAt` (DateTime?, nullable — server-computed deadline `now() + timeLimitMinutes * 60_000`)
- `activeQuestionIndex` (Int, default `0`)
- `questions` (JSON: sampled questions snapshot, including `sourceLessonNumber` and `sourceLessonTitle` for `"term"` scope)
- `userAnswers` (JSON?: saved student answer map)
- `score` (Int?)
- `total` (Int?)
- `completedAt` (DateTime?)
- `createdAt` (DateTime, default `now()`)
- `@@index([userId, createdAt])`
- `@@index([userId, completedAt, createdAt])`
- `@@index([userId, subjectSlug, scope, completedAt])`
- `@@index([subjectSlug, lessonNumber])`

*Tracked Migration*: `prisma/migrations/20261216065716_add_term_exam_scope_and_distribution_strategy/migration.sql` adds `QuizSession.scope`, nullable `QuizSession.lessonNumber`, `QuizSession.distributionStrategy`, composite index `quiz_sessions_userId_subjectSlug_scope_completedAt_idx`, and `AdminConfig.examDistributionStrategy`.

### 4.6 `AdminConfig` (`admin_config`)

Stores global SaaS pricing, trial guardrails, and Super Admin Exam Mode configuration.

- `id` (String, CUID, Primary Key)
- `monthlyPricePhp` (Int, default `299`)
- `annualPricePhp` (Int, default `2499`)
- `maxTrialSubjects` (Int, default `3`)
- `maxFreeLessons` (Int, default `3`)
- `targetLessonsPerSubject` (Int, default `8`)
- `trialDurationDays` (Int, default `30`)
- `availableQuestionCounts` (String, default `"5, 10, 15, 20"`)
- `examModeQuestionCount` (Int, default `30` — bounds `10..100`)
- `examModeTimeLimitMinutes` (Int, default `60` — bounds `0..240`, `0` = untimed)
- `examDistributionStrategy` (String, default `"even"` — `"even"` | `"melc_weighted"` | `"random"`, Super Admin editable)
- `gcashReceiverNumber`, `gcashAccountName`, `mayaReceiverNumber`, `mayaAccountName` (String)
- `enableAiTutorTrial` (Boolean, default `true`)
- `promoDiscountPercent` (Int, default `20`)
- `allowFreeTierAllAccess` (Boolean, default `true` — master toggle between time-limited Full-Access Trial and persistent Limited Free Tier)
- `updatedAt` (DateTime, `@updatedAt`)

*Tracked Migration*: `prisma/migrations/20261217110500_add_allow_free_tier_all_access/migration.sql` adds `AdminConfig.allowFreeTierAllAccess BOOLEAN NOT NULL DEFAULT true`.
