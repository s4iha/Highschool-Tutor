# Feature Specification: DepEd MELCs Curriculum Alignment & Admin Exam Mode Configuration

**Feature Branch**: `011-melcs-curriculum-exam-config`

**Created**: 2026-12-03

**Status**: Draft

**Input**: User description: "1. MUST adjust and improve the lessons generated to EACH and every subject. Note that we do not need to actually post the exact lessons but we need to follow the MELCs standard of DEPED to create a lesson that can help them take the tutoring quiz. The current state of generating the lessons with AI is that it generates it throught the pre-configured sample prompt for the student. 2. MUST add an admin configuration for the exam mode feature. I think the default value for it is 30 items, where the student cannot change it but only through the admin. 3. MUST STRICTLY replace/improve/enhance the lesson and quiz generator maker's prompt with the MELCS of the subjects accordingly. That will be the source of truth and our selling point since it is used as a guide in the real life by the teachers to create their lesson plan for the whole year."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - MELCs-Grounded Study Lessons for Every Subject (Priority: P1)

A high school student (Junior High Grades 7–10 across Quarters 1–4, or Senior High Grades 11–12 across Core, Applied, Academic Strands, Arts & Design, Sports, and TVL tracks) opens any subject and clicks to read a lesson before taking its tutoring quiz. Instead of seeing a generic placeholder outline or being told to paste a sample prompt into an external tool, the student immediately receives a structured, quiz-ready study lesson grounded in the official Philippine Department of Education (DepEd) Most Essential Learning Competencies (MELCs) for that exact subject, grade level, and quarter/semester.

**Why this priority**: Accurate, competency-aligned lessons across every offered subject are the primary academic value proposition for students, parents, and teachers. Without MELCs-grounded lessons, students lack targeted preparation before taking practice quizzes and exams.

**Independent Test**: Open any Junior High (e.g., Grade 7 Quarter 1 Mathematics, Grade 9 Quarter 3 MAPEH) and any Senior High subject (e.g., Grade 12 Applied Economics, Grade 11 General Chemistry 1), inspect the lesson list and open a lesson reader, and verify that 100% of that period's official MELCs are mapped across the lessons and that the study material directly prepares the learner for those competencies.

**Acceptance Scenarios**:

1. **Given** a student navigates to any Junior High or Senior High subject, **When** the subject's lesson list loads, **Then** the official DepEd MELCs for that subject, grade, and quarter/semester are grouped sequentially by week and content standard into structured lessons so that every official competency and curriculum guide code for that period is covered.
2. **Given** a student opens a lesson that has been pre-generated from the MELCs reference library, **When** the Lesson Reader opens, **Then** the student immediately views a complete, readable, quiz-ready study lesson covering the lesson's target MELCs, key concepts, worked examples, common misconceptions, and review takeaways without seeing generic placeholder text.
3. **Given** a student opens a lesson whose study material has not yet been pre-generated, **When** the Lesson Reader loads, **Then** the system automatically generates a MELCs-grounded study lesson on demand using that lesson's official competencies, displays it to the student, and stores it so subsequent students access it immediately.
4. **Given** a Junior High student opens MAPEH for any grade and quarter, **When** the lessons load, **Then** the lesson syllabus integrates the official MELCs across all four MAPEH components (Music, Arts, Physical Education, and Health) for that exact grade and quarter.

---

### User Story 2 - Strictly MELCs-Aligned AI Lesson, Quiz, and Tutor Generation (Priority: P1)

Every automated educational content generator on the platform—the Lesson Outline generator, Lesson Study Material generator, Practice/Exam Quiz generator, and the interactive AI Tutor—strictly uses the subject and lesson's official DepEd MELCs (including Content Standards, Performance Standards, competency statements, and Curriculum Guide codes) as its authoritative source of truth. Quiz questions directly test the exact competencies taught in the lesson, and the AI Tutor guides students using those same standards.

**Why this priority**: Real-world DepEd teachers build their entire school-year lesson plans from official MELCs. Strictly grounding all lesson creation, quiz generation, and tutoring in authentic DepEd MELCs eliminates generic or off-syllabus AI output and establishes the platform's core competitive differentiator.

**Independent Test**: Trigger lesson outline generation, lesson study material generation, quiz bank generation, and an AI Tutor conversation for a chosen subject/lesson, and verify that every generated lesson objective, quiz item, explanation, and tutor hint aligns strictly with the official DepEd MELCs assigned to that lesson.

**Acceptance Scenarios**:

1. **Given** the system generates or regenerates a subject's lesson outline, **When** the generation completes, **Then** each lesson is directly derived from the subject's official DepEd MELCs for that grade and quarter/semester and carries its mapped MELC statements and Curriculum Guide codes.
2. **Given** the system generates a lesson's study material, **When** the generation completes, **Then** the instructional content explains the exact concepts, skills, and applications required to satisfy the lesson's mapped MELCs and directly prepares students to answer the lesson's quiz items.
3. **Given** the system generates a quiz bank for a lesson, **When** the generation completes, **Then** every multiple-choice question and explanation assesses the lesson's mapped MELCs, follows academic formatting standards without conversational greetings or manual numbering prefixes, and provides enough unique items to satisfy both Study Mode and Exam Mode requirements.
4. **Given** a student asks the in-quiz AI Tutor for help on a question, **When** the tutor responds, **Then** its guidance stays anchored to the active question's underlying DepEd MELC competency while maintaining Socratic integrity and the student's chosen language/dialect.

---

### User Story 3 - Super Administrator Configuration & Enforcement of Exam Mode (Priority: P1)

A Super Administrator configures global Exam Mode rules—specifically the locked number of exam items (defaulting to 30 items) and the optional exam time limit in minutes (defaulting to 60 minutes, with 0 representing untimed)—from Admin Settings. When a student launches Exam Mode for any lesson, the student cannot alter the item count or timer either in the interface or through link/request tampering; the platform strictly enforces the administrator's configuration, ensures the lesson's quiz bank has enough unique questions, tracks the countdown timer, and automatically submits answered items if time runs out.

**Why this priority**: Standardized, tamper-proof exam conditions are essential for fair mastery evaluation and official grade transmutation under DepEd DO 015, s. 2026. Allowing students to shrink Exam Mode to 5 items undermines formal assessment credibility.

**Independent Test**: As a Super Administrator, change the Exam Mode item count and time limit in Admin Settings and save. Then, as an eligible student, open the quiz setup dialog for a lesson, verify the Exam Mode item count is displayed as locked (not selectable by the student), attempt to start Exam Mode with a tampered item count, confirm the session starts with the exact admin-configured count and live countdown, and verify auto-submission upon timer expiry.

**Acceptance Scenarios**:

1. **Given** the platform is initialized with default configuration, **When** a Super Administrator views Admin Settings, **Then** Exam Mode Configuration displays a default locked item count of **30 items** and a default time limit of **60 minutes** alongside the existing Study Mode selectable question counts.
2. **Given** a Super Administrator updates the Exam Mode item count (within valid bounds, e.g., 10 to 100 items) and/or time limit (0 for untimed, or a positive minute limit) and saves, **When** a student subsequently opens the quiz setup dialog for a lesson, **Then** Study Mode continues to offer the student-selectable question count options while Exam Mode displays the fixed administrator-configured item count and time limit as read-only.
3. **Given** a Standard Administrator (non-Super Administrator) accesses Admin Settings or Quiz Configuration, **When** they view Exam Mode settings, **Then** they can inspect the current values (and follow a quick link from Quiz Configuration to Admin Settings) but cannot modify or save Exam Mode configuration changes.
4. **Given** an eligible student starts Exam Mode (including attempting to pass an alternate item count via modified links or client requests), **When** the exam session is created, **Then** the server ignores any client-supplied count and strictly enforces the current admin-configured Exam Mode item count and time limit snapshot.
5. **Given** a lesson's stored quiz bank currently holds fewer unique questions than the configured Exam Mode item count (for example, 24 legacy questions when Exam Mode is set to 30, or 30 questions after an administrator raises Exam Mode to 40), **When** an Exam Mode session is requested for that lesson, **Then** the system automatically tops up the lesson's quiz bank with additional unique MELCs-aligned questions before sampling so the student receives the full configured item count.
6. **Given** a student is taking a timed Exam Mode session (time limit greater than 0 minutes), **When** the countdown reaches zero, **Then** the platform automatically submits all currently recorded answers for official grading and enforces the deadline server-side; if an administrator modifies Exam Mode settings while a student's exam is already in progress, the in-progress session remains locked to the item count and timer snapshot it started with.

---

### User Story 4 - Pre-Generation, Bulk Refresh, and Protection of Manually Curated Content (Priority: P2)

An administrator can pre-generate MELCs-grounded lessons into the platform's persistent library via a batch pre-generation workflow or an administrative bulk regeneration action so students enjoy instant loading across subjects. Existing legacy AI-generated lessons and quizzes created before MELCs alignment are tracked by alignment version so they can be cleanly refreshed, while any lesson or quiz manually edited and curated by an administrator is protected against accidental overwrite unless explicitly confirmed.

**Why this priority**: Pre-generating lessons ensures fast student experiences across 200+ subject-term combinations while safely migrating existing deployments without destroying intentional human edits made by teachers or curriculum admins.

**Independent Test**: Run the batch pre-generation workflow or admin bulk refresh against a subject containing both unaligned legacy AI caches and a manually edited lesson; verify that legacy AI caches are upgraded to MELCs-aligned versions with alignment metadata, while the manually edited lesson remains untouched unless explicit overwrite confirmation is provided.

**Acceptance Scenarios**:

1. **Given** subjects contain uncached lessons or legacy non-MELCs AI-generated caches, **When** an administrator runs the batch pre-generation workflow or triggers bulk MELCs regeneration for a subject, **Then** the system generates and stores MELCs-aligned lesson outlines and study materials tagged with the current MELCs alignment version.
2. **Given** a lesson material or quiz bank was manually authored or edited by an administrator, **When** an automated batch pre-generation or routine refresh runs, **Then** the system skips overwriting that manually curated record and reports it as preserved.
3. **Given** an administrator intentionally wants to replace a manually curated lesson with a freshly generated MELCs version, **When** they trigger regeneration for that lesson, **Then** the system warns that manual edits exist and requires explicit confirmation before replacing the content.

---

### User Story 5 - Visible DepEd MELCs Attribution & MELCs-Aligned Study Prompts (Priority: P2)

Students, parents, and visiting teachers can clearly see official DepEd MELC Curriculum Guide codes and competency summaries directly on Lesson cards and inside the Lesson Reader header. Additionally, when students open the optional "AI Prompts for this Lesson" helper, the copyable study prompts automatically incorporate the lesson's exact DepEd MELCs and subject context rather than generic placeholders.

**Why this priority**: Surfacing authentic DepEd MELC codes and competency alignments directly in the learning interface turns curriculum fidelity into a visible, verifiable trust signal and selling point for Philippine schools and families.

**Independent Test**: Open any subject's lesson list and Lesson Reader, confirm that DepEd MELC code badges and aligned competency statements are visibly displayed, and open the "AI Prompts for this Lesson" modal to confirm the copyable prompts include the specific lesson's DepEd MELCs.

**Acceptance Scenarios**:

1. **Given** a student views a subject's lesson list, **When** the lesson cards render, **Then** each lesson displays its official DepEd MELCs badge(s) (Curriculum Guide codes where available, or concise MELC competency indicators) alongside the lesson title and summary.
2. **Given** a student opens the Lesson Reader for any lesson, **When** the lesson view loads, **Then** a dedicated DepEd MELCs alignment section displays the exact official competency statements and CG codes covered by that lesson.
3. **Given** a student clicks "AI Prompts for this Lesson" from the Lesson Reader or subject view, **When** the prompt helper opens, **Then** the pre-filled copyable prompts reference the active subject, grade/quarter, lesson title, and specific DepEd MELCs so students studying externally still stay aligned with DepEd standards.

---

### Edge Cases

- **Composite or Unmapped Subjects in the MELCs Reference Library**: Some catalog subjects combine multiple strands (e.g., GAS humanities/social science/applied economics electives) or represent specialized TVL/Work Immersion courses without an identically titled standalone section in the 16 DepEd MELCs documents. The system MUST map composite subjects to their parent strand MELCs (e.g., GAS Disaster Readiness maps to official DRRR MELCs) and fall back cleanly to official DepEd/TESDA competency standards for any remaining unmapped courses, never producing empty or generic placeholder lessons.
- **Subjects with Very Few or Very Many MELC Rows**: Some quarters contain as few as 3–4 MELC rows while others contain 15–20 rows across Weeks 1–9. Grouping MUST produce logical, well-paced lessons without duplicating competencies or dropping trailing rows; if a quarter has fewer official MELCs than the default target lesson count, the system creates appropriately focused lessons matching the available competencies rather than inventing off-syllabus filler topics.
- **Exam Mode Set to 0 Minutes (Untimed)**: When a Super Administrator sets the Exam Mode time limit to `0`, Exam Mode MUST run without a countdown timer and never prematurely auto-submit.
- **Network Interruption or Tab Closure During Timed Exam Mode**: If a student closes the tab or loses connectivity during a timed Exam Mode session and returns before the server-recorded deadline, the countdown resumes from the remaining time based on the original start timestamp; if they return after the deadline has passed, the session is finalized and graded based on saved answers.
- **Quiz Pool Top-Up Deduplication**: When topping up an existing quiz bank (e.g., expanding from 24 to 30 or 50 questions), newly generated items MUST NOT duplicate existing question stems in that lesson's bank.
- **AI Service Rate Limits or Transient Failures During Batch Pre-Generation**: Batch pre-generation MUST support resumable progress (skipping already-aligned lessons), handle transient upstream limits with controlled retries, and report clear per-subject completion/failure summaries without corrupting partial records.
- **Exam Mode Eligibility & Access Controls**: Existing subscription/tier entitlements for Exam Mode remain enforced—unsubscribed trial students still see the locked/upgrade prompt for Exam Mode while seeing the official locked item count and duration preview.
- **Legacy Quiz Attempts & Mastery History Preservation**: Updating lesson outlines or refreshing lesson/quiz caches MUST NOT delete or corrupt existing student quiz attempt history, transmuted grades, or subject progress records.

## Requirements *(mandatory)*

### Functional Requirements

#### DepEd MELCs Source of Truth & Lesson Mapping

- **FR-001**: The system MUST ingest and index all official DepEd MELCs curriculum reference documents maintained by the platform (covering Junior High Grades 7–10 Quarters 1–4 across English, Filipino, Mathematics, Science, Araling Panlipunan, Edukasyon sa Pagpapakatao, MAPEH [aggregating Music, Arts, Physical Education, and Health], and EPP/TLE, plus Senior High Core, Applied, STEM, ABM, HUMSS, Arts & Design, Sports, and TVL subjects) as the single authoritative curriculum source of truth.
- **FR-002**: Each indexed MELC entry MUST preserve its subject, grade level, quarter/semester, Content Standard, Performance Standard, official MELC competency statement(s), duration/week range, and official DepEd K–12 Curriculum Guide (CG) code(s) when present in the source document.
- **FR-003**: For composite subjects (such as GAS electives) and any specialized TVL or culminating/immersion courses without an exact standalone heading in the MELCs documents, the system MUST apply deterministic parent-MELC mappings or official DepEd/TESDA competency fallbacks so that 100% of offered catalog subjects have valid competency grounding.
- **FR-004**: The system MUST organize each subject-term's official MELCs sequentially by week and Content Standard into structured curriculum lessons (targeting the configured lessons per subject, typically 8–12 where the MELCs volume supports it) such that 100% of that period's official MELCs are assigned across the lesson list with zero omitted competencies.

#### MELCs-Grounded Lesson Delivery, Pre-Generation & Cache Governance

- **FR-005**: The system MUST provide a batch pre-generation workflow and an administrative bulk generation control to pre-populate MELCs-grounded lesson outlines and quiz-ready study lessons into persistent storage across subjects.
- **FR-006**: When a student opens a lesson whose MELCs-aligned study material does not yet exist in persistent storage (or whose uncurated legacy AI cache is stale), the system MUST generate a complete, quiz-ready MELCs-aligned study lesson on demand, display it cleanly in the Lesson Reader, and cache it for subsequent learners.
- **FR-007**: Every generated study lesson MUST be structured to prepare students directly for the lesson's tutoring quiz—explicitly covering the lesson's official MELCs, core concepts and definitions, worked step-by-step examples in Philippine context, common exam misconceptions, and concise review takeaways—without copying verbatim third-party textbooks or returning generic placeholder stubs.
- **FR-008**: The system MUST track curriculum alignment metadata (alignment version, source origin distinguishing automated AI generation from manual administrator curation) on cached lesson outlines, lesson study materials, and quiz banks.
- **FR-009**: Automated batch pre-generation, bulk refresh, and on-demand stale-cache refreshes MUST NOT overwrite manually curated/edited administrator lesson materials or quiz banks unless an administrator explicitly confirms the overwrite.
- **FR-010**: The system MUST visibly display each lesson's aligned DepEd MELC code badge(s) and competency statements on subject lesson cards and inside the Lesson Reader.

#### Strict MELCs Prompt Replacement & Upgrade

- **FR-011**: The Lesson Outline generator MUST strictly receive and follow the subject's exact indexed DepEd MELCs, Content Standards, Performance Standards, week progression, and CG codes rather than relying on generic subject-name prompts.
- **FR-012**: The Lesson Study Material generator MUST strictly receive and follow the target lesson's exact assigned DepEd MELCs, Content/Performance Standards, CG codes, and key concepts so that instructional content directly equips students to pass the tutoring quiz.
- **FR-013**: The Quiz Maker generator MUST strictly receive and follow the target lesson's exact assigned DepEd MELCs, Content/Performance Standards, CG codes, and study concepts so every question, distractor, and explanation directly assesses official DepEd competencies and aligns with DepEd DO 015, s. 2026 standards.
- **FR-014**: The in-quiz AI Tutor MUST receive the active lesson's assigned DepEd MELCs context alongside the active quiz question so that Socratic hints, detailed breakdowns, and exam-prep tips reinforce the official DepEd competency without revealing answers in Socratic mode.
- **FR-015**: The student-facing "AI Prompts for this Lesson" helper MUST inject the active lesson's subject, grade/quarter, title, and specific DepEd MELCs into its copyable study prompt templates.

#### Admin Exam Mode Configuration & Server-Side Enforcement

- **FR-016**: The platform configuration MUST include two global Exam Mode settings:
  - **Exam Mode Question Count**: integer defaulting to **30 items**, configurable by a Super Administrator within validated bounds (minimum 10, maximum 100 items).
  - **Exam Mode Time Limit (Minutes)**: integer defaulting to **60 minutes**, configurable by a Super Administrator within validated bounds (`0` = untimed, or positive integer up to 240 minutes).
- **FR-017**: Admin Settings MUST expose dedicated controls for Exam Mode Configuration alongside the existing Study Mode selectable question counts, and Quiz Configuration MUST include a clear navigation link to Exam Mode Settings. Modifying and saving Exam Mode settings MUST be restricted strictly to **Super Administrators**; Standard Administrators have read-only visibility.
- **FR-018**: In the student Quiz Setup dialog, Study Mode MUST continue allowing students to pick from the admin-configured Study Mode question counts, whereas Exam Mode MUST display the admin-configured Exam Mode item count and time limit as fixed, non-editable values (students MUST NOT be able to change Exam Mode item count or duration).
- **FR-019**: When creating an Exam Mode session, the server MUST strictly enforce the current global Exam Mode Question Count and Time Limit from system configuration, completely ignoring any client-supplied count or duration parameter.
- **FR-020**: Exam Mode MUST remain per-lesson. Quiz bank generation MUST produce at least `max(30, examModeQuestionCount)` unique MELCs-aligned questions per lesson (using batched generation when larger counts are configured). If an existing cached quiz bank has fewer unique questions than the current `examModeQuestionCount`, the system MUST automatically top up the quiz bank with additional unique, non-duplicate MELCs-aligned questions before sampling the exam session.
- **FR-021**: When an Exam Mode session has a configured time limit greater than 0 minutes, the system MUST record the session's deadline upon creation, display a live countdown timer to the student, preserve remaining time across page reloads, and automatically submit all recorded answers upon expiration with server-side deadline validation (allowing a brief network grace window). In-progress Exam Mode sessions MUST remain locked to the item count and time limit snapshot captured when the session started, even if a Super Administrator updates global Exam Mode settings mid-session.

### Key Entities

- **DepEd MELC Competency Entry**: Represents an authoritative competency unit extracted from the DepEd MELCs reference documents—capturing subject identifier, grade level, quarter/semester, Content Standard, Performance Standard, competency description, week duration, Curriculum Guide (CG) code, and component (for multi-component subjects like MAPEH and TLE).
- **Curriculum Lesson Outline**: Represents a sequenced instructional unit within a subject-term, containing lesson number, title, summary, key concepts, mapped MELC competency statements and CG codes, alignment version, and curation origin (AI-generated vs. admin-curated).
- **Lesson Study Material**: Represents the quiz-ready reading guide for a specific subject and lesson number, including structured instructional content, summary, key takeaways, mapped MELC references, alignment version, and manual-edit protection status.
- **Lesson Quiz Bank**: Represents the cached pool of unique, MELCs-aligned multiple-choice questions for a specific subject and lesson, tracking question count, alignment version, and manual-edit protection status so it can be safely topped up when Exam Mode item counts increase.
- **Exam Mode Configuration**: Part of global platform administration settings defining the locked `examModeQuestionCount` (default 30) and `examModeTimeLimitMinutes` (default 60, 0 = untimed), governed by Super Administrator permissions.
- **Exam Mode Quiz Session**: An immutable per-student assessment instance capturing the locked `questionCount`, `timeLimitMinutes`, server-computed `expiresAt` deadline snapshot, sampled questions, incremental saved answers, and server-verified final score/transmuted grade.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: **100% Subject Catalog Coverage**: Every Junior High (Grades 7–10, Quarters 1–4) and Senior High (Grades 11–12 across all tracks and strands) subject offered in the platform resolves to a structured MELCs-grounded lesson outline with zero generic placeholder lessons displayed to students.
- **SC-002**: **100% Period MELC Completeness**: For every subject directly represented in the official DepEd MELCs reference documents, 100% of that quarter/semester's official MELC competencies are mapped into the subject's lesson list with zero omitted rows.
- **SC-003**: **Direct Lesson-to-Quiz Alignment**: In curriculum spot-audits across at least 20 sampled subjects (spanning JHS Core, MAPEH, TLE, and SHS Core/Applied/Specialized/TVL), at least 95% of generated quiz questions and study lesson sections trace directly to the lesson's assigned DepEd MELCs.
- **SC-004**: **Instant Pre-Generated Lesson Access**: Once batch pre-generation completes for a subject, students opening any lesson in that subject load the complete MELCs-aligned study guide in under 2 seconds without waiting for live AI generation.
- **SC-005**: **100% Tamper-Proof Exam Mode Enforcement**: 100% of Exam Mode sessions created by students start with the exact Super Administrator-configured item count (default 30) and time limit (default 60 minutes), with zero sessions honoring altered client-supplied item counts or unauthorized edits from Standard Administrators or students.
- **SC-006**: **Zero Under-Sized Exam Sessions**: 100% of Exam Mode launches deliver the full configured number of unique, non-duplicate questions—including after a Super Administrator increases the Exam Mode item count above an existing cached lesson's pool size (e.g., from 30 to 40 or 50).
- **SC-007**: **100% Manual Curation Preservation**: Running batch pre-generation or routine MELCs cache refresh preserves 100% of manually administrator-edited lesson materials and quiz banks unless explicit overwrite confirmation is supplied.
- **SC-008**: **Visible Curriculum Credibility**: 100% of MELCs-aligned lessons display verifiable DepEd MELC codes/competency badges on lesson cards and inside the Lesson Reader, enabling teachers and parents to immediately match lessons to DepEd year-long teaching plans.

## Assumptions

- **Authoritative Source Documents**: The 16 official DepEd MELCs curriculum reference documents already maintained in the project's curriculum resources serve as the primary factual baseline for parsing and indexing all JHS and SHS competencies; updates to DepEd MELCs in future school years can be incorporated by updating those reference documents and re-running the MELCs index build.
- **DepEd DO 015, s. 2026 Grading Compatibility**: Official DepEd MELCs govern *what* competencies are taught and assessed per subject/grade/quarter, while DepEd Order No. 015, s. 2026 continues to govern grade transmutation and passing/mastery thresholds (≥ 75% transmuted grade).
- **Existing Access & Subscription Guardrails**: Existing free trial subject limits, lesson paywalls, Exam Mode paid-pass gating, and daily AI credit guardrails remain unchanged unless explicitly modified by future specifications.
- **Role Hierarchy**: The existing three-tier role hierarchy (Student, Standard Administrator, Super Administrator) is reused; Super Administrator exclusivity on global Admin Settings matches existing governance rules.
- **Timed Exam Grace Window**: Server-side deadline validation for timed Exam Mode sessions includes a small network latency grace buffer (e.g., 15–30 seconds) so legitimate auto-submissions triggered at `00:00` are never unfairly rejected due to brief connectivity lag.
- **Study Mode Independence**: Study Mode remains untimed and student-configurable via the existing selectable question counts setting so students can still run quick 5- or 10-question guided practice drills before attempting a full 30-item formal Exam Mode simulation.
