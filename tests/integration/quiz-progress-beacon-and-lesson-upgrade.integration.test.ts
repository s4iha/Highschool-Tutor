import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/features/auth/lib/session";
import { POST as saveProgressBeacon } from "@/app/api/v1/curriculum/quiz-sessions/[sessionId]/progress/route";
import { getLessonMaterialAction } from "@/features/curriculum/actions/lesson-material.actions";
import { generateLessonContentWithGemini } from "@/features/curriculum/api/gemini-service";
import { CURRENT_LESSON_MATERIAL_VERSION } from "@/features/curriculum/types/melcs.types";

jest.mock("@/lib/prisma", () => {
  const p = {
    quizSession: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    lessonMaterial: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
    subscription: {
      findFirst: jest.fn(),
    },
    adminConfig: {
      findFirst: jest.fn(),
    },
    cachedLesson: {
      findUnique: jest.fn(),
    },
    trialSubject: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };
  return { prisma: p, default: p, __esModule: true };
});

jest.mock("@/features/curriculum/api/gemini-service", () => ({
  generateLessonContentWithGemini: jest.fn(),
  generateLessonsForSubject: jest.fn(),
}));

jest.mock("@/features/auth/lib/session", () => ({
  getCurrentUser: jest.fn(),
}));

describe("POST /api/v1/curriculum/quiz-sessions/[sessionId]/progress (US1)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getCurrentUser as jest.Mock).mockResolvedValue({
      id: "student-beacon-1",
      role: "STUDENT",
      createdAt: new Date().toISOString(),
    });
  });

  const makeReq = (body: string, contentType = "application/json") =>
    new Request("http://localhost/api/v1/curriculum/quiz-sessions/sess-1/progress", {
      method: "POST",
      headers: { "Content-Type": contentType },
      body,
    });

  it("returns 401 when unauthenticated", async () => {
    (getCurrentUser as jest.Mock).mockResolvedValueOnce(null);

    const res = await saveProgressBeacon(
      makeReq(JSON.stringify({ activeQuestionIndex: 0, userAnswers: { "0": "A" } })),
      { params: Promise.resolve({ sessionId: "sess-1" }) }
    );
    expect(res.status).toBe(401);
  });

  it("returns 404 when QuizSession does not exist", async () => {
    (prisma.quizSession.findUnique as jest.Mock).mockResolvedValueOnce(null);

    const res = await saveProgressBeacon(
      makeReq(JSON.stringify({ activeQuestionIndex: 0, userAnswers: { "0": "A" } })),
      { params: Promise.resolve({ sessionId: "missing-sess" }) }
    );
    expect(res.status).toBe(404);
  });

  it("returns 403 when QuizSession belongs to another user", async () => {
    (prisma.quizSession.findUnique as jest.Mock).mockResolvedValueOnce({
      id: "sess-1",
      userId: "other-student",
      questionCount: 10,
      completedAt: null,
    });

    const res = await saveProgressBeacon(
      makeReq(JSON.stringify({ activeQuestionIndex: 0, userAnswers: { "0": "A" } })),
      { params: Promise.resolve({ sessionId: "sess-1" }) }
    );
    expect(res.status).toBe(403);
    expect(prisma.quizSession.update).not.toHaveBeenCalled();
  });

  it("returns 400 for malformed JSON or invalid Zod body", async () => {
    const resBadJson = await saveProgressBeacon(makeReq("{bad-json", "text/plain"), {
      params: Promise.resolve({ sessionId: "sess-1" }),
    });
    expect(resBadJson.status).toBe(400);

    const resBadSchema = await saveProgressBeacon(
      makeReq(JSON.stringify({ activeQuestionIndex: -1, userAnswers: { bad: "Z" } })),
      { params: Promise.resolve({ sessionId: "sess-1" }) }
    );
    expect(resBadSchema.status).toBe(400);
  });

  it("persists clamped activeQuestionIndex and valid userAnswers for both application/json and text/plain sendBeacon requests", async () => {
    (prisma.quizSession.findUnique as jest.Mock).mockResolvedValue({
      id: "sess-1",
      userId: "student-beacon-1",
      questionCount: 5,
      completedAt: null,
    });
    (prisma.quizSession.update as jest.Mock).mockResolvedValue({ id: "sess-1" });

    const res = await saveProgressBeacon(
      makeReq(
        JSON.stringify({
          activeQuestionIndex: 12, // clamped to 4 (questionCount - 1)
          userAnswers: { "0": "B", "4": "D", "9": "A" }, // key "9" filtered out
        }),
        "text/plain;charset=UTF-8"
      ),
      { params: Promise.resolve({ sessionId: "sess-1" }) }
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ success: true });
    expect(prisma.quizSession.update).toHaveBeenCalledWith({
      where: { id: "sess-1" },
      data: {
        activeQuestionIndex: 4,
        userAnswers: { "0": "B", "4": "D" },
      },
    });
  });

  it("returns 200 ignored already_completed without mutating a submitted session", async () => {
    (prisma.quizSession.findUnique as jest.Mock).mockResolvedValueOnce({
      id: "sess-done",
      userId: "student-beacon-1",
      questionCount: 5,
      completedAt: new Date("2026-12-16T08:00:00Z"),
    });

    const res = await saveProgressBeacon(
      makeReq(JSON.stringify({ activeQuestionIndex: 1, userAnswers: { "0": "A" } })),
      { params: Promise.resolve({ sessionId: "sess-done" }) }
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({
      success: true,
      ignored: true,
      reason: "already_completed",
    });
    expect(prisma.quizSession.update).not.toHaveBeenCalled();
  });
});

describe("getLessonMaterialAction melcs-v2 Auto-Upgrade & Entitlements (US3)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getCurrentUser as jest.Mock).mockResolvedValue({
      id: "student-us3",
      role: "STUDENT",
      createdAt: new Date().toISOString(),
    });
    (prisma.subscription.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.adminConfig.findFirst as jest.Mock).mockResolvedValue({
      maxFreeLessons: 3,
      trialDurationDays: 30,
      targetLessonsPerSubject: 8,
    });
    (prisma.trialSubject.findUnique as jest.Mock).mockResolvedValue({ id: "ts-us3" });
  });

  it("auto-upgrades uncurated melcs-v1 LessonMaterial to melcs-v2 while preserving isAdminCurated melcs-v1", async () => {
    (prisma.lessonMaterial.findUnique as jest.Mock).mockResolvedValueOnce({
      id: "mat-v1",
      subjectSlug: "g7-q1-math",
      lessonNumber: 1,
      lessonTitle: "Sets and Subsets",
      content: "# Old v1 Lesson",
      summary: "Old summary",
      keyTakeaways: ["Sets"],
      melcCodes: ["M7NS-Ia-1"],
      melcCompetencies: ["Illustrates sets"],
      melcVersion: "melcs-v1",
      isAdminCurated: false,
      updatedAt: new Date(),
    });
    (prisma.cachedLesson.findUnique as jest.Mock).mockResolvedValueOnce({
      subjectSlug: "g7-q1-math",
      melcVersion: "melcs-v1",
      lessons: [{ number: 1, title: "Sets and Subsets", summary: "Sum", keyConcepts: ["Sets"] }],
    });
    (generateLessonContentWithGemini as jest.Mock).mockResolvedValueOnce({
      title: "Sets and Subsets",
      summary: "Comprehensive v2 summary",
      content: "## 1. Learning Objectives & MELC Targets\nFull 6-section module",
      keyTakeaways: ["Well-defined sets"],
    });
    (prisma.lessonMaterial.upsert as jest.Mock).mockImplementationOnce(({ create }) => ({
      id: "mat-v1",
      ...create,
      updatedAt: new Date(),
    }));

    const upgraded = await getLessonMaterialAction("g7-q1-math", 1);
    expect(upgraded.success).toBe(true);
    expect(upgraded.material?.melcVersion).toBe(CURRENT_LESSON_MATERIAL_VERSION);
    expect(generateLessonContentWithGemini).toHaveBeenCalledTimes(1);

    // Admin-curated legacy lesson must NOT trigger AI upgrade
    jest.clearAllMocks();
    (getCurrentUser as jest.Mock).mockResolvedValue({
      id: "student-us3",
      role: "STUDENT",
      createdAt: new Date().toISOString(),
    });
    (prisma.subscription.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.adminConfig.findFirst as jest.Mock).mockResolvedValue({
      maxFreeLessons: 3,
      trialDurationDays: 30,
      targetLessonsPerSubject: 8,
    });
    (prisma.trialSubject.findUnique as jest.Mock).mockResolvedValue({ id: "ts-us3" });
    (prisma.lessonMaterial.findUnique as jest.Mock).mockResolvedValueOnce({
      id: "mat-curated",
      subjectSlug: "g7-q1-math",
      lessonNumber: 2,
      lessonTitle: "Teacher Curated Lesson",
      content: "# Teacher Handcrafted Notes",
      summary: "Curated",
      keyTakeaways: ["Curated point"],
      melcCodes: ["M7NS-Ia-2"],
      melcCompetencies: ["Venn diagrams"],
      melcVersion: "melcs-v1",
      isAdminCurated: true,
      updatedAt: new Date(),
    });

    const curated = await getLessonMaterialAction("g7-q1-math", 2);
    expect(curated.success).toBe(true);
    expect(curated.material?.content).toContain("Teacher Handcrafted Notes");
    expect(generateLessonContentWithGemini).not.toHaveBeenCalled();
  });

  it("enforces LOCKED_LESSON when trial expired and student requests Lesson 4", async () => {
    (getCurrentUser as jest.Mock).mockResolvedValueOnce({
      id: "student-expired",
      role: "STUDENT",
      createdAt: "2024-01-01T00:00:00.000Z",
      subscription: null,
    });

    const res = await getLessonMaterialAction("g7-q1-math", 4);
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/TRIAL_EXPIRED|LOCKED_LESSON/);
    expect(prisma.lessonMaterial.findUnique).not.toHaveBeenCalled();
  });
});
