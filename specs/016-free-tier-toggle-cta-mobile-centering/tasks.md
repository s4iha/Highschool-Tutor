---
description: "Actionable, dependency-ordered task list for Free Tier All-Access Toggle, Single-CTA Action Consolidation & Mobile Viewport Polish"
---

# Tasks: Free Tier All-Access Toggle, Single-CTA Action Consolidation & Mobile Viewport Polish

**Input**: Design documents from `/specs/016-free-tier-toggle-cta-mobile-centering/`  
**Prerequisites**: `plan.md` (required), `spec.md` (required), `research.md`, `data-model.md`, `contracts/free-tier-config-and-entitlements.md`, `contracts/consolidated-cta-and-mobile-ui.md`, `quickstart.md`

**Tests**: TDD-first is **MANDATORY** per `.specify/memory/constitution.md` (Principle V) and project `GEMINI.md` (§4). Within every phase/story, write failing unit/integration/E2E tests and observe them fail (RED) BEFORE implementing production code (GREEN).

**Organization**: Tasks are grouped by user story (`[US1]` through `[US4]`) so each story is an independently testable increment, preceded by Setup and Foundational phases and followed by Polish, Documentation Updates & 3-Tier Verification.

## Format: `[ID] [P?] [Story?] Description with file path`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks in the same phase)
- **[Story]**: User story mapping (`[US1]`, `[US2]`, `[US3]`, `[US4]`) — used on User Story phases only
- Every task includes exact file paths and verbatim schema/validation constraints from `data-model.md` and `contracts/`

---

## Phase 1: Setup & Tracked Prisma Schema Migration

**Purpose**: Extend `AdminConfig` with `allowFreeTierAllAccess` via a formal tracked Prisma SQL migration (`npx prisma migrate dev`), preserve idempotent seeding (`update: {}`), and propagate `allowFreeTierAllAccess` through `PublicConfig`, `/api/v1/config`, `/api/v1/admin/settings`, and Zod admin schemas.  
**Allocated Skills (`plan.md` Matrix)**: `migration` (`C:\Users\Dell\.agents\skills\migration\SKILL.md`), `senior-backend` (`C:\Users\Dell\.agents\skills\senior-backend\SKILL.md`), `security-and-hardening` (`C:\Users\Dell\.agents\skills\security-and-hardening\SKILL.md`), `test-driven-development` (`C:\Users\Dell\.agents\skills\test-driven-development\SKILL.md`)

> **TDD Gate (RED)**: Write and run config schema/sync tests first (`T001`); confirm they fail before editing schemas and API contracts (`T004`–`T005`).

- [X] T001 [P] Add TDD-RED assertions in `tests/unit/admin-schemas.test.ts` and `tests/integration/public-config-sync.integration.test.ts` verifying `AdminConfigUpdateSchema` accepts `allowFreeTierAllAccess: z.boolean().optional()` and rejects non-booleans, `QuizGlobalSettingsSchema` excludes/strips `allowFreeTierAllAccess`, `DEFAULT_PUBLIC_CONFIG` defaults `allowFreeTierAllAccess` to `true`, and `getPublicPlatformConfig()` + `GET /api/v1/config` propagate `allowFreeTierAllAccess: false` when stored in `AdminConfig`
- [X] T002 Add `allowFreeTierAllAccess Boolean @default(true)` (`BOOLEAN NOT NULL DEFAULT true`) to `model AdminConfig` (`@@map("admin_config")`) in `prisma/schema.prisma`, generate a tracked migration via `npx prisma migrate dev --name add_allow_free_tier_all_access` (producing `prisma/migrations/<timestamp>_add_allow_free_tier_all_access/migration.sql` — NEVER use `prisma db push`), and regenerate Prisma Client via `npx prisma generate`
- [X] T003 [P] Add `allowFreeTierAllAccess: true` strictly inside the `create` block (keeping `update: {}` empty so re-seeding never overwrites live admin toggle state, preserving `tests/unit/docker-scripts-isolation.test.ts`) in `prisma/seed.ts` and `scripts/ensure-admin.ts` (depends on `T002`)
- [X] T004 [P] Add `allowFreeTierAllAccess: boolean;` to `PublicConfig` and `allowFreeTierAllAccess: true` to `DEFAULT_PUBLIC_CONFIG` in `features/settings/types/config.types.ts`, and map `allowFreeTierAllAccess: config.allowFreeTierAllAccess ?? true` in `getPublicPlatformConfig()` in `features/settings/lib/public-config.server.ts` (depends on `T001`, `T002`)
- [X] T005 [P] Add `allowFreeTierAllAccess: z.boolean().optional()` to `AdminConfigUpdateSchema` (keeping `QuizGlobalSettingsSchema` strictly isolated without `allowFreeTierAllAccess`) in `features/admin/schemas/adminSchemas.ts`, add `allowFreeTierAllAccess?: boolean;` to `AdminSettingsData` in `features/admin/hooks/useAdminPortal.ts` (verifying `useUpdatePricingSettingsMutation` invalidates `["admin", "settings"]`, `["public", "config"]`, and `["landing", "stats"]`), and add `allowFreeTierAllAccess: true` to `DEFAULT_CONFIG` in `app/api/v1/admin/settings/route.ts` (depends on `T001`, `T002`; verify `T001` passes GREEN)

---

## Phase 2: Foundational (Entitlement Guardrail Engine & Shared `DropdownMenu` UI Primitive)

**Purpose**: Build the two blocking foundational capabilities needed across User Stories: (1) parameterized `allowFreeTierAllAccess` tier resolution in `tier-guardrails.ts` supporting `StudentTierMode`, and (2) the reusable `@base-ui/react/menu`-backed `DropdownMenu` UI component with mobile touch targets and viewport collision guards.  
**Allocated Skills (`plan.md` Matrix)**: `test-driven-development` (`C:\Users\Dell\.agents\skills\test-driven-development\SKILL.md`), `senior-backend` (`C:\Users\Dell\.agents\skills\senior-backend\SKILL.md`), `frontend-ui-engineering` (`C:\Users\Dell\.agents\skills\frontend-ui-engineering\SKILL.md`), `color-theory` (`C:\Users\Dell\.agents\skills\color-theory\SKILL.md`), `dark-mode-generation` (`C:\Users\Dell\.agents\skills\dark-mode-generation\SKILL.md`)

> **TDD Gate (RED)**: Author and verify RED tests in `T006` and `T007` before implementing `T008` and `T009`.

- [X] T006 [P] Extend `tests/unit/tier-guardrails.test.ts` with TDD-RED coverage of the complete `StudentTierMode` (`"subscribed" | "full_trial" | "trial_expired" | "limited_free"`) truth table: proving `getTrialStatus(..., allowFreeTierAllAccess = false)` returns `{ isTrialActive: false, isExpired: false, daysRemaining: 0, hoursRemaining: 0, percentRemaining: 0, expiresAt: new Date(0) }` even for accounts older than 30 days or `EXPIRED` overrides, `getTierEntitlements(..., { allowFreeTierAllAccess: false })` resolves `mode: "limited_free"` with `isHardLocked: false`, `maxTrialSubjects`, `maxLessonsPerSubject`, `canAccessExamMode: false`, and `canAccessTranslation: false`, toggling back to `true` restores `"full_trial"` or `"trial_expired"` (`isHardLocked: true`), and `isSubscribed: true` / `isAdmin: true` always resolves `"subscribed"`
- [X] T007 [P] Create TDD-RED unit tests in `tests/unit/dropdown-menu.test.tsx` asserting `DropdownMenu`, `DropdownMenuTrigger`, `DropdownMenuContent`, `DropdownMenuItem`, `DropdownMenuLinkItem`, `DropdownMenuSeparator`, and `DropdownMenuLabel` in `shared/components/ui/dropdown-menu.tsx` render accessible `role="menu"` / `role="menuitem"` semantics over `@base-ui/react/menu`, trigger callbacks and close on click, support keyboard navigation (`ArrowDown`, `Enter`, `Escape`), default to `align="end"`, `side="bottom"`, `sideOffset={6}`, and `collisionPadding={12}`, and enforce `min-h-[44px] sm:min-h-9` mobile touch targets
- [X] T008 Update `features/curriculum/utils/tier-guardrails.ts` (depends on `T006`): export `type StudentTierMode = "subscribed" | "full_trial" | "trial_expired" | "limited_free"`, add `mode: StudentTierMode` and `allowFreeTierAllAccess: boolean` to `TierEntitlements`, add `allowFreeTierAllAccess: boolean = true` to `getTrialStatus` (returning non-expired `{ isTrialActive: false, daysRemaining: 0, hoursRemaining: 0, percentRemaining: 0, expiresAt: new Date(0), isExpired: false }` when `allowFreeTierAllAccess === false`), and update `getTierEntitlements(isSubscribed = false, limits?: { isAdmin?: boolean; allowFreeTierAllAccess?: boolean; maxTrialSubjects?: number; maxLessonsPerSubject?: number; enableAiTutorTrial?: boolean; userCreatedAt?: string | Date | null; trialDurationDays?: number; subscriptionOverride?: SubscriptionTrialOverride | null; })` so `isSubscribed || limits?.isAdmin` resolves `mode: "subscribed"`, active trial resolves `"full_trial"`, expired trial when `allowFreeTierAllAccess === true` resolves `"trial_expired"` (`isHardLocked: true`), and `allowFreeTierAllAccess === false` resolves `"limited_free"` (`isHardLocked: false`) (verify `T006` passes GREEN)
- [X] T009 [P] Create `shared/components/ui/dropdown-menu.tsx` strictly on `@base-ui/react/menu` (`Menu.Root`, `Menu.Trigger`, `Menu.Portal`, `Menu.Positioner`, `Menu.Popup`, `Menu.Item`, `Menu.LinkItem`, `Menu.Separator`, `Menu.GroupLabel` — zero new package dependencies and zero `Sparkles` icons) exporting `DropdownMenu`, `DropdownMenuTrigger`, `DropdownMenuContent` (`align = "end"`, `side = "bottom"`, `sideOffset = 6`, `collisionPadding = 12`, `z-50 min-w-[13rem] max-w-[calc(100vw-1.5rem)] rounded-2xl border border-border/80 bg-popover p-1.5 text-popover-foreground shadow-xl`), `DropdownMenuItem` (`min-h-[44px] sm:min-h-9`, `closeOnClick = true`, accessible focus/hover tokens in light and dark modes), `DropdownMenuLinkItem` (`min-h-[44px] sm:min-h-9`, `closeOnClick = true`), `DropdownMenuSeparator`, and `DropdownMenuLabel` (depends on `T007`; verify `T007` passes GREEN)

**Checkpoint**: Migration, public/admin config contracts, `tier-guardrails.ts`, and `DropdownMenu` primitive are complete — User Stories `US1`–`US4` can now proceed cleanly.

---

## Phase 3: User Story 1 — Admin-Configurable Free Tier All-Access Mode & Dynamic Entitlements (Priority: P1) 🎯 MVP

**Goal**: Enable administrators to toggle **Free Tier All-Access Mode** ON (time-limited Full-Access Trial with post-expiry hard-lock) or OFF (persistent Limited Free Tier with no trial-expiration hard-lock on free Lessons `1..maxFreeLessons` across up to `maxTrialSubjects` enrolled subjects, while Official Exam Mode and dialects beyond English & Taglish require an active pass), enforcing the live setting across all Server Actions, SSR curriculum pages, reminder cron, Admin Settings, Student Dashboard, Subject Catalog, Subject Page, Lesson Reader, Quiz Runner, and Public Landing surfaces.  
**Allocated Skills (`plan.md` Matrix)**: `test-driven-development` (`C:\Users\Dell\.agents\skills\test-driven-development\SKILL.md`), `senior-backend` (`C:\Users\Dell\.agents\skills\senior-backend\SKILL.md`), `security-and-hardening` (`C:\Users\Dell\.agents\skills\security-and-hardening\SKILL.md`), `frontend-ui-engineering` (`C:\Users\Dell\.agents\skills\frontend-ui-engineering\SKILL.md`), `design-taste-frontend` (`C:\Users\Dell\.agents\skills\design-taste-frontend\SKILL.md`), `color-theory` (`C:\Users\Dell\.agents\skills\color-theory\SKILL.md`), `dark-mode-generation` (`C:\Users\Dell\.agents\skills\dark-mode-generation\SKILL.md`)

**Independent Test**: Toggle **Free Tier All-Access Mode** OFF in `/admin/settings` and verify as an unsubscribed student (including >30-day accounts) that Lessons 1–3 in up to 3 subjects load/download/quiz cleanly without `"TRIAL_EXPIRED"`, Lesson 4+ / 4th un-enrolled subject / Official Exam Mode / regional dialects trigger UpgradeModal or `?upgrade=true` redirects, and Dashboard/Catalog/Landing reflect Limited Free Tier; toggle back ON and verify active trials regain full access while expired accounts restore trial-expired hard-lock, and paid subscribers retain full access under both modes.

### Tests for User Story 1 (TDD-First — Write & Verify RED Before Implementation) ⚠️

- [X] T010 [P] [US1] Extend `tests/unit/auto-enrollment.test.ts` with TDD-RED tests asserting under `allowFreeTierAllAccess: false` that >30-day unsubscribed accounts (and `EXPIRED` overrides) enroll up to `maxTrialSubjects` (default `3`), retain access to previously enrolled subject slugs (even >3 from earlier trial), reject enrolling an additional un-enrolled subject with the mode-accurate `maximum free subjects (${maxTrialSubjects})` message, and keep subscribers/admins unrestricted
- [X] T011 [P] [US1] Create TDD-RED unit test suite in `tests/unit/free-tier-toggle-ui.test.tsx` asserting `AdminSettingsPage` renders the `role="switch"` `"Free Tier All-Access Mode"` toggle with ON/OFF explanatory copy, `TrialCountdownWidget` renders `"Limited Free Tier — Active"` (`Free Plan` badge, never `"Trial Expired"`) when `allowFreeTierAllAccess: false`, `SubjectCatalog` renders free subject usage banner & `"Pass Required"` lock indicators, and Landing utilities/components (`buildCatalogStatsFromConfig`, `buildTrialAndPricingPolicy`, `HeroSection`, `StatsBar`, `TrialNoticeSection`, `CtaBanner`) dynamically reflect `allowFreeTierAllAccess: true` vs `false` while preserving `CATALOG_BASELINE_STATS` static defaults (`"30 Days"`, `"₱0 upfront • ₱299/mo after trial"`)
- [X] T012 [P] [US1] Create TDD-RED integration test suite in `tests/integration/free-tier-toggle-entitlements.integration.test.ts` (and verify `tests/integration/quiz-config-settings.integration.test.ts` strips `allowFreeTierAllAccess` for `ADMIN`) covering: `PATCH /api/v1/admin/settings` (`SUPER_ADMIN` toggle persistence + `safeRevalidateLandingPaths` vs `403` for `ADMIN`/`STUDENT`), `getLessonMaterialAction` enforcing `ensureSubjectEnrolledAction` failure (`SUBJECT_LIMIT_REACHED`) + dynamic `maxFreeLessons` under `allowFreeTierAllAccess: false`, `createQuizSessionAction` (`maxFreeLessons`) & `createTermExamSessionAction` (`EXAM_MODE_LOCKED`), `askTutorAction` (allowing >30-day students without `TRIAL_EXPIRED` when OFF), `batchTranslateAction` (`DIALECT_PREMIUM_REQUIRED` for Cebuano/Ilocano when OFF, English/Taglish permitted), and `POST /api/cron/trial-reminders` returning `{ success: true, skippedAll: true }` with `0` emails when `allowFreeTierAllAccess === false`
- [X] T013 [P] [US1] Create Playwright E2E spec `tests/e2e/free-tier-toggle-and-mobile-ui.spec.ts` (US1 section) testing live `SUPER_ADMIN` toggling of **Free Tier All-Access Mode** OFF → verifying `/` landing copy, `/dashboard` `"Limited Free Tier — Active"`, `/curriculum` cap banner, >30-day student Lessons 1–3 reading/downloads/Practice Quiz + English/Taglish switching, UpgradeModal & `?upgrade=true` direct-link redirects on Lesson 4+, 4th subject, Exam Mode, and regional dialects → toggling ON restoration → and paid subscriber invariance across both states

### Implementation for User Story 1

- [X] T014 [US1] Update `ensureSubjectEnrolledAction`, `askTutorAction`, `batchTranslateAction`, and `createTargetedPracticeAction` in `features/curriculum/actions/curriculum.actions.ts` to read live `AdminConfig` (`allowFreeTierAllAccess`, `trialDurationDays`, `maxTrialSubjects`, `maxFreeLessons`), pass `allowFreeTierAllAccess` into `getTrialStatus`, replace hardcoded `3` / `undefined` in `askTutorAction` and `createTargetedPracticeAction`, enforce `ensureSubjectEnrolledAction` inside `createTargetedPracticeAction`, and emit mode-accurate error strings (`trial expired` vs `maximum free subjects (${maxTrialSubjects})`, `DIALECT_PREMIUM_REQUIRED`, never returning `TRIAL_EXPIRED` in `askTutorAction` when `allowFreeTierAllAccess === false`) (depends on `T008`, `T010`, `T012`)
- [X] T015 [P] [US1] Update `getLessonMaterialAction` in `features/curriculum/actions/lesson-material.actions.ts` to select `allowFreeTierAllAccess`, `maxFreeLessons`, and `trialDurationDays` from `AdminConfig`, pass `allowFreeTierAllAccess` to `getTrialStatus`, and **check the return value** of `const enrollCheck = await ensureSubjectEnrolledAction(subjectSlug)` for non-subscribed non-admins—returning `{ success: false, error: enrollCheck.error || "SUBJECT_LIMIT_REACHED" }` when `!enrollCheck.success` before querying `prisma.lessonMaterial` or calling Gemini (closing direct-link subject-cap bypass; depends on `T008`, `T012`)
- [X] T016 [P] [US1] Update `createQuizSessionAction` and `createTermExamSessionAction` in `features/curriculum/actions/quiz-session.actions.ts` to read `allowFreeTierAllAccess`, `maxFreeLessons`, and `trialDurationDays` from `AdminConfig`, pass `allowFreeTierAllAccess` into `getTrialStatus`, replace hardcoded `3` in `canAccessLesson` with live `maxFreeLessons`, and abort `createTermExamSessionAction` cleanly if `ensureSubjectEnrolledAction` returns `{ success: false }` (depends on `T008`, `T012`)
- [X] T017 [P] [US1] Update `app/api/cron/trial-reminders/route.ts` to select `allowFreeTierAllAccess` alongside `trialDurationDays` from `prisma.adminConfig.findFirst` and return `NextResponse.json({ success: true, skippedAll: true, sentCount: 0, skippedCount: 0 })` immediately when `(config?.allowFreeTierAllAccess ?? true) === false` so zero trial-expiration emails are dispatched under Limited Free Tier (depends on `T002`, `T012`)
- [X] T018 [P] [US1] Add the accessible **Free Tier All-Access Mode** toggle switch (`role="switch"`, `aria-checked`, label `"Free Tier All-Access Mode"`) inside the **Free Tier Guardrails & Limits** card with dynamic ON/OFF help copy in `features/admin/components/settings/AdminSettingsPage.tsx` and keep the legacy settings panel in sync in `features/admin/components/AdminDashboard.tsx` (depends on `T005`, `T011`)
- [X] T019 [P] [US1] Update `features/dashboard/components/TrialCountdownWidget.tsx` and `features/dashboard/components/StudentDashboardView.tsx` to read `config?.allowFreeTierAllAccess ?? true` and `config?.maxTrialSubjects` / `config?.maxFreeLessons`, pass `allowFreeTierAllAccess` into `getTrialStatus`, render `"Limited Free Tier — Active"` (`Free Plan` badge, `maxTrialSubjects`, `Lessons 1–${maxFreeLessons}`, English & Taglish AI guidance, `"Upgrade to Full Pass"`, never `"Trial Expired"`) when `false`, and show `${enrolledCount} / ${maxTrialSubjects} Free Subjects` in the dashboard subject metric card when unsubscribed under Limited Free Tier (depends on `T004`, `T008`, `T011`)
- [X] T020 [P] [US1] Update `features/curriculum/components/SubjectCatalog.tsx` (accepting optional `initialEnrolledSlugs?: string[]` and `isSubscribed?: boolean`, rendering live Limited Free Tier vs Trial vs Expired status banner, `"Enrolled Free"` / `"Pass Required"` subject cards, and `UpgradeModal` interception when clicking an un-enrolled subject beyond `maxTrialSubjects`), `features/curriculum/components/QuizRunner.tsx` (`isPremiumUser` passing `publicConfig?.allowFreeTierAllAccess ?? true` to `getTrialStatus`), and `features/curriculum/components/AITutorDrawer.tsx` (`allowFreeTierAllAccess`-aware upgrade messaging) (depends on `T004`, `T008`, `T011`)
- [X] T021 [P] [US1] Update `features/curriculum/components/LessonList.tsx` (accepting optional `isSubjectLocked?: boolean`, `enrolledSubjectsCount?: number`, `maxTrialSubjects?: number`, passing `config?.allowFreeTierAllAccess ?? true` to `getTrialStatus`, displaying `"Full Access Pass"` / `"{N}d Trial Left"` / `"Limited Free Tier"` / `"Trial Expired"` header badge, dynamic `"Lessons 1–${maxFreeLessons} Free • Upgrade for Lessons ${maxFreeLessons + 1}+ & Official Exams"` subtitle, locked-subject banner + `UpgradeModal` trigger, and `?subjectLimit=true` query param handling) and `features/curriculum/components/LessonReaderView.tsx` (passing `config?.allowFreeTierAllAccess ?? true` into `getTrialStatus` for `isNextAccessible` unlock checks) (depends on `T004`, `T008`)
- [X] T022 [US1] Enforce server-side `allowFreeTierAllAccess` + `canAccessSubject` + `canAccessLesson` + `canAccessExamMode` across all curriculum App Router SSR pages (depends on `T008`, `T020`, `T021`): update `app/(dashboard)/curriculum/page.tsx` to resolve user `trialSubject` slugs and active subscription and pass `initialEnrolledSlugs` + `isSubscribed` to `<SubjectCatalog />`; update `app/(dashboard)/curriculum/[slug]/page.tsx` to compute `canAccessSubject` and pass `isSubjectLocked`, `enrolledSubjectsCount`, and `maxTrialSubjects` to `<LessonList />`; update `app/(dashboard)/curriculum/[slug]/lesson/[lesson]/page.tsx` and `app/(dashboard)/curriculum/[slug]/quiz/[lesson]/page.tsx` to pass `allowFreeTierAllAccess` into `getTrialStatus` and enforce BOTH `canAccessSubject` (`redirect(/curriculum/${slug}?upgrade=true&subjectLimit=true)`) and `canAccessLesson` (`redirect(/curriculum/${slug}?upgrade=true&lesson=${lessonNumber})`); update `app/(dashboard)/curriculum/[slug]/exam/page.tsx` and `app/(dashboard)/curriculum/[slug]/exam/history/page.tsx` to pass `allowFreeTierAllAccess` into `getTrialStatus` -> `canAccessExamMode`
- [X] T023 [P] [US1] Update Public Landing & Info modules — `features/landing/types/landing.types.ts`, `features/landing/schemas/landing-stats.schema.ts`, `features/landing/constants/catalog-stats.ts` (preserving `CATALOG_BASELINE_STATS` static baseline defaults `"30 Days"` and `"₱0 upfront • ₱299/mo after trial"` while switching `buildCatalogStatsFromConfig` & `buildTrialAndPricingPolicy` to Limited Free Tier values when `allowFreeTierAllAccess === false`), `features/landing/components/HeroSection.tsx`, `features/landing/components/StatsBar.tsx`, `features/landing/components/AcademicWorkflowDemo.tsx`, `features/landing/components/TrialNoticeSection.tsx`, `features/landing/components/CtaBanner.tsx`, `features/landing/components/PopularSubjectsSection.tsx`, `features/landing/components/TermsOfService.tsx`, `features/curriculum/components/SubjectScopeView.tsx` (`initialAllowFreeTierAllAccess?: boolean`), and `app/subjects/[slug]/page.tsx` — ensuring zero `Sparkles` icons and high-contrast light/dark styling (depends on `T004`, `T011`; verify `T010`–`T013` US1 checks pass GREEN)

**Checkpoint**: User Story 1 (MVP — Admin toggle, persistent Limited Free Tier, direct-link guards, and dynamic Student/Landing UI) is complete and independently testable.

---

## Phase 4: User Story 2 — Consolidated 1 Primary Action + 1 Actions Menu Across All 4 Toolbars (Priority: P1)

**Goal**: Consolidate every multi-CTA toolbar on Lesson Reader Header, Study Mode Quiz Bar, Quiz/Exam Completion Footer, and Subject Page Header into **1 Primary Action button + 1 `"Actions"` `DropdownMenu`** consistently on both desktop (`1280×800`) and mobile (`390×844`) viewports with `>= 44px` mobile targets and collision-safe positioning.  
**Allocated Skills (`plan.md` Matrix)**: `test-driven-development` (`C:\Users\Dell\.agents\skills\test-driven-development\SKILL.md`), `frontend-ui-engineering` (`C:\Users\Dell\.agents\skills\frontend-ui-engineering\SKILL.md`), `design-taste-frontend` (`C:\Users\Dell\.agents\skills\design-taste-frontend\SKILL.md`), `color-theory` (`C:\Users\Dell\.agents\skills\color-theory\SKILL.md`), `dark-mode-generation` (`C:\Users\Dell\.agents\skills\dark-mode-generation\SKILL.md`)

**Independent Test**: Open Subject Page, Lesson Reader, active Study Mode Quiz, and completed Quiz/Exam cards on desktop (`1280×800`) and mobile (`390×844`); verify each consolidated toolbar renders exactly 1 Primary button and 1 `"Actions"` menu trigger, every menu opens completely inside the viewport with `>= 44px` mobile menuitem touch targets, conditional items hide appropriately (`Upgrade Plan` for subscribers/admins, `Change Options` for Term Exams, AI controls in Exam Mode), and every menu action executes cleanly.

### Tests for User Story 2 (TDD-First — Write & Verify RED Before Implementation) ⚠️

- [X] T024 [P] [US2] Create TDD-RED unit test suite in `tests/unit/consolidated-toolbars.test.tsx` and update `tests/unit/exam-history-and-header.test.tsx` asserting all 4 toolbars render **1 Primary Action + 1 `"Actions"` menu trigger**: (1) `LessonReaderView` `[data-lesson-toolbar]` (`"Take Practice Quiz"` + `"Actions"` -> `"Download PDF Handout"`, `"Download Markdown"`, `"AI Study Prompts"`), (2) `QuizRunner` Study Mode bar (`"Ask AI Tutor"` + `"Actions"` -> `"AI Study Prompts"`, with Exam Mode hiding both), (3) `QuizRunner` completion `<CardFooter>` (`"Back to Lessons"` + `"Actions"` -> `"Retake Quiz (N Qs)"` / `"Retake Exam"` + `"Change Options"` omitted on Term Exam), and (4) `LessonList` header (`"Take Quarterly Exam"` / `"Take Semester Exam"` + `"Actions"` -> `"Exam History"` with attempt/grade badge, `"Upgrade Plan"` omitted when `effectiveIsSubscribed`, `"Sync Progress"` + metadata caption underneath)
- [X] T025 [P] [US2] Update existing Playwright specs (`tests/e2e/lesson-reader-and-mobile-audit.spec.ts`, `tests/e2e/quarterly-exam-review.spec.ts`) for `"Actions"` menu interactions and add US2 desktop (`1280×800`) + mobile (`390×844`) toolbar consolidation assertions to `tests/e2e/free-tier-toggle-and-mobile-ui.spec.ts` checking `1` primary + `1` `"Actions"` trigger per toolbar, popup containment inside `390px` viewport, `boundingBox().height >= 44` on mobile triggers/items, zero horizontal overflow, and secondary action execution

### Implementation for User Story 2

- [X] T026 [P] [US2] Refactor `LessonReaderView.tsx` `[data-lesson-toolbar]` in `features/curriculum/components/LessonReaderView.tsx` (sequential after `T021`; depends on `T009`, `T024`) to render **1 Primary button** (`"Take Practice Quiz"`, `min-h-[44px] sm:min-h-9`) + **1 `"Actions"` `DropdownMenu`** (`variant="outline"`, `min-h-[44px] sm:min-h-9`, `aria-label="Lesson actions"`, containing `"Download PDF Handout"` disabled when `isLoading || !material`, `"Download Markdown"` disabled when `isLoading || !material`, and `"AI Study Prompts"`), preserving the separate bottom `"Previous Lesson"` / `"Take Practice Quiz"` / `"Next Lesson"` navigation bar
- [X] T027 [P] [US2] Refactor `QuizRunner.tsx` in `features/curriculum/components/QuizRunner.tsx` (sequential after `T020`; depends on `T009`, `T024`) to consolidate: (1) Study Mode Row 2 secondary toolbar alongside `TranslationControls` into `"Ask AI Tutor"` (`min-h-11 sm:min-h-8`) + compact `"Actions"` `DropdownMenu` (`min-h-11 sm:min-h-8`, `aria-label="Study actions"`, containing `"AI Study Prompts"`, keeping both hidden when `mode === "exam"`), and (2) completion `<CardFooter>` into `"Back to Lessons"` (`bg-primary text-primary-foreground`, `min-h-[44px] sm:min-h-9`) + `"Actions"` `DropdownMenu` (`variant="outline"`, `min-h-[44px] sm:min-h-9`, `aria-label="Completion actions"`, containing `"Retake Quiz (${questions.length} Qs)"` or `"Retake Exam"`, plus `"Change Options"` rendered ONLY when `sessionScope !== "term" && lessonNumber`)
- [X] T028 [US2] Refactor `LessonList.tsx` header action stack in `features/curriculum/components/LessonList.tsx` (sequential after `T021`; depends on `T009`, `T024`) to render **1 Primary button** (`"Take Quarterly Exam"` / `"Take Semester Exam"`, `min-h-[44px] sm:min-h-9`) + **1 `"Actions"` `DropdownMenu`** (`variant="outline"`, `min-h-[44px] sm:min-h-9`, `aria-label="Subject actions"`, containing `"Exam History"` `DropdownMenuLinkItem` to `/curriculum/${subject.slug}/exam/history` preserving best grade / attempt count badge, `"Upgrade Plan"` rendered ONLY when `!effectiveIsSubscribed`, and `"Sync Progress"` calling `handleRefresh` disabled while refreshing/loading), keeping `{examModeQuestionCount} Items • {timeLimit}` subtly aligned underneath (verify `T024`–`T025` pass GREEN)

**Checkpoint**: User Stories 1 and 2 are complete and independently testable across desktop and mobile viewports.

---

## Phase 5: User Story 3 — Symmetrical Mobile Modal Gutters & Viewport Scroll Containment (Priority: P1)

**Goal**: Ensure every modal dialog—especially `"Take Quiz"` / `"Take Practice Quiz"` Study Mode setup modals on `LessonList` and `LessonReaderView`, plus all system dialogs—maintains symmetrical `>= 16px` left/right mobile viewport margins, bounded viewport height (`max-h-[calc(100dvh-2rem)] overflow-y-auto`), visible rounded corners on all 4 sides, responsive padding (`p-4 sm:p-6`), and close-icon clearance (`pr-8`).  
**Allocated Skills (`plan.md` Matrix)**: `test-driven-development` (`C:\Users\Dell\.agents\skills\test-driven-development\SKILL.md`), `frontend-ui-engineering` (`C:\Users\Dell\.agents\skills\frontend-ui-engineering\SKILL.md`), `color-theory` (`C:\Users\Dell\.agents\skills\color-theory\SKILL.md`), `dark-mode-generation` (`C:\Users\Dell\.agents\skills\dark-mode-generation\SKILL.md`)

**Independent Test**: Open `"Take Quiz"` on Subject Page, `"Take Practice Quiz"` on Lesson Reader, `"AI Study Prompts"`, and `"Upgrade Plan"` (`CheckoutModal`) at `390×844` and `360×640`; measure bounding boxes to confirm `leftMargin >= 16px`, `rightMargin >= 16px`, `|leftMargin - rightMargin| <= 2px`, `dialogRect.height <= viewportHeight - 32px`, zero horizontal overflow, and scrollable reachability of all controls.

### Tests for User Story 3 (TDD-First — Write & Verify RED Before Implementation) ⚠️

- [X] T029 [P] [US3] Create TDD-RED unit tests in `tests/unit/mobile-modal-gutters.test.tsx` verifying `DialogContent` (`shared/components/ui/dialog.tsx`) and `AlertDialogContent` (`components/ui/alert-dialog.tsx`) include `max-sm:w-[calc(100vw-2rem)]`, `max-sm:max-w-[calc(100vw-2rem)]`, `max-h-[calc(100dvh-2rem)]`, `overflow-y-auto`, and `p-4 sm:p-6`, and asserting Study Mode and system modal consumers avoid unprefixed `w-full` / `max-w-md` / `max-w-xl` overrides
- [X] T030 [P] [US3] Extend `tests/e2e/free-tier-toggle-and-mobile-ui.spec.ts` (US3 bounding-box modal audit) at `390×844` and `360×640` mobile viewports across `"Take Quiz"` (`LessonList`), `"Take Practice Quiz"` (`LessonReaderView`), `"AI Study Prompts"`, and `"Upgrade Plan"` (`CheckoutModal`), verifying `leftMargin >= 16`, `rightMargin >= 16`, `|leftMargin - rightMargin| <= 2`, `dialogRect.height <= viewportHeight - 32`, visible rounded corners, scrollable reachability of `"Start Study Mode"`, and zero horizontal page overflow

### Implementation for User Story 3

- [X] T031 [P] [US3] Harden `DialogContent` in `shared/components/ui/dialog.tsx` (`w-[calc(100vw-2rem)] sm:w-full max-w-[calc(100vw-2rem)] sm:max-w-lg max-sm:w-[calc(100vw-2rem)] max-sm:max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto p-4 sm:p-6 rounded-2xl sm:rounded-3xl`) and harden `AlertDialogContent` in `components/ui/alert-dialog.tsx` (`w-[calc(100vw-2rem)] max-sm:w-[calc(100vw-2rem)] max-sm:max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto p-4 sm:p-6`) (depends on `T029`)
- [X] T032 [US3] Normalize Study Mode `"Take Quiz"` and `"Take Practice Quiz"` dialogs in `features/curriculum/components/LessonList.tsx` (`<DialogContent className="sm:max-w-lg rounded-3xl p-4 sm:p-6">`, `<DialogHeader className="space-y-2 pr-8">`, `min-h-[44px]` question-count buttons & `"Start Study Mode"` button) and `features/curriculum/components/LessonReaderView.tsx` (`<DialogContent className="sm:max-w-lg rounded-3xl p-4 sm:p-6">`, `<DialogHeader className="space-y-2 pr-8">`) (sequential after `T026`, `T028`; depends on `T031`)
- [X] T033 [P] [US3] Normalize sibling modal consumers (removing unprefixed `w-full` and converting unprefixed `max-w-md`/`max-w-xl` to `sm:max-w-*` with `p-4 sm:p-6`) across `features/admin/components/announcements/AnnouncementModal.tsx`, `features/admin/components/quiz-config/QuizQuestionForm.tsx`, `features/admin/components/students/AdminEnrollStudentModal.tsx`, `features/auth/components/OnboardingModal.tsx`, `features/billing/components/AuthInterceptDialog.tsx`, `features/billing/components/PaymentCelebrationDialog.tsx`, and `shared/components/ConfirmDialog.tsx`, and verify `shared/components/ui/AiPromptsHelpModal.tsx` and `features/admin/components/lessons/LessonEditorModal.tsx` retain custom inner sticky-header scrolling (`p-0 overflow-hidden flex flex-col`) while inheriting `max-sm:w-[calc(100vw-2rem)]` gutters (depends on `T031`; verify `T029`–`T030` pass GREEN)

**Checkpoint**: User Stories 1, 2, and 3 are complete and independently testable across mobile and desktop viewports.

---

## Phase 6: User Story 4 — Centered Quiz/Exam Loading & Completion Score Views on Mobile (Priority: P1)

**Goal**: Center the Quiz/Exam loading card (`"Generating your quiz..."` / `"Preparing your exam..."`) and Practice Quiz completion score card (`"Practice Completed!"`) horizontally and vertically inside the visible mobile viewport, keep the Completed Term Exam score card (`"Exam Completed!"`) horizontally centered cleanly above `ExamReview`, and optically center `[data-testid="score-fraction"]` on a shared baseline.  
**Allocated Skills (`plan.md` Matrix)**: `test-driven-development` (`C:\Users\Dell\.agents\skills\test-driven-development\SKILL.md`), `frontend-ui-engineering` (`C:\Users\Dell\.agents\skills\frontend-ui-engineering\SKILL.md`), `design-taste-frontend` (`C:\Users\Dell\.agents\skills\design-taste-frontend\SKILL.md`), `color-theory` (`C:\Users\Dell\.agents\skills\color-theory\SKILL.md`), `dark-mode-generation` (`C:\Users\Dell\.agents\skills\dark-mode-generation\SKILL.md`)

**Independent Test**: Trigger Quiz Loading, Practice Quiz Completion, and Term Exam Completion on `390×844` mobile; verify bounding boxes of `[data-testid="quiz-loading-card"]` and Practice Quiz `[data-testid="quiz-completion-card"]` are horizontally (`|leftMargin - rightMargin| <= 2px`) and vertically centered inside the content viewport, Term Exam `[data-testid="quiz-completion-card"]` sits horizontally centered cleanly above `<ExamReview />`, and `[data-testid="score-fraction"]` sits centered within `<= 2px` of the card horizontal center on a clean baseline for both 1-digit and 2-digit scores.

### Tests for User Story 4 (TDD-First — Write & Verify RED Before Implementation) ⚠️

- [X] T034 [P] [US4] Create TDD-RED unit test suite in `tests/unit/quiz-runner-centering.test.tsx` asserting `QuizRunner` renders `data-testid="quiz-loading-container"` + `data-testid="quiz-loading-card"` (without double `px-4` wrapper padding), `data-testid="practice-completion-container"` (vertical + horizontal flex centering) for Practice Quizzes vs `data-testid="exam-completion-container"` (`mx-auto w-full max-w-3xl py-2 sm:py-8 space-y-6`) for Term Exams, `data-testid="quiz-completion-card"`, and `data-testid="score-fraction"` (`inline-flex items-baseline justify-center gap-1.5 tabular-nums` with `leading-none` numerator, `/`, and denominator for 1-digit and 2-digit scores)
- [X] T035 [P] [US4] Extend `tests/e2e/free-tier-toggle-and-mobile-ui.spec.ts` (US4 bounding-box centering audit at `390×844`) verifying `[data-testid="quiz-loading-card"]` and `"Practice Completed!"` `[data-testid="quiz-completion-card"]` center horizontally (`|leftMargin - rightMargin| <= 2px`) and vertically within the visible content viewport, `"Exam Completed!"` `[data-testid="quiz-completion-card"]` centers horizontally above `ExamReview` (`gap <= 32px`), and `[data-testid="score-fraction"]` horizontal center sits within `<= 2px` of `quiz-completion-card` center

### Implementation for User Story 4

- [X] T036 [US4] Update `features/curriculum/components/QuizRunner.tsx` (sequential after `T027`; depends on `T034`) to: (1) wrap the loading state card (`data-testid="quiz-loading-card"`, `w-full max-w-lg rounded-3xl border border-border bg-card shadow-lg text-center p-6 sm:p-10 space-y-6`) in `data-testid="quiz-loading-container"` (`min-h-[calc(100dvh-8rem)] sm:min-h-[calc(100dvh-10rem)] w-full flex items-center justify-center py-4`), (2) wrap Practice Quiz completion (`isSubmitted && sessionScope !== "term" && mode !== "exam"`) in `data-testid="practice-completion-container"` (`min-h-[calc(100dvh-8rem)] sm:min-h-[calc(100dvh-10rem)] w-full flex items-center justify-center py-4`) around `w-full max-w-xl` `data-testid="quiz-completion-card"`, (3) wrap Term Exam completion (`isSubmitted && (sessionScope === "term" || mode === "exam")`) in `data-testid="exam-completion-container"` (`mx-auto w-full max-w-3xl py-2 sm:py-8 space-y-6`) above `<ExamReview />`, and (4) wrap `finalScore / questions.length` in `<div className="flex justify-center py-2"><div data-testid="score-fraction" className="inline-flex items-baseline justify-center gap-1.5 tabular-nums">` with `leading-none` on numerator, `/`, and denominator (verify `T034`–`T035` pass GREEN)

**Checkpoint**: All 4 user stories (`US1`–`US4`) are implemented and independently verified.

---

## Phase 7: Polish, Documentation Synchronization, 5-Axis Review & 3-Tier QA Verification

**Purpose**: Synchronize `docs/` reference documentation, execute a strict 5-axis quality/security/contrast/no-Sparkles diff review, run all 3 testing tiers plus static/build checks, validate `quickstart.md`, and record completion in `TASK-046` & `docs/backlog.md`.  
**Allocated Skills (`plan.md` Matrix)**: `code-review-and-quality` (`C:\Users\Dell\.agents\skills\code-review-and-quality\SKILL.md`), `security-and-hardening` (`C:\Users\Dell\.agents\skills\security-and-hardening\SKILL.md`), `frontend-ui-engineering` (`C:\Users\Dell\.agents\skills\frontend-ui-engineering\SKILL.md`), `color-theory` (`C:\Users\Dell\.agents\skills\color-theory\SKILL.md`), `dark-mode-generation` (`C:\Users\Dell\.agents\skills\dark-mode-generation\SKILL.md`), `test-driven-development` (`C:\Users\Dell\.agents\skills\test-driven-development\SKILL.md`)

- [X] T037 [P] Synchronize project documentation: update `docs/api-reference/api-endpoints.md` (`allowFreeTierAllAccess` in `GET /api/v1/config`, `GET /api/v1/admin/settings`, `PATCH /api/v1/admin/settings`, `QuizGlobalSettingsSchema` exclusion, and `POST /api/cron/trial-reminders` early skip); update `docs/architecture/system-architecture.md` (`StudentTierMode` dual-mode entitlement pipeline, `@base-ui/react/menu` 4-toolbar consolidation pattern, and mobile modal gutter & viewport centering standards); update `docs/database-schema/prisma-schema-reference.md` (`AdminConfig.allowFreeTierAllAccess Boolean @default(true)` and migration `add_allow_free_tier_all_access`)
- [X] T038 Execute 5-axis diff review (`code-review-and-quality` & `security-and-hardening`) across all touched files verifying: (1) strict FDA boundaries & zero circular dependencies, (2) zero `useEffect` TanStack-Query-to-Zustand synchronization & zero raw client `fetch` bypassing TanStack Query, (3) zero `.env*` reads/writes, zero `prisma db push` usage, `ensureSubjectEnrolledAction` bypass resolved in `getLessonMaterialAction`, and `SUPER_ADMIN` isolation on `allowFreeTierAllAccess`, (4) WCAG AA light/dark contrast tokens (`color-theory`, `dark-mode-generation`) across new toggle/menu/banner states, and (5) zero `Sparkles` icons introduced anywhere (`tests/unit/no-sparkles-icon.test.ts`)
- [X] T039 Run full automated verification suite sequentially after final edits across `prisma/migrations/`, `tests/unit/`, `tests/integration/`, `tests/e2e/`, and `package.json` scripts (`npx prisma migrate status`, `npx tsc --noEmit`, `npm run lint`, `npm run test:unit`, `npm run test:integration`, `npm run build`, and `npm run test:e2e`) and fix any regressions
- [X] T040 Validate all scenarios A–E in `specs/016-free-tier-toggle-cta-mobile-centering/quickstart.md`, mark all verification checkboxes complete in `docs/tasks/TASK-046-free-tier-toggle-cta-mobile-centering.md`, and append a dated completion entry summarizing changes, modified/added files, and exact observed verification results to `docs/backlog.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup & Migration)**: No prerequisites — starts immediately (`T001` [P] & `T002` -> `T003`, `T004`, `T005` in parallel).
- **Phase 2 (Foundational)**: `T006` [P] & `T007` [P] (TDD-RED) start alongside or immediately after Phase 1 -> `T008` (`tier-guardrails.ts`) & `T009` (`dropdown-menu.tsx`) block User Stories `US1`–`US4` until complete.
- **Phase 3 (`US1` — P1 MVP)**: Depends on Phase 1 & `T008` (`tier-guardrails.ts`). Tests (`T010`–`T013`) run RED first -> Server Actions/Cron (`T014`–`T017`) & Admin/Dashboard/Catalog/Lesson UI (`T018`–`T021`) -> SSR Curriculum Routes (`T022`) & Landing/Scope (`T023`).
- **Phase 4 (`US2` — P1)**: Depends on `T009` (`DropdownMenu`) and runs `LessonReaderView.tsx` (`T026`), `QuizRunner.tsx` (`T027`), and `LessonList.tsx` (`T028`) sequentially after their `US1` edits (`T020`, `T021`) to avoid file conflicts.
- **Phase 5 (`US3` — P1)**: Depends on `T031` (`DialogContent` / `AlertDialogContent`), with `T032` (`LessonList.tsx` / `LessonReaderView.tsx` modals) running sequentially after `T026`/`T028`, and `T033` (sibling modals) running in parallel once `T031` completes.
- **Phase 6 (`US4` — P1)**: `T034` & `T035` run RED first -> `T036` (`QuizRunner.tsx` loading/completion centering + `score-fraction`) runs sequentially after `T027`.
- **Phase 7 (Polish & 3-Tier QA)**: Depends on `US1`–`US4` completion (`T037` [P] -> `T038` -> `T039` -> `T040`).

### Parallel Opportunities

- **Phase 1**: `T003` (`seed.ts`, `ensure-admin.ts`), `T004` (`config.types.ts`, `public-config.server.ts`), and `T005` (`adminSchemas.ts`, `useAdminPortal.ts`, `admin/settings/route.ts`) modify disjoint files and run in parallel after `T001` & `T002`.
- **Phase 2**: `T006` & `T007` (RED unit tests) run in parallel; `T008` & `T009` run in parallel once their respective RED tests fail.
- **Phase 3 (`US1`)**: All 4 RED test suites (`T010`, `T011`, `T012`, `T013`) run in parallel; `T014` (`curriculum.actions.ts`), `T015` (`lesson-material.actions.ts`), `T016` (`quiz-session.actions.ts`), `T017` (`cron/trial-reminders`), `T018` (`AdminSettingsPage` / `AdminDashboard`), `T019` (`TrialCountdownWidget` / `StudentDashboardView`), `T020` (`SubjectCatalog` / `QuizRunner` / `AITutorDrawer`), `T021` (`LessonList` / `LessonReaderView`), and `T023` (Landing + `SubjectScopeView`) touch disjoint files and execute concurrently before `T022` wires SSR page props.
- **Phase 4 (`US2`)**: `T024` & `T025` (tests) run in parallel; `T026` (`LessonReaderView.tsx`), `T027` (`QuizRunner.tsx`), and `T028` (`LessonList.tsx`) modify 3 distinct files and can execute in parallel once `T021`/`T020` finish.
- **Phase 5 (`US3`)**: `T029` & `T030` (tests) run in parallel; after `T031` (`dialog.tsx`, `alert-dialog.tsx`), `T032` & `T033` modify disjoint modal files in parallel.
- **Phase 6 (`US4`)**: `T034` & `T035` (tests) run in parallel before `T036`.

### Parallel Example: User Story 1 & User Story 2

```text
# US1 Parallel Test Wave (RED):
- T010: tests/unit/auto-enrollment.test.ts
- T011: tests/unit/free-tier-toggle-ui.test.tsx
- T012: tests/integration/free-tier-toggle-entitlements.integration.test.ts
- T013: tests/e2e/free-tier-toggle-and-mobile-ui.spec.ts

# US1 Parallel Backend & UI Wave (GREEN):
- T015: features/curriculum/actions/lesson-material.actions.ts
- T016: features/curriculum/actions/quiz-session.actions.ts
- T017: app/api/cron/trial-reminders/route.ts
- T018: features/admin/components/settings/AdminSettingsPage.tsx + AdminDashboard.tsx
- T019: features/dashboard/components/TrialCountdownWidget.tsx + StudentDashboardView.tsx
- T023: features/landing/** + SubjectScopeView.tsx

# US2 Parallel Toolbar Wave (GREEN):
- T026: features/curriculum/components/LessonReaderView.tsx
- T027: features/curriculum/components/QuizRunner.tsx
- T028: features/curriculum/components/LessonList.tsx
```

---

## Implementation Strategy

### Suggested MVP Scope (User Story 1 Only)

1. Complete **Phase 1: Setup & Migration** (`T001`–`T005`) and **Phase 2: Foundational** (`T006`–`T009`, or at minimum `T006`, `T008` for backend/UI tier resolution).
2. Complete **Phase 3: User Story 1** (`T010`–`T023`) to ship the live **Free Tier All-Access Mode** Admin toggle, persistent Limited Free Tier enforcement across all actions and SSR direct links, and dynamic Student/Landing messaging.
3. **STOP & VALIDATE**: Run `npm run test:unit -- tests/unit/tier-guardrails.test.ts tests/unit/auto-enrollment.test.ts tests/unit/admin-schemas.test.ts tests/unit/free-tier-toggle-ui.test.tsx`, `npm run test:integration -- tests/integration/free-tier-toggle-entitlements.integration.test.ts tests/integration/public-config-sync.integration.test.ts tests/integration/quiz-config-settings.integration.test.ts`, and US1 checks in `tests/e2e/free-tier-toggle-and-mobile-ui.spec.ts`.

### Incremental Delivery

1. **Increment 1 (MVP)**: Phase 1 + Phase 2 + **US1** (`T001`–`T023`) → Admin Free Tier All-Access toggle & dynamic Limited Free Tier enforcement.
2. **Increment 2**: **US2** (`T024`–`T028`) → Reusable `@base-ui/react/menu` `DropdownMenu` + 1 Primary CTA & 1 Actions Menu across all 4 toolbars.
3. **Increment 3**: **US3** (`T029`–`T033`) → Symmetrical `>= 16px` mobile modal gutters, bounded viewport scroll containment, and responsive padding across Study Mode & system dialogs.
4. **Increment 4**: **US4** (`T034`–`T036`) + **Phase 7** (`T037`–`T040`) → Centered mobile Quiz/Exam loading & completion cards, optically baseline-aligned `score-fraction`, docs sync, 5-axis review, full 3-Tier QA pass, and `docs/backlog.md` log.

---

## Notes

- **NEVER** use `prisma db push` — always generate and apply the formal SQL migration `npx prisma migrate dev --name add_allow_free_tier_all_access` (Global Rule 10 & Constitution Principle V).
- **NEVER** read or write `.env*` files.
- **NEVER** introduce `Sparkles` icons from `lucide-react` (`tests/unit/no-sparkles-icon.test.ts`).
- **NEVER** sync TanStack Query results into Zustand via `useEffect`.
- Format validation: all 40 tasks (`T001`–`T040`) follow `- [ ] TXXX [P?] [USn?] Description with exact file path`.
