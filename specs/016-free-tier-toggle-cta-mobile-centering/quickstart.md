# Phase 1 Quickstart & End-to-End Validation Guide

**Feature Branch**: `016-free-tier-toggle-cta-mobile-centering`  
**Date**: 2026-12-17  
**Contracts**:
- `specs/016-free-tier-toggle-cta-mobile-centering/contracts/free-tier-config-and-entitlements.md`
- `specs/016-free-tier-toggle-cta-mobile-centering/contracts/consolidated-cta-and-mobile-ui.md`
- `specs/016-free-tier-toggle-cta-mobile-centering/data-model.md`

---

## 1. Prerequisites & Database Sync

1. Ensure local PostgreSQL is running (`docker compose up -d` or local Postgres service).
2. Apply tracked Prisma migration (never `prisma db push`):
   ```powershell
   npx prisma migrate deploy
   npx prisma generate
   npx tsx prisma/seed.ts
   ```
3. Run full automated quality gates:
   ```powershell
   npx tsc --noEmit
   npm run lint
   npm run test:unit
   npm run test:integration
   npm run build
   npm run test:e2e
   ```

---

## 2. Validation Scenarios

### Scenario A — Free Tier All-Access Mode OFF (`Limited Free Tier`) & Direct-Link Enforcement (SC-001)
1. Sign in as `SUPER_ADMIN` (`admin@highschooltutor.ph`) and open `/admin/settings`.
2. Toggle **Free Tier All-Access Mode** **OFF**, verify `maxTrialSubjects = 3` and `maxFreeLessons = 3`, and click **Save Configuration**.
3. Verify `GET /api/v1/config` returns `allowFreeTierAllAccess: false`.
4. Visit `/` (unauthenticated) and confirm Hero CTA (`Start Free Account`), StatsBar Card 4 (`Limited Free Tier`), and `TrialNoticeSection` reflect the persistent Limited Free Tier (no `"30-Day Full Access Trial"` promise).
5. Sign in as an unsubscribed `STUDENT` account created more than 30 days ago (or with an `EXPIRED` trial record):
   - Open `/dashboard`: Confirm `TrialCountdownWidget` shows `"Limited Free Tier — Active"` (NOT `"Trial Expired"`).
   - Open `/curriculum`: Confirm Limited Free Tier banner (`X / 3 Free Subjects Used • Lessons 1–3 Free`).
   - Open an enrolled subject (e.g., `/curriculum/g7-q1-math`): Confirm header badge says `"Limited Free Tier"`, Lessons 1–3 are unlocked, Lessons 4+ show `"Premium Tier"` lock, and `"Take Quarterly Exam"` triggers UpgradeModal.
   - Open `/curriculum/g7-q1-math/lesson/1` and start a Practice Quiz (`/curriculum/g7-q1-math/quiz/1`): Confirm Lesson 1 reading, Markdown/PDF download, Practice Quiz, English/Taglish switching, and `"Ask AI Tutor"` work without `"TRIAL_EXPIRED"` lockouts.
   - Attempt to select Cebuano / Ilocano in `TranslationControls`: Confirm UpgradeModal opens; verify `batchTranslateAction` rejects non-English/Taglish dialects with `DIALECT_PREMIUM_REQUIRED`.
   - Navigate directly to `/curriculum/g7-q1-math/lesson/4`, `/curriculum/g7-q1-math/quiz/4`, `/curriculum/g7-q1-math/exam`, and a 4th un-enrolled subject `/curriculum/<4th-slug>/lesson/1`: Confirm direct navigation redirects cleanly to `?upgrade=true` and opens UpgradeModal without enrolling the 4th subject.

### Scenario B — Toggling Free Tier All-Access Back ON & Paid Subscriber Invariance (SC-001, SC-002)
1. As `SUPER_ADMIN` in `/admin/settings`, toggle **Free Tier All-Access Mode** back **ON** and click **Save Configuration**.
2. Verify `GET /api/v1/config` returns `allowFreeTierAllAccess: true` and `/` immediately restores `"Start {N}-Day Free Trial"` copy.
3. Verify an unsubscribed student within the trial window immediately regains access to Lesson 4+, 4th subjects, Exam Mode, and regional dialects; verify an expired account transitions back to Trial Expired hard-lock.
4. Sign in as a paid active subscriber (`juan.delacruz@deped.gov.ph`) and confirm unrestricted access across subjects, Lesson 4+, Exam Mode, and all dialects under BOTH ON and OFF toggle states.

### Scenario C — Consolidated Single Primary CTA + Actions Menu Across 4 Toolbars (SC-003)
Inspect on both Desktop (`1280×800`) and Mobile (`390×844`):
1. **Subject Page Header** (`/curriculum/g7-q1-math`): Only `"Take Quarterly Exam"` (or `"Take Semester Exam"` on `/curriculum/g11-s1-genmath`) + `"Actions"` trigger appear; opening `"Actions"` shows `"Exam History"` (with badge when attempts exist), `"Upgrade Plan"` (hidden for subscribers/admins), and `"Sync Progress"`; caption (`30 Items • 60 mins`) aligns underneath.
2. **Lesson Reader Header** (`/curriculum/g7-q1-math/lesson/1`): Only `"Take Practice Quiz"` + `"Actions"` trigger appear in `[data-lesson-toolbar]`; opening `"Actions"` shows `"Download PDF Handout"`, `"Download Markdown"`, and `"AI Study Prompts"`. Bottom stepper remains separate.
3. **Quiz Study Mode Bar** (`/curriculum/g7-q1-math/quiz/1?mode=study&count=5`): Alongside `TranslationControls`, only `"Ask AI Tutor"` + `"Actions"` trigger appear; opening `"Actions"` reveals `"AI Study Prompts"`. Verify Exam Mode (`/curriculum/g7-q1-math/exam`) hides both `"Ask AI Tutor"` and `"Actions"`.
4. **Completion Footer**:
   - After finishing a Practice Quiz: `"Back to Lessons"` is the single primary button; `"Actions"` contains `"Retake Quiz (5 Qs)"` and `"Change Options"`.
   - After finishing a Term Exam: `"Back to Lessons"` is the single primary button; `"Actions"` contains `"Retake Exam"` only (`"Change Options"` omitted).
5. Confirm `0` horizontal overflow (`scrollWidth <= innerWidth`), every Actions popup renders inside viewport bounds on `390×844`, and menu items meet `>= 44px` touch target height on mobile.

### Scenario D — Symmetrical Mobile Modal Gutters & Viewport Containment (SC-004)
At `390×844` and `360×640`:
1. Open `"Take Quiz"` on Subject Page (`/curriculum/g7-q1-math`), `"Take Practice Quiz"` on Lesson Reader (`/curriculum/g7-q1-math/lesson/1`), `"AI Study Prompts"`, and `"Upgrade Plan"` (`CheckoutModal`).
2. Measure each dialog's bounding box: confirm `leftMargin >= 16px`, `rightMargin >= 16px`, `|leftMargin - rightMargin| <= 2px`, all four rounded corners visible, and modal height fits inside viewport (`<= viewportHeight - 32px`) with scrollable controls reachable.

### Scenario E — Centered Mobile Loading & Completion Cards + Optically Centered Score Fraction (SC-005)
At `390×844`:
1. Trigger a new Practice Quiz (`/curriculum/g7-q1-math/quiz/1?mode=study&count=5`) and inspect `[data-testid="quiz-loading-card"]`: confirm horizontal centering (`|leftMargin - rightMargin| <= 2px`) and vertical centering within the content viewport.
2. Submit the Practice Quiz and inspect `[data-testid="quiz-completion-card"]` (`"Practice Completed!"`): confirm horizontal centering (`|leftMargin - rightMargin| <= 2px`) and vertical centering within the content viewport.
3. Submit a Term Exam (`/curriculum/g7-q1-math/exam`) and inspect `[data-testid="quiz-completion-card"]` (`"Exam Completed!"`): confirm horizontal centering cleanly above `ExamReview` without excessive top gap.
4. Inspect `[data-testid="score-fraction"]` on both single-digit and double-digit scores: confirm its horizontal center is within `<= 2px` of the card's horizontal center and numerator/slash/denominator share a clean horizontal baseline.
