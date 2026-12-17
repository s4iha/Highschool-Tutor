import { NextRequest } from "next/server";
import { AdminConfigUpdateSchema } from "@/features/admin/schemas/adminSchemas";
import {
  createQuizSessionAction,
  createTermExamSessionAction,
  getQuizSessionAction,
  submitQuizSessionAction,
} from "@/features/curriculum/actions/quiz-session.actions";
import { PATCH as patchAdminSettings } from "@/app/api/v1/admin/settings/route";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/features/auth/lib/session";
import { requireSuperAdmin } from "@/features/auth/lib/rbac-server";
import {
  getLessonsAction,
  getQuizAction,
  recordQuizAttemptAction,
} from "@/features/curriculum/actions/curriculum.actions";

jest.mock("@/lib/prisma", () => {
  const p = {
    subscription: { findFirst: jest.fn() },
    adminConfig: { findFirst: jest.fn(), update: jest.fn(), create: jest.fn() },
    cachedQuiz: { findMany: jest.fn() },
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
  getLessonsAction: jest.fn(),
  getQuizAction: jest.fn(),
  ensureSubjectEnrolledAction: jest.fn().mockResolvedValue({ success: true, enrolled: true }),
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

    it("allows SUPER_ADMIN to update examModeQuestionCount, examModeTimeLimitMinutes, and examDistributionStrategy", async () => {
      (requireSuperAdmin as jest.Mock).mockResolvedValue({
        user: { id: "sa-1", role: "SUPER_ADMIN" },
        response: null,
      });
      (prisma.adminConfig.findFirst as jest.Mock).mockResolvedValue({ id: "cfg-1" });
      (prisma.adminConfig.update as jest.Mock).mockResolvedValue({
        id: "cfg-1",
        examModeQuestionCount: 40,
        examModeTimeLimitMinutes: 45,
        examDistributionStrategy: "melc_weighted",
      });

      const req = new NextRequest("http://localhost/api/v1/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({
          examModeQuestionCount: 40,
          examModeTimeLimitMinutes: 45,
          examDistributionStrategy: "melc_weighted",
        }),
        headers: { "Content-Type": "application/json" },
      });

      const res = await patchAdminSettings(req);
      const json = await res.json();
      expect(res.status).toBe(200);
      expect(json.data.examModeQuestionCount).toBe(40);
      expect(json.data.examModeTimeLimitMinutes).toBe(45);
      expect(json.data.examDistributionStrategy).toBe("melc_weighted");
    });
  });

  describe("createTermExamSessionAction & Study-only createQuizSessionAction", () => {
    const makePool = (prefix: string, n: number) =>
      Array.from({ length: n }, (_, i) => ({
        question: `${prefix} Exam Q${i + 1}`,
        options: { A: "1", B: "2", C: "3", D: "4" },
        answer: "A" as const,
        explanation: "Because A.",
      }));

    it("rejects per-lesson mode='exam' in createQuizSessionAction", async () => {
      (getCurrentUser as jest.Mock).mockResolvedValue({
        id: "student-1",
        role: "STUDENT",
        createdAt: new Date().toISOString(),
      });
      (prisma.subscription.findFirst as jest.Mock).mockResolvedValue({ id: "sub-1" });

      const res = await createQuizSessionAction({
        subjectSlug: "g7-q1-math",
        lessonNumber: 1,
        mode: "exam",
        count: 10,
      });

      expect(res.success).toBe(false);
      expect(res.error).toMatch(/Quarter\/Semester Exam/i);
      expect(prisma.quizSession.create).not.toHaveBeenCalled();
    });

    it("returns EXAM_MODE_LOCKED when unentitled user calls createTermExamSessionAction", async () => {
      (getCurrentUser as jest.Mock).mockResolvedValue({
        id: "expired-1",
        role: "STUDENT",
        createdAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString(),
      });
      (prisma.subscription.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.adminConfig.findFirst as jest.Mock).mockResolvedValue({
        examModeQuestionCount: 30,
        examModeTimeLimitMinutes: 60,
        examDistributionStrategy: "even",
        trialDurationDays: 30,
      });

      const res = await createTermExamSessionAction({ subjectSlug: "g7-q1-math" });
      expect(res.success).toBe(false);
      expect(res.error).toBe("EXAM_MODE_LOCKED");
    });

    it("enforces AdminConfig examModeQuestionCount, time limit, and distributionStrategy across all lessons", async () => {
      (getCurrentUser as jest.Mock).mockResolvedValue({
        id: "student-1",
        role: "STUDENT",
        createdAt: new Date().toISOString(),
      });
      (prisma.subscription.findFirst as jest.Mock).mockResolvedValue({ id: "sub-1" });
      (prisma.adminConfig.findFirst as jest.Mock).mockResolvedValue({
        examModeQuestionCount: 12,
        examModeTimeLimitMinutes: 45,
        examDistributionStrategy: "even",
        trialDurationDays: 30,
      });
      (getLessonsAction as jest.Mock).mockResolvedValue({
        success: true,
        lessons: [
          { number: 1, title: "Lesson One", summary: "s", keyConcepts: ["a"] },
          { number: 2, title: "Lesson Two", summary: "s", keyConcepts: ["b"] },
          { number: 3, title: "Lesson Three", summary: "s", keyConcepts: ["c"] },
        ],
      });
      (prisma.cachedQuiz.findMany as jest.Mock).mockResolvedValue([
        { lessonNumber: 1, lessonTitle: "Lesson One", questions: makePool("L1", 10) },
        { lessonNumber: 2, lessonTitle: "Lesson Two", questions: makePool("L2", 10) },
      ]);
      // Lesson 3 missing from cache -> generated via getQuizAction
      (getQuizAction as jest.Mock).mockResolvedValue({
        success: true,
        lessonTitle: "Lesson Three",
        questions: makePool("L3", 10),
      });
      (prisma.quizSession.create as jest.Mock).mockImplementation(({ data }) => ({
        id: "term-exam-1",
        ...data,
      }));

      // Even if client passes extra tampered props, they are ignored
      const res = await createTermExamSessionAction({
        subjectSlug: "g7-q1-math",
        count: 5,
        distributionStrategy: "random",
      });

      expect(res.success).toBe(true);
      expect(res.requestedCount).toBe(12);
      expect(res.actualCount).toBe(12);
      expect(getQuizAction).toHaveBeenCalledTimes(1);
      const createArg = (prisma.quizSession.create as jest.Mock).mock.calls[0][0].data;
      expect(createArg.scope).toBe("term");
      expect(createArg.lessonNumber).toBeNull();
      expect(createArg.lessonTitle).toBe("Quarterly Exam");
      expect(createArg.mode).toBe("exam");
      expect(createArg.distributionStrategy).toBe("even");
      expect(createArg.questionCount).toBe(12);
      expect(createArg.timeLimitMinutes).toBe(45);
      expect(createArg.expiresAt).toBeInstanceOf(Date);
    });

    it("sets expiresAt to null when examModeTimeLimitMinutes is 0 (untimed) and handles per-lesson AI fallback", async () => {
      (getCurrentUser as jest.Mock).mockResolvedValue({
        id: "student-1",
        role: "STUDENT",
        createdAt: new Date().toISOString(),
      });
      (prisma.subscription.findFirst as jest.Mock).mockResolvedValue({ id: "sub-1" });
      (prisma.adminConfig.findFirst as jest.Mock).mockResolvedValue({
        examModeQuestionCount: 10,
        examModeTimeLimitMinutes: 0,
        examDistributionStrategy: "random",
        trialDurationDays: 30,
      });
      (getLessonsAction as jest.Mock).mockResolvedValue({
        success: true,
        lessons: [
          { number: 1, title: "Lesson One", summary: "s", keyConcepts: ["a"] },
          { number: 2, title: "Lesson Two", summary: "s", keyConcepts: ["b"] },
        ],
      });
      (prisma.cachedQuiz.findMany as jest.Mock).mockResolvedValue([
        { lessonNumber: 1, lessonTitle: "Lesson One", questions: makePool("L1", 12) },
      ]);
      (getQuizAction as jest.Mock).mockRejectedValue(new Error("AI timeout"));
      (prisma.quizSession.create as jest.Mock).mockImplementation(({ data }) => ({
        id: "term-exam-untimed",
        ...data,
      }));

      const res = await createTermExamSessionAction({ subjectSlug: "g11-s1-genmath" });
      expect(res.success).toBe(true);
      expect(res.actualCount).toBe(10);
      const createArg = (prisma.quizSession.create as jest.Mock).mock.calls[0][0].data;
      expect(createArg.lessonTitle).toBe("Semester Exam");
      expect(createArg.expiresAt).toBeNull();
      expect(createArg.distributionStrategy).toBe("random");
    });
  });

  describe("Exam Mode Pre-Submit Concealment & Deadline Auto-Finalization", () => {
    const questions = [
      {
        question: "Q1",
        options: { A: "1", B: "2", C: "3", D: "4" },
        answer: "B" as const,
        explanation: "Exp 1",
        sourceLessonNumber: 1,
        sourceLessonTitle: "Sets",
      },
      {
        question: "Q2",
        options: { A: "1", B: "2", C: "3", D: "4" },
        answer: "C" as const,
        explanation: "Exp 2",
        sourceLessonNumber: 2,
        sourceLessonTitle: "Real Numbers",
      },
    ];

    it("strips answer, explanation, sourceLessonNumber, and sourceLessonTitle when term exam is uncompleted", async () => {
      (getCurrentUser as jest.Mock).mockResolvedValue({ id: "student-1", role: "STUDENT" });
      (prisma.quizSession.findUnique as jest.Mock).mockResolvedValue({
        id: "sess-active-term",
        userId: "student-1",
        subjectSlug: "g7-q1-math",
        scope: "term",
        lessonNumber: null,
        lessonTitle: "Quarterly Exam",
        mode: "exam",
        distributionStrategy: "even",
        questionCount: 2,
        timeLimitMinutes: 60,
        expiresAt: new Date(Date.now() + 60_000),
        questions,
        userAnswers: {},
        score: null,
        total: null,
        completedAt: null,
        activeQuestionIndex: 0,
      });

      const res = await getQuizSessionAction("sess-active-term");
      expect(res.success).toBe(true);
      for (const q of res.session?.questions ?? []) {
        expect(q.answer).toBe("");
        expect(q.explanation).toBe("");
        expect(q.sourceLessonNumber).toBeUndefined();
        expect(q.sourceLessonTitle).toBeUndefined();
      }
    });

    it("auto-finalizes expired unsubmitted term exam sessions past 30s grace window without calling recordQuizAttemptAction", async () => {
      (getCurrentUser as jest.Mock).mockResolvedValue({ id: "student-1", role: "STUDENT" });
      const pastDeadline = new Date(Date.now() - 60_000);
      (prisma.quizSession.findUnique as jest.Mock).mockResolvedValue({
        id: "sess-exp",
        userId: "student-1",
        subjectSlug: "g7-q1-math",
        scope: "term",
        lessonNumber: null,
        lessonTitle: "Quarterly Exam",
        mode: "exam",
        distributionStrategy: "even",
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
      expect(res.session?.questions[0]?.sourceLessonNumber).toBe(1);
      expect(prisma.quizSession.update).toHaveBeenCalled();
      expect(recordQuizAttemptAction).not.toHaveBeenCalled();
    });

    it("returns already-completed score idempotently without re-grading on duplicate submitQuizSessionAction", async () => {
      (getCurrentUser as jest.Mock).mockResolvedValue({ id: "student-1", role: "STUDENT" });
      (prisma.quizSession.findUnique as jest.Mock).mockResolvedValue({
        id: "sess-done",
        userId: "student-1",
        subjectSlug: "g7-q1-math",
        scope: "term",
        lessonNumber: null,
        lessonTitle: "Quarterly Exam",
        mode: "exam",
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

    it("persists score and returns full unstripped questions without calling recordQuizAttemptAction on term exam submitQuizSessionAction", async () => {
      (getCurrentUser as jest.Mock).mockResolvedValue({ id: "student-1", role: "STUDENT" });
      (prisma.quizSession.findUnique as jest.Mock).mockResolvedValue({
        id: "sess-term-submit",
        userId: "student-1",
        subjectSlug: "g7-q1-math",
        scope: "term",
        lessonNumber: null,
        lessonTitle: "Quarterly Exam",
        mode: "exam",
        questionCount: 2,
        timeLimitMinutes: 60,
        expiresAt: new Date(Date.now() + 60_000),
        questions,
        userAnswers: null,
        score: null,
        total: null,
        completedAt: null,
      });
      (prisma.quizSession.update as jest.Mock).mockResolvedValue({});

      const res = await submitQuizSessionAction("sess-term-submit", { 0: "B", 1: "A" });
      expect(res.success).toBe(true);
      expect(res.score).toBe(1);
      expect(res.total).toBe(2);
      expect(res.questions?.[0]?.answer).toBe("B");
      expect(res.questions?.[0]?.explanation).toBe("Exp 1");
      expect(res.questions?.[0]?.sourceLessonNumber).toBe(1);
      expect(res.questions?.[1]?.sourceLessonTitle).toBe("Real Numbers");
      expect(recordQuizAttemptAction).not.toHaveBeenCalled();
    });
  });
});
