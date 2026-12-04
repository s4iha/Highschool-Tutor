# Feature Specification: Platform UX, Strict RBAC, MELCs Alignment & Quality Overhaul

**Feature Branch**: `013-platform-ux-rbac-melcs`
**Created**: 2026-12-04
**Status**: Draft
**Input**: User description: "17-item platform overhaul covering quiz answer contrast, strict Admin vs. Super Admin RBAC, Google sign-in invalid_code resolution, accurate landing metrics, new DepEd MELCs alignment section, step-by-step learning pipeline, subject/context-aware AI prompt templates and chatbot quick-prompts, centered track-card hover arrows, dynamic trial duration sync, DepEd grade transmutation repositioning plan, MELCs-driven track/subject scope pages, replacement of all Sparkles icons with context-accurate icons, viewport-fit non-scrollable registration form, three-tier TDD testing (unit, integration, end-to-end), deduplicated Admin subject picker, and configurable lessons-per-subject controls."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Reliable Google Sign-In & Viewport-Fit Registration (Priority: P1)

Students and administrators need to sign in reliably using any valid Google account without encountering dead-end technical error screens (`CODE: invalid_code`), and new students registering with email and password need to see and complete the entire registration form cleanly on screen without internal vertical scrolling.

**Why this priority**: Broken authentication and cramped registration forms directly block new user acquisition and daily platform entry.

**Independent Test**: Attempt Google sign-in with both brand-new Google accounts and Google accounts sharing an email address with an existing email-and-password account; verify clean sign-in or friendly error recovery on the login screen. Open the registration page on standard laptop and desktop screens and verify all inputs, terms consent, and sign-up buttons are visible without scrolling inside the form card.

**Acceptance Scenarios**:

1. **Given** a student or administrator chooses to continue with Google, **When** they select their Google account and authorize access, **Then** they are signed in and routed to their role-appropriate workspace without encountering `CODE: invalid_code`.
2. **Given** a student previously registered using email and password and later signs in with a verified Google account sharing the same email address, **When** Google sign-in completes, **Then** the verified Google identity is automatically linked to their existing account, their email is marked verified, and their profile and learning history remain intact.
3. **Given** a user double-clicks the Google sign-in button, reloads a stale callback address, or experiences an upstream Google rejection, **When** the sign-in flow fails, **Then** the user is redirected smoothly back to the sign-in screen with a clear, actionable notice while the exact upstream failure reason is recorded in server diagnostic logs for operators.
4. **Given** a prospective student opens the registration page on a standard laptop or desktop viewport (e.g., 1280×720 or 1440×900), **When** they view and type into all fields (including triggering password strength feedback), **Then** every field, password guidance cue, terms consent checkbox, primary submit button, and Google sign-up button remain visible without requiring an internal vertical scrollbar.

---

### User Story 2 - Strict Role Separation, Deduplicated Curriculum Picker, Readable Answer Editing & Lesson Configuration (Priority: P1)

Super Administrators and Administrators need clearly separated operational boundaries, accurate non-duplicated subject lists, legible highlighted correct answers in both light and dark themes, and flexible controls to configure how many lessons are generated per subject.

**Why this priority**: Enforcing strict role boundaries protects sensitive student, financial, and team data; readable answer keys, clean subject pickers, and configurable lesson counts are daily administrative necessities.

**Independent Test**: Sign in as a regular `Admin` and verify access is granted ONLY to Overview & KPIs, Lesson Directory & Configuration, Quiz Configuration, and Announcements, while Students & Subscriptions, Team & Roles, and Pricing & Platform Guardrails are hidden and blocked. Verify the Quiz Configuration question viewer shows legible correct answers in both light and dark modes, the subject dropdown lists 228 unique canonical offerings without duplicate entries, and changing lessons per subject updates non-curated outlines.

**Acceptance Scenarios**:

1. **Given** a user signed in with the `Admin` role, **When** they view the admin sidebar, attempt direct navigation to restricted sections, or invoke restricted administrative actions, **Then** they can access and manage ONLY Overview & KPIs, Lesson Directory & Configuration, Quiz Configuration (including question counts and exam timer/count settings), and Announcements, and are denied access to Students & Subscriptions, Team & Roles, and Pricing & Platform Guardrails.
2. **Given** a user signed in with the `Super Admin` role, **When** they access the administration console, **Then** they retain full access across all administrative sections, including Students & Subscriptions, Team & Roles, and Pricing & Platform Guardrails.
3. **Given** an administrator reviews or edits quiz questions in either light mode or dark mode, **When** viewing a question's choices, **Then** the highlighted correct answer text maintains strong readability and at least a 4.5:1 visual contrast ratio against its background.
4. **Given** an administrator opens the subject selector in Quiz Configuration or Lesson Management, **When** searching or browsing by grade level, **Then** each grade-quarter and semester offering appears exactly once (228 canonical curriculum offerings across 107 unique subjects, with zero legacy trimester duplicates), while historical quiz or lesson records referencing legacy codes still resolve cleanly.
5. **Given** an administrator opens Lesson Management, **When** they update the global default lessons-per-subject value or set a per-subject lesson count override (within 1 to 30 lessons), **Then** the configuration is saved and any existing AI-generated (non-curated) lesson outlines whose count no longer matches are automatically marked stale for regeneration on next access, while manually curated outlines remain untouched.

---

### User Story 3 - Accurate DepEd Positioning, MELCs Showcase, Dynamic Metrics & Updated Track/Subject Scopes (Priority: P2)

Prospective students, parents, and educators visiting the public website need transparent, truthful claims about the platform's DepEd alignment, accurate curriculum numbers, synchronized trial duration and pricing, a clear step-by-step learning pipeline, polished navigation visuals, and authentic MELCs-backed track and subject pages.

**Why this priority**: Public credibility depends on showing exact curriculum counts, realistic DepEd grading claims, live trial terms, and authoritative MELCs competency scopes.

**Independent Test**: Load the public landing page, tracks directory, individual track detail pages, and subject scope pages; verify metrics reflect real catalog and settings values, DepEd transmutation is framed as a Written-Work & Exam Readiness Estimator, the MELCs alignment section and 5-step learning pipeline render cleanly, track arrows stay centered on hover, all 9 tracks appear, and changing trial duration or lessons per subject in admin settings updates public pages.

**Acceptance Scenarios**:

1. **Given** a visitor lands on the homepage, **When** they inspect the metrics strip below the hero, **Then** it displays verified figures derived from the active curriculum catalog and platform configuration: **107** DepEd Subjects (8 JHS Core + 99 SHS across 9 Tracks), **3,878** Official DepEd MELCs Competencies (Grades 7–12 • 100% Aligned), dynamic **Structured Lesson Modules** reflecting the configured lessons per course (`configured lessons × 228 courses`), and dynamic **Free Trial Duration** matching platform settings.
2. **Given** a visitor scrolls past the hero and metrics overview, **When** they read the curriculum alignment and pipeline sections, **Then** they see a dedicated **DepEd MELCs-Aligned Curriculum** section highlighting alignment to all 3,878 official competencies, followed by a consolidated, student-friendly **5-step Learning Pipeline** (`Select Subject` → `Read Structured Lesson` → `Practice Study or Exam Quiz` → `Get Socratic AI Hints` → `Track Written-Work Readiness`) with no interactive quiz clutter and no confusing "MELCs" jargon inside the step label.
3. **Given** a visitor reads any public marketing page, subject page, or student readiness summary, **When** DepEd DO 015, s. 2026 transmutation is mentioned, **Then** it is accurately framed as a **DepEd Written-Work & Exam Readiness Estimator** (retaining raw percentage alongside estimated DepEd equivalent internally for quizzes) rather than claiming to replace full classroom report-card grading (Performance Tasks and Quarterly Assessments).
4. **Given** a Super Admin updates the free trial duration or subscription pricing in platform settings, **When** any visitor views the landing page (hero, metrics bar, trial notice, call-to-action banner, terms) or an existing student views in-app trial banners and notices, **Then** all displayed day counts and pricing reflect the live configured values rather than hardcoded `"30-Day"` or static price text.
5. **Given** a visitor hovers over cards in `'Explore Subjects by Academic Track & Strand'`, **When** viewing the circular directional arrow badges, **Then** all 9 tracks (including Arts & Design and Sports) are represented and each arrow remains perfectly centered inside its circular badge on hover.
6. **Given** a visitor opens any individual track page or subject scope page, **When** reviewing its curriculum coverage, **Then** the page displays authentic DepEd MELCs competencies grouped by quarter/lesson with official curriculum guide codes, Content and Performance Standards where available, full canonical subject lists for each track, and the live configured lesson count per course.

---

### User Story 4 - Subject- & Question-Adaptive AI Study Prompts and Chatbot Quick-Prompts (Priority: P2)

Students studying non-mathematical subjects (such as English, Filipino, Araling Panlipunan, EsP, or HUMSS) and quantitative subjects (such as Mathematics, Physics, Chemistry, or ABM) need AI study prompt templates and chatbot quick-action chips tailored to their active subject, lesson, and quiz question instead of seeing generic formula prompts everywhere.

**Why this priority**: Showing "Show the formula" or "Sample practice problem and solution" on an English grammar or Philippine Politics lesson undermines student trust in the AI tutor.

**Independent Test**: Open AI Study Prompts and the AI Tutor Chatbot while inside an English/Literature lesson and quiz question, and repeat inside a Mathematics/Physics lesson and quiz question; verify prompt templates, quick-action chips, and tutor greetings adapt cleanly to each context.

**Acceptance Scenarios**:

1. **Given** a student opens the pre-configured AI Study Prompts modal inside a Languages, Literature, Social Studies, or Values lesson, **When** browsing the prompt templates, **Then** they see domain-relevant prompts (such as literary device analysis, grammar breakdown, reading comprehension, essay framing, or historical cause-and-effect) and zero unrelated formula/solution prompts.
2. **Given** a student opens the pre-configured AI Study Prompts modal inside a Quantitative Mathematics, Physical Science, or Accounting lesson, **When** browsing the prompt templates, **Then** step-by-step calculation and formula application templates are included alongside conceptual prompts.
3. **Given** a student opens the AI Tutor Chatbot during a quiz question, **When** viewing the quick-action prompt chips and introductory greeting, **Then** the chips and greeting dynamically reflect both the subject domain and cues from the active question (displaying formula/equation helpers only when quantitative cues apply, and conceptual, textual, or analytical helpers for non-mathematical questions).

---

### User Story 5 - Context-Accurate Iconography Across All Interfaces (Priority: P3)

Students, parents, and administrators interacting with any public, student, billing, or admin screen need clear, purposeful icons that match their context instead of a generic decorative "Sparkles" icon repeated across unrelated features.

**Why this priority**: Purposeful iconography improves visual clarity and professionalism across the entire product.

**Independent Test**: Inspect all public, student, billing, and admin views (and run an automated check across all user-interface code) to verify zero occurrences of the generic "Sparkles" icon remain and every replacement icon fits its surrounding action or badge.

**Acceptance Scenarios**:

1. **Given** any user navigates across public track pages, the student dashboard, lesson catalog, lesson reader, quiz runner, AI tutor drawer, billing confirmation dialog, and admin console, **When** viewing action buttons, status badges, and section headings, **Then** every icon accurately conveys its local purpose (such as academic accreditation, promotional notices, AI tutoring assistance, grade groupings, or drill badges) and zero generic "Sparkles" icons appear anywhere in the application.

---

### User Story 6 - Three-Tier Automated Testing Pyramid & TDD Governance (Priority: P2)

Engineering contributors and automated development workflows need a working three-tier test suite (unit, integration, and browser-level end-to-end tests) enforced by continuous integration and project development governance so future features are verified across isolated logic, backend integrations, and real user flows rather than unit tests alone.

**Why this priority**: Relying exclusively on unit tests allows integration regressions, role-bypass defects, layout overflows, and authentication failures to slip through undetected.

**Independent Test**: Execute the unit, integration, and end-to-end test commands independently; verify real integration tests validate role enforcement, configuration sync, and authentication flows, and browser end-to-end tests verify registration viewport fit, landing metrics, admin RBAC, answer contrast, and adaptive AI prompts.

**Acceptance Scenarios**:

1. **Given** the project repository's test configuration and development governance, **When** a developer or automated workflow runs the quality suite or starts a new test-driven feature, **Then** separate unit, integration, and browser end-to-end test capabilities and starter harnesses are ready to execute, and project governance mandates all three tiers for future TDD work.
2. **Given** automated continuous integration runs on proposed changes, **When** checks execute, **Then** linting, type verification, unit tests, integration tests, and end-to-end verification execute as required quality gates.

### Edge Cases

- **Legacy curriculum identifiers**: Historical quiz attempts, curated lessons, or bookmarked subject links referencing older trimester course codes still resolve cleanly when opened, even though those duplicate entries no longer appear in admin dropdown pickers.
- **Per-subject lesson override bounds & curated preservation**: Entering an out-of-range lesson count (below 1 or above 30) is rejected with validation feedback; reducing or increasing lesson counts never deletes or overwrites admin-curated lesson outlines, and only marks mismatched non-curated outlines stale.
- **Registration on small mobile screens (< 640px wide)**: On narrow mobile screens where two side-by-side input columns would be unreadable, fields stack cleanly into a full-width mobile flow while avoiding artificial fixed-height internal card clipping; on standard laptop/desktop viewports (`≥ 768px`), the entire registration form fits within one viewport with zero internal or page scrolling.
- **Google OAuth existing unverified email account**: When a user previously signed up with email and password without yet verifying their inbox link, signing in via Google with a Google-verified email links the account and marks their email verified safely because Google verified email ownership.
- **Mixed-context subjects**: Subjects that blend qualitative and quantitative content (e.g., Economics, Earth Science, Statistics, or Practical Research 2) adapt chatbot quick-prompts dynamically per individual quiz question so qualitative questions get conceptual/analytical chips while calculation questions get formula/step chips.
- **Zero/Missing platform settings record**: If platform settings have not yet been initialized in storage, public pages and estimators fall back safely to documented default values (e.g., 30-day trial, 8 lessons per course) without breaking page rendering.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST display highlighted correct answer options in the quiz question viewer/editor with at least a 4.5:1 text-to-background contrast ratio in both light mode and dark mode.
- **FR-002**: System MUST enforce strict role-based access control restricting `Admin` users exclusively to Overview & KPIs, Lesson Directory & Configuration, Quiz Configuration (including question counts and exam mode parameters), and Announcements, while reserving Students & Subscriptions, Team & Roles, and Pricing & Platform Guardrails exclusively for `Super Admin`.
- **FR-003**: System MUST enforce role boundaries consistently across navigation menus, direct page navigation, and all backend administrative operations (returning authorization errors for unauthorized `Admin` requests).
- **FR-004**: System MUST resolve the Google sign-in `CODE: invalid_code` failure by aligning callback origin handling, trusting configured application origins, requiring explicit Google account selection when appropriate, guarding against duplicate or replayed authorization-code submissions, linking verified Google logins cleanly to matching existing user accounts, redirecting all OAuth failures to the sign-in screen with friendly user messages, and logging exact upstream token-exchange errors server-side.
- **FR-005**: System MUST compute and display accurate landing page metrics below the hero derived dynamically from the canonical curriculum catalog and platform settings: **107** unique DepEd subjects (8 JHS Core + 99 SHS across 9 tracks), **3,878** official DepEd MELCs competencies, dynamic total structured lesson modules (`configured lessons per course × 228 canonical courses`), and dynamic free trial duration days.
- **FR-006**: System MUST add a dedicated section to the landing page highlighting that all generated lessons and quizzes align with the 3,878 official DepEd Most Essential Learning Competencies (MELCs) across Grades 7–12.
- **FR-007**: System MUST replace the interactive quiz component in the `'INTERACTIVE LEARNING PIPELINE'` section with a clean, visual 5-step learning workflow starting with `"Select Subject"` (omitting technical "MELCs" jargon in step labels) and consolidating redundant onboarding step-by-step sections into this single flow.
- **FR-008**: System MUST classify subjects into academic domain archetypes and inspect active lesson and question context so pre-configured AI study prompt templates exclude formula/solution prompts on non-quantitative subjects (such as English, Filipino, Social Studies, and Values Education) and display discipline-appropriate templates instead.
- **FR-009**: System MUST adapt AI tutor chatbot quick-action prompt chips and introductory greetings dynamically based on both the active subject domain and cues from the active quiz question (displaying formula/equation helpers only when quantitative cues apply).
- **FR-010**: System MUST keep directional arrow icons centered inside their circular badges on hover in the `'Explore Subjects by Academic Track & Strand'` landing section without shifting off-center.
- **FR-011**: System MUST synchronize free trial duration and subscription pricing dynamically from platform settings across every landing page mention, legal terms summary, and student-facing trial notice/widget so changes made by a Super Admin take effect immediately everywhere.
- **FR-012**: System MUST reposition DepEd DO 015, s. 2026 grade transmutation publicly as a **"DepEd Written-Work & Exam Readiness Estimator"** (retaining internal raw-plus-transmuted readiness benchmarking on quizzes while removing misleading full classroom gradebook transmutation claims from marketing pages).
- **FR-013**: System MUST populate all individual Track pages and Subject Scope pages directly from the official DepEd MELCs curriculum dataset and configured lesson counts, including official competency statements, curriculum guide codes, Content and Performance Standards (where available), full canonical subject listings per track, and consistent display of all 9 tracks (adding Arts & Design and Sports) on both the landing track grid and tracks directory.
- **FR-014**: System MUST replace every usage of the generic `"Sparkles"` icon across all public, student, billing, and administrative screens with context-accurate icons, verified by an automated check forbidding any remaining `"Sparkles"` icon usage.
- **FR-015**: System MUST redesign the registration form using a compact two-column field layout on standard laptop/desktop screens, a condensed inline password strength indicator with on-demand rule guidance, and tightened vertical rhythm without an internal scrollable container so all inputs, consent, and submission buttons remain visible within a single viewport.
- **FR-016**: System MUST establish a complete three-tier automated test pyramid (unit tests, backend/workflow integration tests, and browser-level end-to-end tests) with runnable commands, continuous integration execution, starter harnesses, and an updated project governance standard requiring all three tiers for future TDD work.
- **FR-017**: System MUST deduplicate subject dropdown selectors in Admin Quiz Configuration and Admin Lesson Management so only the 228 canonical grade-quarter and semester curriculum offerings appear (removing the 96 legacy trimester duplicates), while preserving backward-compatible lookup for legacy identifiers.
- **FR-018**: System MUST provide an Admin-accessible **Lessons Per Subject** configuration directly within Lesson Management supporting both the platform-wide default count and optional per-subject lesson-count overrides (1–30 lessons), automatically marking mismatched AI-generated (non-curated) cached lesson outlines stale for regeneration while preserving manually curated outlines.

### Key Entities *(include if feature involves data)*

- **Platform Configuration**: Authoritative global settings governing free trial duration, subscription pricing, exam question/time defaults, available study quiz sizes, and the default number of lessons per subject.
- **Subject Lesson Override**: Optional per-subject lesson count configuration that supersedes the global default lessons-per-subject value for a specific canonical subject.
- **Curriculum Subject & MELCs Competency**: Canonical DepEd subject metadata (107 unique subjects / 228 canonical grade-quarter and semester offerings across 9 tracks) mapped to 3,878 official DepEd MELCs statements, curriculum guide codes, and Content/Performance Standards.
- **Lesson Outline Cache**: Stored per-subject lesson structure tagged with target lesson count and curation status (`admin-curated` vs. `AI-generated`) so count changes selectively invalidate non-curated outlines.
- **Subject Domain Archetype & Context Classifier**: Deterministic mapping from subject metadata and active question/lesson cues to discipline-appropriate AI study templates and chatbot quick-prompts.
- **User Role & Linked Social Identity**: Role assignment (`Student`, `Admin`, `Super Admin`) governing strict administrative authorization boundaries, paired with linked external Google identities for unified email-matching sign-in.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: **100%** of Google sign-in attempts with valid Google accounts (new users and existing matching email accounts) complete authentication or return users cleanly to the login page with a clear message and zero raw `CODE: invalid_code` error pages.
- **SC-002**: **100%** of registration fields, password feedback, terms agreement, and sign-up buttons render completely visible without vertical scrolling on standard laptop/desktop viewports (`1280×720` and `1440×900`).
- **SC-003**: **100%** of highlighted correct answers in the admin quiz question viewer achieve at least a **4.5:1** contrast ratio in both light mode and dark mode.
- **SC-004**: **100%** of restricted admin routes and operations (`Students & Subscriptions`, `Team & Roles`, `Pricing & Guardrails`) deny regular `Admin` users across UI navigation, direct page entry, and backend requests, while `Admin` retains full access to Overview & KPIs, Lessons, Quiz Config, and Announcements.
- **SC-005**: The Admin subject selector displays exactly **228** canonical curriculum entries (down from 324 duplicated entries) representing **107** unique DepEd subjects across **9** tracks.
- **SC-006**: Changing the global or per-subject lessons-per-subject setting updates public module totals and triggers regeneration for **100%** of mismatched non-curated subjects on next access while preserving **100%** of admin-curated outlines.
- **SC-007**: Updating the trial duration or subscription price in Super Admin settings reflects across **100%** of landing page and student-facing trial references immediately without code edits or redeployment.
- **SC-008**: **0** formula/solution prompt templates or `"Show formula"` chatbot chips appear when viewing Humanities, Languages, Social Studies, or Values Education lessons/questions.
- **SC-009**: **0** generic `"Sparkles"` icon usages remain anywhere in the user interface codebase.
- **SC-010**: **100%** of the 9 track pages and 107 unique subject scope pages display official DepEd MELCs competencies and dynamic lesson counts rather than hardcoded placeholder counts or unaligned claims.
- **SC-011**: The automated quality suite executes all three test tiers (unit, integration, and browser end-to-end tests) cleanly with **0** failures in both local verification and continuous integration.

## Assumptions

- **DepEd Curriculum Authority**: The platform's internal DepEd DO 015, s. 2026 readiness transmutation scale remains active for quiz mastery benchmarking (retaining raw percentage alongside estimated DepEd equivalent), while public positioning frames it accurately as a Written-Work & Exam Readiness Estimator rather than a classroom report-card replacement.
- **Testing Governance Amendment**: Establishing mandatory unit, integration, and end-to-end test gates across future TDD cycles assumes a minor update to the project constitution/governance during the implementation planning phase to codify the three-tier test pyramid and authorize adding end-to-end browser and component test tooling.
- **Canonical Subject Deduplication**: Eliminating the 96 legacy trimester aliases from admin dropdowns assumes existing user quiz history or lesson caches stored under legacy identifiers continue resolving through backward-compatible alias mapping without requiring destructive database deletion.
- **External Google OAuth Console Configuration**: Application-side origin/callback alignment, single-use submission guards, trusted account linking, and upstream error logging cover all code-level causes of `invalid_code`; production environment secrets and Google Cloud Console authorized redirect URIs must align with the deployed canonical site origin.
