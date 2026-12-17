# Feature Specification: Free Tier All-Access Toggle, Single-CTA Action Consolidation & Mobile Viewport Polish

**Feature Branch**: `016-free-tier-toggle-cta-mobile-centering`

**Created**: 2026-12-17

**Status**: Draft

**Input**: User description: "1. Add an Admin-configurable toggle controlling whether Free Tier accounts get time-limited Full-Access Trial (ON) or persistent Limited Free Tier (OFF: capped at max trial subjects, capped at Lessons 1-3 per subject, Exam Mode and extra dialects gated behind a Pass, and no time-based trial expiration hard-lock of free Lessons 1-3). Enforce and reflect dynamically across server checks, student dashboard, subject catalog, lesson reader, quiz/exam pages, and landing pages. 2. Consolidate multi-CTA toolbars on Lesson Reader, Quiz Runner Study Mode bar, Quiz/Exam Completion Footer, and Subject Page Header into 1 Primary CTA + 1 Actions Dropdown consistently on both desktop and mobile. 3. Fix modal dialogs (especially Take Quiz Study Mode modals) to preserve safe left/right mobile margins, vertical viewport scroll containment, and responsive padding. 4. Center Quiz/Exam loading card and Practice Quiz completion score card horizontally and vertically on mobile (keeping Completed Term Exam score card horizontally centered above Answer Review) with optically centered score fraction alignment."

## Clarifications

### Session 2026-12-17 (grill-me interview)

- Q: How should the Free Tier All-Access setting behave when toggled ON vs OFF? → A: Default to ON (preserving the current configurable-day Full-Access Trial where all subjects, lessons, Official Exam Mode, and multi-dialect translation are unlocked during the trial window and hard-locked with zero access once expired). When toggled OFF, unsubscribed accounts operate under a persistent Limited Free Tier with no time-based trial expiration hard-lock on free content: capped at the administrator-configured maximum number of enrolled free subjects (default 3), capped at the administrator-configured maximum free lessons per subject (default 3, Lessons 1–3; Lesson 4+ gated), and with Official Exam Mode plus regional dialects beyond English and Taglish gated behind an active pass.
- Q: Which pages and controls must reflect the Free Tier All-Access setting? → A: All entitlement checks (subject access, lesson access, quiz/exam entry, exam history entitlement, lesson reader & downloads, dialect switching), Administrator Platform Settings, Student Dashboard trial/tier banners and subject status indicators, Subject Catalog & Subject Pages, and Public Landing marketing copy and trial/free-tier comparison cards.
- Q: How should multi-button toolbars be consolidated across desktop and mobile? → A: Consistently use **1 Primary Action Button + 1 Compact Actions Menu** on both desktop and mobile across four surfaces:
  1. Lesson Reader Header: Primary = `"Take Practice Quiz"`; Actions menu = `"Download PDF Handout"`, `"Download Markdown"`, `"AI Study Prompts"`. (Bottom `"Previous Lesson"` / `"Next Lesson"` navigation stays clean and separate.)
  2. Study Mode Quiz Toolbar (alongside dialect selector): Primary = `"Ask AI Tutor"`; Actions menu = `"AI Study Prompts"`.
  3. Quiz/Exam Completion Footer: Primary = `"Back to Lessons"`; Actions menu = `"Retake Quiz (N Qs)"` (or `"Retake Exam"`) and `"Change Options"` (shown only for lesson Study Mode quizzes).
  4. Subject Page Header: Primary = `"Take Quarterly Exam"` (or `"Take Semester Exam"`); Actions menu = `"Exam History"` (preserving the attempt count / best grade indicator), `"Upgrade Plan"` (shown only when unsubscribed), and `"Sync Progress"`, keeping the concise item-count and duration metadata caption subtly aligned underneath.
- Q: How should modal margins on narrow mobile viewports be resolved? → A: Ensure all modal dialogs—including both `"Take Quiz"` / `"Take Practice Quiz"` Study Mode modals and all system modals—maintain symmetrical horizontal viewport margins so they never sit flush against left or right screen edges, constrain height within the mobile viewport with internal scrolling when content grows tall, and apply balanced responsive interior padding.
- Q: How should Quiz/Exam loading and completion cards be aligned on mobile? → A: Center both the Quiz/Exam loading card (`"Generating your quiz..."` / `"Preparing your exam..."`) and the Practice Quiz completion score card (`"Practice Completed!"`) both horizontally and vertically in the mobile viewport; for Completed Term Exams (`"Exam Completed!"`), keep the score card horizontally centered cleanly above the Answer Review section without excessive top whitespace; and align the score fraction numeral and denominator around an optically centered horizontal baseline.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Admin-Configurable Free Tier All-Access Mode & Persistent Limited Free Tier (Priority: P1)

An administrator opens Platform Settings to toggle **Free Tier All-Access Mode** ON or OFF depending on the current enrollment or promotional strategy. When ON (default), unsubscribed students enjoy full unrestricted access to all subjects, all lessons, Official Exam Mode, and all Philippine dialects for the configured trial duration (default 30 days) before expiring into a hard lock requiring a paid pass. When OFF, unsubscribed students do not experience a time-based trial-expiration lockout of basic free content; instead, they remain on a persistent Limited Free Tier allowing enrollment in up to the configured maximum free subjects (default 3), reading/downloading/quizzing on the first configured free lessons per subject (default Lessons 1–3), and prompting an upgrade whenever they attempt to open a new subject beyond the cap, Lesson 4 or higher, Official Exam Mode, or regional dialects beyond English and Taglish. Both the student experience and public landing pages immediately reflect the active mode.

**Why this priority**: Monetization control and accurate entitlement enforcement protect paid features while giving administrators an instant switch between an all-access timed trial and a freemium Limited Free Tier without code deployments.

**Independent Test**: Toggle Free Tier All-Access OFF in Platform Settings and verify as an unsubscribed student (including an account created more than 30 days prior) that Lessons 1–3 in up to 3 subjects remain accessible, Lesson 4+ and a 4th un-enrolled subject redirect/trigger the Upgrade Prompt, Official Exam Mode and locked regional dialects prompt for an upgrade, and Landing/Dashboard messaging describes the Limited Free Tier rather than "Trial Expired". Toggle back ON and verify active trial accounts regain all subjects/lessons/Exam Mode while expired accounts hit the trial-expired lock.

**Acceptance Scenarios**:

1. **Given** an administrator in Platform Settings with Free Tier All-Access enabled (ON), **When** an unsubscribed student within their trial window browses subjects, opens Lesson 8, launches Official Exam Mode, or switches to a regional dialect, **Then** all features are unlocked until the trial window expires, after which unsubscribed access is locked until upgraded.
2. **Given** an administrator toggles Free Tier All-Access OFF and saves Platform Settings, **When** an unsubscribed student (even one whose registration date is older than the trial duration) opens Lessons 1–3 within their allowed free subjects, **Then** those lessons, downloads, and Practice Quizzes work without any trial-expired lockout.
3. **Given** Free Tier All-Access is OFF and the free subject limit is 3, **When** an unsubscribed student who already accessed 3 subjects attempts to open or enroll in a 4th subject, **Then** enrollment is blocked and the Upgrade Prompt is presented.
4. **Given** Free Tier All-Access is OFF and the free lesson limit is 3, **When** an unsubscribed student clicks or navigates directly to Lesson 4 (or its quiz), Official Exam Mode, or a regional dialect beyond English and Taglish, **Then** access is gated and the Upgrade Prompt is presented (and direct navigation redirects safely with upgrade context).
5. **Given** Free Tier All-Access is toggled ON or OFF, **When** visitors view the public landing page or students view their dashboard, **Then** hero calls-to-action, trial/free-tier summary cards, and dashboard status banners dynamically match the active mode (timed N-day Full-Access Trial vs. persistent Limited Free Tier).
6. **Given** a student holds an active paid subscription pass or administrator role, **When** Free Tier All-Access is either ON or OFF, **Then** the user retains unrestricted access to all subjects, lessons, Official Exam Mode, and dialects.

---

### User Story 2 - Consolidated Single Primary Action + Actions Menu Across Toolbars (Priority: P1)

Across multi-action headers and footers on both desktop and mobile viewports, students see **one clear Primary Action button** paired with **one compact Actions menu trigger** rather than three or four competing adjacent buttons. In the Lesson Reader header, `"Take Practice Quiz"` stands as the primary button beside an `"Actions"` menu revealing `"Download PDF Handout"`, `"Download Markdown"`, and `"AI Study Prompts"`. In the Quiz Study Mode secondary bar, `"Ask AI Tutor"` stands beside the dialect selector with a compact Actions menu revealing `"AI Study Prompts"`. In the Quiz/Exam completion footer, `"Back to Lessons"` is the primary button beside an Actions menu containing `"Retake Quiz (N Qs)"` (or `"Retake Exam"`) and `"Change Options"` (when applicable). On the Subject Page header, `"Take Quarterly Exam"` (or `"Take Semester Exam"`) stands as the primary button beside an Actions menu containing `"Exam History"` (with attempt count / best grade indicator), `"Upgrade Plan"` (when unsubscribed), and `"Sync Progress"`.

**Why this priority**: Multiple adjacent outline/solid buttons wrap awkwardly on mobile screens and compete visually for the student's attention on desktop; consolidating secondary actions into a single predictable menu dramatically improves clarity and tap accuracy everywhere.

**Independent Test**: Open Subject Page, Lesson Reader, active Study Mode Quiz, and completed Quiz/Exam screens on both desktop (`1280×800`) and mobile (`390×844`) viewports; confirm every consolidated toolbar displays exactly 1 Primary Action button and 1 Actions menu trigger, confirm opening each Actions menu displays all expected secondary actions with accessible labels and badges, and verify every menu item executes its action cleanly.

**Acceptance Scenarios**:

1. **Given** a student opens any unlocked lesson in the Lesson Reader on desktop or mobile, **When** inspecting the top action bar, **Then** only `"Take Practice Quiz"` (primary) and a single `"Actions"` menu button are visible; opening the menu exposes `"Download PDF Handout"`, `"Download Markdown"`, and `"AI Study Prompts"`.
2. **Given** a student is in an active Study Mode quiz on desktop or mobile, **When** inspecting the secondary control bar next to the dialect selector, **Then** `"Ask AI Tutor"` appears as the single primary AI button alongside a compact Actions menu trigger that opens `"AI Study Prompts"`.
3. **Given** a student finishes a lesson Practice Quiz or a Term Exam, **When** viewing the completion card footer on desktop or mobile, **Then** `"Back to Lessons"` is shown as the single primary button beside an Actions menu containing `"Retake Quiz (N Qs)"` (or `"Retake Exam"`) and `"Change Options"` (for lesson Study Mode quizzes only).
4. **Given** a student opens a Subject Page on desktop or mobile, **When** inspecting the subject header actions, **Then** `"Take Quarterly Exam"` (or `"Take Semester Exam"`) is the primary button beside an Actions menu containing `"Exam History"` (with its attempt count or best score badge), `"Upgrade Plan"` (for unsubscribed accounts), and `"Sync Progress"`, with item count and duration metadata aligned cleanly underneath.
5. **Given** a student uses keyboard navigation or taps on mobile (`390px` width), **When** opening any Actions menu near the right edge of the viewport, **Then** the menu opens fully inside the screen bounds with `≥ 44px` comfortable touch targets on mobile and zero horizontal overflow.

---

### User Story 3 - Symmetrical Mobile Modal Gutters & Viewport Scroll Containment (Priority: P1)

When a student opens a Study Mode `"Take Quiz"` / `"Take Practice Quiz"` setup modal (from either the Subject Page or the Lesson Reader) or any other modal dialog on a narrow smartphone screen (`390×844`), the modal card sits centered with clear, symmetrical horizontal margins on both the left and right edges, comfortable responsive inner padding, and bounded height so all options and the `"Start Study Mode"` launch button remain reachable without hugging the edges of the screen.

**Why this priority**: Edge-to-edge modals touching screen borders on mobile look broken and risk clipping rounded corners or close buttons on compact devices.

**Independent Test**: Open `"Take Quiz"` on a Subject Page, `"Take Practice Quiz"` inside the Lesson Reader, and any secondary modal (such as Upgrade or AI Prompts) at `390×844` and `360×640` mobile viewports; measure bounding rectangles and verify symmetrical left and right gaps (`≥ 16px` each side), zero horizontal overflow, and full visibility/scrollability of modal controls.

**Acceptance Scenarios**:

1. **Given** a student on a `390px`-wide mobile screen opens the `"Take Quiz"` modal from the Subject Page or Lesson Reader, **When** the modal renders, **Then** the modal card has symmetrical left and right horizontal margins from the viewport edges (`≥ 16px` on each side) and rounded corners clearly visible on all four sides.
2. **Given** a modal dialog contains content taller than a compact mobile screen (or landscape mobile viewport), **When** the modal opens, **Then** the modal stays bounded inside the viewport height with smooth internal vertical scrolling so no header, close control, or submit button is pushed off-screen.
3. **Given** any other modal dialog across the application opens on mobile, **When** inspected at `390×844`, **Then** it inherits the same safe horizontal margins, bounded height, and responsive inner padding automatically.

---

### User Story 4 - Centered Quiz/Exam Loading & Completion Score Views on Mobile (Priority: P1)

When a student starts a Practice Quiz or Term Exam on a smartphone, the loading card (`"Generating your quiz..."` or `"Preparing your exam..."`) sits centered both horizontally and vertically inside the visible viewport rather than hugging the top-left or shifting asymmetrically due to nested padding. When the student completes a Practice Quiz, the `"Practice Completed!"` score summary card is centered both horizontally and vertically in the mobile viewport, and its score fraction (e.g., `8 / 10`) is optically centered on a shared baseline. When the student completes a Term Exam, the `"Exam Completed!"` score summary card is horizontally centered cleanly near the top so the paginated Answer Review section remains immediately readable underneath.

**Why this priority**: Loading states and completion celebration cards are high-attention moments; off-center cards or misaligned score digits make the mobile experience feel unfinished right when the student receives feedback.

**Independent Test**: Trigger Quiz Loading, Practice Quiz Completion, and Term Exam Completion on a `390×844` mobile viewport; verify horizontal and vertical centering of the loading card and Practice Quiz completion card within the content viewport, horizontal centering of the Term Exam score card above Answer Review, and optical horizontal centering of the score fraction container.

**Acceptance Scenarios**:

1. **Given** a student starts a Practice Quiz or Official Exam on mobile (`390×844`), **When** the loading card (`"Generating your quiz..."` or `"Preparing your exam..."`) is displayed, **Then** the card is symmetrically centered horizontally and vertically within the visible viewport area with balanced margins on left and right.
2. **Given** a student submits a Practice Quiz (Study Mode) on mobile (`390×844`), **When** the `"Practice Completed!"` score summary card renders, **Then** the card is centered both horizontally and vertically within the visible viewport, and the score fraction (`earned / total`) sits optically centered on a shared baseline.
3. **Given** a student submits a Quarterly or Semester Term Exam on mobile (`390×844`), **When** the `"Exam Completed!"` score card and Answer Review render, **Then** the score card is horizontally centered with balanced left/right alignment and positioned cleanly at the top so the Answer Review section is visible immediately below without excessive vertical gap.

---

### Edge Cases

- **Admin switches Free Tier All-Access ON → OFF for an account whose trial previously expired**: The student is no longer hard-locked out of free allowances; they regain access to Lessons 1–N (up to the configured free lesson limit) in their allowed subjects, while Lessons (N+1)+, Official Exam Mode, and locked dialects remain gated.
- **Admin switches Free Tier All-Access ON → OFF for an unsubscribed student who already explored more subjects than the free cap during trial**: Previously enrolled subjects remain accessible up to the free lesson limit (Lessons 1–N), while attempting to access or enroll in any additional un-enrolled subject beyond the free cap is blocked and triggers the Upgrade Prompt.
- **Admin switches Free Tier All-Access OFF → ON**: Unsubscribed students still within the configured trial duration window immediately unlock full trial access (all subjects, all lessons, Official Exam Mode, all dialects), while accounts past the trial duration window transition to Trial Expired status until subscribed or granted a trial extension.
- **Admin customizes numeric free-tier caps while toggle is OFF**: Changing max free subjects (e.g., from 3 to 2 or 5) or max free lessons (e.g., from 3 to 2 or 4) dynamically updates enforcement and UI messaging without requiring restarts or manual adjustments.
- **Direct link access to gated resources when toggle is OFF**: Visiting a Lesson 4+ reader page, a Lesson 4+ quiz page, a Term Exam page, Exam History retake entry, or a 4th un-enrolled subject directly enforces access checks and redirects or blocks cleanly with the Upgrade Prompt.
- **Exam Mode active quiz toolbar**: During a graded Official Term Exam, `"Ask AI Tutor"` and `"AI Study Prompts"` remain intentionally hidden so only the dialect selector appears in that bar; the consolidation applies only to Study Mode where AI controls are available.
- **Subscribed or Admin users in Actions menus**: `"Upgrade Plan"` is omitted from the Subject Page Header actions menu for active subscribers and administrators so only relevant actions (`"Exam History"`, `"Sync Progress"`) appear.
- **Term Exam completion Actions menu**: `"Change Options"` is hidden on completed Term Exams because Term Exam item counts and durations are administrator-locked; only `"Retake Exam"` appears inside the Actions menu alongside the `"Back to Lessons"` primary button.
- **Narrow viewport edge alignment for Actions dropdowns**: Opening an Actions menu on a `390px`-wide screen aligns the menu inside the viewport so no menu items clip off the left or right edge.
- **Portrait vs. short-height mobile modals**: On compact mobile screens (`390×664` or landscape), modal height containment keeps all controls scrollable within the dialog while preserving symmetrical left/right viewport margins.
- **Multi-digit score fractions (e.g., `30 / 30` or `0 / 10`)**: Numerator, slash, and denominator remain baseline-aligned inside an optically centered wrapper so single- and double-digit scores never lean left or right visually.

## Requirements *(mandatory)*

### Functional Requirements

#### Free Tier All-Access Mode & Dynamic Entitlements
- **FR-001**: System MUST provide an administrator-configurable on/off toggle setting for **Free Tier All-Access Mode**, defaulting to enabled (ON) to preserve existing trial behavior.
- **FR-002**: Administrators MUST be able to view and toggle **Free Tier All-Access Mode** within Platform Settings alongside existing trial duration, free subject limit, and free lesson limit controls, with clear descriptive help text explaining both ON and OFF behaviors.
- **FR-003**: When **Free Tier All-Access Mode** is ON, unsubscribed accounts MUST receive full access to all subjects, all lessons, Official Exam Mode, and all regional dialects during their configured trial window (starting from registration or active trial override), and MUST be hard-locked (`0` access) once the trial expires until subscribed or extended.
- **FR-004**: When **Free Tier All-Access Mode** is OFF, unsubscribed accounts MUST operate under a **persistent Limited Free Tier** with no time-based trial-expiration hard-lock on free allowances, enforcing:
  - Access up to the administrator-configured maximum number of enrolled free subjects (default `3`), blocking enrollment into additional new subjects beyond the cap and triggering the Upgrade Prompt.
  - Access up to the administrator-configured maximum free lessons per subject (default `3`, i.e., Lessons 1–3) for reading, downloading, and Practice Quizzes, while gating Lesson 4+ behind an active pass.
  - Gating Official Exam Mode (Quarterly and Semester Exams) and regional dialect translations beyond English and Taglish behind an active pass.
- **FR-005**: Paid subscribers (active pass holders) and Administrators MUST retain full unrestricted access across all subjects, lessons, Official Exam Mode, and regional dialects regardless of whether Free Tier All-Access Mode is ON or OFF.
- **FR-006**: All direct-link access protections (for lessons, quizzes, exams, exam history, subject enrollment, lesson downloads, and dialect translation) as well as visible page banners, badges, and lock states across the Student Dashboard, Subject Catalog, Subject Page, Lesson Reader, and Public Landing pages MUST dynamically reflect and enforce the live **Free Tier All-Access Mode** setting.

#### Toolbar Consolidation (1 Primary CTA + 1 Actions Menu)
- **FR-007**: On both desktop and mobile viewports, the **Lesson Reader Header** MUST display 1 primary action button (`"Take Practice Quiz"`) paired with 1 compact Actions menu trigger revealing `"Download PDF Handout"`, `"Download Markdown"`, and `"AI Study Prompts"` (while preserving separate `"Previous Lesson"` / `"Next Lesson"` navigation at the bottom).
- **FR-008**: On both desktop and mobile viewports, the **Quiz Study Mode Secondary Toolbar** (alongside the dialect selector) MUST display 1 primary AI button (`"Ask AI Tutor"`) paired with 1 compact Actions menu trigger revealing `"AI Study Prompts"`.
- **FR-009**: On both desktop and mobile viewports, the **Quiz & Exam Completion Footer** MUST display 1 primary action button (`"Back to Lessons"`) paired with 1 compact Actions menu trigger revealing `"Retake Quiz (N Qs)"` (or `"Retake Exam"` for Term Exams) and `"Change Options"` (for lesson Study Mode quizzes only).
- **FR-010**: On both desktop and mobile viewports, the **Subject Page Header** MUST display 1 primary action button (`"Take Quarterly Exam"` for Junior High or `"Take Semester Exam"` for Senior High) paired with 1 compact Actions menu trigger revealing `"Exam History"` (preserving the attempt count or best score indicator), `"Upgrade Plan"` (shown only for unsubscribed non-admin accounts), and `"Sync Progress"`, with the exam item-count and duration caption aligned cleanly underneath.
- **FR-011**: All consolidated Actions menus MUST support keyboard navigation, accessible triggers/items, viewport-safe alignment (never overflowing horizontally on `390px` screens), and `≥ 44px` comfortable touch targets on mobile.

#### Mobile Modal Margins & Viewport Centering
- **FR-012**: All modal dialogs—including both Study Mode `"Take Quiz"` / `"Take Practice Quiz"` modals and general system dialogs—MUST enforce symmetrical left and right horizontal margins from the mobile viewport edges (`≥ 16px` gutter on each side), responsive internal padding, and maximum height containment with internal vertical scrolling so controls never clip or hug screen borders.
- **FR-013**: The Quiz and Official Exam **Loading State Card** (`"Generating your quiz..."` / `"Preparing your exam..."`) MUST be horizontally and vertically centered within the visible viewport on mobile (`390×844`) and desktop without asymmetric outer wrapper padding shifting it off-center.
- **FR-014**: The Practice Quiz **Completion Score Card** (`"Practice Completed!"`) MUST be horizontally and vertically centered within the visible mobile viewport, while the Official Term Exam **Completion Score Card** (`"Exam Completed!"`) MUST be horizontally centered cleanly at the top of the completion view so the Answer Review section sits immediately below without excessive vertical gap.
- **FR-015**: The score fraction (`earned / total`) on the Quiz and Exam completion card MUST render inside an optically centered baseline-aligned layout so the large score numeral and denominator appear visually balanced around the card's horizontal center.

### Key Entities

- **Platform Access Configuration**: Administrator-managed configuration defining whether Free Tier All-Access Mode is active (ON vs. OFF), along with trial window duration (days), maximum free subjects, and maximum free lessons per subject.
- **Student Tier Entitlement Profile**: Resolved access rights for a student at runtime (Subscribed, Active Full-Access Trial, Expired Trial Hard-Lock, or Persistent Limited Free Tier) governing subject enrollment capacity, unlocked lesson numbers, Official Exam Mode availability, and translation dialect access.
- **Consolidated Toolbar Action Group**: A consistent interaction pattern pairing one primary task button with a single secondary Actions menu trigger across desktop and mobile headers and footers.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of access-protected pages, direct links, downloads, and account status banners reflect and enforce the active Free Tier mode immediately after an administrator toggles Free Tier All-Access ON or OFF, with `0` unauthorized accesses to Lesson 4+, any new subject beyond the configured free subject limit, Official Exam Mode, or restricted dialects when OFF, and `0` unexpected trial-expiration lockouts on free Lessons 1–3 when OFF.
- **SC-002**: 100% of unsubscribed accounts in their active trial window when Free Tier All-Access is ON retain full access across all subjects, lessons, Official Exam Mode, and dialects, while 100% of active paid subscribers retain full access under both toggle states.
- **SC-003**: Across all 4 consolidated toolbars (Subject Page Header, Lesson Reader Header, Study Mode Quiz Secondary Bar, and Quiz/Exam Completion Footer), `100%` render exactly 1 Primary Action button and 1 Actions menu trigger on both desktop (`1280×800`) and mobile (`390×844`) viewports, with all secondary actions accessible in 2 taps/clicks and `0` horizontal page overflow.
- **SC-004**: Across `"Take Quiz"` modals on both Subject Page and Lesson Reader (and system modals) at `390×844` mobile, `100%` maintain visible symmetrical horizontal margins (`≥ 16px` each side) and keep all dialog controls within the bounded viewport height without horizontal clipping.
- **SC-005**: On `390×844` mobile viewports, both the Quiz/Exam Loading Card and the Practice Quiz Completion Score Card sit centered horizontally and vertically within the visible content viewport (left/right margin delta within `2px`), and the Term Exam Completion Score Card sits horizontally centered cleanly above Answer Review with an optically centered baseline-aligned score fraction.

## Assumptions

- Default values for existing Free Tier configuration fields remain unchanged (`30` days trial duration, `3` free subjects maximum, `3` free lessons per subject maximum), with the new **Free Tier All-Access Mode** toggle defaulting to ON so existing behavior is preserved until an administrator explicitly disables it.
- Free regional language access under Limited Free Tier remains `English` and `Taglish`, matching existing platform free-dialect rules, while additional Philippine mother-tongue dialects require an active pass or active Full-Access Trial.
- Daily AI Tutor trial query allowance rules continue to operate alongside Limited Free Tier without changing Socratic AI pedagogical safeguards.
- Existing platform design components support accessible dropdown action menus and responsive modal dialogs without altering the overall application visual theme.
