# Quickstart Validation Guide: DepEd MELCs Curriculum Alignment & Admin Exam Mode Configuration

**Feature**: `011-melcs-curriculum-exam-config` | **Date**: 2026-12-03

## Prerequisites
1. Local PostgreSQL instance running (`docker compose up -d`).
2. Environment configured with valid `DATABASE_URL` and `GEMINI_API_KEY`.
3. Dependencies installed (`npm install`).

## 1. Apply Database Migration & Build MELCs Index
```powershell
npx prisma migrate deploy
npx prisma generate
npm run melcs:build
```
**Expected Outcome**:
- Migration adds `examModeQuestionCount` (default `30`), `examModeTimeLimitMinutes` (default `60`) on `admin_config`; `timeLimitMinutes` & `expiresAt` on `quiz_sessions`; and `melcVersion` / `isAdminCurated` / MELC metadata on lesson & quiz cache tables.
- `melcs:build` outputs `features/curriculum/data/melcs-index.json` and reports 100% coverage across all canonical JHS (G7–G10 Q1–Q4) and SHS subjects with 0 unmapped errors.

## 2. Run Automated Test Suite & Static Checks
```powershell
npm test
npm run lint
npm run build
```
**Expected Outcome**:
- Unit tests verify:
  - MELCs parser & registry coverage across all 16 files, MAPEH 4-component aggregation, GAS parent mappings, and 100% period MELC assignment into lessons.
  - Prompt builders strictly embed MELCs & CG codes (Lesson Outline, Lesson Material, Quiz Maker, AI Tutor).
  - Quiz batch generation & top-up deduplication (24 → 30 / 40 items).
  - Exam Mode server-side lock ignoring tampered client count, `SUPER_ADMIN`-only settings PATCH RBAC, and timer deadline enforcement / idempotent submission.
  - Curation protection (`isAdminCurated: true` never silently overwritten).
- Zero TypeScript, ESLint, or Next.js build errors.

## 3. Validate Batch Pre-Generation (Dry Run & Single Subject)
```powershell
npx tsx scripts/pregenerate-melcs-lessons.ts --subject=g7-q1-math --dry-run
npx tsx scripts/pregenerate-melcs-lessons.ts --subject=g7-q1-math
```
**Expected Outcome**:
- Dry run lists all grouped MELC lessons for Grade 7 Q1 Math without mutating DB.
- Live run generates MELCs-grounded `CachedLesson` and `LessonMaterial` entries tagged `melcVersion = "melcs-v1"`, skips any `isAdminCurated = true` lessons, and reports completion summary.

## 4. End-to-End Manual Walkthrough
1. **Student MELCs Lesson Experience**:
   - Open `/curriculum/g7-q1-math` and `/curriculum/g9-q1-mapeh` and `/curriculum/g12-s2-abmeco`.
   - Confirm each lesson card shows DepEd MELC CG code badges.
   - Click **View Lesson** on a pre-generated lesson → loads in `< 2s` with explicit DepEd MELCs alignment panel and quiz-ready structured guide.
   - Click **AI Prompts for this Lesson** → verify copyable templates include the active lesson's exact DepEd MELCs.
   - Open a non-pre-generated lesson → confirm on-demand MELCs AI generation runs cleanly and caches for instant second load.
2. **Super Admin Exam Mode Configuration & Tamper Proofing**:
   - Log in as `SUPER_ADMIN`, open `/admin/settings`, verify default **Exam Mode Item Count = 30** and **Exam Mode Time Limit = 60 mins**. Update to e.g. `35` items and `45` minutes and save.
   - Log in as Standard `ADMIN`, open `/admin/quiz-config` → verify Exam Mode banner shows `35 items · 45 mins` as read-only and `PATCH /api/v1/admin/settings` returns `403`.
   - Log in as subscribed student, click **Take Quiz** on any lesson → verify Study Mode still lets you pick `5/10/15/20`, while Exam Mode shows `Fixed 35 Items · 45 mins (Set by Admin)`.
   - Navigate directly to `/curriculum/g7-q1-math/quiz/1?mode=exam&count=5` → verify session starts with **35 unique questions** (auto-topping-up the cached pool if needed) and a live `45:00` countdown timer.
   - Set time limit to `1` minute as `SUPER_ADMIN`, start a fresh exam, wait for `00:00` → confirm automatic submission and DepEd DO 015 s. 2026 transmuted grade calculation.
3. **Manual Curation Protection**:
   - Edit Lesson 1 in `/admin/lessons` and save (`isAdminCurated = true`).
   - Run **Generate All MELCs Lessons** for that subject → verify Lesson 1 is preserved.
   - Click **AI Gen** on Lesson 1 → verify confirmation prompt warns before overwriting manual edits.
