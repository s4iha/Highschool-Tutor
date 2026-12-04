# Contract: Subject- & Question-Adaptive AI Study Prompts & Chatbot Quick-Prompts

**Feature**: `013-platform-ux-rbac-melcs` | **Covers**: FR-008, FR-009

---

## 1. Domain Classification & Context Classifier (`features/curriculum/utils/subject-prompt-context.ts`)

### 1.1 Types
```ts
export type SubjectDomainArchetype =
  | "quantitative_math"
  | "natural_science"
  | "language_literature"
  | "social_humanities"
  | "values_esp"
  | "applied_tvl_arts"
  | "general";

export interface PromptTemplateItem {
  id: string;
  category: string;
  label: string;
  template: string;
}

export interface TutorQuickPrompt {
  id: string;
  label: string;
  prompt: string;
}
```

### 1.2 Exported Functions
1. `classifySubjectDomain(subjectSlug?: string, subjectName?: string): SubjectDomainArchetype`
   - **`quantitative_math`**: `math`, `calculus`, `statistics`, `business-math`, `abm-fabm` / `accountancy`, `business-finance`, `applied-economics` (note: mixed quantitative), `practical-research-2` (quantitative).
   - **`natural_science`**: `sci`, `earth`, `biology`, `chemistry`, `physics`, `drrr`, `physical-science`.
   - **`language_literature`**: `eng`, `fil`, `oral-comm`, `komunikasyon`, `reading-writing`, `pagbasa`, `21st-century-lit`, `eapp`, `piling-larang`, `creative-writing`, `creative-nonfiction`, `humanities`.
   - **`social_humanities`**: `ap`, `ucsp`, `philosophy`, `diss`, `diass`, `politics`, `religions`, `community-engagement`, `trends-networks`, `media-info`.
   - **`values_esp`**: `esp`, `perdev`, `personal-development`.
   - **`applied_tvl_arts`**: `tle`, `mapeh`, `pe`, `contemporary-arts`, `empowerment-tech`, `entrepreneurship`, `arts-design`, `sports`, `tvl` (cookery, smaw, css, carpentry, agriculture, tourism, etc.).
   - **`general`**: Fallback when no subject context is provided.

2. `detectQuestionQuantitativeCues(text?: string): boolean`
   - Returns `true` ONLY when `text` contains explicit quantitative/formula cues: mathematical operators/equations (`=`, `^`, `\frac`, `\sqrt`, `∑`, `∫`, `$...$`), numeric calculations (`solve for`, `compute`, `calculate`, `evaluate`, `find the value`, `percentage`, `ratio`, `molar`, `velocity`, `acceleration`, `force`, `balance sheet`, `debit`, `credit`, `interest rate`, `standard deviation`).
   - Returns `false` for conceptual, definition, reading comprehension, grammar, essay, historical, or values questions—even in mixed subjects like Science, Economics, or Statistics!

3. `getPromptTemplatesForContext(ctx: { subjectSlug?: string; subjectName?: string; lessonTitle?: string; questionText?: string }): PromptTemplateItem[]`
   - **Hard Rule (SC-008)**: When `domain` is `language_literature`, `social_humanities`, or `values_esp` (and `detectQuestionQuantitativeCues` is `false`), **0** templates may contain the words `"formula"`, `"Formula"`, or `"practice problem and solution"`.
   - **`language_literature`**: Provides *Text / Passage Breakdown*, *Grammar & Structure Check*, *Literary Device & Theme Analysis*, *Vocabulary in Context*, *Thesis & Paragraph Framing*, *Real-Life Communication Example*, *Compare & Contrast Ideas*, *Socratic Self-Check*.
   - **`social_humanities`**: Provides *Historical / Social Context*, *Cause & Effect Breakdown*, *Primary Argument vs. Counterargument*, *Key Terms & Institutions*, *Philippine Society Connection*, *Concept Comparison*, *Socratic Critical Questioning*.
   - **`values_esp`**: Provides *Ethical Dilemma Reflection*, *Core Principle & Virtue Mapping*, *Real-Life Decision Scenario*, *Cause & Consequence Analysis*, *Self-Reflection Prompts*.
   - **`applied_tvl_arts`**: Provides *Procedure / Safety Checklist*, *Tool & Material Selection*, *Technique Critique*, *Troubleshooting Common Mistakes*, *Real-World Output Rubric*.
   - **`quantitative_math` / `natural_science`**: Includes *Formula Application & Sample Problem*, *Step-by-Step Solution Guide*, *Concept Intuition ("Explain Like I'm 12")*, *Common Pitfall Check*, *Variable Meaning Breakdown*. (For `natural_science` with non-quantitative `lessonTitle`/`questionText`, swaps formula card to *Scientific Process / Mechanism Breakdown*.)

4. `getTutorQuickPrompts(ctx: { subjectSlug?: string; subjectName?: string; lessonTitle?: string; questionNumber: number; questionText?: string; userSelectedAnswer?: string }): TutorQuickPrompt[]`
   - Always includes contextual *Hint for Q#${n}* and (when `userSelectedAnswer` is selected) *Analyze Option ${ans}*.
   - Third chip is adaptive:
     - Quantitative domain OR `detectQuestionQuantitativeCues(questionText) === true` → `Concept / Formula` (`"What formula, rule, or step-by-step concept applies to Question #${n}?"`).
     - `language_literature` → `Grammar / Text Clue` (`"Which grammar rule, context clue, or textual evidence helps answer Question #${n}?"`).
     - `social_humanities` → `Context / Cause & Effect` (`"What historical context, concept, or cause-and-effect relationship explains Question #${n}?"`).
     - `values_esp` → `Principle / Scenario` (`"Which core value or ethical principle applies to the situation in Question #${n}?"`).
     - `applied_tvl_arts` → `Procedure / Standard` (`"What standard procedure, safety rule, or technique applies to Question #${n}?"`).
     - `natural_science` (non-quantitative) → `Concept / Mechanism` (`"What scientific concept or natural process explains Question #${n}?"`).

5. `getTutorGreeting(ctx: { subjectSlug?: string; subjectName?: string; lessonTitle: string; persona: "socratic" | "detailed" | "exam-prep"; language: string; questionText?: string }): string`
   - Replaces hardcoded `"formula at solusyon"` / `"breakdown of the formula"` in `detailed` persona greetings with domain-matched phrasing (e.g., `"breakdown of the concepts, context, and reasoning"` for non-quantitative domains; `"step-by-step concept and formula breakdown"` only for quantitative questions).

---

## 2. Store & Caller Propagation Contract

- **`shared/hooks/useAiPromptsModalStore.ts`**: Extend `AiPromptsModalPayload` with `subjectSlug?: string` and `questionText?: string`.
- **Callers Updated**:
  1. `shared/components/ui/AiPromptsFab.tsx`: Accept optional `payload?: AiPromptsModalPayload` (backward-compatible with `topic?: string`).
  2. `features/curriculum/components/LessonList.tsx`: Pass `{ topic: subject.name, subjectSlug: subject.slug, subjectName: subject.name, grade: subject.grade, term: subject.term }`.
  3. `features/curriculum/components/LessonReaderModal.tsx`: Include `subjectSlug` in `openPromptsModal({ ... })`.
  4. `features/curriculum/components/QuizRunner.tsx`: Pass `{ topic: lessonTitle || subject.name, subjectSlug: subject.slug, subjectName: subject.name, grade: subject.grade, term: subject.term, questionText: currentQ?.question }`.
  5. `features/dashboard/components/StudentDashboardView.tsx`: Pass `subjectSlug` and `subjectName` from `activeLearning` into both `openPromptsModal` and `<AiPromptsFab>`.
