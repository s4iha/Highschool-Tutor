# Quickstart Validation Guide: Paginated Exam Review, Exam History, Comprehensive Lessons & Mobile Polish

**Feature**: `015-exam-review-lessons-mobile`  
**Date**: 2026-12-16

---

## 1. Prerequisites

1. Repository checked out on branch `015-exam-review-lessons-mobile`.
2. PostgreSQL running locally (`docker compose up -d`) and Prisma client generated (`npx prisma generate`). **No new Prisma migration is required** for this feature.
3. Dependencies installed (`npm ci` / `npm install`).

---

## 2. Automated Verification Gates (3-Tier TDD Pyramid + Build/Lint/Typecheck)

Run all mandatory quality gates after implementation:

```bash
# Tier 1: Isolated Unit Tests (ExamReview pagination + store, MELCs v2 version split, lesson markdown export/sections, prompt structure)
npm run test:unit

# Tier 2: Integration Tests (POST /api/v1/curriculum/quiz-sessions/[sessionId]/progress auth/ownership/completed-guard, lesson upgrade & curation preservation)
npm run test:integration

# Static Type Safety, Linting & Production Build
npx tsc --noEmit
npm run lint
npm run build

# Tier 3: Real-Browser Playwright End-to-End Tests (desktop + 390x844 mobile viewport)
npm run test:e2e
```

---

## 3. End-to-End Validation Scenarios

### Scenario A — Paginated Exam Answer Review & Accidental Tab-Close Recovery (US1)
1. Sign in as a student (or register a new trial account) and launch a Quarterly Exam at `/curriculum/g7-q1-math/exam`.
2. Verify that while unsubmitted, selecting an answer triggers:
   - The `beforeunload` confirmation guard if attempting to reload/close.
   - An immediate keepalive/beacon request to `POST /api/v1/curriculum/quiz-sessions/<sessionId>/progress` upon `pagehide` or `visibilitychange` (`hidden`), preserving the latest answer even within milliseconds of selection.
3. Reload or reopen the session and confirm the selected answer and question index are restored.
4. Submit the exam (leaving at least one item blank) and inspect `ExamReview`:
   - Confirm up to **5 items per page** are shown with **Previous**, **Next**, numbered page buttons, and the quick item-jump dropdown.
   - Jump to an item on Page 3, then toggle **"Wrong only"** and confirm pagination recalculates and resets to **Page 1** while preserving original 1-based `Item #N` numbers.
   - Close the tab, return to `/curriculum/g7-q1-math`, click **"Exam History"**, and reopen the attempt's paginated Answer Review.

### Scenario B — Dedicated Exam History Page & Aligned Subject Header CTA (US2)
1. Visit `/curriculum/g7-q1-math` (JHS) and `/curriculum/g11-s1-genmath` (SHS) on desktop (`1280×800`) and mobile (`390×844`).
2. Confirm **"Take Quarterly Exam"** / **"Take Semester Exam"**, **"Exam History"** (with attempt/best pill), and **"Sync"** align on a single row on desktop and wrap cleanly on mobile, with item count and duration shown in a subtle caption rather than inside the CTA button.
3. Confirm no inline `ExamHistoryCard` clutters the subject body.
4. Click **"Exam History"** -> `/curriculum/<slug>/exam/history` and verify Best Score, Latest Score, DepEd DO 015 s. 2026 transmuted grades, attempt list, **"Review Answers"**, and **"Retake Exam"**.

### Scenario C — Full-Page Lesson Reader, `melcs-v2` Auto-Upgrade & Downloads (US3)
1. Click **"View Lesson"** on Lesson 1 of `/curriculum/g7-q1-math` -> navigates to `/curriculum/g7-q1-math/lesson/1`.
2. Confirm comprehensive sections render (DepEd MELCs alignment header, Learning Objectives, Core Concepts, Philippine-Context Worked Examples, Common Pitfalls & Study Tips, Key Takeaways, Self-Check Questions) with sticky/collapsible Table of Contents and **"Take Practice Quiz"** CTA.
3. Verify an existing uncurated `"melcs-v1"` `LessonMaterial` row upgrades to `"melcs-v2"`, while an `isAdminCurated: true` lesson remains unmodified, and `CachedLesson`/`CachedQuiz` remain at `"melcs-v1"`.
4. Click **"Download Markdown"** -> confirms `.md` file downloads with lesson content & MELC metadata.
5. Click **"Download PDF Handout"** (including while dark mode is enabled) -> confirms print preview forces black-on-white typography, renders KaTeX math and DepEd header, and hides navigation chrome.
6. Attempt to visit `/curriculum/g7-q1-math/lesson/4` as an unsubscribed/non-trial user -> confirms server-side redirect to `/curriculum/g7-q1-math?upgrade=true&lesson=4`.

### Scenario D — Site-Wide Mobile-Friendly Audit (`390×844`) (US4)
1. Inspect `/`, `/login`, `/register`, `/dashboard`, `/curriculum`, `/curriculum/g7-q1-math`, `/curriculum/g7-q1-math/lesson/1`, `/curriculum/g7-q1-math/quiz/1`, `/curriculum/g7-q1-math/exam`, `/curriculum/g7-q1-math/exam/history`, and `/admin` routes (`/admin`, `/admin/students`, `/admin/lessons`, `/admin/quiz-config`, `/admin/announcements`, `/admin/team`, `/admin/settings`) at `390×844`.
2. Verify `document.documentElement.scrollWidth <= window.innerWidth` across all routes, `>= 44px` touch targets on primary mobile controls, and smooth horizontal scrolling inside `.katex-display` and admin/student table wrappers.

---

## 4. Reference Links

- Data Model & Version Split: [data-model.md](./data-model.md)
- Progress Beacon API Contract: [contracts/quiz-progress-api.md](./contracts/quiz-progress-api.md)
- Lesson Upgrade & Export Contract: [contracts/lesson-material-and-export.md](./contracts/lesson-material-and-export.md)
- UI Routes & Mobile Audit Matrix: [contracts/ui-routes-and-components.md](./contracts/ui-routes-and-components.md)
