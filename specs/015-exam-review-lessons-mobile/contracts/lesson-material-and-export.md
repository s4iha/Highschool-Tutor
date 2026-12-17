# Contract: Comprehensive MELCs Lesson Generation, Versioning & Export

**Modules**:
- `features/curriculum/types/melcs.types.ts`
- `features/curriculum/api/gemini-service.ts`
- `features/curriculum/actions/lesson-material.actions.ts`
- `features/curriculum/utils/lesson-export.ts` *(NEW)*
- `features/curriculum/utils/lesson-sections.ts` *(NEW)*
- `scripts/pregenerate-melcs-lessons.ts`
- `app/globals.css`

---

## 1. Version Constant Separation Contract

| Constant | Value | Used By | Purpose |
|---|---|---|---|
| `CURRENT_MELC_VERSION` | `"melcs-v1"` | `CachedLesson`, `CachedQuiz`, `scripts/build-melcs-index.ts` | Unchanged; prevents invalidating 228 outlines & quiz pools |
| `CURRENT_LESSON_MATERIAL_VERSION` | `"melcs-v2"` | `LessonMaterial` (`lesson-material.actions.ts`, `pregenerate-melcs-lessons.ts`, `AdminLessonsPage.tsx`) | Auto-upgrades uncurated `"melcs-v1"` / legacy AI lesson summaries to comprehensive modules on next view |

---

## 2. `getLessonMaterialAction` & Upgrade Rules

1. **Entitlement Gate First**: Checks `canAccessLesson(lessonNumber, isSubscribed, maxFreeLessons, trialStatus.isTrialActive, trialStatus.isExpired)` before reading or generating material. Returns `TRIAL_EXPIRED` or `LOCKED_LESSON` when denied.
2. **Cache Alignment Check**:
   ```ts
   const isAlignedOrCurated = Boolean(
     dbMaterial &&
     (dbMaterial.isAdminCurated === true ||
       dbMaterial.melcVersion === CURRENT_LESSON_MATERIAL_VERSION)
   );
   ```
   - `isAdminCurated === true` ALWAYS short-circuits and returns the admin-curated material untouched, regardless of `melcVersion`.
   - `isAdminCurated === false` and `melcVersion !== "melcs-v2"` (including `"melcs-v1"` and `null`) triggers single-flight regeneration (`material:${subjectSlug}:${lessonNumber}`), upserting updated comprehensive content with `melcVersion: CURRENT_LESSON_MATERIAL_VERSION` and `isAdminCurated: false`.
3. **Admin Action Preservation**:
   - `saveLessonMaterialAction`: sets `isAdminCurated: true` and `melcVersion: CURRENT_LESSON_MATERIAL_VERSION` on create.
   - `generateLessonMaterialAiAction`: checks `existing?.isAdminCurated && !forceOverwriteCurated` (`CURATED_OVERWRITE_REQUIRED`); saves with `CURRENT_LESSON_MATERIAL_VERSION`.
   - `regenerateSubjectLessonsMelcsAction`: skips `isAdminCurated: true` unless `overwriteCurated: true`, and skips uncurated `LessonMaterial` already at `CURRENT_LESSON_MATERIAL_VERSION`, while keeping `CachedLesson` outline checks at `CURRENT_MELC_VERSION`.

---

## 3. Comprehensive Lesson Prompt Contract (`buildLessonContentPrompt`)

The prompt MUST inject the authoritative `LessonMelcBundle` (CG codes, Content Standards, Performance Standards, Competencies, Duration/Component) and instruct Gemini to generate a complete, self-contained study module with these exact section headings:

1. `# ${lessonTitle}` + `**Overview & DepEd Learning Targets**`
2. `## 1. Learning Objectives & MELC Targets`
3. `## 2. Core Concepts & Detailed Explanations`
4. `## 3. Philippine-Context Worked Examples` *(at least 3 step-by-step worked examples)*
5. `## 4. Common Pitfalls & Study Tips`
6. `## 5. Key Takeaways`
7. `## 6. Self-Check Questions` *(3–5 practice items with concise answer keys)*

Deterministic fallback (`buildMelcStudyGuideFallback`) MUST emit the same section structure so `LessonReaderView` and `.md` export remain structurally consistent even if Gemini is temporarily unreachable.

---

## 4. Download & Print Export Contracts

### 4.1 Markdown Export (`buildLessonMarkdownDownload`)

```ts
export function buildLessonMarkdownFilename(params: {
  subjectSlug: string;
  lessonNumber: number;
  lessonTitle: string;
}): string; // e.g., "g7-q1-math-lesson-1-sets-and-subsets.md"

export function buildLessonMarkdownDownload(params: {
  subject: Pick<Subject, "code" | "name" | "grade" | "term" | "level">;
  material: LessonMaterialData;
}): string;
```

- Output includes a clean header block (`Subject`, `Code`, `Grade & Term`, `Lesson #`, `DepEd CG Codes`, `Official MELCs`), full `material.content`, and `Key Takeaways` if not already duplicated at the end.
- Triggered via browser `Blob` (`type: "text/markdown;charset=utf-8"`) + temporary `<a download="...">` element.

### 4.2 PDF Handout Export (`window.print()` + `@media print`)

- Action button `"Download PDF Handout"` triggers `window.print()`.
- `LessonReaderView` renders a print-only DepEd header (`hidden print:block`) containing:
  - `DepEd K-12 & MATATAG Study Handout`
  - `{subject.name} ({subject.code}) • {subject.grade} — {subject.term}`
  - `Lesson {lessonNumber}: {lessonTitle}`
  - Official DepEd CG Codes & MELC Competencies
- `app/globals.css` defines `@media print`:
  - Hides navigation chrome (`header`, `aside`, `nav`, `footer`, `.no-print`, floating action buttons).
  - Forces light print palette regardless of `.dark` class (`color: #000 !important; background: #fff !important;`, `--background`, `--card`, `--foreground` overridden to pure white/black for print).
  - Preserves KaTeX math rendering (`katex` elements visible with `color: #000 !important`).
  - Applies `break-inside: avoid` on callout cards and worked example blocks; sets `@page { margin: 16mm; }`.
