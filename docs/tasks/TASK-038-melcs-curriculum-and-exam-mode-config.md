# Task 038 - DepEd MELCs Curriculum Alignment & Admin Exam Mode Configuration

**Skills to be used**: `migration`, `senior-backend`, `prompt-engineer`, `prompt-engineering-patterns`, `security-and-hardening`, `frontend-ui-engineering`, `design-taste-frontend`, `color-theory`, `dark-mode-generation`, `test-driven-development`, `verify-and-stop`

## Description

Implement authentic Philippine Department of Education (DepEd) Most Essential Learning Competencies (MELCs) curriculum grounding across all Junior High (Grades 7–10, Quarters 1–4) and Senior High (Grades 11–12 across Core, Applied, STEM, ABM, HUMSS, GAS, Arts & Design, Sports, and TVL tracks) subjects using `docs/resources/MELCS/` as the authoritative source of truth, alongside tamper-proof Super Administrator Exam Mode configuration (default 30 items, 60-minute timer, non-editable by students) and curation-protected batch pre-generation.

## Verification Checklist

- [x] All 16 `docs/resources/MELCS/*.md` files compiled into `features/curriculum/data/melcs-index.json` with 100% canonical subject catalog coverage
- [x] Additive Prisma schema changes and formal SQL migration applied cleanly
- [x] All 4 Gemini prompts (Lesson Outline, Lesson Material, Quiz Maker, AI Tutor) and `AiPromptsHelpModal` strictly grounded in DepEd MELCs & CG codes
- [x] Quiz bank generation supports 15-item batching, `>= 30` unique items, and automatic deduplicated top-up
- [x] Super Admin Exam Mode config (default 30 items, 60 mins) enforced strictly server-side with live countdown and deadline auto-submit
- [x] Batch pre-generation CLI and Admin bulk refresh preserve manually curated (`isAdminCurated: true`) content unless confirmed
- [x] DepEd MELCs CG code badges and alignment panel visible on Lesson cards and Lesson Reader
- [x] TypeScript (`tsc --noEmit`), ESLint (`npm run lint`), Jest (`npm test`), and Next.js build (`npm run build`) pass cleanly without errors
