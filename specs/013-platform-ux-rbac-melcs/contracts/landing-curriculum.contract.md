# Contract: Landing Page, Live Settings Sync, MELCs Scopes & Iconography

**Feature**: `013-platform-ux-rbac-melcs` | **Covers**: FR-005, FR-006, FR-007, FR-010, FR-011, FR-012, FR-013, FR-014

---

## 1. Live Platform Config Sync (`trialDurationDays`, `monthlyPricePhp`, `targetLessonsPerSubject`)

1. **`app/api/v1/config/route.ts`**: Switch from `export const revalidate = 60;` to `export const dynamic = "force-dynamic";` so Super Admin/Admin config edits take effect immediately.
2. **Server Helper (`features/settings/lib/public-config.server.ts`)**:
   ```ts
   export async function getPublicPlatformConfig(): Promise<PublicConfig>;
   ```
   Queries `prisma.adminConfig.findFirst({ orderBy: { updatedAt: "desc" } })`, falling back to `DEFAULT_PUBLIC_CONFIG`.
3. **Cache Invalidation**: `PATCH /api/v1/admin/settings`, `PATCH /api/v1/admin/lesson-config`, and `PATCH /api/v1/admin/quiz-config/settings` call `revalidatePath("/")`, `revalidatePath("/tracks")`, `revalidatePath("/subjects")`, and client mutations invalidate `["public", "config"]` and `["landing", "stats"]`.
4. **Hardcoded String Elimination Checklist**:
   - Landing components (`HeroSection`, `StatsBar`, `TrialNoticeSection`, `CtaBanner`, `TermsOfService`): accept `initialConfig?: PublicConfig` and/or read `usePublicConfigQuery()` — zero hardcoded `"30-Day"`, `"30 Days"`, `"₱299"`, `"75+"`, `"1,800+"`, `"600+"`, or `"8 structured lessons"`.
   - In-app & transactional copy (`TrialCountdownWidget.tsx`, `AITutorDrawer.tsx`, `curriculum.actions.ts`, `email-service.ts`, `AdminEnrollStudentModal.tsx`, `SubjectScopeView.tsx`): replace static `"30-Day"` and `"8 Lessons"` copy with live `trialDurationDays` and resolved `targetLessons` values.

---

## 2. Landing Page Section Order & Content Contracts (`app/page.tsx`)

1. **`HeroSection`**: Eyebrow highlights DepEd MELCs + DO 015 Written-Work Readiness; primary CTA reads `"Start ${trialDurationDays}-Day Free Trial"`; trust strip shows live counts (`107 DepEd Subjects`, `3,878 Official MELCs`).
2. **`StatsBar`**: Receives server-fetched `initialData` from `getLandingStatsAction()` merged with `AdminConfig`:
   - Card 1: **`107`** — `"DepEd Subjects"` / `"8 JHS Core + 99 SHS Across 9 Tracks"`
   - Card 2: **`3,878`** — `"Official DepEd MELCs"` / `"Grades 7–12 • 100% Curriculum Aligned"`
   - Card 3: **`${targetLessonsPerSubject * 228}`** (formatted with locale commas) — `"Structured Lesson Modules"` / `"${targetLessonsPerSubject} lessons per quarter/semester course"`
   - Card 4: **`${trialDurationDays} Days`** — `"Free All-Access Trial"` / `"₱0 upfront • ₱${monthlyPricePhp}/mo after trial"`
3. **`AboutSection`**: Explains student problem/solution without overstated classroom report-card claims.
4. **`MelcsAlignmentSection` *(NEW)* (`features/landing/components/MelcsAlignmentSection.tsx`)**: Placed right after `AboutSection`. Explains how every lesson outline and practice quiz is grounded in the **3,878 official DepEd Most Essential Learning Competencies (MELCs)** across Grades 7–12 with Curriculum Guide codes and quarter/semester alignment.
5. **`AcademicWorkflowDemo` *(REFACTORED)* (`5-Step Learning Pipeline`)**:
   - Replaces the 2-tab interactive quiz widget with a clean visual 5-step flow:
     1. **Select Subject** *(deliberately omits "MELCs" jargon to keep student UX intuitive)*
     2. **Read Structured Lesson**
     3. **Practice Study or Exam Quiz**
     4. **Get Socratic AI Hints**
     5. **Track Written-Work Readiness**
   - Remove redundant `HowToUseAppSection` from `app/page.tsx` (consolidated into this single pipeline).
6. **`CategorySection` (`Explore Subjects by Academic Track & Strand`)**:
   - Displays all **9 tracks**: `Junior High Core`, `SHS Core`, `SHS Applied`, `STEM`, `ABM`, `HUMSS`, `GAS`, `Arts & Design`, `TVL`, `Sports` (note: JHS + 9 SHS track cards — ensure Arts & Design and Sports are added alongside the existing 7 entries so every track in `TRACKS_DATA` is reachable directly from `/`).
   - **Hover Arrow Fix**: `<ArrowRight className="w-3.5 h-3.5" />` inside `w-7 h-7 rounded-full flex items-center justify-center` — remove `group-hover:translate-x-0.5` so the arrow stays centered on hover.
7. **`PopularSubjectsSection`**, **`TrialNoticeSection`**, **`CtaBanner`**: Use live `trialDurationDays`, `monthlyPricePhp`, `targetLessonsPerSubject`, and Written-Work Readiness framing.

---

## 3. DepEd DO 015 s. 2026 Repositioning Contract (FR-012)

- **Internal Quiz Behavior (Unchanged)**: `QuizRunner`, `LessonList`, `SubjectWeakPointsCard`, and `curriculum.actions.ts` continue running `calculateDepEdTransmutation` alongside raw percentage (`Raw Score` + `Est. DepEd Readiness: XX%`, ≥ 75% benchmark).
- **Public & UI Framing**: Replace any phrasing claiming the app computes a full classroom grade, report-card grade, or replaces Performance Tasks / Quarterly Assessments with **"DepEd Written-Work & Exam Readiness Estimator"** (explicitly noting quizzes cover the Written-Work / Exam readiness component under DepEd DO 015, s. 2026).

---

## 4. MELCs-Driven Track & Subject Scope Pages (`app/tracks/[id]`, `app/subjects/[slug]`)

- **`TrackDetail.tsx` (`/tracks/[id]`)**:
  - Lists ALL canonical subjects belonging to that track from `CANONICAL_SUBJECTS` (`JHS_SUBJECTS` for `junior-high-core`; `SHS_SUBJECT_CATALOG` filtered by `track` for SHS tracks), showing real MELCs competency counts (`getMelcsForSubject(slug).length`) and live configured lesson count (`override ?? targetLessonsPerSubject`) per subject.
  - Removes stale hardcoded copy (e.g., `"12 sequential lesson modules"`, fixed `featuredSubjects` arrays of 6 items, `"grade simulations"`).
- **`SubjectScopeView.tsx` (`/subjects/[slug]`)**:
  - Populates lesson scope previews directly from `getSubjectLessonMelcBundles(subject.slug, resolvedTargetLessons)` and `getMelcSubjectRecord(subject.slug)`, displaying real MELCs statements, official CG codes, and Content/Performance Standards (when present) grouped by lesson, plus live `trialDurationDays` and `resolvedTargetLessons` count.

---

## 5. Complete `Sparkles` Icon Replacement Mapping (15 Files, 18 Instances — FR-014)

| File (line) | Context | Replacement Lucide Icon |
|---|---|---|
| `app/tracks/page.tsx:49` | DepEd DO 015 curriculum eyebrow badge | `BookOpenCheck` |
| `features/admin/components/AdminDashboard.tsx:249` | Admin section heading icon | `SlidersHorizontal` |
| `features/admin/components/announcements/AdminAnnouncementsPage.tsx:88` | `"Promo"` announcement type badge | `Tag` |
| `features/admin/components/dashboard/AdminDashboardPage.tsx:418` | DepEd DO 015 info card heading | `Award` |
| `features/admin/components/lessons/AdminLessonsPage.tsx:160,367` | Generate All / Per-Lesson AI generate buttons | `Wand2` |
| `features/admin/components/lessons/LessonEditorModal.tsx:179` | `"Auto-Generate with AI"` button | `Wand2` |
| `features/admin/components/quiz-config/SubjectCombobox.tsx:212` | Grade level group header icon | `GraduationCap` |
| `features/billing/components/PaymentCelebrationDialog.tsx:177` | `"Start Learning Now"` CTA button | `Rocket` |
| `features/curriculum/components/AITutorDrawer.tsx:4,277` | AI credits badge (`Unlimited` / `X left`) | `Bot` |
| `features/curriculum/components/LessonList.tsx:367,624,641` | Generate outline / Study Mode card / Start Study Mode | `Wand2`, `BookOpen`, `Play` |
| `features/curriculum/components/LessonReaderModal.tsx:108` | `"AI Prompts for this Lesson"` button | `MessageSquareText` |
| `features/curriculum/components/QuizRunner.tsx:662` | `"AI Study Prompts"` button | `Lightbulb` |
| `features/curriculum/components/SubjectCatalog.tsx:407` | Page eyebrow badge | `BookOpenCheck` |
| `features/curriculum/components/SubjectScopeView.tsx:274` | `"3 Socratic Drills"` badge per lesson | `Target` |
| `features/dashboard/components/StudentDashboardView.tsx:407` | `"AI Study Tutor Guide"` card header | `BrainCircuit` |
