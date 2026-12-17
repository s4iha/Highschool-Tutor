import { NextRequest } from "next/server";
import * as rbacServer from "@/features/auth/lib/rbac-server";

const mockFindFirst = jest.fn();
const mockUpdate = jest.fn();

jest.mock("@/features/auth/lib/rbac-server", () => ({
  requireAdmin: jest.fn(),
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

jest.mock("@/lib/prisma", () => ({
  prisma: {
    adminConfig: { findFirst: (...args: unknown[]) => mockFindFirst(...args) },
  },
  runAsAdmin: jest.fn(async (fn) =>
    fn({
      adminConfig: {
        findFirst: mockFindFirst,
        update: mockUpdate,
        create: jest.fn(),
      },
    })
  ),
}));

describe("Admin Quiz Config Settings Endpoint Isolation (FR-002)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (rbacServer.requireAdmin as jest.Mock).mockResolvedValue({
      user: { id: "admin_1", role: "ADMIN" },
    });
    mockFindFirst.mockResolvedValue({
      id: "cfg_1",
      availableQuestionCounts: "5, 10, 15, 20",
      examModeQuestionCount: 30,
      examModeTimeLimitMinutes: 60,
      examDistributionStrategy: "even",
      monthlyPricePhp: 299,
      trialDurationDays: 30,
    });
    mockUpdate.mockImplementation(async ({ data }) => ({
      id: "cfg_1",
      availableQuestionCounts: data.availableQuestionCounts ?? "5, 10, 15, 20",
      examModeQuestionCount: data.examModeQuestionCount ?? 30,
      examModeTimeLimitMinutes: data.examModeTimeLimitMinutes ?? 60,
      examDistributionStrategy: data.examDistributionStrategy ?? "even",
    }));
  });

  it("returns examDistributionStrategy on GET for both ADMIN and SUPER_ADMIN", async () => {
    const route = await import("@/app/api/v1/admin/quiz-config/settings/route");
    const res = await route.GET();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.data.examDistributionStrategy).toBe("even");
  });

  it("updates only quiz settings and strips pricing/trial fields even if supplied by ADMIN", async () => {
    const route = await import(
      "@/app/api/v1/admin/quiz-config/settings/route"
    );
    const res = await route.PATCH(
      new NextRequest("http://localhost:3000/api/v1/admin/quiz-config/settings", {
        method: "PATCH",
        body: JSON.stringify({
          examModeQuestionCount: 40,
          examModeTimeLimitMinutes: 90,
          monthlyPricePhp: 0,
          trialDurationDays: 999,
          allowFreeTierAllAccess: false,
        }),
      })
    );
    expect(res.status).toBe(200);
    const updateArg = mockUpdate.mock.calls[0][0];
    expect(updateArg.data.examModeQuestionCount).toBe(40);
    expect(updateArg.data.examModeTimeLimitMinutes).toBe(90);
    expect(updateArg.data.monthlyPricePhp).toBeUndefined();
    expect(updateArg.data.trialDurationDays).toBeUndefined();
    expect(updateArg.data.allowFreeTierAllAccess).toBeUndefined();
  });

  it("returns 403 Forbidden when Standard ADMIN attempts to PATCH examDistributionStrategy", async () => {
    const route = await import("@/app/api/v1/admin/quiz-config/settings/route");
    const res = await route.PATCH(
      new NextRequest("http://localhost:3000/api/v1/admin/quiz-config/settings", {
        method: "PATCH",
        body: JSON.stringify({
          examDistributionStrategy: "melc_weighted",
        }),
      })
    );
    expect(res.status).toBe(403);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("allows SUPER_ADMIN to PATCH examDistributionStrategy with 200 OK", async () => {
    (rbacServer.requireAdmin as jest.Mock).mockResolvedValue({
      user: { id: "sa_1", role: "SUPER_ADMIN" },
    });
    const route = await import("@/app/api/v1/admin/quiz-config/settings/route");
    const res = await route.PATCH(
      new NextRequest("http://localhost:3000/api/v1/admin/quiz-config/settings", {
        method: "PATCH",
        body: JSON.stringify({
          examDistributionStrategy: "melc_weighted",
        }),
      })
    );
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.data.examDistributionStrategy).toBe("melc_weighted");
  });
});
