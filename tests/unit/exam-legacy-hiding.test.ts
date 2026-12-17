import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/features/auth/lib/session";
import { requireAdmin, requireSuperAdmin } from "@/features/auth/lib/rbac-server";
import {
  getActiveQuizSessionAction,
  getQuizSessionAction,
  getSubjectExamHistoryAction,
  getUserExamHistoryAction,
} from "@/features/curriculum/actions/quiz-session.actions";
import {
  getSubjectProgressAction,
  getSubjectWeakPointsAction,
  getUserQuizAttemptsAction,
  createTargetedPracticeAction,
} from "@/features/curriculum/actions/curriculum.actions";
import { getDashboardDataAction } from "@/features/dashboard/actions/dashboard.actions";
import { getLandingStatsAction } from "@/features/landing/actions/get-landing-stats.action";
import { GET as getAdminActivity } from "@/app/api/v1/admin/activity/route";
import { GET as getAdminMetrics } from "@/app/api/v1/admin/metrics/route";
import { GET as getAdminStudents } from "@/app/api/v1/admin/students/route";

jest.mock("@/lib/prisma", () => {
  const p = {
    user: { findMany: jest.fn(), count: jest.fn() },
    subscription: { findFirst: jest.fn(), findMany: jest.fn(), count: jest.fn() },
    payment: { findMany: jest.fn(), aggregate: jest.fn(), count: jest.fn() },
    trialSubject: { findMany: jest.fn(), findUnique: jest.fn().mockResolvedValue({ id: "ts-1" }) },
    adminConfig: { findFirst: jest.fn() },
    subjectLessonOverride: { findUnique: jest.fn().mockResolvedValue(null), findMany: jest.fn() },
    cachedLesson: { findUnique: jest.fn(), upsert: jest.fn() },
    cachedQuiz: { findUnique: jest.fn(), findMany: jest.fn(), upsert: jest.fn() },
    aiCreditUsage: { aggregate: jest.fn() },
    quizSession: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    quizAttempt: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
  };
  return {
    prisma: p,
    default: p,
    runAsAdmin: jest.fn(async (fn) => fn(p)),
    __esModule: true,
  };
});

jest.mock("@/features/auth/lib/session", () => ({
  getCurrentUser: jest.fn(),
}));

jest.mock("@/features/auth/lib/rbac-server", () => ({
  requireAdmin: jest.fn(),
  requireSuperAdmin: jest.fn(),
}));

jest.mock("@/features/curriculum/api/gemini-service", () => ({
  generateLessonsForSubject: jest.fn(),
  generateQuizForLesson: jest.fn(),
  generateTutorReply: jest.fn(),
  translateText: jest.fn(),
  batchTranslateQuizQuestion: jest.fn(),
}));

describe("Legacy Per-Lesson Exam Hiding Across All Query Sites (US3 / FR-014)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getCurrentUser as jest.Mock).mockResolvedValue({
      id: "student-1",
      role: "STUDENT",
      createdAt: new Date().toISOString(),
    });
    (requireAdmin as jest.Mock).mockResolvedValue({
      user: { id: "admin-1", role: "ADMIN" },
      response: null,
    });
    (requireSuperAdmin as jest.Mock).mockResolvedValue({
      user: { id: "sa-1", role: "SUPER_ADMIN" },
      response: null,
    });
  });

  it("hides legacy (mode='exam', scope='lesson') from getActiveQuizSessionAction and getQuizSessionAction", async () => {
    (prisma.quizSession.findFirst as jest.Mock).mockResolvedValue(null);
    await getActiveQuizSessionAction("g7-q1-math");
    expect(prisma.quizSession.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          NOT: { mode: "exam", scope: "lesson" },
        }),
      })
    );

    (prisma.quizSession.findUnique as jest.Mock).mockResolvedValue({
      id: "legacy-exam-1",
      userId: "student-1",
      subjectSlug: "g7-q1-math",
      scope: "lesson",
      lessonNumber: 1,
      mode: "exam",
      questions: [],
    });
    const res = await getQuizSessionAction("legacy-exam-1");
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/not found|no longer available/i);
  });

  it("queries only completed term exam sessions in getSubjectExamHistoryAction and getUserExamHistoryAction", async () => {
    (prisma.quizSession.findMany as jest.Mock).mockResolvedValue([]);

    await getSubjectExamHistoryAction("g7-q1-math");
    expect(prisma.quizSession.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: "student-1",
          subjectSlug: "g7-q1-math",
          scope: "term",
          mode: "exam",
          completedAt: { not: null },
        }),
      })
    );

    await getUserExamHistoryAction(10);
    expect(prisma.quizSession.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: "student-1",
          scope: "term",
          mode: "exam",
          completedAt: { not: null },
        }),
        take: 10,
      })
    );
  });

  it("filters out legacy mode='exam' QuizAttempts in curriculum progress, weak points, user attempts, and targeted practice", async () => {
    (prisma.quizAttempt.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.cachedLesson.findUnique as jest.Mock).mockResolvedValue({
      subjectSlug: "g7-q1-math",
      melcVersion: "melcs-v1",
      targetLessons: 8,
      lessons: [{ number: 1, title: "L1", summary: "Summary text", keyConcepts: ["A"] }],
    });
    (prisma.cachedQuiz.findUnique as jest.Mock).mockResolvedValue({
      subjectSlug: "g7-q1-math",
      lessonNumber: 1,
      lessonTitle: "L1",
      melcVersion: "melcs-v1",
      isAdminCurated: true,
      questions: Array.from({ length: 10 }, (_, i) => ({
        question: `Q${i + 1}?`,
        options: { A: "1", B: "2", C: "3", D: "4" },
        answer: "A",
        explanation: "Exp 1",
      })),
    });
    (prisma.quizSession.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.quizSession.create as jest.Mock).mockResolvedValue({ id: "tp-1" });
    (prisma.subscription.findFirst as jest.Mock).mockResolvedValue({ id: "sub-1" });

    await getSubjectProgressAction("g7-q1-math");
    expect(prisma.quizAttempt.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ mode: { not: "exam" } }),
      })
    );

    await getSubjectWeakPointsAction("g7-q1-math");
    expect(prisma.quizAttempt.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ mode: { not: "exam" } }),
      })
    );

    await getUserQuizAttemptsAction(10);
    expect(prisma.quizAttempt.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ mode: { not: "exam" } }),
      })
    );

    await createTargetedPracticeAction({
      subjectSlug: "g7-q1-math",
      lessonNumber: 1,
      questionCount: 5,
    });
    expect(prisma.quizSession.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          NOT: { mode: "exam", scope: "lesson" },
        }),
      })
    );
  });

  it("filters out legacy mode='exam' QuizAttempts in getDashboardDataAction and getLandingStatsAction (while counting completed term QuizSessions)", async () => {
    (prisma.trialSubject.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.quizAttempt.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.aiCreditUsage.aggregate as jest.Mock).mockResolvedValue({ _sum: { credits: 0 } });
    (prisma.adminConfig.findFirst as jest.Mock).mockResolvedValue(null);

    await getDashboardDataAction();
    expect(prisma.quizAttempt.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ mode: { not: "exam" } }),
      })
    );

    (prisma.user.count as jest.Mock).mockResolvedValue(10);
    (prisma.quizAttempt.count as jest.Mock).mockResolvedValue(20);
    (prisma.quizSession.count as jest.Mock).mockResolvedValue(5);

    const landingRes = await getLandingStatsAction();
    expect(prisma.quizAttempt.count).toHaveBeenCalledWith(
      expect.objectContaining({ where: { mode: { not: "exam" } } })
    );
    expect(prisma.quizSession.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { scope: "term", mode: "exam", completedAt: { not: null } },
      })
    );
    expect(landingRes.data.liveQuizzesTaken).toBe(25);
  });

  it("excludes legacy per-lesson exams and includes completed term exams in /api/v1/admin/{activity,metrics,students}", async () => {
    // 1. activity
    (prisma.payment.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.subscription.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.quizAttempt.findMany as jest.Mock).mockResolvedValue([
      {
        id: "qa-1",
        subjectSlug: "g7-q1-math",
        lessonTitle: "Sets",
        score: 8,
        total: 10,
        mode: "study",
        createdAt: new Date("2026-12-15T10:00:00Z"),
        user: { name: "Study Student" },
      },
    ]);
    (prisma.quizSession.findMany as jest.Mock).mockResolvedValue([
      {
        id: "qs-term-1",
        subjectSlug: "g7-q1-math",
        lessonTitle: "Quarterly Exam",
        score: 25,
        total: 30,
        mode: "exam",
        completedAt: new Date("2026-12-16T10:00:00Z"),
        user: { name: "Exam Student" },
      },
    ]);

    const actRes = await getAdminActivity();
    const actJson = await actRes.json();
    expect(prisma.quizAttempt.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ mode: { not: "exam" } }),
      })
    );
    expect(actJson.data.quizAttempts[0].id).toBe("qs-term-1");
    expect(actJson.data.quizAttempts[0].mode).toBe("exam");
    expect(actJson.data.quizAttempts[1].id).toBe("qa-1");

    // 2. metrics
    (prisma.user.count as jest.Mock).mockResolvedValue(50);
    (prisma.subscription.count as jest.Mock).mockResolvedValue(10);
    (prisma.payment.aggregate as jest.Mock).mockResolvedValue({ _sum: { amountPhp: 5000 } });
    (prisma.payment.count as jest.Mock).mockResolvedValue(2);
    (prisma.quizAttempt.count as jest.Mock).mockResolvedValue(40);
    (prisma.quizSession.count as jest.Mock).mockResolvedValue(7);

    const metRes = await getAdminMetrics();
    const metJson = await metRes.json();
    expect(metJson.data.totalQuizAttempts).toBe(47);

    // 3. students
    (prisma.user.findMany as jest.Mock).mockResolvedValue([
      {
        id: "stu-1",
        name: "Ana",
        email: "ana@school.ph",
        createdAt: new Date("2026-12-01T00:00:00Z"),
        profile: null,
        roles: [{ role: "STUDENT" }],
        subscriptions: [],
        trialSubjects: [],
        _count: { quizAttempts: 3 },
      },
    ]);
    (prisma.quizSession.groupBy as jest.Mock).mockResolvedValue([
      { userId: "stu-1", _count: { _all: 2 } },
    ]);

    const stuRes = await getAdminStudents(new NextRequest("http://localhost/api/v1/admin/students"));
    const stuJson = await stuRes.json();
    expect(stuJson.data.students[0].quizAttemptsCount).toBe(5);
  });
});
