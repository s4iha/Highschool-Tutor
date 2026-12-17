# Contract: Admin Exam Configuration & Reporting API Routes

**Feature**: `014-quarterly-exam-review`  
**Routes**:
- `app/api/v1/admin/settings/route.ts`
- `app/api/v1/admin/quiz-config/settings/route.ts`
- `app/api/v1/config/route.ts`
- `app/api/v1/admin/activity/route.ts`
- `app/api/v1/admin/metrics/route.ts`
- `app/api/v1/admin/students/route.ts`

---

## 1. `GET` & `PATCH /api/v1/admin/settings`

- **Auth**: `requireSuperAdmin()` (`403` for `ADMIN` or `STUDENT`).
- **Validation**: `AdminConfigUpdateSchema` extended with:
  ```ts
  examDistributionStrategy: z.enum(["even", "melc_weighted", "random"]).optional()
  ```
- **Defaults**: `examDistributionStrategy: "even"`.
- **Behavior**: Reads and persists `examDistributionStrategy` alongside `examModeQuestionCount` and `examModeTimeLimitMinutes`.

---

## 2. `GET` & `PATCH /api/v1/admin/quiz-config/settings`

- **Auth**: `requireAdmin()` (allows both `ADMIN` and `SUPER_ADMIN`).
- **`GET` Response**:
  ```json
  {
    "success": true,
    "data": {
      "availableQuestionCounts": "5, 10, 15, 20",
      "examModeQuestionCount": 30,
      "examModeTimeLimitMinutes": 60,
      "examDistributionStrategy": "even"
    }
  }
  ```
  Allows Standard Administrators to **view** the configured strategy (US4 Acceptance Scenario 3).
- **`PATCH` Validation & Field-Level RBAC**:
  - `QuizGlobalSettingsSchema` includes `examDistributionStrategy: z.enum(["even", "melc_weighted", "random"]).optional()`.
  - If `parsed.data.examDistributionStrategy !== undefined && !isSuperAdminRole(auth.user.role)`:
    - Returns HTTP `403` `{ success: false, error: "Forbidden. Only Super Administrators can modify the exam distribution strategy." }`.
  - Standard `ADMIN` can still update `availableQuestionCounts`, `examModeQuestionCount`, and `examModeTimeLimitMinutes` when `examDistributionStrategy` is omitted from the payload.
  - Strictly strips unrelated pricing/trial fields as already tested in `tests/integration/quiz-config-settings.integration.test.ts`.

---

## 3. `GET /api/v1/config` (`getPublicPlatformConfig`)

- Exposes `examDistributionStrategy: "even" | "melc_weighted" | "random"` (default `"even"`) inside `PublicConfig` alongside `examModeQuestionCount` and `examModeTimeLimitMinutes`.

---

## 4. Admin Dashboard & Reporting Legacy Hiding (FR-014)

- **`GET /api/v1/admin/activity`**:
  - Queries study drills from `quizAttempt` (`where: { mode: { not: "exam" } }`) and completed term exams from `quizSession` (`where: { scope: "term", mode: "exam", completedAt: { not: null } }`).
  - Merges and sorts descending by timestamp, returning top 5 items (`mode: "study"` or `mode: "exam"` for term exams only).
  - Never returns legacy per-lesson exam attempts.
- **`GET /api/v1/admin/metrics`**:
  - `totalQuizAttempts` counts `quizAttempt.count({ where: { mode: { not: "exam" } } }) + quizSession.count({ where: { scope: "term", mode: "exam", completedAt: { not: null } } })`.
- **`GET /api/v1/admin/students`**:
  - Per-student `quizAttemptsCount` sums `quizAttempt` (`where: { mode: { not: "exam" } }`) + completed term `quizSession` (`where: { scope: "term", mode: "exam", completedAt: { not: null } }`).
