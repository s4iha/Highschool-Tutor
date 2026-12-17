import {
  computeExamQuotas,
  deduplicateLessonPools,
  distributeExamQuestions,
  runWithConcurrency,
} from "@/features/curriculum/utils/exam-distributor";
import type { QuizQuestion } from "@/features/curriculum/types/curriculum.types";

const makeQuestion = (
  text: string,
  answer: "A" | "B" | "C" | "D" = "A",
  explanation = "Valid explanation."
): QuizQuestion => ({
  question: text,
  options: { A: "Opt A", B: "Opt B", C: "Opt C", D: "Opt D" },
  answer,
  explanation,
});

describe("exam-distributor", () => {
  describe("computeExamQuotas", () => {
    it("splits targetCount evenly across lessons with remainder spread", () => {
      const lessons = [
        { lessonNumber: 1, melcCount: 2, availableCount: 10 },
        { lessonNumber: 2, melcCount: 2, availableCount: 10 },
        { lessonNumber: 3, melcCount: 2, availableCount: 10 },
        { lessonNumber: 4, melcCount: 2, availableCount: 10 },
        { lessonNumber: 5, melcCount: 2, availableCount: 10 },
        { lessonNumber: 6, melcCount: 2, availableCount: 10 },
      ];

      const exact = computeExamQuotas(lessons, 30, "even");
      expect(Array.from(exact.values())).toEqual([5, 5, 5, 5, 5, 5]);

      const withRemainder = computeExamQuotas(lessons, 32, "even");
      const values = Array.from(withRemainder.values());
      expect(values.reduce((a, b) => a + b, 0)).toBe(32);
      expect(values.filter((v) => v === 6)).toHaveLength(2);
      expect(values.filter((v) => v === 5)).toHaveLength(4);
    });

    it("handles targetCount < lessons.length under even strategy by giving 1 item to randomly selected lessons", () => {
      const lessons = Array.from({ length: 6 }, (_, i) => ({
        lessonNumber: i + 1,
        melcCount: 1,
        availableCount: 10,
      }));
      const quotas = computeExamQuotas(lessons, 4, "even");
      const values = Array.from(quotas.values());
      expect(values.reduce((a, b) => a + b, 0)).toBe(4);
      expect(values.filter((v) => v === 1)).toHaveLength(4);
      expect(values.filter((v) => v === 0)).toHaveLength(2);
    });

    it("allocates proportionally using Hamilton largest remainder for melc_weighted and treats 0 MELCs as weight 1", () => {
      const lessons = [
        { lessonNumber: 1, melcCount: 1, availableCount: 20 },
        { lessonNumber: 2, melcCount: 2, availableCount: 20 },
        { lessonNumber: 3, melcCount: 3, availableCount: 20 },
      ];
      const quotas = computeExamQuotas(lessons, 12, "melc_weighted");
      expect(quotas.get(1)).toBe(2);
      expect(quotas.get(2)).toBe(4);
      expect(quotas.get(3)).toBe(6);

      const zeroMelcLessons = [
        { lessonNumber: 1, melcCount: 0, availableCount: 20 },
        { lessonNumber: 2, melcCount: 2, availableCount: 20 },
      ];
      const fallbackQuotas = computeExamQuotas(zeroMelcLessons, 9, "melc_weighted");
      expect(fallbackQuotas.get(1)).toBe(3);
      expect(fallbackQuotas.get(2)).toBe(6);
    });
  });

  describe("deduplicateLessonPools", () => {
    it("removes duplicate stems across lessons while keeping the copy in the smaller lesson pool", () => {
      const pools = [
        {
          lessonNumber: 1,
          lessonTitle: "Lesson One",
          melcCount: 2,
          questions: [
            makeQuestion("What is photosynthesis?"),
            makeQuestion("Unique L1 Q2"),
            makeQuestion("Unique L1 Q3"),
            makeQuestion("Unique L1 Q4"),
          ],
        },
        {
          lessonNumber: 2,
          lessonTitle: "Lesson Two",
          melcCount: 2,
          questions: [
            makeQuestion("Question 1: What is photosynthesis?!"),
            makeQuestion("Unique L2 Q2"),
          ],
        },
      ];

      const deduped = deduplicateLessonPools(pools);
      const l1 = deduped.find((p) => p.lessonNumber === 1)!;
      const l2 = deduped.find((p) => p.lessonNumber === 2)!;

      // Lesson 2 had fewer items (2 < 4), so it retains the duplicate stem
      expect(l2.questions.map((q) => q.question)).toContain("Question 1: What is photosynthesis?!");
      expect(l1.questions.map((q) => q.question)).not.toContain("What is photosynthesis?");
    });
  });

  describe("distributeExamQuestions", () => {
    it("redistributes shortfalls from short lessons to surplus lessons and attaches sourceLesson metadata", () => {
      const pools = [
        {
          lessonNumber: 1,
          lessonTitle: "Short Lesson",
          melcCount: 1,
          questions: [makeQuestion("L1 Q1"), makeQuestion("L1 Q2")],
        },
        {
          lessonNumber: 2,
          lessonTitle: "Rich Lesson A",
          melcCount: 1,
          questions: Array.from({ length: 15 }, (_, i) => makeQuestion(`L2 Q${i + 1}`)),
        },
        {
          lessonNumber: 3,
          lessonTitle: "Rich Lesson B",
          melcCount: 1,
          questions: Array.from({ length: 15 }, (_, i) => makeQuestion(`L3 Q${i + 1}`)),
        },
      ];

      const result = distributeExamQuestions(pools, 15, "even");
      expect(result.requestedCount).toBe(15);
      expect(result.actualCount).toBe(15);
      expect(result.questions).toHaveLength(15);

      const l1Items = result.questions.filter((q) => q.sourceLessonNumber === 1);
      expect(l1Items).toHaveLength(2);
      for (const item of result.questions) {
        expect(item.sourceLessonNumber).toBeDefined();
        expect(item.sourceLessonTitle).toBeTruthy();
      }
    });

    it("caps actualCount to available unique questions across all lessons when total pool < targetCount", () => {
      const pools = [
        {
          lessonNumber: 1,
          lessonTitle: "L1",
          melcCount: 1,
          questions: [makeQuestion("Q1"), makeQuestion("Q2")],
        },
        {
          lessonNumber: 2,
          lessonTitle: "L2",
          melcCount: 1,
          questions: [makeQuestion("Q3"), makeQuestion("Q4")],
        },
      ];

      const result = distributeExamQuestions(pools, 30, "random");
      expect(result.requestedCount).toBe(30);
      expect(result.actualCount).toBe(4);
      expect(result.questions).toHaveLength(4);
    });
  });

  describe("runWithConcurrency", () => {
    it("executes async workers with at most `limit` concurrent tasks", async () => {
      let active = 0;
      let maxActive = 0;
      const inputs = [1, 2, 3, 4, 5, 6, 7];

      const outputs = await runWithConcurrency(inputs, 3, async (item) => {
        active++;
        maxActive = Math.max(maxActive, active);
        await new Promise((r) => setTimeout(r, 15));
        active--;
        return item * 2;
      });

      expect(maxActive).toBeLessThanOrEqual(3);
      expect(maxActive).toBeGreaterThan(1);
      expect(outputs).toEqual([2, 4, 6, 8, 10, 12, 14]);
    });
  });
});
