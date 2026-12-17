import {
  runSingleFlight,
  getInFlightCount,
  clearSingleFlightForTests,
} from "@/features/curriculum/utils/single-flight";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/features/auth/lib/session";
import * as geminiService from "@/features/curriculum/api/gemini-service";
import { getLessonMaterialAction } from "@/features/curriculum/actions/lesson-material.actions";
import { getLessonsAction, getQuizAction } from "@/features/curriculum/actions/curriculum.actions";
import { CURRENT_LESSON_MATERIAL_VERSION } from "@/features/curriculum/types/melcs.types";

jest.mock("@/lib/prisma", () => {
  const p = {
    user: { findUnique: jest.fn() },
    subscription: { findFirst: jest.fn() },
    trialSubject: { findUnique: jest.fn(), findMany: jest.fn(), create: jest.fn() },
    adminConfig: { findFirst: jest.fn() },
    cachedLesson: { findUnique: jest.fn(), upsert: jest.fn() },
    lessonMaterial: { findUnique: jest.fn(), upsert: jest.fn(), findMany: jest.fn() },
    cachedQuiz: { findUnique: jest.fn(), upsert: jest.fn() },
  };
  return {
    prisma: p,
    default: p,
    runWithUser: jest.fn((_userId, fn) => fn(p)),
    __esModule: true,
  };
});

jest.mock("@/features/auth/lib/session", () => ({
  getCurrentUser: jest.fn(),
}));

jest.mock("@/features/curriculum/api/gemini-service", () => ({
  generateLessonsForSubject: jest.fn(),
  generateLessonContentWithGemini: jest.fn(),
  generateQuizForLesson: jest.fn(),
  generateTutorReply: jest.fn(),
  translateText: jest.fn(),
  batchTranslateQuizQuestion: jest.fn(),
}));

describe("Single-Flight Coordinator (Stampede Protection)", () => {
  beforeEach(() => {
    clearSingleFlightForTests();
  });

  it("coalesces 100 simultaneous invocations for the same key into 1 execution", async () => {
    let executions = 0;
    const task = async () => {
      executions += 1;
      await new Promise((r) => setTimeout(r, 25));
      return { lesson: "Sets", count: 30 };
    };

    const results = await Promise.all(
      Array.from({ length: 100 }, () => runSingleFlight("outline:g7-q1-math", task))
    );

    expect(executions).toBe(1);
    expect(getInFlightCount()).toBe(0);

    const leaders = results.filter((r) => !r.coalesced);
    const waiters = results.filter((r) => r.coalesced);
    expect(leaders).toHaveLength(1);
    expect(waiters).toHaveLength(99);
    for (const r of results) {
      expect(r.value).toEqual({ lesson: "Sets", count: 30 });
    }
  });

  it("keeps distinct keys completely independent concurrently", async () => {
    let execA = 0;
    let execB = 0;

    const [resA, resB] = await Promise.all([
      runSingleFlight("material:g7-q1-math:1", async () => {
        execA += 1;
        await new Promise((r) => setTimeout(r, 10));
        return "Lesson 1";
      }),
      runSingleFlight("material:g7-q1-math:2", async () => {
        execB += 1;
        await new Promise((r) => setTimeout(r, 10));
        return "Lesson 2";
      }),
    ]);

    expect(execA).toBe(1);
    expect(execB).toBe(1);
    expect(resA).toEqual({ value: "Lesson 1", coalesced: false });
    expect(resB).toEqual({ value: "Lesson 2", coalesced: false });
    expect(getInFlightCount()).toBe(0);
  });

  it("releases the slot immediately in finally when the leader promise rejects", async () => {
    let attempt = 0;
    const flakyTask = async () => {
      attempt += 1;
      await new Promise((r) => setTimeout(r, 10));
      if (attempt === 1) {
        throw new Error("Upstream 503");
      }
      return "Recovered";
    };

    const batch = await Promise.allSettled(
      Array.from({ length: 5 }, () => runSingleFlight("quiz:g7-q1-math:1", flakyTask))
    );

    expect(attempt).toBe(1);
    expect(getInFlightCount()).toBe(0);
    for (const item of batch) {
      expect(item.status).toBe("rejected");
    }

    const retry = await runSingleFlight("quiz:g7-q1-math:1", flakyTask);
    expect(retry).toEqual({ value: "Recovered", coalesced: false });
    expect(attempt).toBe(2);
    expect(getInFlightCount()).toBe(0);
  });
});

describe("US1: Storage-First Short-Circuiting (getLessonMaterialAction)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearSingleFlightForTests();
    (getCurrentUser as jest.Mock).mockResolvedValue({
      id: "student_us1",
      role: "STUDENT",
      createdAt: new Date().toISOString(),
    });
    (prisma.subscription.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.trialSubject.findUnique as jest.Mock).mockResolvedValue({ id: "ts_1" });
    (prisma.adminConfig.findFirst as jest.Mock).mockResolvedValue({
      targetLessonsPerSubject: 8,
    });
  });

  it("serves aligned LessonMaterial (melcs-v2) with 0 calls to cachedLesson or Gemini even when outline cache is null", async () => {
    (prisma.lessonMaterial.findUnique as jest.Mock).mockResolvedValue({
      id: "mat_1",
      subjectSlug: "g7-q1-math",
      lessonNumber: 1,
      lessonTitle: "Sets and Venn Diagrams",
      content: "# Sets\nSaved aligned content.",
      summary: "Aligned summary",
      keyTakeaways: ["Sets"],
      melcCodes: null,
      melcCompetencies: null,
      melcVersion: CURRENT_LESSON_MATERIAL_VERSION,
      isAdminCurated: false,
      updatedAt: new Date(),
    });
    (prisma.cachedLesson.findUnique as jest.Mock).mockResolvedValue(null);

    const res = await getLessonMaterialAction("g7-q1-math", 1);

    expect(res.success).toBe(true);
    expect(res.material?.content).toContain("Saved aligned content.");
    expect(res.material?.melcCompetencies?.length).toBeGreaterThan(0);
    expect(prisma.lessonMaterial.findUnique).toHaveBeenCalledTimes(1);
    expect(prisma.cachedLesson.findUnique).not.toHaveBeenCalled();
    expect(geminiService.generateLessonsForSubject).not.toHaveBeenCalled();
    expect(geminiService.generateLessonContentWithGemini).not.toHaveBeenCalled();
  });

  it("auto-upgrades legacy uncurated melcs-v1 LessonMaterial to melcs-v2 on view", async () => {
    (prisma.lessonMaterial.findUnique as jest.Mock).mockResolvedValue({
      id: "mat_legacy",
      subjectSlug: "g7-q1-math",
      lessonNumber: 1,
      lessonTitle: "Sets and Venn Diagrams",
      content: "# Legacy v1 content",
      summary: "Old v1 summary",
      keyTakeaways: ["Old"],
      melcCodes: ["M7NS-Ia-1"],
      melcCompetencies: ["Sets"],
      melcVersion: "melcs-v1",
      isAdminCurated: false,
      updatedAt: new Date(),
    });
    (prisma.cachedLesson.findUnique as jest.Mock).mockResolvedValue({
      subjectSlug: "g7-q1-math",
      melcVersion: "melcs-v1",
      lessons: [{ number: 1, title: "Sets and Venn Diagrams", summary: "Overview", keyConcepts: ["Sets"] }],
    });
    (geminiService.generateLessonContentWithGemini as jest.Mock).mockResolvedValue({
      title: "Sets and Venn Diagrams",
      summary: "Upgraded v2 summary",
      content: "## 1. Learning Objectives & MELC Targets\nFull module",
      keyTakeaways: ["Upgraded takeaway"],
    });
    (prisma.lessonMaterial.upsert as jest.Mock).mockImplementation(({ create }) => ({
      id: "mat_legacy",
      ...create,
    }));

    const res = await getLessonMaterialAction("g7-q1-math", 1);

    expect(res.success).toBe(true);
    expect(res.material?.melcVersion).toBe("melcs-v2");
    expect(geminiService.generateLessonContentWithGemini).toHaveBeenCalledTimes(1);
  });

  it("enforces TRIAL_EXPIRED access gate BEFORE querying LessonMaterial", async () => {
    (getCurrentUser as jest.Mock).mockResolvedValue({
      id: "student_expired",
      role: "STUDENT",
      createdAt: "2025-01-01T00:00:00.000Z",
      subscription: { status: "EXPIRED" },
    });

    const res = await getLessonMaterialAction("g7-q1-math", 1);

    expect(res.success).toBe(false);
    expect(res.error).toBe("TRIAL_EXPIRED");
    expect(prisma.lessonMaterial.findUnique).not.toHaveBeenCalled();
  });
});

describe("US2: 100-Caller Stampede Coalescing", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearSingleFlightForTests();
    (getCurrentUser as jest.Mock).mockResolvedValue({
      id: "student_us2",
      role: "STUDENT",
      createdAt: new Date().toISOString(),
    });
    (prisma.subscription.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.trialSubject.findUnique as jest.Mock).mockResolvedValue({ id: "ts_1" });
    (prisma.adminConfig.findFirst as jest.Mock).mockResolvedValue({
      targetLessonsPerSubject: 8,
    });
  });

  it("coalesces 100 concurrent getLessonsAction cache misses into 1 Gemini outline call", async () => {
    (prisma.cachedLesson.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.cachedLesson.upsert as jest.Mock).mockResolvedValue({});
    (geminiService.generateLessonsForSubject as jest.Mock).mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 25));
      return [
        {
          number: 1,
          title: "Sets and Operations",
          summary: "Basics of well-defined sets.",
          keyConcepts: ["Sets", "Subsets"],
        },
      ];
    });

    const results = await Promise.all(
      Array.from({ length: 100 }, () => getLessonsAction("g7-q1-math"))
    );

    expect(geminiService.generateLessonsForSubject).toHaveBeenCalledTimes(1);
    expect(prisma.cachedLesson.upsert).toHaveBeenCalledTimes(1);
    expect(getInFlightCount()).toBe(0);
    for (const r of results) {
      expect(r.success).toBe(true);
      expect(r.lessons[0]?.title).toBe("Sets and Operations");
    }
  });

  it("coalesces 100 concurrent getLessonMaterialAction misses into 1 Gemini material call and frees lock on error", async () => {
    (prisma.cachedLesson.findUnique as jest.Mock).mockResolvedValue({
      subjectSlug: "g7-q1-math",
      melcVersion: "melcs-v1",
      lessons: [
        {
          number: 1,
          title: "Sets and Venn Diagrams",
          summary: "Overview",
          keyConcepts: ["Sets"],
        },
      ],
    });
    (prisma.lessonMaterial.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.lessonMaterial.upsert as jest.Mock).mockResolvedValue({
      id: "mat_new",
      subjectSlug: "g7-q1-math",
      lessonNumber: 1,
      lessonTitle: "Sets and Venn Diagrams",
      content: "# Generated Content",
      summary: "Generated summary",
      keyTakeaways: ["Key 1"],
      melcVersion: CURRENT_LESSON_MATERIAL_VERSION,
      updatedAt: new Date(),
    });
    (geminiService.generateLessonContentWithGemini as jest.Mock).mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 25));
      return {
        title: "Sets and Venn Diagrams",
        summary: "Generated summary",
        content: "# Generated Content",
        keyTakeaways: ["Key 1"],
      };
    });

    const results = await Promise.all(
      Array.from({ length: 100 }, () => getLessonMaterialAction("g7-q1-math", 1))
    );

    expect(geminiService.generateLessonContentWithGemini).toHaveBeenCalledTimes(1);
    expect(prisma.lessonMaterial.upsert).toHaveBeenCalledTimes(1);
    expect(getInFlightCount()).toBe(0);
    for (const r of results) {
      expect(r.success).toBe(true);
      expect(r.material?.content).toBe("# Generated Content");
    }
  });

  it("coalesces 100 concurrent getQuizAction misses into 1 Gemini quiz bank call and releases lock on failure", async () => {
    (prisma.cachedLesson.findUnique as jest.Mock).mockResolvedValue({
      subjectSlug: "g7-q1-math",
      melcVersion: "melcs-v1",
      lessons: [
        {
          number: 1,
          title: "Sets and Venn Diagrams",
          summary: "Overview",
          keyConcepts: ["Sets"],
        },
      ],
    });
    (prisma.cachedQuiz.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.cachedQuiz.upsert as jest.Mock).mockResolvedValue({});

    const fakeQuiz = Array.from({ length: 30 }, (_, i) => ({
      question: `Sample question ${i + 1}?`,
      options: { A: "Opt A", B: "Opt B", C: "Opt C", D: "Opt D" },
      answer: "A" as const,
      explanation: "Because A.",
    }));

    (geminiService.generateQuizForLesson as jest.Mock)
      .mockImplementationOnce(async () => {
        await new Promise((r) => setTimeout(r, 20));
        throw new Error("Simulated Gemini 503");
      })
      .mockImplementationOnce(async () => {
        await new Promise((r) => setTimeout(r, 20));
        return fakeQuiz;
      });

    // First wave fails cleanly and MUST release the slot
    const failedWave = await Promise.all(
      Array.from({ length: 10 }, () => getQuizAction("g7-q1-math", 1, false, 30))
    );
    expect(geminiService.generateQuizForLesson).toHaveBeenCalledTimes(1);
    expect(getInFlightCount()).toBe(0);
    for (const r of failedWave) {
      expect(r.success).toBe(false);
    }

    // Second wave of 100 concurrent callers recovers with 1 upstream call
    const successWave = await Promise.all(
      Array.from({ length: 100 }, () => getQuizAction("g7-q1-math", 1, false, 30))
    );
    expect(geminiService.generateQuizForLesson).toHaveBeenCalledTimes(2);
    expect(prisma.cachedQuiz.upsert).toHaveBeenCalledTimes(1);
    expect(getInFlightCount()).toBe(0);
    for (const r of successWave) {
      expect(r.success).toBe(true);
      expect(r.questions).toHaveLength(30);
    }
  });
});
