# Interface Contract: Consolidated Single-CTA Toolbars, Mobile Modal Gutters & Centered Quiz Views

**Feature Branch**: `016-free-tier-toggle-cta-mobile-centering`  
**Date**: 2026-12-17  
**Covers**: FR-007 through FR-015, SC-003, SC-004, SC-005

---

## 1. Shared `DropdownMenu` UI Component (`shared/components/ui/dropdown-menu.tsx`)

Built strictly on `@base-ui/react/menu` (zero new external dependencies):
- Exports: `DropdownMenu`, `DropdownMenuTrigger`, `DropdownMenuContent`, `DropdownMenuItem`, `DropdownMenuLinkItem`, `DropdownMenuSeparator`, `DropdownMenuLabel`.
- `DropdownMenuContent` defaults:
  - `align = "end"`
  - `side = "bottom"`
  - `sideOffset = 6`
  - `collisionPadding = 12` (prevents popup clipping off left/right viewport bounds at `390px` width)
  - Popup styling: `z-50 min-w-[13rem] max-w-[calc(100vw-1.5rem)] rounded-2xl border border-border/80 bg-popover p-1.5 text-popover-foreground shadow-xl`
- `DropdownMenuItem` and `DropdownMenuLinkItem`:
  - Minimum touch height: `min-h-[44px] sm:min-h-9` (`FR-011`)
  - Keyboard navigable (`ArrowUp`, `ArrowDown`, `Home`, `End`, `Enter`, `Space`, `Escape`)
  - Closes automatically on activation (`closeOnClick={true}`).

---

## 2. Four Consolidated Toolbars (Desktop `1280×800` & Mobile `390×844`)

Every consolidated toolbar renders **1 Primary Action Button + 1 Compact Actions Menu Trigger** side-by-side (`flex items-center gap-2`), never rendering secondary actions as standalone adjacent buttons.

| Surface | Component | Primary Action Button | Actions Menu Trigger | Menu Items (Exact Order & Visibility Rules) |
|---|---|---|---|---|
| **1. Lesson Reader Header** | `LessonReaderView.tsx` (`[data-lesson-toolbar]`) | `"Take Practice Quiz"` (`min-h-[44px] sm:min-h-9`, opens Practice Quiz Setup Dialog) | `"Actions"` (`variant="outline"`, `min-h-[44px] sm:min-h-9`, `aria-label="Lesson actions"`) | 1. `"Download PDF Handout"` (disabled when `isLoading \|\| !material`)<br>2. `"Download Markdown"` (disabled when `isLoading \|\| !material`)<br>3. `"AI Study Prompts"`<br>*(Bottom `"Previous Lesson"` / `"Take Practice Quiz"` / `"Next Lesson"` bar remains separate)* |
| **2. Study Mode Quiz Toolbar** | `QuizRunner.tsx` (`mode === "study"`, alongside `TranslationControls`) | `"Ask AI Tutor"` (`min-h-11 sm:min-h-8`) | `"Actions"` (compact trigger, `min-h-11 sm:min-h-8`, `aria-label="Study actions"`) | 1. `"AI Study Prompts"`<br>*(In Exam Mode `mode === "exam"`, BOTH `"Ask AI Tutor"` and `"Actions"` menu remain completely hidden)* |
| **3. Quiz & Exam Completion Footer** | `QuizRunner.tsx` (`isSubmitted === true`, inside `<CardFooter>`) | `"Back to Lessons"` (`bg-primary text-primary-foreground`, `min-h-[44px] sm:min-h-9`) | `"Actions"` (`variant="outline"`, `min-h-[44px] sm:min-h-9`, `aria-label="Completion actions"`) | 1. `"Retake Quiz (N Qs)"` (lesson Study Mode) OR `"Retake Exam"` (Term Exam)<br>2. `"Change Options"` (rendered ONLY when `sessionScope !== "term" && lessonNumber`) |
| **4. Subject Page Header** | `LessonList.tsx` (header action stack) | `"Take Quarterly Exam"` (JHS) OR `"Take Semester Exam"` (SHS) (`min-h-[44px] sm:min-h-9`) | `"Actions"` (`variant="outline"`, `min-h-[44px] sm:min-h-9`, `aria-label="Subject actions"`) | 1. `"Exam History"` (link to `/curriculum/${subject.slug}/exam/history`, preserving attempt count or best grade badge)<br>2. `"Upgrade Plan"` (rendered ONLY when `!effectiveIsSubscribed`)<br>3. `"Sync Progress"` (triggers `handleRefresh`, disabled while refreshing/loading)<br>*(Subtle caption `{examModeQuestionCount} Items • {timeLimit}` stays aligned underneath)* |

---

## 3. Symmetrical Mobile Modal Gutters & Viewport Scroll Containment

### 3.1 Base Primitives (`shared/components/ui/dialog.tsx` & `components/ui/alert-dialog.tsx`)
- `DialogContent` default classes:
  ```text
  fixed left-[50%] top-[50%] z-50 grid
  w-[calc(100vw-2rem)] sm:w-full max-w-[calc(100vw-2rem)] sm:max-w-lg
  max-sm:w-[calc(100vw-2rem)] max-sm:max-w-[calc(100vw-2rem)]
  max-h-[calc(100dvh-2rem)] overflow-y-auto
  translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background
  p-4 sm:p-6 shadow-lg rounded-2xl sm:rounded-3xl
  ```
- `AlertDialogContent` applies the matching mobile horizontal clamp (`w-[calc(100vw-2rem)] max-sm:w-[calc(100vw-2rem)] max-sm:max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto p-4 sm:p-6`).

### 3.2 Modal Consumers Checklist
- `LessonList.tsx` (`"Take Quiz"` Study Mode modal) & `LessonReaderView.tsx` (`"Take Practice Quiz"` Study Mode modal):
  - `<DialogContent className="sm:max-w-lg rounded-3xl p-4 sm:p-6">`
  - `<DialogHeader className="space-y-2 pr-8">` (clears close `X` icon on `360px`/`390px` screens)
  - All question-count buttons and `"Start Study Mode (N Qs)"` remain `min-h-[44px]` and cleanly reachable inside `max-h-[calc(100dvh-2rem)]` scroll containment.
- `AnnouncementModal.tsx`, `QuizQuestionForm.tsx`, `AdminEnrollStudentModal.tsx`, `AuthInterceptDialog.tsx`, `PaymentCelebrationDialog.tsx`, `OnboardingModal.tsx`, `ConfirmDialog.tsx`:
  - Remove unprefixed `w-full` and convert unprefixed `max-w-md`/`max-w-xl` to `sm:max-w-*` with responsive `p-4 sm:p-6` padding.
- `AiPromptsHelpModal.tsx` & `LessonEditorModal.tsx`:
  - Retain `p-0 overflow-hidden flex flex-col max-h-[88vh]` / `max-h-[92vh]` for internal sticky-header scroll containers while inheriting `max-sm:w-[calc(100vw-2rem)] max-sm:max-w-[calc(100vw-2rem)]` mobile margins automatically.

### 3.3 Measurable Geometry Guarantees (`390×844` & `360×640`)
- Left margin `dialogRect.x >= 16`
- Right margin `viewportWidth - (dialogRect.x + dialogRect.width) >= 16`
- Symmetry delta `|leftMargin - rightMargin| <= 2px`
- Height containment `dialogRect.height <= viewportHeight - 32` (`top >= 16` and `bottom <= viewportHeight - 16`)
- Zero horizontal document overflow (`document.documentElement.scrollWidth <= window.innerWidth`).

---

## 4. Centered Quiz/Exam Loading & Completion Cards + Score Fraction Alignment (`QuizRunner.tsx`)

### 4.1 Loading Card (`loading === true`)
- Wrapper: `min-h-[calc(100dvh-8rem)] sm:min-h-[calc(100dvh-10rem)] w-full flex items-center justify-center py-4` (`data-testid="quiz-loading-container"`).
- Card: `w-full max-w-lg rounded-3xl border border-border bg-card shadow-lg text-center p-6 sm:p-10 space-y-6` (`data-testid="quiz-loading-card"`).
- Centered horizontally (`|leftMargin - rightMargin| <= 2px` inside `<main p-4>`) and vertically inside the visible viewport on `390×844` and `1280×800`.

### 4.2 Practice Quiz Completion Card (`isSubmitted && sessionScope !== "term" && mode !== "exam"`)
- Wrapper: `min-h-[calc(100dvh-8rem)] sm:min-h-[calc(100dvh-10rem)] w-full flex items-center justify-center py-4` (`data-testid="practice-completion-container"`).
- Card: `w-full max-w-xl text-center shadow-lg border-border/80 rounded-2xl sm:rounded-3xl overflow-hidden` (`data-testid="quiz-completion-card"`).
- Centered horizontally (`|leftMargin - rightMargin| <= 2px`) and vertically in the mobile content viewport.

### 4.3 Term Exam Completion Card (`isSubmitted && (sessionScope === "term" || mode === "exam")`)
- Wrapper: `mx-auto w-full max-w-3xl py-2 sm:py-8 space-y-6` (`data-testid="exam-completion-container"`).
- Score card (`data-testid="quiz-completion-card"`) sits horizontally centered (`|leftMargin - rightMargin| <= 2px`) near the top with `<ExamReview />` immediately underneath (`gap <= 32px`).

### 4.4 Optically Centered Baseline-Aligned Score Fraction
```tsx
<div className="flex justify-center py-2">
  <div
    data-testid="score-fraction"
    className="inline-flex items-baseline justify-center gap-1.5 tabular-nums"
  >
    <span className="text-5xl font-black tracking-tight leading-none text-foreground">
      {finalScore}
    </span>
    <span className="text-lg font-semibold leading-none text-muted-foreground">
      /
    </span>
    <span className="text-lg font-semibold leading-none text-muted-foreground">
      {questions.length}
    </span>
  </div>
</div>
```
- `score-fraction` horizontal center aligns within `<= 2px` of `quiz-completion-card` horizontal center for both single-digit (`8 / 10`) and multi-digit (`30 / 30`) fractions.
- Numerator, slash, and denominator share baseline alignment (`items-baseline` + `leading-none`).
