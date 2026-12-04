import { getLandingStatsAction } from "@/features/landing/actions/get-landing-stats.action";

const mockUserCount = jest.fn();
const mockQuizAttemptCount = jest.fn();
const mockAdminConfigFindFirst = jest.fn();

jest.mock("@/lib/prisma", () => ({
  prisma: {
    user: { count: (...args: unknown[]) => mockUserCount(...args) },
    quizAttempt: { count: (...args: unknown[]) => mockQuizAttemptCount(...args) },
    adminConfig: { findFirst: (...args: unknown[]) => mockAdminConfigFindFirst(...args) },
    subjectLessonOverride: { findUnique: jest.fn(), findMany: jest.fn() },
  },
}));

describe("Public Config & Dynamic Landing Stats Sync Integration (FR-005, FR-011)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUserCount.mockResolvedValue(12);
    mockQuizAttemptCount.mockResolvedValue(45);
  });

  it("syncs live trialDurationDays, monthlyPricePhp, and targetLessonsPerSubject into landing stats and /api/v1/config", async () => {
    mockAdminConfigFindFirst.mockResolvedValue({
      monthlyPricePhp: 349,
      annualPricePhp: 2999,
      maxTrialSubjects: 3,
      maxFreeLessons: 3,
      targetLessonsPerSubject: 10,
      trialDurationDays: 14,
      availableQuestionCounts: "5, 10, 15, 20",
      examModeQuestionCount: 30,
      examModeTimeLimitMinutes: 60,
      gcashReceiverNumber: "0917-888-4321",
      gcashAccountName: "HIGHSCHOOL TUTOR PH",
      mayaReceiverNumber: "0918-999-8765",
      mayaAccountName: "HIGHSCHOOL TUTOR PH",
      enableAiTutorTrial: true,
      promoDiscountPercent: 20,
    });

    const statsRes = await getLandingStatsAction();
    expect(statsRes.success).toBe(true);
    expect(statsRes.data.totalSubjects).toBe("107");
    expect(statsRes.data.practiceDrills).toBe("100%");
    expect(statsRes.data.lessonModules).toBe("10");
    expect(statsRes.data.curriculumStandard).toBe("14 Days");
    expect(statsRes.data.trialTerms).toBe("14-Day Free Pass");
    expect(statsRes.data.standardSubtext).toContain("₱349/mo");

    const configRoute = await import("@/app/api/v1/config/route");
    expect(configRoute.dynamic).toBe("force-dynamic");
    const apiRes = await configRoute.GET();
    const json = await apiRes.json();
    expect(json.data.trialDurationDays).toBe(14);
    expect(json.data.monthlyPricePhp).toBe(349);
    expect(json.data.targetLessonsPerSubject).toBe(10);
  });
});
