# Task 040 - Platform UX, Strict RBAC, MELCs Alignment & Quality Overhaul

**Skills to be used**: `senior-backend`, `security-and-hardening`, `systematic-debugging`, `frontend-ui-engineering`, `design-taste-frontend`, `color-theory`, `dark-mode-generation`, `prompt-engineering-patterns`, `test-driven-development`, `ci-cd-and-automation`, `code-review-and-quality`

## Description

Implement the 17-item overhaul specified in `specs/013-platform-ux-rbac-melcs/spec.md` and `specs/013-platform-ux-rbac-melcs/tasks.md` across authentication, strict Admin vs Super Admin RBAC, deduplicated subject pickers, quiz answer light/dark contrast, configurable per-subject lesson counts with selective cache invalidation, honest DepEd Written-Work & Exam Readiness positioning, MELCs landing showcase & consolidated 5-step learning pipeline, live settings sync, MELCs-driven track/subject scopes, adaptive AI prompt templates & chatbot quick-prompts, context-accurate iconography (zero `Sparkles`), viewport-fit non-scrollable registration form, and a three-tier TDD test pyramid (Unit + Integration + Playwright E2E) + CI & Constitution `v1.1.0`.

## Verification Checklist

- [x] Google OAuth `CODE: invalid_code` fixed (`baseURL`, `trustedOrigins`, `prompt: "select_account"`, `accountLinking`, single-flight lock, friendly `/login` recovery & diagnostics)
- [x] Registration form fits `1280×720` and `1440×900` viewports without internal or vertical scrolling
- [x] Strict Admin RBAC enforced (`ADMIN` restricted to Overview & KPIs, Lesson Directory & Config, Quiz Config, and Announcements; `SUPER_ADMIN` owns Students & Subs, Team & Roles, Pricing & Guardrails)
- [x] Quiz Configuration correct answer text passes WCAG AA (`>= 4.5:1`) in both light and dark modes
- [x] Subject dropdown deduplicated (`324 → 228` canonical offerings, `107` unique subjects, legacy slug lookup preserved)
- [x] Global + per-subject Lessons-Per-Subject configuration added in `/admin/lessons` (`1..30`) with selective non-curated cache invalidation
- [x] Landing metrics (`107` subjects, `3,878` MELCs, dynamic modules, dynamic trial days), new MELCs section, 5-step Learning Pipeline (`Select Subject` first), centered hover arrows across 9 tracks, live trial/pricing sync, and MELCs-backed `/tracks/[id]` & `/subjects/[slug]` scopes
- [x] DepEd DO 015 s. 2026 framed as Written-Work & Exam Readiness Estimator publicly while preserving internal quiz transmutation
- [x] Subject- & question-adaptive AI Study Prompts & AI Tutor quick-prompts/greetings with zero `formula`/`solution` leaks on humanities/languages
- [x] Zero `Sparkles` icon usages remain across the entire UI codebase
- [x] Three-tier test pyramid (`test:unit`, `test:integration`, `test:e2e`), CI gates, `npm run lint`, `npx tsc --noEmit`, and `npm run build` pass cleanly without errors
