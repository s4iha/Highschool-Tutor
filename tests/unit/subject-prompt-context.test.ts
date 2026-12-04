import fs from "fs";
import path from "path";
import {
  classifySubjectDomain,
  detectQuestionQuantitativeCues,
  getPromptTemplatesForContext,
  getTutorQuickPrompts,
  getTutorGreeting,
} from "@/features/curriculum/utils/subject-prompt-context";

describe("Subject- & Question-Context AI Study Prompts Engine (FR-008, FR-009)", () => {
  describe("classifySubjectDomain", () => {
    it("classifies English, Filipino, and Literature subjects into language_literature", () => {
      expect(classifySubjectDomain("g7-q1-eng", "English")).toBe("language_literature");
      expect(classifySubjectDomain("g10-q2-fil", "Filipino")).toBe("language_literature");
      expect(classifySubjectDomain("g11-s1-oral-comm", "Oral Communication")).toBe("language_literature");
      expect(classifySubjectDomain("g12-s1-21st-century-lit", "21st Century Literature")).toBe("language_literature");
    });

    it("classifies Math, Calculus, Statistics, and Accounting into quantitative_math", () => {
      expect(classifySubjectDomain("g7-q1-math", "Mathematics")).toBe("quantitative_math");
      expect(classifySubjectDomain("g11-s1-genmath", "General Mathematics")).toBe("quantitative_math");
      expect(classifySubjectDomain("g11-s2-bascalc", "Basic Calculus")).toBe("quantitative_math");
      expect(classifySubjectDomain("g12-s1-abm-fabm2", "Fundamentals of Accountancy")).toBe("quantitative_math");
    });

    it("classifies AP, UCSP, Philosophy, Politics into social_humanities", () => {
      expect(classifySubjectDomain("g8-q1-ap", "Araling Panlipunan")).toBe("social_humanities");
      expect(classifySubjectDomain("g11-s2-ucsp", "Understanding Culture, Society and Politics")).toBe("social_humanities");
      expect(classifySubjectDomain("g12-s1-philosophy", "Introduction to the Philosophy")).toBe("social_humanities");
    });

    it("classifies EsP and Personal Development into values_esp", () => {
      expect(classifySubjectDomain("g9-q1-esp", "Edukasyon sa Pagpapakatao")).toBe("values_esp");
      expect(classifySubjectDomain("g11-s1-perdev", "Personal Development")).toBe("values_esp");
    });

    it("classifies Science subjects into natural_science and TLE/MAPEH/TVL into applied_tvl_arts", () => {
      expect(classifySubjectDomain("g10-q1-sci", "Science")).toBe("natural_science");
      expect(classifySubjectDomain("g11-s1-earth", "Earth and Life Science")).toBe("natural_science");
      expect(classifySubjectDomain("g8-q1-tle", "Technology and Livelihood Education")).toBe("applied_tvl_arts");
      expect(classifySubjectDomain("g11-s1-tvl-cookery", "Cookery NC II")).toBe("applied_tvl_arts");
    });
  });

  describe("detectQuestionQuantitativeCues", () => {
    it("returns false for reading, grammar, history, and conceptual science questions", () => {
      expect(
        detectQuestionQuantitativeCues("Identify whether the sentence uses the active or passive voice.")
      ).toBe(false);
      expect(
        detectQuestionQuantitativeCues("Which Philippine constitution established the bicameral legislature?")
      ).toBe(false);
      expect(
        detectQuestionQuantitativeCues("Which organelle is responsible for cellular respiration?")
      ).toBe(false);
    });

    it("returns true for questions with equations, symbols, or calculation verbs", () => {
      expect(
        detectQuestionQuantitativeCues("Solve for $x$ in the equation $2x + 5 = 15$.")
      ).toBe(true);
      expect(
        detectQuestionQuantitativeCues("Calculate the molarity when 2.5 moles are dissolved in 500 mL.")
      ).toBe(true);
      expect(
        detectQuestionQuantitativeCues("What is the velocity of the object after 4 seconds?")
      ).toBe(true);
    });
  });

  describe("getPromptTemplatesForContext (zero math leakage in humanities/language)", () => {
    it("omits 'formula' and 'practice problem and solution' for English subject templates", () => {
      const templates = getPromptTemplatesForContext({
        subjectSlug: "g7-q1-eng",
        subjectName: "English",
        lessonTitle: "Active and Passive Voice",
      });

      expect(templates.length).toBeGreaterThanOrEqual(7);
      const serialized = JSON.stringify(templates).toLowerCase();
      expect(serialized).not.toContain("formula");
      expect(serialized).not.toContain("practice problem and solution");
      expect(serialized).toContain("grammar");
    });

    it("omits 'formula' for Araling Panlipunan and EsP templates", () => {
      for (const subject of [
        { subjectSlug: "g10-q1-ap", subjectName: "Araling Panlipunan", lessonTitle: "Disaster Mitigation" },
        { subjectSlug: "g9-q1-esp", subjectName: "Edukasyon sa Pagpapakatao", lessonTitle: "Kabutihang Panlahat" },
      ]) {
        const templates = getPromptTemplatesForContext(subject);
        const serialized = JSON.stringify(templates).toLowerCase();
        expect(serialized).not.toContain("formula");
        expect(serialized).not.toContain("practice problem and solution");
      }
    });

    it("includes formula application templates for Mathematics", () => {
      const templates = getPromptTemplatesForContext({
        subjectSlug: "g11-s1-genmath",
        subjectName: "General Mathematics",
        lessonTitle: "Rational Functions",
      });
      const serialized = JSON.stringify(templates).toLowerCase();
      expect(serialized).toContain("formula");
    });
  });

  describe("getTutorQuickPrompts & getTutorGreeting", () => {
    it("returns Grammar / Text Clue instead of Concept / Formula on English questions", () => {
      const chips = getTutorQuickPrompts({
        subjectSlug: "g7-q1-eng",
        subjectName: "English",
        lessonTitle: "Subject-Verb Agreement",
        questionNumber: 2,
        questionText: "Choose the verb that agrees with the collective noun in the sentence.",
        userSelectedAnswer: "B",
      });

      expect(chips.map((c) => c.label)).toContain("Grammar / Text Clue");
      expect(chips.map((c) => c.label)).toContain("Analyze Option B");
      expect(JSON.stringify(chips).toLowerCase()).not.toContain("formula");

      const detailedGreeting = getTutorGreeting({
        subjectSlug: "g7-q1-eng",
        subjectName: "English",
        lessonTitle: "Subject-Verb Agreement",
        persona: "detailed",
        language: "English",
        questionText: "Choose the verb that agrees with the collective noun.",
      });
      expect(detailedGreeting.toLowerCase()).not.toContain("formula");
    });

    it("returns Concept / Formula for General Mathematics or quantitative Science questions", () => {
      const mathChips = getTutorQuickPrompts({
        subjectSlug: "g11-s1-genmath",
        subjectName: "General Mathematics",
        lessonTitle: "Exponential Equations",
        questionNumber: 1,
        questionText: "Solve for $x$ in $2^x = 16$.",
      });
      expect(mathChips.map((c) => c.label)).toContain("Concept / Formula");

      const physicsChips = getTutorQuickPrompts({
        subjectSlug: "g12-s1-genphys1",
        subjectName: "General Physics 1",
        lessonTitle: "Kinematics",
        questionNumber: 3,
        questionText: "Calculate the acceleration of a 5kg mass under a 20N force.",
      });
      expect(physicsChips.map((c) => c.label)).toContain("Concept / Formula");

      const bioConceptualChips = getTutorQuickPrompts({
        subjectSlug: "g11-s1-earth",
        subjectName: "Earth and Life Science",
        lessonTitle: "Cell Theory",
        questionNumber: 4,
        questionText: "Which organelle synthesizes ATP in eukaryotic cells?",
      });
      expect(bioConceptualChips.map((c) => c.label)).toContain("Concept / Mechanism");
      expect(JSON.stringify(bioConceptualChips).toLowerCase()).not.toContain("formula");
    });
  });

  describe("AiPromptsHelpModal concise formatting (no MELCs/CG bloat)", () => {
    it("does not append Target DepEd MELCs or CG Codes blocks into copied/displayed study prompts", () => {
      const modalSource = fs.readFileSync(
        path.join(process.cwd(), "shared/components/ui/AiPromptsHelpModal.tsx"),
        "utf-8"
      );
      expect(modalSource).not.toContain("Target DepEd MELCs:");
      expect(modalSource).not.toContain("Align strictly with");
      expect(modalSource).not.toContain("CG Codes:");
      expect(modalSource).toContain("break-words");
    });
  });
});
