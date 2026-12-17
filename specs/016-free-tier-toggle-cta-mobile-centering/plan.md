# Implementation Plan: Free Tier All-Access Toggle, Single-CTA Action Consolidation & Mobile Viewport Polish

**Branch**: `016-free-tier-toggle-cta-mobile-centering` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/016-free-tier-toggle-cta-mobile-centering/spec.md`

---

## Summary

1. **Admin-Configurable Free Tier All-Access Mode (`allowFreeTierAllAccess`)**: Add a boolean column `allowFreeTierAllAccess` (default `true`) on `AdminConfig` via a formal tracked Prisma SQL migration (`npx prisma migrate dev --name add_allow_free_tier_all_access`), expose it in `/api/v1/config` and `/api/v1/admin/settings`, wire an interactive switch in Admin Platform Settings (`AdminSettingsPage.tsx` & `AdminDashboard.tsx`), and propagate dynamic enforcement across `tier-guardrails.ts` (`getTrialStatus`, `getTierEntitlements`, `canAccessSubject`, `canAccessLesson`, `canAccessExamMode`), all curriculum/AI Server Actions (`curriculum.actions.ts`, `lesson-material.actions.ts`, `quiz-session.actions.ts`), SSR curriculum pages (`app/(dashboard)/curriculum/**`), `cron/trial-reminders`, Student Dashboard (`TrialCountdownWidget.tsx`, `StudentDashboardView.tsx`), Subject Catalog (`SubjectCatalog.tsx`), Subject Lessons (`LessonList.tsx`), and Public Landing surfaces (`HeroSection`, `StatsBar`, `TrialNoticeSection`, `CtaBanner`, `AcademicWorkflowDemo`, `TermsOfService`, `SubjectScopeView`, `PopularSubjectsSection`). When OFF, unsubscribed students operate on a persistent Limited Free Tier (no trial-expiration hard-lock; capped at `maxTrialSubjects` and `maxFreeLessons`; Exam Mode and dialects beyond English/Taglish gated behind a Pass).
2. **Consolidated 1 Primary CTA + 1 Actions Menu**: Create a shared `@base-ui/react/menu`-backed `DropdownMenu` UI component (`shared/components/ui/dropdown-menu.tsx` — zero new dependencies) and consolidate the 4 specified toolbars (`LessonReaderView` header, `QuizRunner` Study Mode secondary bar, `QuizRunner` completion footer, and `LessonList` subject header) consistently on desktop and mobile with viewport collision padding and `>= 44px` mobile touch targets.
3. **Symmetrical Mobile Modal Gutters & Viewport Scroll Containment**: Harden `DialogContent` (`shared/components/ui/dialog.tsx`) and `AlertDialogContent` (`components/ui/alert-dialog.tsx`) with `max-sm:` viewport gutter safeguards (`>= 16px` left/right), bounded viewport height (`max-h-[calc(100dvh-2rem)] overflow-y-auto`), and responsive padding (`p-4 sm:p-6`), and normalize all modal consumers (especially `"Take Quiz"` / `"Take Practice Quiz"` modals in `LessonList.tsx` & `LessonReaderView.tsx`).
4. **Centered Quiz/Exam Loading & Completion Views + Score Fraction Alignment**: Center `[data-testid="quiz-loading-card"]` and Practice Quiz `"Practice Completed!"` `[data-testid="quiz-completion-card"]` horizontally and vertically in the content viewport inside `QuizRunner.tsx`, keep Term Exam `"Exam Completed!"` horizontally centered cleanly above `ExamReview`, and baseline-align `[data-testid="score-fraction"]` inside an optically centered flex container.

---

## Technical Context

**Language/Version**: TypeScript 5.x (strict mode), React 19.2.8, Next.js 16.3.3 (App Router)  
**Primary Dependencies**: Tailwind CSS v4, `@base-ui/react` (`^1.7.0` — `Menu` primitive for `DropdownMenu`), `@radix-ui/react-dialog` (`^1.1.23`), `@tanstack/react-query` (`^5.102.8`), `zod` (`^4.5.4`), `zustand` (`^5.0.15`), `lucide-react` (`^1.38.0`), `sonner` (`^2.0.8`)  
**Storage**: PostgreSQL 15+ via Prisma ORM 7.9.1 (`@prisma/adapter-pg` + `pg.Pool`)  
**Testing**: 3-Tier TDD Pyramid — Jest (`npm run test:unit`, `npm run test:integration`), Playwright Chromium (`npm run test:e2e`), plus `npx tsc --noEmit`, `npm run lint`, and `npm run build`  
**Target Platform**: Responsive web application (Desktop `1280×800`, Tablet, Mobile `390×844` / `360×640`)  
**Project Type**: Full-stack Feature-Driven Architecture (FDA) Next.js web application  
**Performance Goals**: Zero extra client round-trips for public config (`getPublicPlatformConfig()` SSR hydration + `usePublicConfigQuery` 30s staleTime), collision-safe popover/menu positioning with zero layout shift  
**Constraints**: Zero unapproved external package additions, zero `.env*` file reads/writes, zero `prisma db push` usage (formal SQL migrations only per Global Rule 10), zero `useEffect` syncing of TanStack Query into Zustand  
**Scale/Scope**: 1 Prisma model column (`AdminConfig.allowFreeTierAllAccess`), 2 API routes, 3 Server Action modules, 6 App Router pages, ~20 FDA components across `shared/`, `features/settings/`, `features/admin/`, `features/curriculum/`, `features/dashboard/`, `features/landing/`, and 3-tier automated test suites.

---

## Constitution Check

*GATE: Passed pre-Phase 0 and re-verified post-Phase 1 design.*

| Constitution Principle | Status | Verification & Compliance Notes |
|---|---|---|
| **I. Feature-Driven Architecture (FDA) Modularity** | PASS | All new UI primitives (`shared/components/ui/dropdown-menu.tsx`), config types/server helpers (`features/settings/`), admin controls (`features/admin/`), entitlement guardrails/actions/views (`features/curriculum/`), dashboard widgets (`features/dashboard/`), and marketing sections (`features/landing/`) stay strictly inside their domain modules. App Router `app/` pages perform routing/auth/SSR data loading only. Zero circular dependencies. |
| **II. Strict State Management & Unidirectional Flow** | PASS | `allowFreeTierAllAccess` originates from PostgreSQL via `getPublicPlatformConfig()` / `/api/v1/config` and TanStack Query (`usePublicConfigQuery`, `useAdminSettingsQuery`, `useDashboardData`). Zustand remains strictly ephemeral UI modal state (`useUpgradeModalStore`, `useAiPromptsModalStore`, `useDashboardStore`). Zero `useEffect` query-to-Zustand syncing; zero raw client `fetch` bypassing TanStack Query. |
| **III. DepEd MATATAG Compliance (DO 015, s. 2026)** | PASS | Grading transmutation (`calculateDepEdTransmutation`, 75% mastery threshold) and MELCs curriculum alignment remain untouched and compliant. |
| **IV. Socratic AI Tutoring Integrity & Multi-Dialect Accessibility** | PASS | Socratic AI pedagogy is preserved; Limited Free Tier restricts regional mother-tongue dialects beyond English & Taglish behind an active pass (matching existing platform dialect rules and FR-004) while keeping daily AI credit guardrails intact. |
| **V. Zero-Mock Quality Assurance & Production Verification** | PASS | Real Prisma schema migration (`npx prisma migrate dev`), idempotent `prisma/seed.ts` (`update: {}`), and full 3-tier TDD gates (`test:unit`, `test:integration`, `test:e2e`, `tsc --noEmit`, `lint`, `build`). |

---

## Project Structure

### Documentation (this feature)

```text
specs/016-free-tier-toggle-cta-mobile-centering/
├── spec.md                                        # Feature specification & clarified requirements
├── plan.md                                        # This implementation plan & Skills Allocation Matrix
├── research.md                                    # Phase 0 architectural decisions & codebase audit findings
├── data-model.md                                  # AdminConfig extension, Zod shapes, state truth table
├── quickstart.md                                  # End-to-end verification scenarios & commands
└── contracts/
    ├── free-tier-config-and-entitlements.md       # Config APIs, guardrail matrix & dynamic UI contract
    └── consolidated-cta-and-mobile-ui.md          # DropdownMenu primitive, 4 toolbars, modal & card centering
```

### Source Code (repository root — FDA Impact Map)

```text
prisma/
├── schema.prisma                                  # [MODIFY] Add AdminConfig.allowFreeTierAllAccess Boolean @default(true)
├── seed.ts                                        # [MODIFY] Include allowFreeTierAllAccess: true in create (keep update: {})
└── migrations/<ts>_add_allow_free_tier_all_access/
    └── migration.sql                              # [NEW] Tracked migration via `npx prisma migrate dev`

scripts/
└── ensure-admin.ts                                # [MODIFY] Include allowFreeTierAllAccess: true in create (keep update: {})

shared/components/ui/
├── dropdown-menu.tsx                              # [NEW] @base-ui/react/menu wrapper with mobile touch & collision guards
├── dialog.tsx                                     # [MODIFY] Symmetrical mobile horizontal gutters & height containment
└── AiPromptsHelpModal.tsx                         # [VERIFY] Inherits mobile gutters with custom inner scroll container

components/ui/
└── alert-dialog.tsx                               # [MODIFY] Symmetrical mobile horizontal gutters & height containment

features/settings/
├── types/config.types.ts                          # [MODIFY] PublicConfig.allowFreeTierAllAccess
└── lib/public-config.server.ts                    # [MODIFY] Map config.allowFreeTierAllAccess ?? true

features/admin/
├── schemas/adminSchemas.ts                        # [MODIFY] AdminConfigUpdateSchema.allowFreeTierAllAccess
├── hooks/useAdminPortal.ts                        # [MODIFY] AdminSettingsData.allowFreeTierAllAccess
└── components/
    ├── settings/AdminSettingsPage.tsx             # [MODIFY] Free Tier All-Access Mode toggle switch & ON/OFF help copy
    ├── AdminDashboard.tsx                         # [MODIFY] Keep legacy settings tab synced with allowFreeTierAllAccess
    ├── announcements/AnnouncementModal.tsx        # [MODIFY] Remove w-full / normalize sm:max-w-md mobile margins
    ├── quiz-config/QuizQuestionForm.tsx           # [MODIFY] Remove w-full / normalize sm:max-w-xl mobile margins
    └── students/AdminEnrollStudentModal.tsx       # [MODIFY] Normalize sm:max-w-md & p-4 sm:p-6 mobile padding

features/curriculum/
├── utils/tier-guardrails.ts                       # [MODIFY] Add allowFreeTierAllAccess param + StudentTierMode discriminant
├── actions/
│   ├── curriculum.actions.ts                      # [MODIFY] Dynamic AdminConfig checks in enroll, askTutor, batchTranslate, targetedPractice
│   ├── lesson-material.actions.ts                 # [MODIFY] Enforce ensureSubjectEnrolledAction result + allowFreeTierAllAccess
│   └── quiz-session.actions.ts                    # [MODIFY] Dynamic maxFreeLessons + allowFreeTierAllAccess in quiz/exam actions
└── components/
    ├── SubjectCatalog.tsx                         # [MODIFY] Dynamic tier banner, enrolled count & pass-required lock badges
    ├── LessonList.tsx                             # [MODIFY] Consolidated Subject Header (Primary + Actions menu), tier badges, modal margins & subject-lock state
    ├── LessonReaderView.tsx                       # [MODIFY] Consolidated Lesson Header (Primary + Actions menu), modal margins & padding
    ├── QuizRunner.tsx                             # [MODIFY] Consolidated Study Mode toolbar & Completion footer; centered loading/completion cards & score fraction
    └── SubjectScopeView.tsx                       # [MODIFY] Dynamic Limited Free Tier vs Trial microcopy

features/dashboard/components/
├── TrialCountdownWidget.tsx                       # [MODIFY] Limited Free Tier banner vs Trial countdown/expired banner
└── StudentDashboardView.tsx                       # [MODIFY] Dynamic allowFreeTierAllAccess + subject cap indicators

features/landing/
├── types/landing.types.ts                         # [MODIFY] Optional allowFreeTierAllAccess / cap metadata on LandingStatsData
├── schemas/landing-stats.schema.ts                # [MODIFY] Optional schema alignment
├── constants/catalog-stats.ts                     # [MODIFY] Mode-aware buildCatalogStatsFromConfig & policy copy
└── components/
    ├── HeroSection.tsx                            # [MODIFY] Mode-aware CTA & microcopy
    ├── StatsBar.tsx                               # [MODIFY] Dynamic Card 4 label & values
    ├── AcademicWorkflowDemo.tsx                   # [MODIFY] Mode-aware bottom CTA
    ├── TrialNoticeSection.tsx                     # [MODIFY] Full-Access Trial vs Limited Free Tier comparison view
    ├── CtaBanner.tsx                              # [MODIFY] Mode-aware CTA
    ├── PopularSubjectsSection.tsx                 # [MODIFY] Mode-aware subject card badge ("FREE TRIAL" vs Limited Free Tier)
    └── TermsOfService.tsx                         # [MODIFY] Mode-aware Section 5 tier description

features/auth/components/OnboardingModal.tsx       # [MODIFY] Normalize p-4 sm:p-6 mobile padding
features/billing/components/
├── AuthInterceptDialog.tsx                        # [MODIFY] Normalize p-4 sm:p-6 mobile padding
└── PaymentCelebrationDialog.tsx                   # [MODIFY] Normalize p-4 sm:p-6 mobile padding

shared/components/ConfirmDialog.tsx                # [MODIFY] Normalize sm:max-w-md & p-4 sm:p-6

app/
├── api/
│   ├── cron/trial-reminders/route.ts              # [MODIFY] Skip expiration reminder emails when allowFreeTierAllAccess === false
│   └── v1/admin/settings/route.ts                 # [MODIFY] DEFAULT_CONFIG.allowFreeTierAllAccess: true
└── (dashboard)/curriculum/
    ├── page.tsx                                   # [MODIFY] Pass initialEnrolledSlugs & isSubscribed to SubjectCatalog
    └── [slug]/
        ├── page.tsx                               # [MODIFY] Enforce canAccessSubject server-side & pass lock props to LessonList
        ├── lesson/[lesson]/page.tsx               # [MODIFY] Enforce allowFreeTierAllAccess + canAccessSubject + canAccessLesson
        ├── quiz/[lesson]/page.tsx                 # [MODIFY] Enforce allowFreeTierAllAccess + canAccessSubject + canAccessLesson
        ├── exam/page.tsx                          # [MODIFY] Pass allowFreeTierAllAccess to getTrialStatus -> canAccessExamMode
        └── exam/history/page.tsx                  # [MODIFY] Pass allowFreeTierAllAccess to getTrialStatus -> isEntitledToExam

tests/
├── unit/
│   ├── tier-guardrails.test.ts                    # [MODIFY] Add Limited Free Tier ON/OFF transition matrix
│   ├── auto-enrollment.test.ts                    # [MODIFY] Add Limited Free Tier subject cap with >30d accounts
│   ├── consolidated-toolbars.test.tsx             # [NEW] Test all 4 consolidated toolbars & conditional items
│   └── free-tier-toggle-ui.test.tsx               # [NEW] Test TrialCountdownWidget, AdminSettingsPage, Landing copy under ON/OFF
├── integration/
│   ├── free-tier-toggle-entitlements.integration.test.ts # [NEW] Test /api/v1/admin/settings, /api/v1/config, Server Actions, cron skip
│   └── public-config-sync.integration.test.ts     # [MODIFY] Assert allowFreeTierAllAccess propagation
└── e2e/
    ├── lesson-reader-and-mobile-audit.spec.ts     # [MODIFY] Update Lesson Reader Actions menu interaction
    ├── quarterly-exam-review.spec.ts              # [MODIFY] Update Subject Header Actions menu interaction
    └── free-tier-toggle-and-mobile-ui.spec.ts     # [NEW] E2E verification of ON/OFF toggle, 4 toolbars (1280x800 & 390x844), modal gutters (>=16px), and centered loading/completion cards
```

**Structure Decision**: Strictly adheres to the repository's existing Feature-Driven Architecture (FDA). No new top-level directories are introduced; all UI primitives reside in `shared/components/ui/`, domain logic resides in `features/<domain>/`, and App Router files remain thin SSR wrappers.

---

## Phased Delivery Breakdown

### Phase A: Schema Migration, Config Propagation & Entitlement Engine (US1 Foundation)
1. Add `allowFreeTierAllAccess Boolean @default(true)` to `AdminConfig` in `prisma/schema.prisma`, generate tracked migration via `npx prisma migrate dev --name add_allow_free_tier_all_access`, and add `allowFreeTierAllAccess: true` to `create` blocks only in `prisma/seed.ts` and `scripts/ensure-admin.ts`.
2. Update `PublicConfig` / `DEFAULT_PUBLIC_CONFIG` / `getPublicPlatformConfig()`, `AdminConfigUpdateSchema`, `AdminSettingsData`, and `app/api/v1/admin/settings/route.ts`.
3. Update `features/curriculum/utils/tier-guardrails.ts` (`getTrialStatus`, `getTierEntitlements`, `StudentTierMode`) and wire `allowFreeTierAllAccess` + `maxFreeLessons` + `maxTrialSubjects` into all Server Actions (`curriculum.actions.ts`, `lesson-material.actions.ts` including `ensureSubjectEnrolledAction` return-value enforcement, `quiz-session.actions.ts`), SSR routes (`app/(dashboard)/curriculum/**`), and `app/api/cron/trial-reminders/route.ts`.

### Phase B: Admin Toggle & Dynamic Student / Landing Surfaces (US1 UI)
1. Add the **Free Tier All-Access Mode** toggle switch and ON/OFF descriptive copy in `AdminSettingsPage.tsx` (and `AdminDashboard.tsx`).
2. Update `TrialCountdownWidget.tsx`, `StudentDashboardView.tsx`, `SubjectCatalog.tsx`, and `LessonList.tsx` to dynamically show Limited Free Tier vs Full-Access Trial vs Trial Expired states and enforce subject lock banners/modals.
3. Update `catalog-stats.ts`, `landing.types.ts`, `landing-stats.schema.ts`, `HeroSection.tsx`, `StatsBar.tsx`, `AcademicWorkflowDemo.tsx`, `TrialNoticeSection.tsx`, `CtaBanner.tsx`, `PopularSubjectsSection.tsx`, `TermsOfService.tsx`, and `SubjectScopeView.tsx` to adapt marketing copy dynamically without breaking baseline static stats invariants.

### Phase C: Shared Actions Menu & 4 Consolidated Toolbars (US2)
1. Implement `shared/components/ui/dropdown-menu.tsx` on `@base-ui/react/menu` with `collisionPadding={12}`, `align="end"`, keyboard support, and `min-h-[44px] sm:min-h-9` menu items.
2. Refactor the 4 toolbars (`LessonReaderView.tsx` header, `QuizRunner.tsx` Study Mode bar, `QuizRunner.tsx` completion footer, and `LessonList.tsx` subject header) to render exactly **1 Primary Action Button + 1 Actions Menu Trigger** on both desktop and mobile.

### Phase D: Symmetrical Mobile Modals & Centered Quiz Loading/Completion Views (US3 & US4)
1. Harden `shared/components/ui/dialog.tsx` (`DialogContent`) and `components/ui/alert-dialog.tsx` (`AlertDialogContent`) with mobile `16px` horizontal viewport gutters (`max-sm:` safeguards), bounded viewport height scrolling, and responsive interior padding; normalize modal consumers (`LessonList.tsx`, `LessonReaderView.tsx`, `AnnouncementModal.tsx`, `QuizQuestionForm.tsx`, `AdminEnrollStudentModal.tsx`, `AuthInterceptDialog.tsx`, `PaymentCelebrationDialog.tsx`, `OnboardingModal.tsx`, `ConfirmDialog.tsx`).
2. Center Quiz/Exam loading card and Practice Quiz completion card horizontally & vertically inside `QuizRunner.tsx`, keep Term Exam completion card horizontally centered cleanly above `ExamReview`, and wrap `finalScore / questions.length` inside a centered `inline-flex items-baseline justify-center gap-1.5 tabular-nums` container (`[data-testid="score-fraction"]`).

---

## 3-Tier TDD Verification Strategy

Per Constitution Principle V:
1. **Unit Tier (`npm run test:unit`)**:
   - Extend `tests/unit/tier-guardrails.test.ts` and `tests/unit/auto-enrollment.test.ts` for `allowFreeTierAllAccess: false` (verifying >30-day accounts & `EXPIRED` overrides unlock Lessons `1..N`, block Lessons `(N+1)+`, block `(M+1)`-th subject enrollment, lock Exam Mode & regional dialects, and restore trial/expired state when toggled back ON).
   - Add `tests/unit/consolidated-toolbars.test.tsx` verifying all 4 consolidated toolbars render 1 primary button + 1 Actions menu trigger and conditional items (`Upgrade Plan` hidden for subscribers, `Change Options` hidden for Term Exams, AI controls hidden in Exam Mode).
   - Add `tests/unit/free-tier-toggle-ui.test.tsx` testing `AdminSettingsPage`, `TrialCountdownWidget`, and landing components under `allowFreeTierAllAccess: true` vs `false`.
2. **Integration Tier (`npm run test:integration`)**:
   - Extend `tests/integration/public-config-sync.integration.test.ts` and add `tests/integration/free-tier-toggle-entitlements.integration.test.ts` exercising `PATCH /api/v1/admin/settings`, `GET /api/v1/config`, `getLessonMaterialAction`, `createQuizSessionAction`, `createTermExamSessionAction`, `askTutorAction`, `batchTranslateAction`, and `POST /api/cron/trial-reminders` under both toggle modes, while confirming `quiz-config-settings.integration.test.ts` still isolates `ADMIN` from modifying `allowFreeTierAllAccess`.
3. **End-to-End Browser Tier (`npm run test:e2e`)**:
   - Update `tests/e2e/lesson-reader-and-mobile-audit.spec.ts` and `tests/e2e/quarterly-exam-review.spec.ts` for the consolidated Actions menus.
   - Add `tests/e2e/free-tier-toggle-and-mobile-ui.spec.ts` testing:
     - Live toggle OFF → student Lessons 1–3 access, Lesson 4 & 4th subject & Exam Mode & dialect gating, Dashboard/Landing messaging → toggle ON restoration;
     - All 4 consolidated toolbars at `1280×800` and `390×844` (viewport containment, zero horizontal overflow, `>= 44px` mobile targets);
     - Bounding-box audit of `"Take Quiz"` / `"Take Practice Quiz"` / system modals at `390×844` and `360×640` (`leftMargin >= 16`, `rightMargin >= 16`, `|left - right| <= 2px`, height within viewport);
     - Bounding-box centering audit of `[data-testid="quiz-loading-card"]`, `[data-testid="quiz-completion-card"]`, and `[data-testid="score-fraction"]` at `390×844` (`|left - right| <= 2px`).
4. **Static & Build Gates**: `npx tsc --noEmit`, `npm run lint`, and `npm run build` MUST pass with zero errors.

---

## Skills Allocation Matrix

| Task Area / Phase | Skill Name | Skill Path | Responsibility in Feature 016 |
|---|---|---|---|
| **Prisma Schema & Tracked Migration** | `migration` | `C:\Users\Dell\.agents\skills\migration\SKILL.md` | Additive `AdminConfig.allowFreeTierAllAccess` column (`@default(true)`), `npx prisma migrate dev --name add_allow_free_tier_all_access` SQL generation, idempotent `prisma/seed.ts` & `scripts/ensure-admin.ts` (`update: {}`) preservation |
| **Config APIs, Guardrails & Server Actions** | `senior-backend` | `C:\Users\Dell\.agents\skills\senior-backend\SKILL.md` | `PublicConfig` / `getPublicPlatformConfig()`, `/api/v1/admin/settings`, Zod schema (`AdminConfigUpdateSchema`), `tier-guardrails.ts`, Server Actions (`curriculum.actions.ts`, `lesson-material.actions.ts`, `quiz-session.actions.ts`), SSR route guards, and `cron/trial-reminders` |
| **Direct-Link Security & RBAC Isolation** | `security-and-hardening` | `C:\Users\Dell\.agents\skills\security-and-hardening\SKILL.md` | Closing `ensureSubjectEnrolledAction` bypass in `getLessonMaterialAction`, server-side subject/lesson/exam/dialect guards across all SSR pages and actions, preserving `SUPER_ADMIN` isolation on `allowFreeTierAllAccess` |
| **Consolidated Menus, Modals & Mobile Centering** | `frontend-ui-engineering` | `C:\Users\Dell\.agents\skills\frontend-ui-engineering\SKILL.md` | `@base-ui/react/menu` `DropdownMenu` primitive (`shared/components/ui/dropdown-menu.tsx`), 4 consolidated toolbars, `DialogContent` / `AlertDialogContent` symmetrical mobile gutters & scroll containment, `QuizRunner` viewport centering & score fraction baseline alignment, Admin & Student tier UI |
| **Landing & Conversion Copy Polish** | `design-taste-frontend` | `C:\Users\Dell\.agents\skills\design-taste-frontend\SKILL.md` | Dynamic Full-Access Trial vs Limited Free Tier presentation across `HeroSection`, `StatsBar`, `TrialNoticeSection`, `CtaBanner`, `AcademicWorkflowDemo`, `PopularSubjectsSection`, and `SubjectScopeView` |
| **3-Tier Automated Verification** | `test-driven-development` | `C:\Users\Dell\.agents\skills\test-driven-development\SKILL.md` | Red-Green-Refactor test suites across Jest unit (`tier-guardrails`, `auto-enrollment`, `consolidated-toolbars`, `free-tier-toggle-ui`), Jest integration (`free-tier-toggle-entitlements`, `public-config-sync`), and Playwright E2E bounding-box / toggle flows |
| **Pre-Merge Quality & FDA Audit** | `code-review-and-quality` | `C:\Users\Dell\.agents\skills\code-review-and-quality\SKILL.md` | 5-axis diff review (FDA boundaries, zero TanStack Query-to-Zustand `useEffect` sync, zero raw SQL, `npx tsc --noEmit`, `npm run lint`, `npm run build`) |

---

## Complexity Tracking

> No Constitution violations exist. All design choices reuse existing FDA modules, Prisma singleton `AdminConfig`, `@base-ui/react/menu`, and Shadcn/Radix primitives without unapproved dependencies.
