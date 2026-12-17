import { NextRequest } from "next/server";
import * as rbacServer from "@/features/auth/lib/rbac-server";
import { getCurrentUser } from "@/features/auth/lib/session";
import { getLessonMaterialAction } from "@/features/curriculum/actions/lesson-material.actions";
import {
  createQuizSessionAction,
  createTermExamSessionAction,
} from "@/features/curriculum/actions/quiz-session.actions";
import {
  askTutorAction,
  batchTranslateAction,
} from "@/features/curriculum/actions/curriculum.actions";
import { POST as postTrialReminders } from "@/app/api/cron/trial-reminders/route";

const mockAdminConfigFindFirst = jest.fn();
const mockAdminConfigUpdate = jest.fn();
const mockSubscriptionFindFirst = jest.fn();
const mockTrialSubjectFindUnique = jest.fn();
const mockTrialSubjectFindMany = jest.fn();
const mockTrialSubjectCreate = jest.fn();
const mockLessonMaterialFindUnique = jest.fn();
const mockLessonMaterialUpsert = jest.fn();
const mockCachedLessonFindUnique = jest.fn();
const mockCachedQuizFindUnique = jest.fn();
const mockCachedQuizFindMany = jest.fn();
const mockQuizSessionCreate = jest.fn();
const mockUserFindUnique = jest.fn();
const mockUserFindMany = jest.fn();
const mockRevalidatePath = jest.fn();

jest.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

jest.mock("@/features/auth/lib/rbac-server", () => ({
  requireSuperAdmin: jest.fn(),
  requireAdmin: jest.fn(),
}));

jest.mock("@/features/auth/lib/session", () => ({
  getCurrentUser: jest.fn(),
}));

jest.mock("@/features/curriculum/api/gemini-service", () => ({
  generateLessonContentWithGemini: jest.fn().mockResolvedValue({
    title: "Mock Lesson",
    summary: "Summary",
    content: "## Lesson Content",
    keyTakeaways: ["Key 1"],
  }),
  generateLessonsForSubject: jest.fn().mockResolvedValue([]),
  generateQuizForLesson: jest.fn().mockResolvedValue([]),
  generateTutorReply: jest.fn().mockResolvedValue("Think about the relationship."),
  translateText: jest.fn().mockResolvedValue("Translated"),
  batchTranslateQuizQuestion: jest.fn().mockResolvedValue({
    question: "Taglish Q",
    options: { A: "A", B: "B", C: "C", D: "D" },
    explanation: "Exp",
  }),
}));

jest.mock("@/features/curriculum/utils/ai-credits", () => ({
  checkAndConsumeAiCredit: jest.fn().mockResolvedValue({
    allowed: true,
    creditsRemaining: 19,
    isUnlimited: false,
  }),
  getAiCreditBalance: jest.fn().mockResolvedValue({
    creditsRemaining: 20,
    dailyLimit: 20,
    isUnlimited: false,
  }),
  sanitizeStudentInput: (s: string) => s,
  validateEducationalQuery: jest.fn().mockReturnValue({ allowed: true }),
}));

jest.mock("@/features/curriculum/utils/tutor-rate-limiter", () => ({
  acquireTutorSlot: jest.fn().mockReturnValue({ allowed: true, release: jest.fn() }),
}));

jest.mock("@/features/billing/services/email-service", () => ({
  sendTrialReminderEmail: jest.fn(),
}));

jest.mock("@/lib/prisma", () => {
  const p = {
    adminConfig: {
      findFirst: (...args: unknown[]) => mockAdminConfigFindFirst(...args),
      update: (...args: unknown[]) => mockAdminConfigUpdate(...args),
    },
    subscription: {
      findFirst: (...args: unknown[]) => mockSubscriptionFindFirst(...args),
    },
    trialSubject: {
      findUnique: (...args: unknown[]) => mockTrialSubjectFindUnique(...args),
      findMany: (...args: unknown[]) => mockTrialSubjectFindMany(...args),
      create: (...args: unknown[]) => mockTrialSubjectCreate(...args),
    },
    lessonMaterial: {
      findUnique: (...args: unknown[]) => mockLessonMaterialFindUnique(...args),
      upsert: (...args: unknown[]) => mockLessonMaterialUpsert(...args),
    },
    cachedLesson: {
      findUnique: (...args: unknown[]) => mockCachedLessonFindUnique(...args),
    },
    cachedQuiz: {
      findUnique: (...args: unknown[]) => mockCachedQuizFindUnique(...args),
      findMany: (...args: unknown[]) => mockCachedQuizFindMany(...args),
    },
    quizSession: {
      create: (...args: unknown[]) => mockQuizSessionCreate(...args),
    },
    user: {
      findUnique: (...args: unknown[]) => mockUserFindUnique(...args),
      findMany: (...args: unknown[]) => mockUserFindMany(...args),
    },
    subjectLessonOverride: {
      findUnique: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
    },
  };
  return {
    prisma: p,
    default: p,
    runAsAdmin: jest.fn(async (fn) => fn(p)),
    __esModule: true,
  };
});

describe("US1 Integration — Free Tier All-Access Mode Toggle Enforcement", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAdminConfigFindFirst.mockResolvedValue({
      id: "default_config",
      allowFreeTierAllAccess: false,
      maxTrialSubjects: 3,
      maxFreeLessons: 3,
      targetLessonsPerSubject: 8,
      trialDurationDays: 30,
      enableAiTutorTrial: true,
      examModeQuestionCount: 30,
      examModeTimeLimitMinutes: 60,
      examDistributionStrategy: "even",
      availableQuestionCounts: "5, 10, 15, 20",
    });
    (getCurrentUser as jest.Mock).mockResolvedValue({
      id: "student-expired-date",
      role: "STUDENT",
      createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
    });
    mockUserFindUnique.mockResolvedValue({
      createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000),
      profile: {
        track: null,
        gradeLevel: "Grade 7",
        termPreference: "Quarter 1",
        tutoringPersona: "socratic",
      },
    });
    mockSubscriptionFindFirst.mockResolvedValue(null);
  });

  it("persists allowFreeTierAllAccess via PATCH /api/v1/admin/settings and revalidates landing routes", async () => {
    (rbacServer.requireSuperAdmin as jest.Mock).mockResolvedValue({
      user: { id: "sa-1", role: "SUPER_ADMIN" },
    });
    mockAdminConfigUpdate.mockResolvedValue({
      id: "default_config",
      allowFreeTierAllAccess: false,
    });

    const settingsRoute = await import("@/app/api/v1/admin/settings/route");
    const res = await settingsRoute.PATCH(
      new NextRequest("http://localhost:3000/api/v1/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({ allowFreeTierAllAccess: false }),
      })
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data.allowFreeTierAllAccess).toBe(false);
    expect(mockAdminConfigUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ allowFreeTierAllAccess: false }),
      })
    );
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/tracks");
  });

  it("blocks getLessonMaterialAction when ensureSubjectEnrolledAction fails (subject cap reached) and respects dynamic maxFreeLessons", async () => {
    // 1. 4th un-enrolled subject attempt should fail BEFORE lesson query
    mockTrialSubjectFindUnique.mockResolvedValue(null);
    mockTrialSubjectFindMany.mockResolvedValue([
      { subjectSlug: "g7-q1-eng" },
      { subjectSlug: "g7-q1-math" },
      { subjectSlug: "g7-q1-sci" },
    ]);

    const capRes = await getLessonMaterialAction("g7-q1-fil", 1);
    expect(capRes.success).toBe(false);
    expect(capRes.error).toMatch(/maximum free subjects|SUBJECT_LIMIT_REACHED/i);
    expect(mockLessonMaterialFindUnique).not.toHaveBeenCalled();

    // 2. Enrolled subject + dynamic maxFreeLessons = 2 blocks Lesson 3
    mockAdminConfigFindFirst.mockResolvedValue({
      id: "default_config",
      allowFreeTierAllAccess: false,
      maxTrialSubjects: 3,
      maxFreeLessons: 2,
      trialDurationDays: 30,
    });
    mockTrialSubjectFindUnique.mockResolvedValue({
      id: "ts-1",
      userId: "student-expired-date",
      subjectSlug: "g7-q1-eng",
    });

    const lesson3Res = await getLessonMaterialAction("g7-q1-eng", 3);
    expect(lesson3Res.success).toBe(false);
    expect(lesson3Res.error).toBe("LOCKED_LESSON");
  });

  it("enforces maxFreeLessons on createQuizSessionAction and locks createTermExamSessionAction when allowFreeTierAllAccess is false", async () => {
    mockAdminConfigFindFirst.mockResolvedValue({
      id: "default_config",
      allowFreeTierAllAccess: false,
      maxTrialSubjects: 3,
      maxFreeLessons: 2,
      targetLessonsPerSubject: 8,
      trialDurationDays: 30,
      examModeQuestionCount: 30,
      examModeTimeLimitMinutes: 60,
      examDistributionStrategy: "even",
      availableQuestionCounts: "5, 10, 15, 20",
    });

    const quizRes = await createQuizSessionAction({
      subjectSlug: "g7-q1-eng",
      lessonNumber: 3,
      mode: "study",
      count: 5,
    });
    expect(quizRes.success).toBe(false);
    expect(quizRes.error).not.toBe("TRIAL_EXPIRED");

    const examRes = await createTermExamSessionAction({
      subjectSlug: "g7-q1-eng",
    });
    expect(examRes.success).toBe(false);
    expect(examRes.error).toBe("EXAM_MODE_LOCKED");
  });

  it("allows >30-day student to use askTutorAction (without TRIAL_EXPIRED) and restricts dialects beyond English/Taglish in batchTranslateAction when OFF", async () => {
    const tutorRes = await askTutorAction({
      subjectSlug: "g7-q1-eng",
      lessonNumber: 1,
      lessonTitle: "Analogy",
      question: "What is an analogy?",
      options: { A: "Compare", B: "Contrast", C: "List", D: "Skip" },
      answer: "A",
      explanation: "It compares relationships.",
      language: "English",
      persona: "socratic",
      history: [],
      message: "Give me a hint",
    });
    expect(tutorRes.success).toBe(true);

    const cebRes = await batchTranslateAction({
      question: "Hello",
      options: { A: "A", B: "B", C: "C", D: "D" },
      explanation: "Exp",
      language: "Cebuano (Bisaya)",
    });
    expect(cebRes.success).toBe(false);
    expect(cebRes.error).toContain("DIALECT_PREMIUM_REQUIRED");

    const taglishRes = await batchTranslateAction({
      question: "Hello",
      options: { A: "A", B: "B", C: "C", D: "D" },
      explanation: "Exp",
      language: "Taglish",
    });
    expect(taglishRes.success).toBe(true);
  });

  it("short-circuits POST /api/cron/trial-reminders with 0 emails dispatched when allowFreeTierAllAccess is false", async () => {
    const req = new NextRequest("http://localhost:3000/api/cron/trial-reminders", {
      method: "POST",
      headers: process.env.CRON_SECRET
        ? { authorization: `Bearer ${process.env.CRON_SECRET}` }
        : undefined,
    });

    const res = await postTrialReminders(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.skippedAll).toBe(true);
    expect(json.sentCount).toBe(0);
    expect(mockUserFindMany).not.toHaveBeenCalled();
  });
});
