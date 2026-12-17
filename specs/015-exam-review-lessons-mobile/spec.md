# Feature Specification: Paginated Exam Review, Dedicated Exam History, Comprehensive Downloadable Lessons & Mobile-Friendly Polish

**Feature Branch**: `015-exam-review-lessons-mobile`

**Created**: 2026-12-16

**Status**: Draft

**Input**: User description: "2. MUST improve the exam Answer Review & Explanations section/page since it displays all the answer in a single page without pagination. Additionally, the student should also have the attempt history of the examinations they have taken. It should also handle edge cases wherein the student accidentally closes the tab when/after answering the quiz/exam. I think it is better to make the 'Quarterly Exam History' section into a separate model/page rather than inlining and displaying the whole component in the subject catalog. 3. Fix the 'Take Quarterly Exam' CTA button by making it smaller and aligning its position. 4. MUST ensure that every pages are mobile friendly. 5. The higher ups suggested that the lessons should be downloadable, does it mean that the lessons must be more comprehensive rather than a summarized version of the lesson? I already provided the MELCS guide so creating a much more complete and comprehensive lesson is no biggie right? 6. Enhance more how the lessons are displayed."

## Clarifications

### Session 2026-12-16 (grill-me interview)

- Q: How should Exam Answer Review pagination work? → A: Paginated 5 items per page with Previous/Next controls, page numbers, a quick jump/filter bar, and the "Wrong only" filter resetting to page 1.
- Q: Where should Quarterly/Semester Exam History live? → A: A dedicated Exam History page per subject, reached via a compact "Exam History" button (showing attempt count / best score pill) next to "Take Quarterly Exam" on the subject page; remove the inline history list from the subject page.
- Q: How should the "Take Quarterly Exam" button size and alignment be fixed? → A: Shorten the button label to "Take Quarterly Exam" (or "Take Semester Exam"), place Exam CTA, History, and Sync in one aligned single row on desktop (and a clean wrapping row on mobile), and move the item count & duration metadata to a subtle caption or inside the exam page.
- Q: How should lessons be displayed? → A: Move from the cramped modal to a dedicated full-page Lesson Reader with structured sections, clear typography, callout cards, table of contents / jump navigation, Download controls, and a "Take Practice Quiz" CTA.
- Q: What download format and access rules should apply to lessons? → A: Formatted PDF handout (print-optimized layout preserving math notation, tables, and DepEd MELCs headers with forced light print styling and no app chrome) plus optional Markdown download. Access matches lesson entitlement (subscribed, active trial, or free lessons 1–3; locked lessons remain gated).
- Q: How should existing shorter AI-generated lessons transition to comprehensive MELCs modules? → A: Bump lesson depth version so existing non-curated AI-generated summaries automatically upgrade to comprehensive modules on next view, while preserving admin-curated lessons untouched.
- Q: What is the scope of the mobile-friendly audit? → A: All core public & student routes (Landing, Auth, Dashboard, Curriculum Catalog, Subject Page, Lesson Reader, Quiz/Exam, Answer Review, Exam History) plus Admin sidebar/tables at `390×844` mobile with zero horizontal overflow and `≥ 44px` touch targets.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Paginated Exam Answer Review & Accidental Tab-Close Recovery (Priority: P1)

After completing a Quarterly or Semester Exam (or reopening a past attempt), a student reviews their answers 5 items per page with Previous/Next navigation, numbered page controls, a quick item-jump bar, and a "Wrong only" filter that resets to page 1. If the student accidentally closes the browser tab while answering or right after submitting, their latest answers are preserved without data loss, an accidental-close warning prompts them during an active attempt, and any submitted attempt remains immediately reviewable from Exam History.

**Why this priority**: Reviewing 30+ exam items on a single unpaginated page is overwhelming on both desktop and mobile, and losing unsaved answers or losing access to a just-submitted review after closing a tab undermines trust in graded assessments.

**Independent Test**: Complete a 15-item exam, verify page 1 shows items 1–5 with page controls (`1`, `2`, `3`), toggle "Wrong only" and verify pagination recalculates and resets to page 1. Start another exam, answer an item, immediately close or reload the tab, and verify the answer is retained and the exam resumes cleanly; submit and close the tab, then reopen the review from Exam History.

**Acceptance Scenarios**:

1. **Given** a completed exam with more than 5 items, **When** the Answer Review loads, **Then** up to 5 items are displayed per page with Previous/Next buttons, page indicators, and a quick jump bar preserving original 1-based item numbers.
2. **Given** the student is on page 3 of Answer Review, **When** they toggle "Wrong only", **Then** the review filters to incorrect and unanswered items, resets to page 1, and recalculates the total page count.
3. **Given** an active quiz or exam in progress, **When** the student answers an item and immediately closes or hides the tab, **Then** the browser warns against accidental departure (during active sessions) and flushes the latest answers so reopening resumes with zero lost answers.
4. **Given** a student submits an exam and closes the tab before finishing review, **When** they return to the subject and open Exam History, **Then** the completed attempt is listed and opens directly to the paginated Answer Review.

---

### User Story 2 - Dedicated Exam History Page & Aligned Subject Header CTA (Priority: P1)

On a subject page, the student sees a clean, aligned single-row action bar on desktop (and tidy compact row on mobile) containing a concise "Take Quarterly Exam" (or "Take Semester Exam") button, a compact "Exam History" button (with attempt count or best-score indicator), and the "Sync" button—with item count and duration shown as subtle caption metadata rather than stretching the button. The bulky inline Exam History card is removed from the subject catalog page; clicking "Exam History" opens a dedicated subject Exam History page showing Best Score, Latest Score, all past attempts (paginated if many), and direct "Review Answers" and "Retake Exam" actions.

**Why this priority**: Keeps the subject catalog uncluttered, fixes the misaligned and oversized header buttons visible on desktop and mobile, and gives exam attempts a clean, scalable home.

**Independent Test**: Open a Junior High and Senior High subject page on both desktop and mobile, verify "Take Quarterly/Semester Exam", "Exam History", and "Sync" align cleanly with no inline history card cluttering the lesson list, click "Exam History", and verify the dedicated history page displays Best/Latest scores and opens past attempts' paginated Answer Review.

**Acceptance Scenarios**:

1. **Given** a student viewing a subject page on desktop, **When** the header renders, **Then** "Take Quarterly Exam" (or "Take Semester Exam"), "Exam History", and "Sync" sit on a single aligned row without wrapping awkwardly, and exam item count/time limit appear as concise caption metadata.
2. **Given** a student viewing a subject page, **When** they inspect the page body, **Then** no full inline Exam History card is embedded above the lessons; instead, clicking "Exam History" navigates to the dedicated Exam History page for that subject.
3. **Given** a student on the dedicated Exam History page, **When** they have completed one or more attempts, **Then** Best Score, Latest Score, DepEd DO 015 s. 2026 transmuted grades, attempt timestamps, "Review Answers", and "Retake Exam" are clearly presented (and an encouraging empty state appears if none have been taken yet).

---

### User Story 3 - Comprehensive MELCs Study Lessons & Full-Page Lesson Reader with Downloads (Priority: P1)

Instead of reading a brief summary inside a cramped modal dialog, a student clicks "View Lesson" and opens a dedicated, full-page Lesson Reader displaying a comprehensive, self-contained DepEd MELCs study module (Learning Objectives & MELC Targets, Detailed Concept Explanations, Philippine-Context Worked Examples, Common Pitfalls & Study Tips, Key Takeaways Summary, and Self-Check Questions) with structured section cards, clear typographic hierarchy, a Table of Contents / section jump navigation, and a prominent "Take Practice Quiz" action. Entitled students can download the lesson as a print-formatted PDF handout (preserving mathematical notation, tables, and DepEd MELCs headers) or as a clean Markdown file. Existing AI-generated summarized lessons automatically upgrade to comprehensive modules on next view, while admin-curated lessons remain untouched.

**Why this priority**: Higher-ups explicitly requested downloadable lessons, and a downloadable study handout must be comprehensive and well-presented—not a short summary in a small modal—to deliver real offline study value.

**Independent Test**: Open Lesson 1 of any subject, verify it opens in the full-page Lesson Reader with structured comprehensive sections, MELCs alignment card, Table of Contents, and both PDF handout export and Markdown download; verify locked Lesson 4+ remains gated for unentitled free users; verify an admin-curated lesson is not overwritten during automatic upgrade.

**Acceptance Scenarios**:

1. **Given** a student clicks "View Lesson" on an unlocked lesson, **When** the Lesson Reader opens, **Then** it renders as a dedicated full-page experience with DepEd MELCs alignment header, Table of Contents, styled section callouts, readable typography, worked examples, key takeaways, and a "Take Practice Quiz" action.
2. **Given** an existing AI-generated summarized lesson in storage (not admin-curated), **When** a student opens it under the updated lesson depth standard, **Then** the platform upgrades it to a comprehensive MELCs-grounded study module while leaving admin-curated lessons preserved as authored.
3. **Given** an entitled student viewing a lesson, **When** they choose "Download PDF Handout", **Then** a clean, print-optimized handout opens/prints with DepEd subject/grade/quarter/MELC header, rendered math formulas, forced light ink styling, and no navigation chrome or buttons.
4. **Given** an entitled student viewing a lesson, **When** they choose "Download Markdown", **Then** a `.md` file named after the subject and lesson downloads cleanly with the full lesson content and MELC metadata.
5. **Given** an unentitled student attempting to open or download a locked lesson, **When** they access that lesson, **Then** they are gated by the existing upgrade prompt and cannot download the locked material.

---

### User Story 4 - Site-Wide Mobile-Friendly Audit & Polish (Priority: P2)

Every core public, student, and admin page—Landing, Login/Register, Student Dashboard, Curriculum Catalog, Subject Page, Full-Page Lesson Reader, Quiz/Exam Runner, Paginated Answer Review, Exam History, and Admin Portal navigation/tables—renders cleanly on narrow mobile viewports (`390×844` iPhone) with zero horizontal overflow, readable non-overlapping headers/badges, responsive tables/cards, and `≥ 44px` comfortable touch targets on primary interactive controls.

**Why this priority**: Most Filipino high school students study primarily on smartphones; eliminating mobile overflow, squished headers, and cramped tap targets across all routes ensures consistent usability everywhere.

**Independent Test**: Render every core public, student, and admin route at `390×844` viewport; verify zero horizontal overflow (`document scroll width ≤ viewport width`), zero clipped buttons or overlapping header text, clean mobile navigation drawers, and comfortable touch targets.

**Acceptance Scenarios**:

1. **Given** a student on a `390×844` mobile screen navigating Dashboard, Curriculum Catalog, Subject Page, Lesson Reader, Quiz/Exam Runner, Answer Review, and Exam History, **When** each page loads, **Then** there is zero horizontal page overflow and all headers, badges, and action buttons fit within the viewport without clipping.
2. **Given** an administrator on a `390×844` mobile screen viewing Admin Portal pages, **When** they open navigation or data tables, **Then** the sidebar collapses cleanly into a mobile menu and data tables scroll smoothly within contained wrappers without breaking page layout.

---

### Edge Cases

- **Tab closed within milliseconds of selecting an answer**: Unsaved answers are flushed immediately on page hide/unload so the resumed session never drops the last selected option.
- **Tab closed while Exam submission is in flight**: Server-side submission completes idempotently; reopening the subject shows the attempt in Exam History ready for paginated review.
- **Exam with 100% score and "Wrong only" active**: Pagination hides cleanly and displays the "Perfect score! All items answered correctly." state with a "Show all items" reset button.
- **Exam with 5 or fewer items (or ≤ 5 wrong items)**: Pagination controls hide or display a single page cleanly without empty trailing pages.
- **Very long math formulas or wide tables in Lesson Reader on mobile**: Tables and display equations scroll horizontally inside their own container without pushing the whole page past `390px`.
- **Printing/PDF export while dark mode is enabled**: Print layout forces crisp black-on-white typography and clean page breaks regardless of the student's active screen theme.
- **Admin-curated lesson preservation**: Upgrading AI-generated lessons to comprehensive depth never overwrites any lesson marked as admin-curated.
- **Slow generation on first comprehensive lesson load**: Clear loading skeleton and status message inform the student while the comprehensive module is being prepared.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Exam Answer Review MUST paginate items at 5 items per page with Previous/Next controls, numbered page buttons, and a quick item-jump / filter bar preserving original 1-based item numbers.
- **FR-002**: Toggling the "Wrong only" filter in Answer Review MUST recalculate page count and reset to page 1.
- **FR-003**: Active quiz and exam sessions MUST flush pending progress immediately on tab hide/close and warn before accidental departure while unsubmitted; completed attempts MUST remain accessible for review from Exam History even if the tab was closed during or right after submission.
- **FR-004**: System MUST remove the inline Quarterly/Semester Exam History card from the subject lesson list and provide a dedicated per-subject Exam History page reachable via a compact "Exam History" button on the subject header.
- **FR-005**: The subject header MUST display a concise "Take Quarterly Exam" (JHS) or "Take Semester Exam" (SHS) button aligned on a single row with "Exam History" and "Sync" on desktop (and cleanly wrapped on mobile), moving item count and time limit metadata outside the button text.
- **FR-006**: System MUST replace the cramped lesson modal with a dedicated full-page Lesson Reader featuring structured sections, DepEd MELCs alignment header, Table of Contents / section jump links, clear typographic hierarchy, callout boxes, and a "Take Practice Quiz" CTA.
- **FR-007**: Generated study lessons MUST be comprehensive, self-contained DepEd MELCs modules (learning objectives, detailed concept explanations, Philippine-context worked examples, common mistakes/tips, key takeaways, and self-check questions) rather than brief summaries.
- **FR-008**: Existing non-curated generated lesson summaries MUST automatically upgrade to comprehensive modules upon next access, while admin-curated lessons MUST be preserved untouched.
- **FR-009**: Entitled students (subscribed, active trial, or free lessons 1–3) MUST be able to download any unlocked lesson as a print-optimized PDF handout (preserving math notation, tables, and DepEd MELCs headers with forced light print styling and no app chrome) and as a Markdown (`.md`) file; locked lessons MUST remain gated.
- **FR-010**: All core public, student, and admin pages (Landing, Auth, Dashboard, Curriculum Catalog, Subject Page, Lesson Reader, Quiz/Exam Runner, Answer Review, Exam History, and Admin Portal) MUST render at `390×844` mobile with zero horizontal page overflow, non-overlapping headers/badges, contained scrollable tables/equations, and `≥ 44px` touch targets on primary mobile controls.

### Key Entities

- **Comprehensive Lesson Module**: A full DepEd MELCs-grounded instructional document for a subject lesson containing title, summary, structured multi-section body, key takeaways, MELC codes/competencies, depth version marker, and admin-curated protection flag.
- **Subject Exam History View**: Per-subject collection of a student's completed Quarter/Semester exam attempts with Best Score, Latest Score, DepEd DO 015 s. 2026 transmuted grades, and direct links to paginated Answer Review.
- **Paginated Answer Review State**: Ephemeral client view state tracking current page (`1..N`, 5 items per page) and the "Wrong only" filter for a given completed exam session.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of Exam Answer Reviews with more than 5 items display at most 5 items per page with working Previous/Next, page indicators, and filter reset to page 1.
- **SC-002**: 0 answers are lost when a student selects an answer and closes or reloads the tab, and 100% of submitted attempts remain reopenable from the dedicated Exam History page.
- **SC-003**: 100% of newly generated or upgraded non-curated lessons contain all structured comprehensive sections grounded in the lesson's official DepEd MELCs, while 100% of admin-curated lessons remain unmodified.
- **SC-004**: 100% of entitled students can export a clean print-ready PDF handout and `.md` download for any unlocked lesson in under 3 clicks, with 0 navigation chrome or dark-mode ink issues on printed output.
- **SC-005**: 100% of audited public, student, and admin pages exhibit `0` horizontal page overflow and `0` clipped primary buttons at `390×844` mobile viewport.

## Assumptions

- Existing DepEd MELCs index provides authoritative competency bundles for all 228 canonical JHS/SHS subjects.
- Print-optimized PDF handout export (with preserved math notation and forced black-on-white print typography) alongside direct `.md` download satisfies downloadable lesson needs without heavy client-side document builders.
- Existing subscription, 30-day trial, and free-lesson (Lessons 1–3) entitlement rules govern both viewing and downloading lessons.
- Legacy per-lesson exam records remain hidden everywhere as established in the preceding quarterly exam feature.
