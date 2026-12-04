# Contract: Admin RBAC Boundaries, Quiz Contrast & Lesson/Quiz Config Endpoints

**Feature**: `013-platform-ux-rbac-melcs` | **Covers**: FR-001, FR-002, FR-003, FR-017, FR-018

---

## 1. Strict Admin RBAC Matrix

| Surface / Route / Endpoint | `STUDENT` | `ADMIN` | `SUPER_ADMIN` | Enforcement Mechanism |
|---|---|---|---|---|
| `/admin` (Overview & KPIs) + `/api/v1/admin/metrics`, `/activity` | 403 / Redirect `/dashboard` | Allow | Allow | `requireAdminPage()` / `requireAdmin()` |
| `/admin/lessons` + `GET/PATCH/DELETE /api/v1/admin/lesson-config` | 403 / Redirect `/dashboard` | Allow | Allow | `requireAdminPage()` / `requireAdmin()` |
| `/admin/quiz-config` + `/api/v1/admin/quiz-config/**` | 403 / Redirect `/dashboard` | Allow | Allow | `requireAdminPage()` / `requireAdmin()` |
| `/admin/announcements` + `/api/v1/admin/announcements/**` | 403 / Redirect `/dashboard` | Allow | Allow | `requireAdminPage()` / `requireAdmin()` |
| `/admin/students` + `/api/v1/admin/students`, `/students/enroll` | 403 / Redirect `/dashboard` | **403 / Redirect `/admin`** | Allow | **`requireSuperAdminPage()` / `requireSuperAdmin()`** |
| `/admin/team` + `/api/v1/admin/roles`, `/audit-logs` | 403 / Redirect `/dashboard` | 403 / Redirect `/admin` | Allow | `requireSuperAdminPage()` / `requireSuperAdmin()` |
| `/admin/settings` + `GET/PATCH /api/v1/admin/settings` | 403 / Redirect `/dashboard` | **403 / Redirect `/admin`** | Allow | **`requireSuperAdminPage()` / `requireSuperAdmin()`** |

**Sidebar (`features/admin/components/AdminSidebar.tsx`)**:
- `superAdminOnly: false`: Overview & KPIs, Lesson Directory, Quiz Config, Announcements.
- `superAdminOnly: true`: Students & Subs, Team & Roles, Pricing & Guardrails.

---

## 2. API Contracts

### 2.1 `GET /api/v1/admin/quiz-config/settings` & `PATCH /api/v1/admin/quiz-config/settings`
- **Guard**: `requireAdmin()` (`ADMIN` and `SUPER_ADMIN`). Returns `401` if unauthenticated, `403` if `STUDENT`.
- **`GET` Response (`200`)**:
  ```json
  {
    "success": true,
    "data": {
      "availableQuestionCounts": "5, 10, 15, 20",
      "examModeQuestionCount": 30,
      "examModeTimeLimitMinutes": 60
    }
  }
  ```
- **`PATCH` Request**:
  ```json
  {
    "availableQuestionCounts": "5, 10, 15, 20",
    "examModeQuestionCount": 30,
    "examModeTimeLimitMinutes": 60
  }
  ```
  Validated with `QuizGlobalSettingsSchema`; rejects arbitrary `AdminConfig` fields (pricing, trial days, payment numbers) by stripping/not accepting them. Invalid payload returns `400`.
- **Side Effects**: Updates `AdminConfig`, calls `revalidatePath` on `/admin/quiz-config`, returns updated values (`200`).

### 2.2 `GET /api/v1/admin/lesson-config`, `PATCH /api/v1/admin/lesson-config`, `DELETE /api/v1/admin/lesson-config`
- **Guard**: `requireAdmin()` (`ADMIN` and `SUPER_ADMIN`).
- **`GET` Response (`200`)**:
  ```json
  {
    "success": true,
    "data": {
      "targetLessonsPerSubject": 8,
      "overrides": [
        { "subjectSlug": "g7-q1-math", "targetLessons": 10, "updatedAt": "2026-12-04T00:00:00.000Z" }
      ]
    }
  }
  ```
  Optional `?subjectSlug=<slug>` query returns `resolvedTargetLessons` and `isOverride` for that canonical subject alongside global default.
- **`PATCH` Request**:
  ```json
  {
    "targetLessonsPerSubject": 8,
    "subjectSlug": "g7-q1-math",
    "subjectTargetLessons": 10
  }
  ```
  - At least one of `targetLessonsPerSubject` (`1..30`) or (`subjectSlug` + `subjectTargetLessons` `1..30 | null`) must be provided.
  - `subjectSlug` is normalized via `normalizeMelcSubjectSlug` and validated against `getSubjectBySlug`.
  - Setting `subjectTargetLessons: null` deletes the `SubjectLessonOverride` row (reverts subject to global default).
- **Selective Cache Invalidation Side Effect**:
  - For every affected subject (single subject if override changed; all non-override subjects if global default changed), inspect `CachedLesson` rows where `isAdminCurated = false`.
  - If `cached.lessons.length !== expectedTarget` (where `expectedTarget = Math.min(newTarget, melcCount || newTarget)`), update `CachedLesson.melcVersion = null` so the next `getLessonsAction` call regenerates an aligned outline.
  - Rows with `isAdminCurated = true` MUST NEVER be cleared or overwritten.
  - Calls `revalidatePath("/")`, `revalidatePath("/tracks")`, `revalidatePath("/subjects")`.
- **`DELETE` Query (`?subjectSlug=<slug>`)**: Equivalent convenience endpoint to remove a per-subject override and run the same selective stale-marking check.

### 2.3 Upgraded `SUPER_ADMIN`-Only Guards
- `GET /api/v1/admin/settings` → returns `403` for `ADMIN`.
- `GET/PATCH /api/v1/admin/students` → returns `403` for `ADMIN`.
- `POST /api/v1/admin/students/enroll` → returns `403` for `ADMIN`.
- `app/(admin)/admin/students/page.tsx` → `await requireSuperAdminPage()` redirects `ADMIN` to `/admin`.

---

## 3. UI & Accessibility Contracts

### 3.1 Quiz Question Correct Answer Contrast (`AdminQuizConfigPage.tsx`)
- Choice rows when `isCorrect === true` MUST NOT use `text-success-foreground` on `bg-success/10`.
- Required tokens: `bg-emerald-500/15 border-emerald-600/40 text-emerald-950 dark:text-emerald-100 font-semibold`.
- Solid letter pill (`A/B/C/D`) retains `bg-emerald-600 text-white` (or `bg-success text-success-foreground` on solid fill) achieving ≥ 4.5:1 contrast in both light and dark modes.

### 3.2 Canonical Subject Combobox (`SubjectCombobox.tsx`)
- Must source items strictly from `CANONICAL_SUBJECTS` (`228` items, zero `-t[1-3]-` duplicates).
- Group counts (`7` → `4` quarters for JHS grades? Wait: `8` subjects × `4` quarters = `32` per grade in JHS; when filtering `"mathe"`, `4` quarters per grade instead of `7`).
- Default subject on `AdminQuizConfigPage` MUST be `"g7-q1-math"` (canonical), not `"g7-t1-math"`.
