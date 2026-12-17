import { ensureSubjectEnrolledAction } from "@/features/curriculum/actions/curriculum.actions";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/features/auth/lib/session";

jest.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
    },
    trialSubject: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
    },
    subscription: {
      findFirst: jest.fn(),
    },
    adminConfig: {
      findFirst: jest.fn(),
    },
  },
}));

jest.mock("@/features/auth/lib/session", () => ({
  getCurrentUser: jest.fn(),
}));

describe("Auto-Enrollment & Subject Tier Limit Actions", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should return enrolled false if user is an unauthenticated guest", async () => {
    (getCurrentUser as jest.Mock).mockResolvedValue(null);

    const res = await ensureSubjectEnrolledAction("g7-t1-math");
    expect(res.success).toBe(true);
    expect(res.enrolled).toBe(false);
  });

  it("should return enrolled true without creating a new record if already enrolled", async () => {
    (getCurrentUser as jest.Mock).mockResolvedValue({ id: "user-123" });
    (prisma.trialSubject.findUnique as jest.Mock).mockResolvedValue({
      id: "trial-1",
      userId: "user-123",
      subjectSlug: "g7-t1-math",
    });

    const res = await ensureSubjectEnrolledAction("g7-t1-math");
    expect(res.success).toBe(true);
    expect(res.enrolled).toBe(true);
    expect(prisma.trialSubject.create).not.toHaveBeenCalled();
  });

  it("should auto-enroll subject if free user has slots remaining", async () => {
    (getCurrentUser as jest.Mock).mockResolvedValue({ id: "user-123" });
    (prisma.trialSubject.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.subscription.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.trialSubject.findMany as jest.Mock).mockResolvedValue([
      { subjectSlug: "g7-t1-eng" },
    ]);
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      createdAt: new Date(),
    });
    (prisma.adminConfig.findFirst as jest.Mock).mockResolvedValue({ maxTrialSubjects: 3 });
    (prisma.trialSubject.create as jest.Mock).mockResolvedValue({
      id: "trial-2",
      userId: "user-123",
      subjectSlug: "g7-t1-math",
    });

    const res = await ensureSubjectEnrolledAction("g7-t1-math");
    expect(res.success).toBe(true);
    expect(res.enrolled).toBe(true);
    expect(prisma.trialSubject.create).toHaveBeenCalledWith({
      data: {
        userId: "user-123",
        subjectSlug: "g7-t1-math",
        subjectLabel: "Mathematics",
      },
    });
  });

  it("should block enrollment when a free user has reached the 3 trial subjects limit and trial expired", async () => {
    (getCurrentUser as jest.Mock).mockResolvedValue({ id: "user-123" });
    (prisma.trialSubject.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.subscription.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      createdAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000), // expired trial
    });
    (prisma.trialSubject.findMany as jest.Mock).mockResolvedValue([
      { subjectSlug: "g7-t1-eng" },
      { subjectSlug: "g7-t1-sci" },
      { subjectSlug: "g7-t1-math" },
    ]);
    (prisma.adminConfig.findFirst as jest.Mock).mockResolvedValue({ maxTrialSubjects: 3 });

    const res = await ensureSubjectEnrolledAction("g7-t1-fil");
    expect(res.success).toBe(false);
    expect(res.enrolled).toBe(false);
    expect(res.error).toContain("Free tier limit reached");
    expect(prisma.trialSubject.create).not.toHaveBeenCalled();
  });

  it("should allow enrollment beyond 3 subjects if user is an active subscriber", async () => {
    (getCurrentUser as jest.Mock).mockResolvedValue({ id: "user-premium" });
    (prisma.trialSubject.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.subscription.findFirst as jest.Mock).mockResolvedValue({
      id: "sub-1",
      userId: "user-premium",
      status: "ACTIVE",
    });
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      createdAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000),
    });
    (prisma.trialSubject.findMany as jest.Mock).mockResolvedValue([
      { subjectSlug: "g7-t1-eng" },
      { subjectSlug: "g7-t1-sci" },
      { subjectSlug: "g7-t1-math" },
      { subjectSlug: "g7-t1-fil" },
    ]);
    (prisma.adminConfig.findFirst as jest.Mock).mockResolvedValue({ maxTrialSubjects: 3 });
    (prisma.trialSubject.create as jest.Mock).mockResolvedValue({
      id: "trial-5",
      userId: "user-premium",
      subjectSlug: "g8-t1-math",
    });

    const res = await ensureSubjectEnrolledAction("g8-t1-math");
    expect(res.success).toBe(true);
    expect(res.enrolled).toBe(true);
    expect(prisma.trialSubject.create).toHaveBeenCalled();
  });

  describe("Limited Free Tier Mode (allowFreeTierAllAccess: false)", () => {
    it("allows >30-day unsubscribed accounts (and EXPIRED overrides) to enroll up to maxTrialSubjects", async () => {
      (getCurrentUser as jest.Mock).mockResolvedValue({
        id: "user-old-free",
        role: "STUDENT",
        subscription: { status: "EXPIRED" },
      });
      (prisma.trialSubject.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.subscription.findFirst as jest.Mock).mockResolvedValue({
        id: "sub-exp",
        status: "EXPIRED",
        expiresAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
      });
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        createdAt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000),
      });
      (prisma.trialSubject.findMany as jest.Mock).mockResolvedValue([
        { subjectSlug: "g7-t1-eng" },
      ]);
      (prisma.adminConfig.findFirst as jest.Mock).mockResolvedValue({
        allowFreeTierAllAccess: false,
        maxTrialSubjects: 3,
        trialDurationDays: 30,
      });
      (prisma.trialSubject.create as jest.Mock).mockResolvedValue({
        id: "trial-free-2",
        userId: "user-old-free",
        subjectSlug: "g7-t1-math",
      });

      const res = await ensureSubjectEnrolledAction("g7-t1-math");
      expect(res.success).toBe(true);
      expect(res.enrolled).toBe(true);
      expect(prisma.trialSubject.create).toHaveBeenCalled();
    });

    it("rejects new un-enrolled subject beyond maxTrialSubjects with mode-accurate limited free message", async () => {
      (getCurrentUser as jest.Mock).mockResolvedValue({
        id: "user-capped-free",
        role: "STUDENT",
      });
      (prisma.trialSubject.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.subscription.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        createdAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000),
      });
      (prisma.trialSubject.findMany as jest.Mock).mockResolvedValue([
        { subjectSlug: "g7-t1-eng" },
        { subjectSlug: "g7-t1-sci" },
        { subjectSlug: "g7-t1-math" },
      ]);
      (prisma.adminConfig.findFirst as jest.Mock).mockResolvedValue({
        allowFreeTierAllAccess: false,
        maxTrialSubjects: 3,
        trialDurationDays: 30,
      });

      const res = await ensureSubjectEnrolledAction("g7-t1-fil");
      expect(res.success).toBe(false);
      expect(res.enrolled).toBe(false);
      expect(res.error).toContain("maximum free subjects (3)");
      expect(prisma.trialSubject.create).not.toHaveBeenCalled();
    });
  });
});
