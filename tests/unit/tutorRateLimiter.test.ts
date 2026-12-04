import {
  acquireTutorSlot,
  resetTutorRateLimiterForTests,
} from "@/features/curriculum/utils/tutor-rate-limiter";
import { getCurrentUser } from "@/features/auth/lib/session";
import { checkAndConsumeAiCredit } from "@/features/curriculum/utils/ai-credits";
import { generateTutorReply } from "@/features/curriculum/api/gemini-service";
import { prisma } from "@/lib/prisma";
import { askTutorAction } from "@/features/curriculum/actions/curriculum.actions";

jest.mock("@/lib/prisma", () => ({
  prisma: {
    subscription: { findFirst: jest.fn() },
  },
}));

jest.mock("@/features/auth/lib/session", () => ({
  getCurrentUser: jest.fn(),
}));

jest.mock("@/features/curriculum/utils/ai-credits", () => {
  const actual = jest.requireActual("@/features/curriculum/utils/ai-credits");
  return {
    ...actual,
    checkAndConsumeAiCredit: jest.fn(),
  };
});

jest.mock("@/features/curriculum/api/gemini-service", () => ({
  generateLessonsForSubject: jest.fn(),
  generateQuizForLesson: jest.fn(),
  generateTutorReply: jest.fn(),
  translateText: jest.fn(),
  batchTranslateQuizQuestion: jest.fn(),
}));

describe("StudentTutorRateLimiter (Burst & Concurrency Guard)", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.TUTOR_RATE_LIMIT_PER_MIN;
    resetTutorRateLimiterForTests();
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("enforces at most 1 concurrent active request per student key and restores on release", () => {
    const first = acquireTutorSlot({ key: "student_1", nowMs: 1_000 });
    expect(first.allowed).toBe(true);

    const duplicate = acquireTutorSlot({ key: "student_1", nowMs: 1_100 });
    expect(duplicate.allowed).toBe(false);
    expect(duplicate.reason).toBe("CONCURRENT_IN_FLIGHT");
    expect(duplicate.retryAfterSeconds).toBeGreaterThanOrEqual(1);

    // Other students remain unaffected
    const otherStudent = acquireTutorSlot({ key: "student_2", nowMs: 1_150 });
    expect(otherStudent.allowed).toBe(true);
    otherStudent.release();

    // Idempotent release unlocks student_1
    first.release();
    first.release();

    const next = acquireTutorSlot({ key: "student_1", nowMs: 1_200 });
    expect(next.allowed).toBe(true);
    next.release();
  });

  it("enforces default 10 requests/min sliding window for students and recovers after 60s", () => {
    const base = 100_000;
    for (let i = 0; i < 10; i++) {
      const slot = acquireTutorSlot({ key: "student_burst", nowMs: base + i * 1_000 });
      expect(slot.allowed).toBe(true);
      slot.release();
    }

    const blocked = acquireTutorSlot({ key: "student_burst", nowMs: base + 12_000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe("RATE_LIMIT_EXCEEDED");
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    expect(blocked.retryAfterSeconds).toBeLessThanOrEqual(60);

    // Once the oldest request (at base) ages past 60s, a slot opens up cleanly
    const recovered = acquireTutorSlot({ key: "student_burst", nowMs: base + 60_001 });
    expect(recovered.allowed).toBe(true);
    recovered.release();
  });

  it("allows 30 requests/min for admins and clamps TUTOR_RATE_LIMIT_PER_MIN to [1, 120]", () => {
    const base = 200_000;
    for (let i = 0; i < 30; i++) {
      const slot = acquireTutorSlot({ key: "admin_1", isAdmin: true, nowMs: base + i * 100 });
      expect(slot.allowed).toBe(true);
      slot.release();
    }
    const adminBlocked = acquireTutorSlot({ key: "admin_1", isAdmin: true, nowMs: base + 5_000 });
    expect(adminBlocked.allowed).toBe(false);
    expect(adminBlocked.reason).toBe("RATE_LIMIT_EXCEEDED");

    process.env.TUTOR_RATE_LIMIT_PER_MIN = "0"; // should clamp to min 1
    const clampedMin1 = acquireTutorSlot({ key: "student_clamp_min", nowMs: base });
    expect(clampedMin1.allowed).toBe(true);
    clampedMin1.release();
    const clampedMin2 = acquireTutorSlot({ key: "student_clamp_min", nowMs: base + 500 });
    expect(clampedMin2.allowed).toBe(false);
    expect(clampedMin2.reason).toBe("RATE_LIMIT_EXCEEDED");

    process.env.TUTOR_RATE_LIMIT_PER_MIN = "999"; // should clamp to max 120
    for (let i = 0; i < 120; i++) {
      const s = acquireTutorSlot({ key: "student_clamp_max", nowMs: base + i * 10 });
      expect(s.allowed).toBe(true);
      s.release();
    }
    const overMax = acquireTutorSlot({ key: "student_clamp_max", nowMs: base + 2_000 });
    expect(overMax.allowed).toBe(false);
  });
});

describe("US4: askTutorAction Burst Protection & Zero-Credit Preservation", () => {
  const validTutorPayload = {
    subjectSlug: "g7-q1-math",
    lessonNumber: 1,
    lessonTitle: "Sets and Venn Diagrams",
    question: "Which set is well-defined?",
    options: { A: "Prime numbers < 10", B: "Tall trees", C: "Good books", D: "Nice songs" },
    answer: "A",
    explanation: "Prime numbers less than 10 are clearly defined.",
    language: "English",
    persona: "socratic" as const,
    history: [],
    message: "Why is option A well-defined?",
  };

  beforeEach(() => {
    jest.clearAllMocks();
    resetTutorRateLimiterForTests();
    (prisma.subscription.findFirst as jest.Mock).mockResolvedValue(null);
    (checkAndConsumeAiCredit as jest.Mock).mockResolvedValue({
      allowed: true,
      remaining: 19,
      isUnlimited: false,
    });
  });

  it("blocks concurrent duplicate askTutorAction turn before consuming AI credits", async () => {
    (getCurrentUser as jest.Mock).mockResolvedValue({
      id: "student_concurrent",
      role: "STUDENT",
      createdAt: new Date().toISOString(),
    });

    let resolveFirst!: (val: string) => void;
    (generateTutorReply as jest.Mock).mockImplementationOnce(
      () =>
        new Promise<string>((resolve) => {
          resolveFirst = resolve;
        })
    );

    const p1 = askTutorAction(validTutorPayload);
    // Allow async pre-checks to enter generateTutorReply
    await new Promise((r) => setTimeout(r, 15));

    const second = await askTutorAction(validTutorPayload);
    expect(second.success).toBe(false);
    expect(second.rateLimited).toBe(true);
    expect(second.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    expect(checkAndConsumeAiCredit).toHaveBeenCalledTimes(1);
    expect(generateTutorReply).toHaveBeenCalledTimes(1);

    resolveFirst("Consider whether anyone can agree on its elements.");
    const first = await p1;
    expect(first.success).toBe(true);
  });

  it("enforces 10/min sliding window without deducting credits on 11th request and isolates other students", async () => {
    (getCurrentUser as jest.Mock).mockResolvedValue({
      id: "student_burst_action",
      role: "STUDENT",
      createdAt: new Date().toISOString(),
    });
    (generateTutorReply as jest.Mock).mockResolvedValue("Helpful Socratic hint.");

    for (let i = 0; i < 10; i++) {
      const ok = await askTutorAction(validTutorPayload);
      expect(ok.success).toBe(true);
    }
    expect(checkAndConsumeAiCredit).toHaveBeenCalledTimes(10);

    const blocked = await askTutorAction(validTutorPayload);
    expect(blocked.success).toBe(false);
    expect(blocked.rateLimited).toBe(true);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    expect(checkAndConsumeAiCredit).toHaveBeenCalledTimes(10);

    // Distinct student succeeds cleanly
    (getCurrentUser as jest.Mock).mockResolvedValue({
      id: "student_other_action",
      role: "STUDENT",
      createdAt: new Date().toISOString(),
    });
    const otherOk = await askTutorAction(validTutorPayload);
    expect(otherOk.success).toBe(true);
    expect(checkAndConsumeAiCredit).toHaveBeenCalledTimes(11);
  });

  it("releases in-flight lock inside finally when generateTutorReply rejects", async () => {
    (getCurrentUser as jest.Mock).mockResolvedValue({
      id: "student_error_cleanup",
      role: "STUDENT",
      createdAt: new Date().toISOString(),
    });
    (generateTutorReply as jest.Mock)
      .mockRejectedValueOnce(new Error("Upstream failure"))
      .mockResolvedValueOnce("Recovered hint");

    const failed = await askTutorAction(validTutorPayload);
    expect(failed.success).toBe(false);

    const retry = await askTutorAction(validTutorPayload);
    expect(retry.success).toBe(true);
    expect(retry.reply).toBe("Recovered hint");
  });
});
