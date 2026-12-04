# Implementation Plan: Platform UX, Strict RBAC, MELCs Alignment & Quality Overhaul

**Branch**: `013-platform-ux-rbac-melcs` | **Date**: 2026-12-04 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/013-platform-ux-rbac-melcs/spec.md`

## Summary

Comprehensive 17-item overhaul across authentication, administration RBAC, curriculum configuration, public landing pages, adaptive AI study prompts, iconography, and automated testing:

1. **Auth & Registration (`US1`)**: Harden Better Auth Google OAuth (`baseURL`, `trustedOrigins`, `prompt: "select_account"`, `accountLinking`, single-flight lock, friendly `/login` error redirects, and upstream diagnostics) to eliminate `CODE: invalid_code`; redesign `/register` into a compact 2-column grid with an inline strength bar so all fields fit within a single desktop/laptop viewport without scrolling.
2. **Strict Admin RBAC, Subject Deduplication, Quiz Contrast & Lesson Config (`US2`)**: Restrict regular `ADMIN` strictly to Overview & KPIs, Lesson Directory & Config, Quiz Config, and Announcements (moving `/admin/students`, `/api/v1/admin/students*`, and `/api/v1/admin/settings` `GET` to `SUPER_ADMIN` only, while adding narrow `requireAdmin()` `/api/v1/admin/quiz-config/settings` and `/api/v1/admin/lesson-config` endpoints); add `SubjectLessonOverride` + selective `CachedLesson` stale-marking; deduplicate `SubjectCombobox` to `228` canonical offerings (`107` unique subjects); fix light/dark correct-answer text contrast (`>= 4.5:1`) in `AdminQuizConfigPage`.
3. **Landing Overhaul, Live Settings Sync & MELCs Scopes (`US3`)**: Compute `StatsBar` dynamically (`107` Subjects, `3,878` Official MELCs, dynamic lesson modules, dynamic trial days); sync `trialDurationDays` and pricing live across landing and in-app copy; reposition DepEd DO 015 s. 2026 publicly as a **DepEd Written-Work & Exam Readiness Estimator**; add `MelcsAlignmentSection`; replace `AcademicWorkflowDemo` interactive quiz with a consolidated 5-step Learning Pipeline starting with `"Select Subject"` (removing redundant `HowToUseAppSection`); fix centered hover arrows and expand `CategorySection` to all 9 tracks; power `/tracks/[id]` and `/subjects/[slug]` directly from `melcs-index.json` + live `AdminConfig`.
4. **Adaptive AI Prompts & Context-Accurate Iconography (`US4`, `US5`)**: Add deterministic domain + question-cue classifier (`subject-prompt-context.ts`) driving `AiPromptsHelpModal` templates and `AITutorDrawer` chips/greetings; replace all 18 `<Sparkles />` usages across 15 files with context-accurate Lucide icons.
5. **Three-Tier Automated Testing Pyramid (`US6`)**: Add Playwright + React Testing Library (`unit`, `integration`, `e2e`), CI execution across all tiers, and a `MINOR` Constitution amendment (`v1.0.0 → v1.1.0`) codifying 3-tier TDD gates.

## Technical Context

**Language/Version**: TypeScript 5 (strict mode) on Node.js 20+
**Primary Dependencies**: Next.js 16.3.3 (App Router), React 19.2.8, Tailwind CSS v4, Shadcn UI (Radix Primitives), Prisma ORM 7.9.1 (`@prisma/adapter-pg` + `pg`), Better Auth 1.7.4, TanStack Query v5.102.8, Zustand v5.0.15, Zod v4.5.4, Google Gemini (`@google/genai`), Lucide React 1.38.0, Sonner 2.0.8
**Storage**: PostgreSQL 15+ (Docker / managed Postgres) via Prisma 7.9.1 with formal tracked migrations (`prisma/migrations/`)
**Testing**: Jest 30.5.0 + `ts-jest` (Unit + Integration projects), React Testing Library (`@testing-library/react`, `@testing-library/jest-dom`, `jest-environment-jsdom`), Playwright (`@playwright/test`) for Chromium E2E
**Target Platform**: Web application (desktop/laptop viewports `1280×720` / `1440×900` + responsive mobile `390×844`), light & dark themes
**Project Type**: Full-stack Next.js Feature-Driven Architecture (FDA) web application
**Performance Goals**: Zero AI API latency added for adaptive prompt/chatbot chips (deterministic local classification); instant public config reflection (`force-dynamic` + `revalidatePath`) on admin settings saves
**Constraints**: Strict Feature-Driven Architecture (`features/<domain>/`, `shared/`, thin `app/` routing); zero TanStack Query-to-Zustand `useEffect` sync; zero raw SQL bypassing Prisma; zero `.env*` inspection; formal Prisma migration required for schema updates; WCAG AA (`>= 4.5:1`) contrast in both light and dark modes
**Scale/Scope**: 107 unique DepEd subjects (`228` canonical grade-quarter/semester courses) across 9 tracks, `3,878` official DepEd MELCs competencies, ~45 modified/added files across 6 user stories

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Pre-Design Status | Post-Design Verification & Notes |
|---|---|---|
| **I. Feature-Driven Architecture (FDA) Modularity** | PASS | All new logic lives in `features/{admin,auth,curriculum,landing,settings}/` and `shared/`. `app/` files remain strictly thin routing/API handlers delegating to services/actions/guards. |
| **II. Strict State Management & Unidirectional Flow** | PASS | Server config/stats use TanStack Query (`usePublicConfigQuery`, `useLandingStatsQuery`) and Server Components/Actions; `useAiPromptsModalStore` remains pure Zustand UI modal state with zero `useEffect` server-state syncing. |
| **III. DepEd MATATAG Curriculum Compliance (DO 015, s. 2026)** | PASS | Internal DO 015, s. 2026 transmutation scale (`calculateDepEdTransmutation`, `>= 75%` passing readiness) stays active and verified on quizzes; public copy is refined to accurately frame it as a **Written-Work & Exam Readiness Estimator** rather than a full classroom report card. |
| **IV. Socratic AI Tutoring Integrity & Multi-Dialect Accessibility** | PASS | `AITutorDrawer` quick-prompts and greetings adapt deterministically to subject archetype and question cues across English/Taglish while preserving Socratic scaffolding (never disclosing answers). |
| **V. Zero-Mock Quality Assurance & Production Verification** | PASS (Amendment Proposed) | Existing `tsc --noEmit`, `npm run lint`, and `npm test` remain enforced. Design adds a tracked `MINOR` amendment (`v1.0.0 → v1.1.0`) to `.specify/memory/constitution.md` authorizing Playwright + RTL and mandating Unit + Integration + E2E tests in future TDD workflows. |
| **Schema & Dependency Governance** | PASS (User Approved) | Prisma schema additions (`SubjectLessonOverride`, `CachedLesson.targetLessons`) will ship with a formal `prisma migrate dev` SQL migration; Playwright + RTL devDependencies were explicitly approved by user in `/grill-me` Q9. |

## Project Structure

### Documentation (this feature)

```text
specs/013-platform-ux-rbac-melcs/
├── spec.md                                   # Feature specification (6 user stories, FR-001..FR-018)
├── checklists/
│   └── requirements.md                       # Spec quality validation checklist
├── plan.md                                   # This file (/speckit-plan output)
├── research.md                               # Phase 0 architectural decisions (9 decisions)
├── data-model.md                             # Phase 1 schema, cache lifecycle & domain types
├── quickstart.md                             # Phase 1 runnable validation scenarios
└── contracts/
    ├── admin-rbac-config.contract.md         # RBAC matrix, narrow config APIs, contrast, dedup
    ├── auth-registration.contract.md         # Better Auth Google OAuth + viewport-fit register UI
    ├── landing-curriculum.contract.md        # Live stats/sync, MELCs section, 5-step flow, 9 tracks, icon map
    ├── ai-prompts-context.contract.md        # Subject/question prompt classifier & store propagation
    └── testing-pyramid.contract.md           # 3-tier Jest + Playwright + CI + Constitution v1.1.0 spec
```

### Source Code (repository root)

```text
prisma/
├── schema.prisma                             # Add SubjectLessonOverride + CachedLesson.targetLessons
└── migrations/<timestamp>_subject_lesson_override/
    └── migration.sql                         # Tracked PostgreSQL migration

app/
├── page.tsx                                  # Fetch live stats/config; insert MelcsAlignmentSection; remove HowToUseAppSection
├── tracks/page.tsx                           # Replace Sparkles icon
├── tracks/[id]/page.tsx                      # Pass live config + MELCs track data
├── subjects/[slug]/page.tsx                  # Pass live config + per-subject override + MELCs bundles
├── (admin)/admin/students/page.tsx           # Enforce requireSuperAdminPage()
└── api/v1/
    ├── config/route.ts                       # Switch to force-dynamic
    └── admin/
        ├── settings/route.ts                 # Upgrade GET to requireSuperAdmin(); revalidate paths
        ├── students/route.ts                 # Upgrade GET/PATCH to requireSuperAdmin()
        ├── students/enroll/route.ts          # Upgrade POST to requireSuperAdmin()
        ├── quiz-config/settings/route.ts     # NEW: requireAdmin() narrow quiz knobs GET/PATCH
        └── lesson-config/route.ts            # NEW: requireAdmin() global + per-subject lesson config GET/PATCH/DELETE

features/
├── auth/
│   ├── lib/auth.ts                           # baseURL, trustedOrigins, prompt, accountLinking, onAPIError, logging
│   └── components/AuthPage.tsx               # 2-col non-scrollable register, single-flight Google button, error mapping
├── admin/
│   ├── schemas/adminSchemas.ts               # QuizGlobalSettingsSchema, LessonConfigPatchSchema
│   └── components/
│       ├── AdminSidebar.tsx                  # Students & Subs -> superAdminOnly: true
│       ├── AdminDashboard.tsx                # Replace Sparkles
│       ├── announcements/AdminAnnouncementsPage.tsx  # Replace Sparkles
│       ├── dashboard/AdminDashboardPage.tsx  # Replace Sparkles + honest DO 015 copy
│       ├── lessons/
│       │   ├── AdminLessonsPage.tsx          # CANONICAL_SUBJECTS, Lessons-Per-Subject config UI, replace Sparkles
│       │   └── LessonEditorModal.tsx         # Replace Sparkles
│       ├── quiz-config/
│       │   ├── AdminQuizConfigPage.tsx       # WCAG AA correct-answer contrast, editable quiz settings, g7-q1-math default
│       │   └── SubjectCombobox.tsx           # CANONICAL_SUBJECTS (228), replace Sparkles
│       ├── settings/AdminSettingsPage.tsx    # Super Admin pricing/trial/guardrails + cross-link
│       └── students/AdminEnrollStudentModal.tsx  # Live trialDurationDays copy
├── curriculum/
│   ├── actions/
│   │   ├── curriculum.actions.ts             # Resolve per-subject override + selective cache validation + live trial days
│   │   └── lesson-material.actions.ts        # Raise lessonNumber max 25->30 + override resolution
│   ├── utils/
│   │   ├── curriculum-data.ts                # Export CANONICAL_SUBJECTS (228), UNIQUE_SUBJECT_COUNT (107)
│   │   ├── melcs-registry.ts                 # Raise groupMelcsIntoLessons max 20->30
│   │   └── subject-prompt-context.ts         # NEW: 7 domain archetypes + question cue classifier
│   └── components/
│       ├── AITutorDrawer.tsx                 # Adaptive quick-prompts/greeting, live trial days, replace Sparkles
│       ├── LessonList.tsx                    # Pass full context to AiPromptsFab, replace Sparkles
│       ├── LessonReaderModal.tsx             # Pass subjectSlug to prompts modal, replace Sparkles
│       ├── QuizRunner.tsx                    # Pass subject/question context to prompts modal, replace Sparkles
│       ├── SubjectCatalog.tsx                # Replace Sparkles
│       └── SubjectScopeView.tsx              # MELCs bundles + CG codes + Standards + live targetLessons, replace Sparkles
├── landing/
│   ├── actions/get-landing-stats.action.ts   # Merge live AdminConfig + canonical counts (107 / 3,878)
│   ├── constants/
│   │   ├── catalog-stats.ts                  # Derived baseline counts + Written-Work readiness copy
│   │   └── tracks-data.ts                    # All 9 tracks backed by CANONICAL_SUBJECTS + melcs-registry
│   └── components/
│       ├── HeroSection.tsx                   # Live trial days + honest DO 015 copy
│       ├── StatsBar.tsx                      # 4 derived cards (107, 3878, dynamic modules, dynamic trial)
│       ├── AboutSection.tsx                  # Honest Written-Work Readiness framing
│       ├── MelcsAlignmentSection.tsx         # NEW: Dedicated DepEd 3,878 MELCs section
│       ├── AcademicWorkflowDemo.tsx          # Refactored 5-step pipeline ("Select Subject" -> ...)
│       ├── CategorySection.tsx               # 9 tracks + centered hover arrows (no translate-x shift)
│       ├── TrackDetail.tsx                   # All canonical track subjects + real MELCs/lesson counts
│       ├── TrialNoticeSection.tsx            # Dynamic trialDurationDays & monthlyPricePhp
│       ├── CtaBanner.tsx                     # Dynamic trialDurationDays & counts
│       └── TermsOfService.tsx                # Dynamic trialDurationDays & honest DO 015 wording
├── settings/
│   ├── lib/public-config.server.ts           # NEW: Server-side getPublicPlatformConfig()
│   └── hooks/usePublicConfig.ts              # Live config query aligned with force-dynamic API
├── billing/components/PaymentCelebrationDialog.tsx  # Replace Sparkles
└── dashboard/components/
    ├── StudentDashboardView.tsx              # Pass full context to prompts, replace Sparkles, honest DO 015 copy
    └── TrialCountdownWidget.tsx              # Dynamic trialDurationDays in labels

shared/
├── hooks/useAiPromptsModalStore.ts           # Add subjectSlug & questionText to payload
└── components/ui/
    ├── AiPromptsHelpModal.tsx                # Consume getPromptTemplatesForContext()
    └── AiPromptsFab.tsx                      # Accept full AiPromptsModalPayload

tests/
├── unit/                                     # Existing 46 + new unit tests (prompts, dedup, no-sparkles, oauth, melcs)
├── integration/                              # NEW: RBAC, lesson-config cache, quiz-config settings, OAuth linking
└── e2e/                                      # NEW: Playwright specs (landing/scopes, register viewport, admin RBAC/contrast, AI prompts)

jest.config.ts                                # Multi-project (unit + integration + jsdom support)
playwright.config.ts                          # NEW: Playwright Chromium config
package.json                                  # Add test:unit, test:integration, test:e2e + Playwright/RTL devDeps
.github/workflows/ci.yml                      # Add test:unit, test:integration, test:e2e gates
.specify/memory/constitution.md               # Propose MINOR amendment v1.0.0 -> v1.1.0 (3-tier test pyramid)
```

**Structure Decision**: Retain the repository's Feature-Driven Architecture (FDA) across `features/<domain>/`, `shared/`, and thin `app/` routes, placing cross-tier integration and browser E2E suites directly under `tests/integration/` and `tests/e2e/` alongside existing `tests/unit/`.

## Complexity Tracking

| Violation / Structural Addition | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| New Prisma table `SubjectLessonOverride` + `CachedLesson.targetLessons` migration | Item #17 requires per-subject lesson count overrides and selective invalidation of mismatched AI-generated outlines without touching curated outlines | Storing a JSON map inside `AdminConfig` lacks per-subject row-level atomicity, clean querying, and audit tracking; `prisma db push` violates Constitution & Workspace Rule 10 |
| New test dependencies (`@playwright/test`, `@testing-library/react`, `@testing-library/jest-dom`, `jest-environment-jsdom`) + `MINOR` Constitution amendment | Item #15 requires real integration and browser E2E verification for viewport overflow (`1280×720`), WCAG contrast in light/dark themes, and RBAC redirects that Node-only Jest cannot catch | Node-only `fs.readFileSync` string assertions proved insufficient and allowed the contrast, overflow, and RBAC gaps to ship |
