import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/features/auth/lib/session";
import {
  createTermExamSessionAction,
  getQuizSessionAction,
  submitQuizSessionAction,
  getSubjectExamHistoryAction,
  getUserExamHistoryAction,
} from "@/features/curriculum/actions/quiz-session.actions";
import { batchTranslateAction } from "@/features/curriculum/actions/curriculum.actions";
import { batchTranslateQuizQuestion } from "@/features/curriculum/api/gemini-service";
import { CURRENT_MELC_VERSION } from "@/features/curriculum/types/melcs.types";

jest.mock("@/lib/prisma", () => {
  const p = {
    subscription: { findFirst: jest.fn() },
    adminConfig: { findFirst: jest.fn() },
    trialSubject: { findUnique: jest.fn(), count: jest.fn(), create: jest.fn() },
    cachedLesson: { findUnique: jest.fn(), upsert: jest.fn() },
    cachedQuiz: { findMany: jest.fn(), findUnique: jest.fn() },
    subjectLessonOverride: { findUnique: jest.fn().mockResolvedValue(null) },
    quizSession: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    quizAttempt: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
    aiCreditUsage: {
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn().mockResolvedValue({}),
    },
  };
  return { prisma: p, default: p, __esModule: true };
});

jest.mock("@/features/auth/lib/session", () => ({
  getCurrentUser: jest.fn(),
}));

jest.mock("@/features/curriculum/api/gemini-service", () => ({
  generateLessonsForSubject: jest.fn(),
  generateQuizForLesson: jest.fn(),
  generateTutorReply: jest.fn(),
  translateText: jest.fn(),
  batchTranslateQuizQuestion: jest.fn(),
}));

describe("Term Exam Session Integration (US1)", () => {
  const makeQuestions = (lessonNum: number, count = 6) =>
    Array.from({ length: count }, (_, i) => ({
      question: `Lesson ${lessonNum} Question ${i + 1}`,
      options: { A: "A1", B: "B1", C: "C1", D: "D1" },
      answer: "B" as const,
      explanation: `Explanation for L${lessonNum} Q${i + 1}`,
    }));

  beforeEach(() => {
    jest.clearAllMocks();
    (getCurrentUser as jest.Mock).mockResolvedValue({
      id: "student-int-1",
      role: "STUDENT",
      createdAt: new Date().toISOString(),
    });
    (prisma.subscription.findFirst as jest.Mock).mockResolvedValue({ id: "sub-int-1" });
    (prisma.trialSubject.findUnique as jest.Mock).mockResolvedValue({ id: "ts-1" });
    (prisma.adminConfig.findFirst as jest.Mock).mockResolvedValue({
      examModeQuestionCount: 12,
      examModeTimeLimitMinutes: 45,
      examDistributionStrategy: "even",
      trialDurationDays: 30,
      targetLessonsPerSubject: 4,
    });
  });

  it("creates a multi-lesson term QuizSession with scope='term', lessonNumber=null, and sourceLesson metadata, then strips answers before submission", async () => {
    (prisma.cachedLesson.findUnique as jest.Mock).mockResolvedValue({
      subjectSlug: "g7-q1-math",
      melcVersion: CURRENT_MELC_VERSION,
      targetLessons: 4,
      lessons: [
        { number: 1, title: "Sets", summary: "Summary 1", keyConcepts: ["Sets"] },
        { number: 2, title: "Integers", summary: "Summary 2", keyConcepts: ["Integers"] },
        { number: 3, title: "Fractions", summary: "Summary 3", keyConcepts: ["Fractions"] },
        { number: 4, title: "Decimals", summary: "Summary 4", keyConcepts: ["Decimals"] },
      ],
    });
    (prisma.cachedQuiz.findMany as jest.Mock).mockResolvedValue([
      { lessonNumber: 1, lessonTitle: "Sets", questions: makeQuestions(1) },
      { lessonNumber: 2, lessonTitle: "Integers", questions: makeQuestions(2) },
      { lessonNumber: 3, lessonTitle: "Fractions", questions: makeQuestions(3) },
      { lessonNumber: 4, lessonTitle: "Decimals", questions: makeQuestions(4) },
    ]);

    let persistedSession: Record<string, unknown> | null = null;
    (prisma.quizSession.create as jest.Mock).mockImplementation(({ data }) => {
      persistedSession = {
        id: "term-sess-int-1",
        ...data,
        userAnswers: null,
        score: null,
        total: null,
        completedAt: null,
        activeQuestionIndex: 0,
        createdAt: new Date(),
      };
      return persistedSession;
    });

    const createRes = await createTermExamSessionAction({ subjectSlug: "g7-q1-math" });
    expect(createRes.success).toBe(true);
    expect(createRes.requestedCount).toBe(12);
    expect(createRes.actualCount).toBe(12);
    expect(persistedSession).not.toBeNull();
    expect(persistedSession!.scope).toBe("term");
    expect(persistedSession!.lessonNumber).toBeNull();
    expect(persistedSession!.distributionStrategy).toBe("even");

    const storedQs = persistedSession!.questions as Array<{
      sourceLessonNumber?: number;
      sourceLessonTitle?: string;
    }>;
    const distinctLessons = new Set(storedQs.map((q) => q.sourceLessonNumber));
    expect(distinctLessons).toEqual(new Set([1, 2, 3, 4]));

    // Active uncompleted fetch must conceal answer, explanation, and sourceLesson*
    (prisma.quizSession.findUnique as jest.Mock).mockResolvedValue(persistedSession);
    const getRes = await getQuizSessionAction("term-sess-int-1");
    expect(getRes.success).toBe(true);
    expect(getRes.session?.scope).toBe("term");
    expect(getRes.session?.lessonNumber).toBeNull();
    for (const q of getRes.session?.questions ?? []) {
      expect(q.answer).toBe("");
      expect(q.explanation).toBe("");
      expect(q.sourceLessonNumber).toBeUndefined();
      expect(q.sourceLessonTitle).toBeUndefined();
    }

    // Submit reveals full unstripped questions & explanations without touching QuizAttempt
    (prisma.quizSession.update as jest.Mock).mockImplementation(({ data }) => {
      persistedSession = { ...persistedSession!, ...data };
      return persistedSession;
    });
    const submitRes = await submitQuizSessionAction("term-sess-int-1", { 0: "B", 1: "A" });
    expect(submitRes.success).toBe(true);
    expect(submitRes.score).toBe(1);
    expect(submitRes.total).toBe(12);
    expect(submitRes.questions?.[0]?.answer).toBe("B");
    expect(submitRes.questions?.[0]?.explanation).toContain("Explanation for L");
    expect(submitRes.questions?.[0]?.sourceLessonNumber).toBeDefined();

    // Subsequent fetch of completed session also returns full unstripped questions
    (prisma.quizSession.findUnique as jest.Mock).mockResolvedValue(persistedSession);
    const completedGetRes = await getQuizSessionAction("term-sess-int-1");
    expect(completedGetRes.success).toBe(true);
    expect(completedGetRes.session?.completedAt).not.toBeNull();
    expect(completedGetRes.session?.questions[0]?.answer).toBe("B");
    expect(completedGetRes.session?.questions[0]?.sourceLessonTitle).toBeTruthy();
  });

  it("translates active exam questions via batchTranslateAction when explanation is empty", async () => {
    (batchTranslateQuizQuestion as jest.Mock).mockResolvedValue({
      question: "Ano ang set?",
      options: { A: "Grupo", B: "Numero", C: "Letra", D: "Wala" },
      explanation: "",
    });

    const res = await batchTranslateAction({
      question: "What is a set?",
      options: { A: "Group", B: "Number", C: "Letter", D: "None" },
      explanation: "",
      language: "Taglish",
    });

    expect(res.success).toBe(true);
    expect(res.data?.question).toBe("Ano ang set?");
    expect(res.data?.explanation).toBe("");
  });

  it("computes Best Score (tie-breaking by transmutedGrade, raw ratio, then completedAt) and Latest Score in getSubjectExamHistoryAction & getUserExamHistoryAction", async () => {
    const olderHighRatio = {
      id: "term-hist-1",
      userId: "student-int-1",
      subjectSlug: "g7-q1-math",
      scope: "term",
      lessonNumber: null,
      lessonTitle: "Quarterly Exam",
      mode: "exam",
      distributionStrategy: "even",
      timeLimitMinutes: 60,
      score: 27,
      total: 30,
      completedAt: new Date("2026-12-10T10:00:00Z"),
    };
    const latestLower = {
      id: "term-hist-2",
      userId: "student-int-1",
      subjectSlug: "g7-q1-math",
      scope: "term",
      lessonNumber: null,
      lessonTitle: "Quarterly Exam",
      mode: "exam",
      distributionStrategy: "melc_weighted",
      timeLimitMinutes: 60,
      score: 21,
      total: 30,
      completedAt: new Date("2026-12-15T10:00:00Z"),
    };

    (prisma.quizSession.findMany as jest.Mock).mockResolvedValue([latestLower, olderHighRatio]);

    const subHistRes = await getSubjectExamHistoryAction("g7-q1-math");
    expect(subHistRes.success).toBe(true);
    expect(subHistRes.history.attempts).toHaveLength(2);
    expect(subHistRes.history.latestAttempt?.sessionId).toBe("term-hist-2");
    expect(subHistRes.history.bestAttempt?.sessionId).toBe("term-hist-1");

    const userHistRes = await getUserExamHistoryAction(20);
    expect(userHistRes.success).toBe(true);
    expect(userHistRes.attempts).toHaveLength(2);
    expect(userHistRes.attempts[0]?.scopeLabel).toBe("Quarterly Exam");
  });
});
