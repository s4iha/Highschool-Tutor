import {
  extractJsonPayload,
  parseJsonArrayWithRecovery,
  parseJsonObjectWithRecovery,
  generateQuizForLesson,
  generateLessonsForSubject,
  generateLessonContentWithGemini,
  batchTranslateQuizQuestion,
} from "@/features/curriculum/api/gemini-service";
import { sanitizeAiActionError } from "@/features/curriculum/utils/ai-error";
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

function makeValidQuestion(idx: number) {
  return {
    question: `Evaluate quadratic expression problem #${idx} for DepEd MELCs.`,
    options: { A: "1", B: "2", C: "3", D: "4" },
    answer: "A" as const,
    explanation: `Option A is correct for problem #${idx} because it satisfies the identity.`,
  };
}

describe("Structured AI JSON Recovery & Resilience", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      GEMINI_API_KEY: "test-gemini-key",
    };
    delete process.env.GEMINI_MODEL;
    delete process.env.GEMINI_INTERACTIVE_MODEL;
    delete process.env.GEMINI_BATCH_MODEL;
    delete process.env.GEMINI_FALLBACK_MODEL;
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_FALLBACK_MODEL;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe("extractJsonPayload & recovery parsers", () => {
    it("isolates valid JSON when trailing non-whitespace prose follows the payload", () => {
      const validArray = JSON.stringify([makeValidQuestion(1), makeValidQuestion(2)]);
      const trailing = `${validArray}\n\nNote: These items align with DepEd MELCs.`;

      const extracted = extractJsonPayload(trailing);
      expect(() => JSON.parse(extracted)).not.toThrow();
      const parsed = parseJsonArrayWithRecovery(trailing);
      expect(parsed).toHaveLength(2);
    });

    it("ignores leading [Note] prose and markdown fences around JSON", () => {
      const payload = `[Note: Generated for Grade 7]\nHere is your quiz:\n\`\`\`json\n${JSON.stringify([
        makeValidQuestion(1),
      ])}\n\`\`\`\nHope this helps!`;

      const parsed = parseJsonArrayWithRecovery(payload);
      expect(parsed).toHaveLength(1);
    });

    it("merges multiple concatenated JSON arrays cleanly", () => {
      const first = JSON.stringify([makeValidQuestion(1)]);
      const second = JSON.stringify([makeValidQuestion(2)]);
      const combined = `${first}\n${second}`;

      const parsed = parseJsonArrayWithRecovery(combined);
      expect(parsed).toHaveLength(2);
    });

    it("repairs trailing commas, raw newlines, and unescaped LaTeX backslashes in JSON strings", () => {
      const dirtyObject = `{
        "title": "Radicals & Angles",
        "summary": "Line 1
Line 2",
        "content": "Compute \\sqrt{16} + 30\\circ,",
        "keyTakeaways": ["Use \\pi correctly", ],
      }`;

      const parsed = parseJsonObjectWithRecovery(dirtyObject);
      expect(parsed.title).toBe("Radicals & Angles");
      expect(parsed.summary).toBe("Line 1\nLine 2");
      expect(parsed.content).toContain("\\sqrt{16}");
      expect(parsed.keyTakeaways).toEqual(["Use \\pi correctly"]);
    });

    it("salvages complete elements from a MAX_TOKENS-truncated JSON array", () => {
      const truncated = `[${JSON.stringify(makeValidQuestion(1))}, ${JSON.stringify(
        makeValidQuestion(2)
      )}, {"question": "Incomplete item 3", "options": {"A": "1"`;

      const parsed = parseJsonArrayWithRecovery(truncated);
      expect(parsed).toHaveLength(2);
    });
  });

  describe("generateQuizForLesson resilience", () => {
    it("recovers when response contains trailing commentary after JSON", async () => {
      const bundle = getLessonMelcBundle("g7-q1-math", 1, 8);
      const batch = Array.from({ length: 10 }, (_, idx) => makeValidQuestion(idx + 1));
      const responseWithTrailing = `${JSON.stringify(batch)}\n\nExplanation: Generated 10 items.`;

      const mockFetch = jest.fn(async () =>
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: responseWithTrailing }] } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      ) as unknown as typeof fetch;

      const questions = await generateQuizForLesson(sampleSubject, 1, "Sets", {
        melcBundle: bundle,
        targetCount: 10,
        fetchFn: mockFetch,
        baseDelayMs: 0,
      });

      expect(questions).toHaveLength(10);
    });

    it("joins multi-part Gemini responses (excluding thought parts)", async () => {
      const batch = Array.from({ length: 5 }, (_, idx) => makeValidQuestion(idx + 1));
      const fullText = JSON.stringify(batch);
      const mid = Math.floor(fullText.length / 2);

      const mockFetch = jest.fn(async () =>
        new Response(
          JSON.stringify({
            candidates: [
              {
                finishReason: "STOP",
                content: {
                  parts: [
                    { text: "Internal reasoning...", thought: true },
                    { text: fullText.slice(0, mid) },
                    { text: fullText.slice(mid) },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      ) as unknown as typeof fetch;

      const questions = await generateQuizForLesson(sampleSubject, 1, "Sets", {
        targetCount: 5,
        fetchFn: mockFetch,
        baseDelayMs: 0,
      });

      expect(questions).toHaveLength(5);
    });

    it("retries and fails over across models when HTTP 200 returns unparseable text", async () => {
      const validBatch = Array.from({ length: 5 }, (_, idx) => makeValidQuestion(idx + 1));

      const mockFetch = jest
        .fn()
        // Primary attempt 1: unparseable refusal prose
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              candidates: [{ content: { parts: [{ text: "Sorry, let me try again without JSON." }] } }],
            }),
            { status: 200 }
          )
        )
        // Primary attempt 2: also bad
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              candidates: [{ content: { parts: [{ text: "Still not JSON" }] } }],
            }),
            { status: 200 }
          )
        )
        // Fallback model succeeds
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              candidates: [{ content: { parts: [{ text: JSON.stringify(validBatch) }] } }],
            }),
            { status: 200 }
          )
        ) as unknown as typeof fetch;

      const questions = await generateQuizForLesson(sampleSubject, 1, "Sets", {
        targetCount: 5,
        fetchFn: mockFetch,
        baseDelayMs: 0,
      });

      expect(questions).toHaveLength(5);
      expect(mockFetch).toHaveBeenCalledTimes(3);
      expect((mockFetch as jest.Mock).mock.calls[2][0]).toContain("gemini-3.6-flash:generateContent");
    });

    it("filters invalid individual items while keeping valid items in a batch", async () => {
      const mixedBatch = [
        makeValidQuestion(1),
        { question: "Bad", options: { A: "1", B: "2", C: "3", D: "4" }, answer: "Z", explanation: "Bad" },
        makeValidQuestion(2),
        { question: "Missing fields" },
        makeValidQuestion(3),
        makeValidQuestion(4),
        makeValidQuestion(5),
      ];

      const mockFetch = jest.fn(async () =>
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify(mixedBatch) }] } }],
          }),
          { status: 200 }
        )
      ) as unknown as typeof fetch;

      const questions = await generateQuizForLesson(sampleSubject, 1, "Sets", {
        targetCount: 5,
        fetchFn: mockFetch,
        baseDelayMs: 0,
      });

      expect(questions).toHaveLength(5);
    });

    it("preserves Batch 1 questions if a subsequent batch fails across all models", async () => {
      const batch1 = Array.from({ length: 15 }, (_, idx) => makeValidQuestion(idx + 1));

      const mockFetch = jest
        .fn()
        // Batch 1 succeeds with 15 questions
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              candidates: [{ content: { parts: [{ text: JSON.stringify(batch1) }] } }],
            }),
            { status: 200 }
          )
        )
        // Batch 2 and reduced-batch retry return garbage on all attempts
        .mockImplementation(async () =>
          new Response(
            JSON.stringify({
              candidates: [{ content: { parts: [{ text: "not json at all" }] } }],
            }),
            { status: 200 }
          )
        ) as unknown as typeof fetch;

      const questions = await generateQuizForLesson(sampleSubject, 1, "Sets", {
        targetCount: 30,
        fetchFn: mockFetch,
        baseDelayMs: 0,
      });

      expect(questions).toHaveLength(15);
    });
  });

  describe("generateLessonsForSubject, generateLessonContentWithGemini & batchTranslateQuizQuestion", () => {
    it("recovers lesson outlines with trailing text and fills missing MELC bundles", async () => {
      const bundles = getSubjectLessonMelcBundles("g7-q1-math", 8);
      const partialOutline = [
        {
          number: 1,
          title: "Well-Defined Sets",
          summary: "Understand well-defined sets, subsets, and universal sets in Grade 7 Math.",
          keyConcepts: ["Sets", "Subsets", "Universal Set"],
        },
      ];

      const mockFetch = jest.fn(async () =>
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [{ text: `${JSON.stringify(partialOutline)}\n\nTrailing commentary` }],
                },
              },
            ],
          }),
          { status: 200 }
        )
      ) as unknown as typeof fetch;

      const lessons = await generateLessonsForSubject(sampleSubject, bundles, {
        fetchFn: mockFetch,
        baseDelayMs: 0,
      });

      expect(lessons).toHaveLength(bundles.length);
      expect(lessons[0].title).toBe("Well-Defined Sets");
      expect(lessons[1].number).toBe(2);
    });

    it("recovers lesson content with unescaped newlines and trailing prose", async () => {
      const rawResponse = `Here is the study guide:\n{
        "title": "Introduction to Sets",
        "summary": "Learn set operations.",
        "content": "# Introduction to Sets
## 1. Core Concepts
Use \\circ and $A \\cup B$.",
        "keyTakeaways": ["Understand union and intersection",],
      }\nLet me know if you need more examples!`;

      const mockFetch = jest.fn(async () =>
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: rawResponse }] } }],
          }),
          { status: 200 }
        )
      ) as unknown as typeof fetch;

      const lesson = await generateLessonContentWithGemini(
        "Mathematics",
        1,
        "Introduction to Sets",
        ["Sets"],
        null,
        sampleSubject,
        { fetchFn: mockFetch, baseDelayMs: 0 }
      );

      expect(lesson.title).toBe("Introduction to Sets");
      expect(lesson.content).toContain("# Introduction to Sets");
      expect(lesson.keyTakeaways).toEqual(["Understand union and intersection"]);
    });

    it("recovers quiz translation wrapped in extra commentary", async () => {
      const rawResponse = `\`\`\`json\n{"question":"Ano ang sagot?","explanation":"Dahil ito ang tama."}\n\`\`\`\nTranslation complete.`;

      const mockFetch = jest.fn(async () =>
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: rawResponse }] } }],
          }),
          { status: 200 }
        )
      ) as unknown as typeof fetch;

      const translated = await batchTranslateQuizQuestion(
        {
          question: "What is the answer?",
          options: { A: "1", B: "2", C: "3", D: "4" },
          explanation: "Because it is correct.",
        },
        "Taglish",
        { fetchFn: mockFetch, baseDelayMs: 0 }
      );

      expect(translated.question).toBe("Ano ang sagot?");
      expect(translated.options).toEqual({ A: "1", B: "2", C: "3", D: "4" });
      expect(translated.explanation).toBe("Dahil ito ang tama.");
    });
  });

  describe("sanitizeAiActionError", () => {
    it("hides raw V8 JSON SyntaxError details from end users while preserving domain errors", () => {
      const syntaxErr = new SyntaxError("Unexpected non-whitespace character after JSON at position 1008");
      expect(sanitizeAiActionError(syntaxErr, "Friendly fallback")).toBe("Friendly fallback");

      const wrappedMsgErr = new Error("Unexpected non-whitespace character after JSON at position 1008");
      expect(sanitizeAiActionError(wrappedMsgErr, "Friendly fallback")).toBe("Friendly fallback");

      const trialErr = new Error("TRIAL_EXPIRED");
      expect(sanitizeAiActionError(trialErr, "Friendly fallback")).toBe("TRIAL_EXPIRED");
    });
  });
});
