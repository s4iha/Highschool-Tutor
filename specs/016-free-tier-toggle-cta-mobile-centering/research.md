# Phase 0 Research: Free Tier All-Access Toggle, Single-CTA Action Consolidation & Mobile Viewport Polish

**Feature Branch**: `016-free-tier-toggle-cta-mobile-centering`  
**Date**: 2026-12-17  
**Input**: `specs/016-free-tier-toggle-cta-mobile-centering/spec.md`

---

## 1. Free Tier All-Access Mode Toggle (`allowFreeTierAllAccess`) & Persistent Limited Free Tier

### Decision
Add `allowFreeTierAllAccess Boolean @default(true)` to `AdminConfig` (`prisma/schema.prisma`) via a formal tracked Prisma SQL migration (`npx prisma migrate dev --name add_allow_free_tier_all_access`), propagate it through `PublicConfig` / `GET /api/v1/config` / `PATCH /api/v1/admin/settings`, and parameterize `getTrialStatus` and `getTierEntitlements` in `features/curriculum/utils/tier-guardrails.ts` with `allowFreeTierAllAccess: boolean = true`.

### Rationale
1. **Default ON Safety (`@default(true)`)**: Existing deployments and existing unit tests (`tests/unit/tier-guardrails.test.ts`, `tests/unit/trialGuardrailsAndCron.test.ts`, `tests/unit/auto-enrollment.test.ts`) assume Full-Access Trial behavior by default. Defaulting the new boolean column and optional parameter to `true` preserves backward compatibility while letting administrators flip to Limited Free Tier in real time.
2. **Existing Structural Gaps Discovered During Audit**:
   - `features/curriculum/utils/tier-guardrails.ts` already supports a non-expired, non-active-trial Limited Free Tier branch inside `canAccessLesson`, `canAccessSubject`, and `getTierEntitlements`, EXCEPT `getTrialStatus` currently forces any non-overridden user with `createdAt` into either `isTrialActive: true` or `isExpired: true` (hard-lock). Passing `allowFreeTierAllAccess = false` cleanly resolves `getTrialStatus` to `{ isTrialActive: false, isExpired: false, daysRemaining: 0, hoursRemaining: 0, percentRemaining: 0, expiresAt: new Date(0) }` so previously expired accounts immediately regain access to Lessons `1..maxFreeLessons` across up to `maxTrialSubjects` without time-based lockouts (matching Spec Edge Case #1).
   - `features/curriculum/actions/lesson-material.actions.ts` (`getLessonMaterialAction`, lines 215–222) currently wraps `await ensureSubjectEnrolledAction(subjectSlug)` without checking its return value `{ success: false }`, allowing an unsubscribed user at subject cap (`3/3`) to load a 4th subject's Lesson 1 via direct link. It also omits `allowFreeTierAllAccess`. Fixing this return-value check closes a real direct-link bypass.
   - `features/curriculum/actions/curriculum.actions.ts` (`askTutorAction` line 555, `createTargetedPracticeAction` line 1120) and `features/curriculum/actions/quiz-session.actions.ts` (`createQuizSessionAction` line 118) currently omit `AdminConfig.maxFreeLessons`, `AdminConfig.trialDurationDays` (in `askTutorAction`/`createTargetedPracticeAction`), and `allowFreeTierAllAccess` — hardcoding `3` and `undefined` (`30`). Updating all three to read live `AdminConfig` guarantees consistent dynamic enforcement when an administrator changes `maxFreeLessons` or toggles `allowFreeTierAllAccess`.
   - `app/(dashboard)/curriculum/[slug]/page.tsx` currently passes `isSubscribed` to `<LessonList />` without checking `canAccessSubject` against the student's `TrialSubject` rows. Checking `canAccessSubject` server-side on `[slug]/page.tsx`, `[slug]/lesson/[lesson]/page.tsx`, and `[slug]/quiz/[lesson]/page.tsx` enforces the subject cap (`maxTrialSubjects`) on direct URL navigation as well as catalog navigation.
   - `app/api/cron/trial-reminders/route.ts` currently emails 7-day trial-expiration warnings regardless of tier mode; when `allowFreeTierAllAccess === false`, it must skip dispatching trial-expiration emails because Limited Free Tier has no expiration lock.
   - `prisma/seed.ts` and `scripts/ensure-admin.ts` both use `adminConfig.upsert({ where: { id: "default_config" }, update: {}, create: ... })` (enforced by `tests/unit/docker-scripts-isolation.test.ts`); `allowFreeTierAllAccess: true` belongs strictly inside `create` so deploys never overwrite live production toggle state.

### Alternatives Considered
- **Separate `FreeTierPolicy` database table**: Rejected; `AdminConfig` is already the authoritative singleton (`default_config`) queried by `getPublicPlatformConfig()`, `/api/v1/admin/settings`, and all curriculum guards. Adding a single boolean column avoids extra joins and keeps `GET /api/v1/config` fast.
- **Replacing `trialDurationDays` with `0` to disable trials**: Rejected; overloading `trialDurationDays = 0` would destroy the administrator's configured trial duration (e.g., `14` or `30` days) when toggling back ON and complicate `cron/trial-reminders`. An explicit `allowFreeTierAllAccess` boolean preserves all numeric fields intact across ON/OFF switches.
- **Client-only UI gating**: Rejected; direct-link SSR pages and Server Actions must enforce entitlements identically to client badges/modals.

---

## 2. Consolidated 1 Primary CTA + 1 Actions Menu Primitive

### Decision
Build a reusable Shadcn-style `DropdownMenu` UI primitive (`shared/components/ui/dropdown-menu.tsx`) powered by `@base-ui/react/menu` (already installed in `package.json` as `@base-ui/react@^1.7.0`), and apply the **1 Primary Action + 1 Actions Menu** layout uniformly on desktop (`1280×800`) and mobile (`390×844`) across all four target toolbars:
1. **Lesson Reader Header** (`LessonReaderView.tsx`): Primary = `"Take Practice Quiz"`; Actions menu = `"Download PDF Handout"`, `"Download Markdown"`, `"AI Study Prompts"`. (Bottom `"Previous Lesson"` / `"Take Practice Quiz"` / `"Next Lesson"` remains separate.)
2. **Study Mode Quiz Secondary Bar** (`QuizRunner.tsx`): Alongside `TranslationControls`, Primary = `"Ask AI Tutor"`; Actions menu = `"AI Study Prompts"`. (Exam Mode continues hiding both AI controls.)
3. **Quiz/Exam Completion Footer** (`QuizRunner.tsx`): Primary = `"Back to Lessons"`; Actions menu = `"Retake Quiz (N Qs)"` / `"Retake Exam"`, plus `"Change Options"` (shown only for lesson Study Mode quizzes).
4. **Subject Page Header** (`LessonList.tsx`): Primary = `"Take Quarterly Exam"` / `"Take Semester Exam"`; Actions menu = `"Exam History"` (preserving best grade / attempt count badge), `"Upgrade Plan"` (hidden for subscribers and admins), `"Sync Progress"`, keeping the `{examModeQuestionCount} Items • {examModeTimeLimitMinutes} mins` metadata caption subtly aligned underneath.

### Rationale
1. **Zero Unapproved Dependencies**: `@base-ui/react/menu` (`Menu.Root`, `Menu.Trigger`, `Menu.Portal`, `Menu.Positioner`, `Menu.Popup`, `Menu.Item`, `Menu.LinkItem`, `Menu.Separator`) is already part of `@base-ui/react@^1.7.0` in `package.json` (just like `components/ui/popover.tsx` and `components/ui/alert-dialog.tsx`), avoiding any package addition (Global Rule 6) while providing WAI-ARIA `role="menu"` / `menuitem` semantics, arrow-key/Escape handling, and Floating UI collision avoidance (`collisionPadding={12}`, `align="end"`) so menus never clip past the `390px` viewport edge.
2. **Consistent Touch Targets & Mobile Ergonomics**: Setting `min-h-[44px] sm:min-h-9` on both primary triggers, `"Actions"` menu triggers, and menu items guarantees comfortable mobile tapping (`>= 44px`) without bloated desktop height.
3. **Existing Test Alignment**: `tests/unit/exam-history-and-header.test.tsx`, `tests/e2e/lesson-reader-and-mobile-audit.spec.ts`, and `tests/e2e/quarterly-exam-review.spec.ts` currently assert the old direct `"Exam History"`, `"Sync"`, `"Download Markdown"`, and `"AI Study Prompts"` buttons in the top bar; these specs will be updated in our TDD phase to open the `"Actions"` menu trigger and assert both menu items and execution.

### Alternatives Considered
- **Using `@base-ui/react/popover` (`shared/components/ui/popover.tsx`)**: Rejected as primary menu primitive because `Popover` lacks native `role="menu"`, `ArrowUp`/`ArrowDown` menuitem keyboard roving focus, and `Menu.LinkItem` semantics.
- **Installing `@radix-ui/react-dropdown-menu`**: Rejected because `@base-ui/react/menu` is already installed in `package.json` and avoids adding external dependencies.
- **Responsive split (buttons on desktop, menu only on mobile)**: Explicitly rejected by specification FR-007–FR-010, which mandate the consolidated 1 Primary + 1 Actions Menu pattern consistently across both desktop and mobile.

---

## 3. Symmetrical Mobile Modal Gutters & Viewport Scroll Containment

### Decision
Update the base `DialogContent` in `shared/components/ui/dialog.tsx` and `AlertDialogContent` in `components/ui/alert-dialog.tsx` to enforce symmetrical `16px` horizontal viewport gutters (`w-[calc(100vw-2rem)] sm:w-full max-w-[calc(100vw-2rem)] sm:max-w-lg max-sm:w-[calc(100vw-2rem)] max-sm:max-w-[calc(100vw-2rem)]`), bounded viewport height with internal scrolling (`max-h-[calc(100dvh-2rem)] overflow-y-auto`), rounded mobile corners (`rounded-2xl sm:rounded-3xl`), and responsive interior padding (`p-4 sm:p-6`), and normalize modal consumer overrides (`LessonList.tsx`, `LessonReaderView.tsx`, `AnnouncementModal.tsx`, `QuizQuestionForm.tsx`, `AdminEnrollStudentModal.tsx`, `AuthInterceptDialog.tsx`, `PaymentCelebrationDialog.tsx`, `OnboardingModal.tsx`, `ConfirmDialog.tsx`) so unprefixed `w-full` or `max-w-md` overrides cannot clobber the mobile gutter.

### Rationale
1. **Root Cause Found in `shared/components/ui/dialog.tsx`**: Currently `DialogContent` uses `w-full max-w-lg ... p-6 ... sm:rounded-lg`. Because `max-w-lg` (`512px`) exceeds a `390px` (or `360px`) mobile viewport, `w-full` resolves to `100vw` (`390px`), making modals sit flush against `x = 0` and `x = 390` with zero rounded corners on `<640px` and no default vertical height cap.
2. **Tailwind v4 `max-sm:` Safeguard**: Because `tailwind-merge` treats `max-sm:*` as a distinct variant group from unprefixed `w-full` / `max-w-md`, combining `max-sm:w-[calc(100vw-2rem)] max-sm:max-w-[calc(100vw-2rem)]` inside `DialogContent` guarantees `16px` left and `16px` right margins on every mobile screen (`< 640px`) even if a consumer passes `w-full` or `max-w-md`, while allowing `AiPromptsHelpModal.tsx` and `LessonEditorModal.tsx` to override `p-0` and `overflow-hidden flex flex-col` for their custom internal sticky-header scroll layouts.
3. **Header Close-Button Clearance**: Adding `pr-8` to `DialogHeader` inside `LessonList.tsx` and `LessonReaderView.tsx` prevents long lesson titles from overlapping the top-right `X` close button on narrow viewports.

### Alternatives Considered
- **Per-modal manual margin fixes only on `LessonList` and `LessonReaderView`**: Rejected because FR-012 requires all system modals (Upgrade/Checkout, AI Prompts, Admin modals, Onboarding, Auth Intercept) to inherit symmetrical mobile margins and scroll containment automatically.

---

## 4. Mobile Centering of Quiz/Exam Loading & Completion Views + Score Fraction Alignment

### Decision
Update `features/curriculum/components/QuizRunner.tsx`:
1. **Loading State (`loading === true`)**: Wrap the loading card in a viewport-centered flex container (`min-h-[calc(100dvh-8rem)] sm:min-h-[calc(100dvh-10rem)] w-full flex items-center justify-center py-4`) with zero redundant horizontal wrapper padding (`px-0`, relying cleanly on `DashboardShell` `<main className="... p-4 sm:p-6 lg:p-8">`'s symmetrical `16px` mobile padding) and a `w-full max-w-lg` card (`p-6 sm:p-10`).
2. **Practice Quiz Completion (`isSubmitted && sessionScope !== "term" && mode !== "exam"`)**: Wrap the `"Practice Completed!"` card in the same viewport-centered flex container (`min-h-[calc(100dvh-8rem)] sm:min-h-[calc(100dvh-10rem)] w-full flex items-center justify-center py-4`) with a `w-full max-w-xl` card so it centers both horizontally (`left/right delta <= 1px`) and vertically in the mobile content viewport.
3. **Completed Term Exam (`isSubmitted && (sessionScope === "term" || mode === "exam")`)**: Keep a top-anchored horizontally centered wrapper (`mx-auto w-full max-w-3xl py-2 sm:py-8 space-y-6`) so `"Exam Completed!"` sits horizontally centered cleanly above `<ExamReview>` with minimal top whitespace.
4. **Optically Centered Baseline-Aligned Score Fraction**: Replace the inline `<span>` pair (`<span className="text-5xl ...">{finalScore}</span><span className="text-base ...">/ {questions.length}</span>`) with a flex baseline container (`<div className="flex justify-center py-2"><div data-testid="score-fraction" className="inline-flex items-baseline justify-center gap-1.5 tabular-nums"><span className="text-5xl font-black tracking-tight leading-none text-foreground">{finalScore}</span><span className="text-lg font-semibold leading-none text-muted-foreground">/</span><span className="text-lg font-semibold leading-none text-muted-foreground">{questions.length}</span></div></div>`), ensuring single- and double-digit scores (`0 / 10`, `8 / 10`, `30 / 30`) share a crisp baseline and center symmetrically within the card.

### Rationale
1. **Parent Layout Geometry Verified**: `DashboardShell.tsx` renders sticky `<DashboardHeader />` (`~57–65px` mobile) above `<main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">`, and both `app/(dashboard)/curriculum/[slug]/quiz/[lesson]/page.tsx` and `app/(dashboard)/curriculum/[slug]/exam/page.tsx` wrap `<QuizRunner>` in `<div className="container mx-auto max-w-7xl px-0 sm:px-6">`. Previously, `QuizRunner`'s loading state added `px-4 py-16` inside `<main p-4>`, doubling mobile horizontal padding to `32px` and pinning the card to the top (`py-16`), while the completion state lacked vertical centering for Practice Quizzes.
2. **Mathematical & Optical Score Balance**: Using `inline-flex items-baseline justify-center gap-1.5 tabular-nums` with explicit `leading-none` keeps the numeral, slash, and denominator baseline-aligned and mathematically centered inside the card (`<= 1px` center offset) for both 1-digit and 2-digit scores.

### Alternatives Considered
- **Using `fixed inset-0` overlay for loading/completion cards**: Rejected because `fixed inset-0` would cover `DashboardHeader` and `DashboardSidebar` navigation, breaking access to the header menu and back navigation.
- **Adding asymmetric left padding to offset numeral width**: Rejected because asymmetric padding shifts the geometric bounding box center off-center on narrow screens and creates measurable `> 2px` bounding-box asymmetry for `30 / 30` vs `8 / 10`.
