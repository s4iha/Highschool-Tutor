import { NextRequest } from "next/server";
import { AdminConfigUpdateSchema } from "@/features/admin/schemas/adminSchemas";
import {
  createQuizSessionAction,
  getQuizSessionAction,
  submitQuizSessionAction,
} from "@/features/curriculum/actions/quiz-session.actions";
import { PATCH as patchAdminSettings } from "@/app/api/v1/admin/settings/route";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/features/auth/lib/session";
import { requireSuperAdmin } from "@/features/auth/lib/rbac-server";
import { getQuizAction } from "@/features/curriculum/actions/curriculum.actions";

jest.mock("@/lib/prisma", () => {
  const p = {
    subscription: { findFirst: jest.fn() },
    adminConfig: { findFirst: jest.fn(), update: jest.fn(), create: jest.fn() },
    quizSession: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    quizAttempt: { create: jest.fn() },
  };
  return {
    prisma: p,
    default: p,
    runAsAdmin: jest.fn((fn) => fn(p)),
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

jest.mock("@/features/curriculum/actions/curriculum.actions", () => ({
  getQuizAction: jest.fn(),
  recordQuizAttemptAction: jest.fn().mockResolvedValue({ success: true }),
}));

describe("Admin Exam Mode Configuration & Server-Side Enforcement (US3)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("AdminConfigUpdateSchema bounds", () => {
    it("accepts valid examModeQuestionCount (10..100) and examModeTimeLimitMinutes (0..240)", () => {
      const res = AdminConfigUpdateSchema.safeParse({
        examModeQuestionCount: 30,
        examModeTimeLimitMinutes: 60,
      });
      expect(res.success).toBe(true);

      const untimed = AdminConfigUpdateSchema.safeParse({
        examModeQuestionCount: 100,
        examModeTimeLimitMinutes: 0,
      });
      expect(untimed.success).toBe(true);
    });

    it("rejects out-of-bounds examModeQuestionCount (<10 or >100) and time limit (<0 or >240)", () => {
      expect(
        AdminConfigUpdateSchema.safeParse({ examModeQuestionCount: 9 }).success
      ).toBe(false);
      expect(
        AdminConfigUpdateSchema.safeParse({ examModeQuestionCount: 101 }).success
      ).toBe(false);
      expect(
        AdminConfigUpdateSchema.safeParse({ examModeTimeLimitMinutes: -1 }).success
      ).toBe(false);
      expect(
        AdminConfigUpdateSchema.safeParse({ examModeTimeLimitMinutes: 241 }).success
      ).toBe(false);
    });
  });

  describe("SUPER_ADMIN RBAC on /api/v1/admin/settings PATCH", () => {
    it("returns 403 Forbidden when Standard ADMIN attempts to update Exam Mode config", async () => {
      (requireSuperAdmin as jest.Mock).mockResolvedValue({
        user: null,
        response: new Response(JSON.stringify({ success: false, error: "Forbidden" }), {
          status: 403,
        }),
      });

      const req = new NextRequest("http://localhost/api/v1/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({ examModeQuestionCount: 40 }),
        headers: { "Content-Type": "application/json" },
      });

      const res = await patchAdminSettings(req);
      expect(res.status).toBe(403);
    });

    it("allows SUPER_ADMIN to update examModeQuestionCount and examModeTimeLimitMinutes", async () => {
      (requireSuperAdmin as jest.Mock).mockResolvedValue({
        user: { id: "sa-1", role: "SUPER_ADMIN" },
        response: null,
      });
      (prisma.adminConfig.findFirst as jest.Mock).mockResolvedValue({ id: "cfg-1" });
      (prisma.adminConfig.update as jest.Mock).mockResolvedValue({
        id: "cfg-1",
        examModeQuestionCount: 40,
        examModeTimeLimitMinutes: 45,
      });

      const req = new NextRequest("http://localhost/api/v1/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({ examModeQuestionCount: 40, examModeTimeLimitMinutes: 45 }),
        headers: { "Content-Type": "application/json" },
      });

      const res = await patchAdminSettings(req);
      const json = await res.json();
      expect(res.status).toBe(200);
      expect(json.data.examModeQuestionCount).toBe(40);
      expect(json.data.examModeTimeLimitMinutes).toBe(45);
    });
  });

  describe("createQuizSessionAction Exam Mode Lock & Timer Snapshot", () => {
    const makePool = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        question: `Exam Q${i + 1}`,
        options: { A: "1", B: "2", C: "3", D: "4" },
        answer: "A" as const,
        explanation: "Because A.",
      }));

    it("ignores tampered client count=5 in Exam Mode and enforces AdminConfig.examModeQuestionCount & timer", async () => {
      (getCurrentUser as jest.Mock).mockResolvedValue({
        id: "student-1",
        role: "STUDENT",
        createdAt: new Date().toISOString(),
      });
      (prisma.subscription.findFirst as jest.Mock).mockResolvedValue({ id: "sub-1" });
      (prisma.adminConfig.findFirst as jest.Mock).mockResolvedValue({
        availableQuestionCounts: "5, 10, 15, 20",
        examModeQuestionCount: 35,
        examModeTimeLimitMinutes: 45,
      });
      (getQuizAction as jest.Mock).mockResolvedValue({
        success: true,
        lessonTitle: "Lesson 1",
        questions: makePool(35),
      });
      (prisma.quizSession.create as jest.Mock).mockImplementation(({ data }) => ({
        id: "exam-sess-1",
        ...data,
      }));

      const res = await createQuizSessionAction({
        subjectSlug: "g7-q1-math",
        lessonNumber: 1,
        mode: "exam",
        count: 5, // Tampered client parameter!
      });

      expect(res.success).toBe(true);
      expect(getQuizAction).toHaveBeenCalledWith("g7-q1-math", 1, false, 35);
      const createArg = (prisma.quizSession.create as jest.Mock).mock.calls[0][0].data;
      expect(createArg.questionCount).toBe(35);
      expect(createArg.timeLimitMinutes).toBe(45);
      expect(createArg.expiresAt).toBeInstanceOf(Date);
    });

    it("sets expiresAt to null when examModeTimeLimitMinutes is 0 (untimed)", async () => {
      (getCurrentUser as jest.Mock).mockResolvedValue({
        id: "student-1",
        role: "STUDENT",
        createdAt: new Date().toISOString(),
      });
      (prisma.subscription.findFirst as jest.Mock).mockResolvedValue({ id: "sub-1" });
      (prisma.adminConfig.findFirst as jest.Mock).mockResolvedValue({
        availableQuestionCounts: "5, 10, 15, 20",
        examModeQuestionCount: 30,
        examModeTimeLimitMinutes: 0,
      });
      (getQuizAction as jest.Mock).mockResolvedValue({
        success: true,
        lessonTitle: "Lesson 1",
        questions: makePool(30),
      });
      (prisma.quizSession.create as jest.Mock).mockImplementation(({ data }) => ({
        id: "exam-sess-untimed",
        ...data,
      }));

      await createQuizSessionAction({
        subjectSlug: "g7-q1-math",
        lessonNumber: 1,
        mode: "exam",
        count: 10,
      });

      const createArg = (prisma.quizSession.create as jest.Mock).mock.calls[0][0].data;
      expect(createArg.questionCount).toBe(30);
      expect(createArg.timeLimitMinutes).toBe(0);
      expect(createArg.expiresAt).toBeNull();
    });
  });

  describe("Exam Mode Deadline Auto-Finalization & Idempotent Submission", () => {
    const questions = [
      {
        question: "Q1",
        options: { A: "1", B: "2", C: "3", D: "4" },
        answer: "B" as const,
        explanation: "Exp 1",
      },
      {
        question: "Q2",
        options: { A: "1", B: "2", C: "3", D: "4" },
        answer: "C" as const,
        explanation: "Exp 2",
      },
    ];

    it("auto-finalizes expired unsubmitted exam sessions past 30s grace window in getQuizSessionAction", async () => {
      (getCurrentUser as jest.Mock).mockResolvedValue({ id: "student-1", role: "STUDENT" });
      const pastDeadline = new Date(Date.now() - 60_000);
      (prisma.quizSession.findUnique as jest.Mock).mockResolvedValue({
        id: "sess-exp",
        userId: "student-1",
        subjectSlug: "g7-q1-math",
        lessonNumber: 1,
        lessonTitle: "Sets",
        mode: "exam",
        questionCount: 2,
        timeLimitMinutes: 60,
        expiresAt: pastDeadline,
        questions,
        userAnswers: { "0": "B", "1": "A" },
        score: null,
        total: null,
        completedAt: null,
        activeQuestionIndex: 1,
      });
      (prisma.quizSession.update as jest.Mock).mockResolvedValue({});

      const res = await getQuizSessionAction("sess-exp");
      expect(res.success).toBe(true);
      expect(res.session?.completedAt).not.toBeNull();
      expect(res.session?.score).toBe(1);
      expect(res.session?.questions[0]?.answer).toBe("B");
      expect(prisma.quizSession.update).toHaveBeenCalled();
    });

    it("returns already-completed score idempotently without re-grading on duplicate submitQuizSessionAction", async () => {
      (getCurrentUser as jest.Mock).mockResolvedValue({ id: "student-1", role: "STUDENT" });
      (prisma.quizSession.findUnique as jest.Mock).mockResolvedValue({
        id: "sess-done",
        userId: "student-1",
        subjectSlug: "g7-q1-math",
        lessonNumber: 1,
        lessonTitle: "Sets",
        mode: "exam",
        questionCount: 2,
        timeLimitMinutes: 60,
        expiresAt: new Date(Date.now() + 60_000),
        questions,
        userAnswers: { "0": "B" },
        score: 1,
        total: 2,
        completedAt: new Date(),
      });

      const res = await submitQuizSessionAction("sess-done", { 0: "B", 1: "C" });
      expect(res.success).toBe(true);
      expect(res.score).toBe(1);
      expect(prisma.quizSession.update).not.toHaveBeenCalled();
    });
  });
});
