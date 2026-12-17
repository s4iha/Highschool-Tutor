import {
  buildLessonOutlinePrompt,
  buildLessonContentPrompt,
  buildQuizGenerationPrompt,
  buildTutorSystemPrompt,
  generateQuizForLesson,
  normalizeQuestionStem,
} from "@/features/curriculum/api/gemini-service";
import { getLessonMelcBundle, getSubjectLessonMelcBundles } from "@/features/curriculum/utils/melcs-registry";
import type { Subject } from "@/features/curriculum/types/curriculum.types";

const sampleSubject: Subject = {
  code: "G7-Q1-MATH",
  slug: "g7-q1-math",
  name: "Mathematics",
  grade: "Grade 7",
  term: "Quarter 1",
  level: "Junior High School",
};

describe("Strict DepEd MELCs Prompt Grounding & Batch Quiz Generation (US2)", () => {
  it("injects official MELCs and CG codes into Lesson Outline prompt", () => {
    const bundles = getSubjectLessonMelcBundles("g7-q1-math", 8);
    const prompt = buildLessonOutlinePrompt(sampleSubject, bundles);

    expect(prompt).toContain("Most Essential Learning Competencies (MELCs)");
    expect(prompt).toContain("M7NS-Ic-1");
    expect(prompt).toContain("Grade 7");
    expect(prompt).toContain("Quarter 1");
  });

  it("injects target lesson MELCs, standards, and quiz-ready structure into Lesson Material prompt", () => {
    const bundle = getLessonMelcBundle("g7-q1-math", 3, 8);
    expect(bundle).not.toBeNull();

    const prompt = buildLessonContentPrompt({
      subjectName: sampleSubject.name,
      subject: sampleSubject,
      lessonNumber: 3,
      lessonTitle: bundle!.suggestedTitle,
      keyConcepts: ["Absolute Value", "Signed Integers"],
      melcBundle: bundle,
    });

    expect(prompt).toContain("DepEd Most Essential Learning Competencies");
    expect(prompt).toContain(bundle!.melcCompetencies[0]);
    expect(prompt).toContain("## 1. Learning Objectives & MELC Targets");
    expect(prompt).toContain("## 2. Core Concepts & Detailed Explanations");
    expect(prompt).toContain("## 3. Philippine-Context Worked Examples");
    expect(prompt).toContain("3 step-by-step worked examples");
    expect(prompt).toContain("## 4. Common Pitfalls & Study Tips");
    expect(prompt).toContain("## 5. Key Takeaways");
    expect(prompt).toContain("## 6. Self-Check Questions");
    expect(prompt).toContain("3–5 practice items");
  });

  it("injects MELCs, CG codes, and anti-duplication exclusion stems into Quiz Maker prompt", () => {
    const bundle = getLessonMelcBundle("g7-q1-math", 3, 8);
    const prompt = buildQuizGenerationPrompt({
      subject: sampleSubject,
      lessonNumber: 3,
      lessonTitle: bundle!.suggestedTitle,
      batchCount: 15,
      melcBundle: bundle,
      existingQuestionStems: ["What is the absolute value of -7?"],
    });

    expect(prompt).toContain("15");
    expect(prompt).toContain(bundle!.melcCompetencies[0]);
    expect(prompt).toContain("What is the absolute value of -7?");
    expect(prompt).toContain("DO NOT repeat");
  });

  it("generates >= 30 unique questions across 15-item batches and deduplicates via normalizeQuestionStem", async () => {
    const bundle = getLessonMelcBundle("g7-q1-math", 1, 8);
    let callCounter = 0;

    const mockFetch = jest.fn(async () => {
      callCounter++;
      const batch = Array.from({ length: 15 }, (_, idx) => {
        // Inject 1 intentional duplicate on batch 2 to prove deduplication works
        const qNum = callCounter === 2 && idx === 0 ? 1 : (callCounter - 1) * 15 + idx + 1;
        return {
          question: `Solve set problem #${qNum} involving Venn diagrams and subsets.`,
          options: { A: "1", B: "2", C: "3", D: "4" },
          answer: "A",
          explanation: `Explanation for problem #${qNum}.`,
        };
      });
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: JSON.stringify(batch) }] } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as unknown as typeof fetch;

    const prevKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = "test-key";
    try {
      const questions = await generateQuizForLesson(sampleSubject, 1, "Sets and Subsets", {
        melcBundle: bundle,
        targetCount: 30,
        existingQuestionStems: ["Existing stem from pool?"],
        fetchFn: mockFetch,
        baseDelayMs: 0,
      });

      expect(questions.length).toBe(30);
      expect(callCounter).toBeGreaterThanOrEqual(2);
      const uniqueStems = new Set(questions.map((q) => normalizeQuestionStem(q.question)));
      expect(uniqueStems.size).toBe(30);
    } finally {
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
    }
  });

  it("injects official DepEd MELCs context into Tutor system prompt while keeping Socratic integrity", () => {
    const prompt = buildTutorSystemPrompt({
      subjectName: "Mathematics",
      lessonTitle: "Sets and Subsets",
      question: "Which element belongs to A intersection B?",
      options: { A: "1", B: "2", C: "3", D: "4" },
      answer: "B",
      explanation: "2 is in both A and B.",
      language: "English",
      persona: "socratic",
      melcCodes: ["M7NS-Ia-1"],
      melcCompetencies: ["illustrates well-defined sets, subsets, universal sets, null set, and set operations"],
    });

    expect(prompt).toContain("M7NS-Ia-1");
    expect(prompt).toContain("illustrates well-defined sets");
    expect(prompt).toContain("SOCRATIC MODE (STRICT)");
    expect(prompt).toContain("NEVER reveal the correct option letter");
  });
});
