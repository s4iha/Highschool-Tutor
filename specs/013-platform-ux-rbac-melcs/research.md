# Phase 0 Research & Architectural Decisions: Platform UX, Strict RBAC, MELCs Alignment & Quality Overhaul

**Feature**: `013-platform-ux-rbac-melcs` | **Date**: 2026-12-04

This document records the technical investigation and settled architectural decisions for all 17 user requirements across the HighSchool Tutor codebase.

---

## Decision 1 — Strict Admin RBAC & Narrow Config Endpoint Split (Items #2, #17)

- **Decision**:
  1. Restrict regular `ADMIN` users strictly to **Overview & KPIs** (`/admin`), **Lesson Directory & Configuration** (`/admin/lessons`), **Quiz Configuration** (`/admin/quiz-config`), and **Announcements** (`/admin/announcements`).
  2. Upgrade **Students & Subscriptions** (`/admin/students`, `GET`/`PATCH /api/v1/admin/students`, `POST /api/v1/admin/students/enroll`) and `GET /api/v1/admin/settings` from `requireAdmin()` to `requireSuperAdmin()` (matching `/admin/team`, `/admin/settings` PATCH, `/api/v1/admin/roles`, and `/api/v1/admin/audit-logs`). Update `NAV_ITEMS` in `features/admin/components/AdminSidebar.tsx` so `Students & Subs` has `superAdminOnly: true`.
  3. Create two narrow `requireAdmin()` endpoints so `ADMIN` can manage Quiz & Lesson configuration without accessing Pricing, Trial Duration, Payment Receivers, or Platform Guardrails:
     - `GET` / `PATCH /api/v1/admin/quiz-config/settings` (`availableQuestionCounts`, `examModeQuestionCount`, `examModeTimeLimitMinutes`).
     - `GET` / `PATCH` / `DELETE /api/v1/admin/lesson-config` (global `targetLessonsPerSubject` and per-subject overrides).
- **Rationale**: Currently `app/(admin)/admin/students/page.tsx` has no server guard at all, `/api/v1/admin/students/*` only checks `requireAdmin()`, and `AdminSettingsPage` bundles `targetLessonsPerSubject` and quiz config parameters into `SUPER_ADMIN`-only `/admin/settings`. Splitting the narrow quiz/lesson configuration endpoints keeps `ADMIN` completely isolated from student PII, billing, team roles, and pricing while making quiz and lesson knobs directly actionable inside `/admin/quiz-config` and `/admin/lessons`.
- **Alternatives Considered**:
  - *Allowing `ADMIN` to call `PATCH /api/v1/admin/settings` with field-level filtering*: Rejected because sharing one route mixes privilege tiers and risks future schema drift exposing pricing/receiver fields.
  - *Keeping quiz/lesson parameters `SUPER_ADMIN`-only*: Rejected because user requirements explicitly grant `ADMIN` permission to edit quiz and lesson configuration.

---

## Decision 2 — Per-Subject Lesson Overrides & Selective Cache Invalidation (Item #17)

- **Decision**:
  1. Add a normalized Prisma model `SubjectLessonOverride` (`subjectSlug` PK normalized via `normalizeMelcSubjectSlug()`, `targetLessons Int`, `updatedById String?`, timestamps) and an optional `targetLessons Int?` column on `CachedLesson` via a formal Prisma migration (`npx prisma migrate dev`).
  2. Raise the upper bound clamp in `groupMelcsIntoLessons` (`features/curriculum/utils/melcs-registry.ts`) from `20` to `30`, and raise `SaveLessonMaterialSchema.lessonNumber` (`features/curriculum/actions/lesson-material.actions.ts`) from `25` to `30` so the entire `1–30` range validated by `AdminConfigUpdateSchema` works end-to-end.
  3. On `PATCH /api/v1/admin/lesson-config` (or override `DELETE`), query non-curated `CachedLesson` rows (`isAdminCurated: false`) for affected subject(s), compare against the newly resolved expected lesson count (`min(effectiveTarget, subjectMelcEntryCount || effectiveTarget)`), and mark mismatched non-curated rows stale by setting `melcVersion: null` (leaving `isAdminCurated: true` rows untouched).
  4. Update `getLessonsAction` (`features/curriculum/actions/curriculum.actions.ts`) and `lesson-material.actions.ts` (`getLessonMaterialAction`, `regenerateSubjectLessonsMelcsAction`) to resolve the effective lesson count via a shared helper (`SubjectLessonOverride` → `AdminConfig.targetLessonsPerSubject` → `8`) and verify both `melcVersion === CURRENT_MELC_VERSION` and stored count alignment before serving cached AI outlines.
  5. Replace the hardcoded `Array.from({ length: 12 })` fallbacks in `AdminLessonsPage.tsx` and `AdminQuizConfigPage.tsx` with the resolved target lesson count for the selected subject.
- **Rationale**: Currently `getLessonsAction` only checks `cached.lessons.length > 0 && (isAdminCurated || melcVersion === CURRENT_MELC_VERSION)` and ignores count changes completely; changing `targetLessonsPerSubject` had zero visible effect on cached subjects. Selective `melcVersion = null` invalidation forces lazy regeneration without losing curated content or triggering an expensive mass AI regeneration spike.
- **Alternatives Considered**:
  - *Storing overrides as a JSON blob on `AdminConfig`*: Rejected because a normalized `SubjectLessonOverride` table gives atomic per-subject upserts/deletes, clean indexing, and zero race conditions on concurrent edits.
  - *Deleting `CachedLesson` rows on change*: Rejected because nulling `melcVersion` preserves fallback metadata until regeneration completes and matches existing `melcVersion` alignment checks.

---

## Decision 3 — Canonical Subject Deduplication (`324 → 228`) with Legacy Compatibility (Item #16)

- **Decision**:
  1. Export `CANONICAL_SUBJECTS` (`228` entries = `128` JHS `G{7..10}-Q{1..4}` offerings + `100` SHS entries, excluding the `96` legacy `-t[1-3]-` trimester aliases), `CANONICAL_SUBJECT_COUNT = 228`, and `UNIQUE_SUBJECT_COUNT = 107` (8 JHS Core + 99 unique SHS subject names) from `features/curriculum/utils/curriculum-data.ts`.
  2. Preserve `SUBJECTS`, `SUBJECT_BY_SLUG`, `getSubjectBySlug`, and `parseJhsSlug` resolving legacy `-t[1-3]-` slugs so historical `QuizAttempt`, `QuizSession`, `TrialSubject`, `CachedQuiz`, and `LessonMaterial` records remain readable.
  3. Update `SubjectCombobox.tsx`, `AdminQuizConfigPage.tsx` (updating default selection from `"g7-t1-math"` to `"g7-q1-math"`), and `AdminLessonsPage.tsx` to consume `CANONICAL_SUBJECTS`.
- **Rationale**: `curriculum-data.ts` intentionally kept legacy `G7-T1-MATH` aliases in `SUBJECTS` for backward compatibility, inflating `SubjectCombobox` to `324` rows where every Q1–Q3 JHS subject appeared twice with identical `"Quarter 1"` labels. Filtering UI selectors to `CANONICAL_SUBJECTS` fixes the UI duplication cleanly without breaking legacy DB rows or URLs.
- **Alternatives Considered**:
  - *Deleting `-t[1-3]-` entries from `SUBJECT_BY_SLUG`*: Rejected because existing database records and bookmarks may reference legacy trimester slugs.

---

## Decision 4 — WCAG AA Correct-Answer Contrast Fix (Item #1)

- **Decision**: In `features/admin/components/quiz-config/AdminQuizConfigPage.tsx`, replace `bg-success/10 border-success/30 text-success-foreground font-semibold` on the highlighted correct choice row with explicit high-contrast tokens: `bg-emerald-500/15 border-emerald-600/40 text-emerald-950 dark:text-emerald-100 font-semibold` (while retaining `bg-success text-success-foreground` on the solid circular choice letter badge `A/B/C/D`).
- **Rationale**: `--success-foreground` in `app/globals.css` is `oklch(100% 0 0)` (pure white) in light mode and `oklch(12% 0.018 255)` (near-black) in dark mode, designed solely for solid `bg-success` fills. Applying it on a 10% translucent `bg-success/10` surface created white-on-pale-green text in light mode and dark-on-dark-green text in dark mode. Explicit `text-emerald-950 dark:text-emerald-100` exceeds 4.5:1 WCAG AA contrast in both themes.
- **Alternatives Considered**:
  - *Changing `--success-foreground` globally in `globals.css`*: Rejected because solid `bg-success` badges and buttons rely on `--success-foreground` being white in light mode and dark in dark mode.

---

## Decision 5 — Google OAuth `CODE: invalid_code` Hardening & Account Linking (Item #3)

- **Decision**:
  1. In `features/auth/lib/auth.ts`, normalize `baseURL` (stripping trailing slashes from `BETTER_AUTH_URL` / `NEXTAUTH_URL`), configure `trustedOrigins` (from configured env origin + localhost in dev), add `prompt: "select_account"` to `socialProviders.google`, enable `account: { accountLinking: { enabled: true, trustedProviders: ["google"] } }`, ensure verified Google sign-ins update `emailVerified: true` on matching users, configure `onAPIError: { errorURL: "/login" }`, and log exact upstream token-exchange errors server-side via structured error logging.
  2. In `features/auth/components/AuthPage.tsx`, pass `errorCallbackURL: "/login"` in `authClient.signIn.social`, guard `handleGoogleSignIn` with an immediate synchronous `useRef` in-flight lock so double-clicks cannot initiate competing state/code flows, and map Better Auth callback error codes (including `invalid_code`, `unable_to_link_account`, `oauth_error`) to actionable user-friendly messages on `/login`.
- **Rationale**: Code inspection in `better-auth/dist/api/routes/callback.mjs` proved `CODE: invalid_code` is thrown exclusively when `provider.validateAuthorizationCode()` fails during Google's server-to-server token exchange—typically due to origin/redirect mismatch, missing `trustedOrigins`, replayed/double-submitted single-use auth codes, or missing account-linking support when an email/password account already exists.
- **Alternatives Considered**:
  - *Replacing Better Auth social login with `@react-oauth/google` ID-token client flow*: Rejected because Better Auth is already wired to Prisma `Account`/`Session` models and Constitution Stack rules standardize on Better Auth; hardening Better Auth resolves all codebase root causes cleanly.

---

## Decision 6 — Viewport-Fit Non-Scrollable Registration Layout (Item #14)

- **Decision**: Redesign the Register layout inside `features/auth/components/AuthPage.tsx`:
  1. Remove the `max-h-[94vh] overflow-hidden` card height cap and `overflow-y-auto` inner scroll container on standard laptop/desktop viewports (`md+`).
  2. Group inputs into a responsive two-column grid (`grid-cols-1 sm:grid-cols-2 gap-2.5`): row 1 (`Full Name` + `Email`), row 2 (`Password` + `Confirm Password`).
  3. Condense the 5-item password strength grid into a single compact 4-segment strength bar with a concise single-line missing-requirement hint and an on-focus/hover popover listing all 5 rules, keeping vertical spacing tight (`space-y-2.5`).
- **Rationale**: Single-column stacking plus an expanding 5-row checklist pushed total vertical height to ~720–800px inside a `max-h-[94vh]` container, forcing an internal scrollbar on `1280×720` and `1440×900` screens. A paired 2-column grid with an inline strength bar cuts ~220px of vertical height so the entire form fits comfortably inside one viewport on laptop/desktop while stacking cleanly on `< 640px` mobile screens.
- **Alternatives Considered**:
  - *Multi-step 2-page registration wizard*: Rejected because the user selected the single-screen 2-column grid + inline strength bar for zero-click visibility of all fields.

---

## Decision 7 — Landing Page Overhaul, Honest DepEd Positioning, Live Settings Sync & MELCs Scopes (Items #4, #5, #6, #8, #9, #10, #11)

- **Decision**:
  1. **Honest DepEd Transmutation Repositioning (Item #10)**: Frame DepEd DO 015, s. 2026 publicly as a **"DepEd Written-Work & Exam Readiness Estimator"** across landing components, SEO schemas, and student settings copy—retaining `calculateDepEdTransmutation` internally for quiz raw + estimated DepEd readiness scoring (compliant with Constitution Principle III).
  2. **Live Settings Sync & Dynamic Stats (Items #4, #9)**: Make `/api/v1/config/route.ts` `dynamic = "force-dynamic"`, add server helper `features/settings/lib/public-config.server.ts` (`getPublicPlatformConfig()`), and invalidate/revalidate `/` and `["public", "config"]` + `["landing", "stats"]` when settings change. Update `StatsBar`, `HeroSection`, `TrialNoticeSection`, `CtaBanner`, `TermsOfService`, `SubjectScopeView`, `TrialCountdownWidget`, `AITutorDrawer`, `curriculum.actions.ts`, `email-service.ts`, and `AdminEnrollStudentModal` to read live `trialDurationDays`, `monthlyPricePhp`, and `targetLessonsPerSubject`. Compute the 4 `StatsBar` cards dynamically from `UNIQUE_SUBJECT_COUNT` (`107`), `melcsIndex.totalEntries` (`3,878`), `targetLessonsPerSubject × CANONICAL_SUBJECT_COUNT`, and `trialDurationDays`.
  3. **New MELCs Section & Consolidated 5-Step Pipeline (Items #5, #6)**: Add `features/landing/components/MelcsAlignmentSection.tsx` right after `AboutSection`. Replace the interactive quiz in `AcademicWorkflowDemo.tsx` with a 5-step visual pipeline (`Select Subject` → `Read Structured Lesson` → `Practice Study or Exam Quiz` → `Get Socratic AI Hints` → `Track Written-Work Readiness`, omitting "MELCs" jargon in step labels) and remove the redundant `HowToUseAppSection` from `app/page.tsx`.
  4. **9-Track Consistency & Centered Hover Arrows (Items #8, #11)**: Remove `group-hover:translate-x-0.5` from `ArrowRight` inside `CategorySection.tsx` so arrows stay centered inside circular badges on hover. Include all 9 tracks (adding `Arts & Design` and `Sports`) in `CategorySection.tsx`. Power `TrackDetail.tsx` (`/tracks/[id]`) and `SubjectScopeView.tsx` (`/subjects/[slug]`) directly from `CANONICAL_SUBJECTS`, `melcs-registry.ts` (`getMelcSubjectRecord`, `getSubjectLessonMelcBundles`), and live `targetLessonsPerSubject` / per-subject overrides.
- **Rationale**: Eliminates stale hardcoded numbers (`75+`, `1,800+`, `600+`, `"30-Day"`, `"12 sequential modules"`), aligns public messaging honestly with quiz-scope reality, and connects public track/subject pages directly to the authoritative 3,878-entry `melcs-index.json`.
- **Alternatives Considered**:
  - *Removing DO 015 transmutation completely*: Rejected per Q1 decision and Constitution Principle III.

---

## Decision 8 — Subject- & Question-Adaptive AI Prompts + Zero-`Sparkles` Iconography (Items #7, #12, #13)

- **Decision**:
  1. Create a pure, deterministic domain/context module `features/curriculum/utils/subject-prompt-context.ts` classifying every subject into one of 7 `SubjectDomainArchetype` buckets (`quantitative_math`, `natural_science`, `language_literature`, `social_humanities`, `values_esp`, `applied_tvl_arts`, `general`) and inspecting active lesson/question cues (`detectQuestionQuantitativeCues(questionText)`) to generate tailored `AiPromptsHelpModal` templates, `AITutorDrawer` quick-prompt chips, and persona greetings with zero extra AI API latency.
  2. Extend `AiPromptsModalPayload` in `shared/hooks/useAiPromptsModalStore.ts` with `subjectSlug?: string` and `questionText?: string`, and update all 5 callers (`AiPromptsFab`, `LessonList`, `LessonReaderModal`, `QuizRunner`, `StudentDashboardView`) to forward full subject/lesson/question context.
  3. Replace all 18 `<Sparkles />` usages across 15 files with context-specific Lucide icons (`BookOpenCheck`, `Award`, `Tag`, `Wand2`, `GraduationCap`, `Rocket`, `Bot`, `BrainCircuit`, `MessageSquareText`, `Lightbulb`, `Target`, `Play`, `SlidersHorizontal`) and guard with a repo-wide unit regression test.
- **Rationale**: Deterministic rule-based classification plus lightweight quantitative cue detection immediately prevents `"Show formula"` or `"Formula Application"` from appearing in English/Filipino/AP/HUMSS/EsP without incurring network latency or Gemini API costs on every drawer open.
- **Alternatives Considered**:
  - *Calling Gemini to synthesize quick-prompts per question*: Rejected due to extra latency, credit cost, and unreliability when offline/rate-limited.

---

## Decision 9 — Three-Tier Testing Pyramid & Constitution `v1.1.0` Amendment (Item #15)

- **Decision**:
  1. Install `@playwright/test`, `@testing-library/react`, `@testing-library/jest-dom`, and `jest-environment-jsdom` (pre-approved by user during `/grill-me` Q9).
  2. Split Jest into `unit` (`node` + `jsdom` projects) and `integration` (`tests/integration/**/*.integration.test.ts` testing RBAC route handlers, Prisma config/lesson override persistence, and auth flows), add `playwright.config.ts` + `tests/e2e/*.spec.ts` (testing registration viewport fit, landing metrics/MELCs/pipeline/hover arrows, admin RBAC, quiz correct-answer contrast, and adaptive AI prompts), and wire `test:unit`, `test:integration`, `test:e2e` scripts in `package.json`.
  3. Update `.github/workflows/ci.yml` to run `npm run test:unit`, `npm run test:integration` (against Postgres 15 service with `npx prisma migrate deploy`), and `npm run test:e2e` (Chromium).
  4. Apply a `MINOR` amendment (`v1.0.0 → v1.1.0`) to `.specify/memory/constitution.md` updating Principle V and Development Workflow Quality Gates to require Unit + Integration + E2E coverage on all future TDD features.
- **Rationale**: Only Jest unit tests (`46` in `tests/unit/`, `12` in `__tests__/`) existed because Playwright, RTL, jsdom, integration harnesses, CI test steps, and constitutional 3-tier gates were all absent.
- **Alternatives Considered**:
  - *Adding only Jest integration tests without Playwright*: Rejected because viewport overflow (Item #14), theme contrast (Item #1), and hover alignment (Item #8) require real browser layout/computed-style verification.
