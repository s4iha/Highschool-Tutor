# Feature Specification: Quarter/Semester-Wide Exam with End-of-Exam Answer Review

**Feature Branch**: `014-quarterly-exam-review`

**Created**: 2026-12-16

**Status**: Draft

**Input**: User description: "In the Philippines, exams cover the whole lessons throughout a single quarter, not per lesson. Omit and move the button for the exam mode. Then, it must reveal the answers and explanations at the end of the examination so that the user can review their answers."

## Clarifications

### Session 2026-12-16 (grill-me interview)

- Q: Where does the exam entry point live? → A: A prominent "Take Quarterly Exam" (JHS) / "Take Semester Exam" (SHS) button at the top of the subject's lesson list page, next to the quarter/semester heading. Exam Mode is removed from each lesson's mode dialog.
- Q: How is Senior High scoped? → A: One Semester Exam covering all lessons in the semester (each SHS subject is already one semester).
- Q: How are items distributed across lessons? → A: Super Admin–configurable strategy: Even (default), MELC-weighted, or Random from the combined pool.
- Q: What does the end-of-exam review show? → A: Score, then every item with the student's answer, the correct answer, and the explanation; filterable to "wrong only".
- Q: Can past exams be reviewed later? → A: Yes, from exam history.
- Q: Retake policy? → A: Unlimited retakes; each attempt draws a fresh random set; best and latest scores shown.
- Q: Gated by lesson progress? → A: No — available anytime; content is generated for lessons lacking quiz items.
- Q: Legacy per-lesson exam records? → A: Hidden everywhere in the UI (history, progress, dashboard) but retained in storage.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Take a Quarter/Semester-Wide Exam (Priority: P1)

An eligible student opens a subject (e.g., Grade 8 Quarter 2 Science, or Grade 11 General Chemistry 1) and clicks "Take Quarterly Exam" (or "Take Semester Exam" for Senior High) at the top of the lesson list. The exam draws items from all lessons in that quarter/semester, using the admin-configured item count, time limit, and distribution strategy. During the exam no correctness feedback, explanations, or hints are shown.

**Why this priority**: Mirrors how real Philippine quarterly/semester exams work and is the core change requested.

**Independent Test**: Open a subject with 6 lessons, start the exam, and verify the item set spans all 6 lessons per the configured strategy, with no per-lesson exam option anywhere.

**Acceptance Scenarios**:

1. **Given** an eligible student on a subject's lesson list, **When** the page loads, **Then** a single exam button appears at the top next to the quarter/semester heading, and the per-lesson mode dialog offers Study Mode only.
2. **Given** the distribution strategy is Even and the item count is 30 over 6 lessons, **When** the exam starts, **Then** each lesson contributes 5 items (remainders spread one-per-lesson), presented in randomized order.
3. **Given** the strategy is MELC-weighted, **When** the exam starts, **Then** each lesson's share is proportional to its number of mapped MELCs.
4. **Given** the strategy is Random, **When** the exam starts, **Then** items are drawn randomly from the combined pool of all lessons.
5. **Given** an exam in progress, **When** the student answers an item, **Then** no correct answer, explanation, or AI hint is revealed.
6. **Given** a timed exam, **When** the time limit expires, **Then** the exam auto-submits with the answers given so far.
7. **Given** a student not entitled to Exam Mode, **When** they view the lesson list, **Then** the exam button shows the existing upgrade prompt instead of starting the exam.

---

### User Story 2 - Review Answers at the End of the Exam (Priority: P1)

After submitting (or auto-submission), the student sees their score and transmuted grade, followed by every item showing their chosen answer, the correct answer, whether they were right, the source lesson, and the explanation. They can filter to show only incorrect items.

**Why this priority**: Turning an exam into a learning moment is explicitly requested; without it students cannot learn from mistakes.

**Independent Test**: Complete an exam with some wrong answers and verify every item displays the student's answer, correct answer, and explanation, and that the "wrong only" filter works.

**Acceptance Scenarios**:

1. **Given** a submitted exam, **When** the results screen loads, **Then** score and transmuted grade appear above a full itemized review.
2. **Given** the review, **When** the student toggles "Wrong only", **Then** only incorrect or unanswered items are listed.
3. **Given** an unanswered item, **When** shown in the review, **Then** it is marked "No answer" and counted as incorrect.
4. **Given** an exam not yet submitted, **When** anyone inspects the exam data, **Then** correct answers and explanations are not available.

---

### User Story 3 - Exam History, Retakes & Past Reviews (Priority: P2)

A student can retake the exam unlimited times; each attempt gets a fresh random item set. The subject page shows best and latest scores, and the student can reopen any completed attempt's review from exam history.

**Why this priority**: Supports repeated practice and long-term review, but the core flow works without it.

**Independent Test**: Take the exam twice, confirm different item sets, confirm best/latest scores display, and reopen the first attempt's review.

**Acceptance Scenarios**:

1. **Given** a completed attempt, **When** the student retakes, **Then** a new attempt with a freshly drawn set starts.
2. **Given** multiple attempts, **When** viewing the subject page, **Then** best and latest scores are displayed.
3. **Given** exam history, **When** the student opens a past attempt, **Then** the full review from Story 2 is shown.
4. **Given** legacy per-lesson exam records, **When** viewing history, progress, or dashboard, **Then** they are not shown.

---

### User Story 4 - Admin Configures Distribution Strategy (Priority: P2)

A Super Administrator selects the exam item distribution strategy (Even, MELC-weighted, Random) alongside the existing item count and time limit. Standard Administrators can view but not change it.

**Why this priority**: Gives schools flexibility; default Even works without configuration.

**Independent Test**: Change the strategy as Super Admin, start an exam as a student, and verify distribution follows the new setting; verify a Standard Admin cannot save changes.

**Acceptance Scenarios**:

1. **Given** default configuration, **When** a Super Admin views Exam Mode settings, **Then** strategy shows "Even".
2. **Given** a Super Admin saves "MELC-weighted", **When** a student starts a new exam, **Then** the new strategy applies; in-progress exams keep their original snapshot.
3. **Given** a Standard Admin, **When** they view the setting, **Then** it is read-only.

---

### Edge Cases

- A lesson has fewer quiz items than its allocated share → items are generated for that lesson; if still short, the remainder is redistributed to other lessons so the total item count is met.
- The whole quarter's pool cannot reach the configured count even after generation → the exam starts with the maximum unique items available and the student is informed of the actual count.
- Item count smaller than the number of lessons under Even strategy → lessons are selected randomly so each chosen lesson contributes one item.
- A lesson has no mapped MELCs under MELC-weighted → it is weighted as one MELC.
- Student closes the browser mid-exam → the in-progress exam can be resumed; timer continues against the server deadline.
- Client attempts to pass a custom item count or strategy → ignored; server configuration is enforced.
- Duplicate questions across lessons → no item appears twice in one attempt.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST remove the Exam Mode option from the per-lesson quiz mode dialog; Study Mode remains per-lesson.
- **FR-002**: System MUST show a single exam button at the top of each subject's lesson list, next to the quarter/semester heading, labeled "Take Quarterly Exam" for Junior High and "Take Semester Exam" for Senior High.
- **FR-003**: Each exam MUST draw items from all lessons in the subject's quarter (JHS) or semester (SHS).
- **FR-004**: System MUST enforce the admin-configured item count, time limit, and distribution strategy, ignoring client-supplied values, and snapshot them at exam start.
- **FR-005**: System MUST support three distribution strategies — Even (default), MELC-weighted, Random — configurable only by Super Administrators.
- **FR-006**: System MUST randomize item order and never repeat an item within one attempt.
- **FR-007**: System MUST withhold correct answers, explanations, and AI hints until the exam is submitted.
- **FR-008**: System MUST auto-submit timed exams at deadline using answers saved so far.
- **FR-009**: Upon submission, system MUST show score, transmuted grade (per DepEd DO 015, s. 2026), and an itemized review with student answer, correct answer, correctness, source lesson, and explanation for every item.
- **FR-010**: The review MUST offer a "Wrong only" filter that includes unanswered items.
- **FR-011**: Students MUST be able to retake unlimited times, each with a freshly drawn item set.
- **FR-012**: System MUST display best and latest exam scores per subject and allow reopening the review of any completed attempt from exam history.
- **FR-013**: System MUST generate missing quiz items for lessons lacking enough content, and redistribute shortfalls to keep the total item count.
- **FR-014**: System MUST hide legacy per-lesson exam records from all student-facing and admin-facing history, progress, and dashboard views while retaining them in storage.
- **FR-015**: Existing subscription entitlement rules for Exam Mode MUST apply to the new exam button.
- **FR-016**: In-progress exams MUST be resumable.

### Key Entities

- **Term Exam Attempt**: One student's attempt at a subject's quarter/semester exam — subject, scope (quarter or semester), configuration snapshot (item count, time limit, strategy), drawn items with source lesson, answers, score, transmuted grade, start/deadline/completion times.
- **Exam Configuration**: Global settings — item count, time limit, distribution strategy.
- **Legacy Lesson Exam**: Previous per-lesson exam records, retained but hidden.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of exams include items from every lesson in the quarter/semester under Even strategy (when item count ≥ lesson count).
- **SC-002**: 0 correct answers or explanations are retrievable before submission.
- **SC-003**: 100% of submitted exams display a complete itemized review within 2 seconds of submission.
- **SC-004**: Students can find and start the exam from a subject page in under 10 seconds without guidance.
- **SC-005**: 0 per-lesson exam entry points or legacy exam records remain visible in the product.

## Assumptions

- Subjects are already scoped one-per-quarter (JHS) and one-per-semester (SHS), so "subject" equals the exam scope.
- Existing admin item count (default 30, 10–100) and time limit (default 60 min, 0 = untimed) are reused.
- Existing transmutation, entitlement, and resume behaviors carry over.
- Study Mode behavior is unchanged.
- The AI Tutor is unavailable during the exam and may be used afterward only in Study Mode.
