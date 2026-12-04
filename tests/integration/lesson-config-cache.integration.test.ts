import { NextRequest } from "next/server";
import * as rbacServer from "@/features/auth/lib/rbac-server";

const mockCachedLessonsFindMany = jest.fn();
const mockCachedLessonUpdate = jest.fn();
const mockAdminConfigFindFirst = jest.fn();
const mockAdminConfigUpdate = jest.fn();
const mockOverrideUpsert = jest.fn();
const mockOverrideDeleteMany = jest.fn();
const mockOverrideFindMany = jest.fn();

jest.mock("@/features/auth/lib/rbac-server", () => ({
  requireAdmin: jest.fn(),
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

jest.mock("@/lib/prisma", () => ({
  prisma: {
    adminConfig: { findFirst: (...args: unknown[]) => mockAdminConfigFindFirst(...args) },
    subjectLessonOverride: {
      findMany: (...args: unknown[]) => mockOverrideFindMany(...args),
      findUnique: jest.fn().mockResolvedValue(null),
    },
  },
  runAsAdmin: jest.fn(async (fn) =>
    fn({
      adminConfig: {
        findFirst: mockAdminConfigFindFirst,
        update: mockAdminConfigUpdate,
        create: jest.fn(),
      },
      subjectLessonOverride: {
        upsert: mockOverrideUpsert,
        deleteMany: mockOverrideDeleteMany,
        findMany: mockOverrideFindMany,
      },
      cachedLesson: {
        findMany: mockCachedLessonsFindMany,
        update: mockCachedLessonUpdate,
      },
    })
  ),
}));

describe("Lesson Config & Selective Cache Invalidation Integration (FR-018)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (rbacServer.requireAdmin as jest.Mock).mockResolvedValue({
      user: { id: "admin_1", role: "ADMIN", email: "admin@school.ph" },
    });
    mockAdminConfigFindFirst.mockResolvedValue({
      id: "default_config",
      targetLessonsPerSubject: 8,
    });
    mockOverrideFindMany.mockResolvedValue([]);
  });

  it("rejects out-of-range targetLessons (> 30 or < 1) with 400", async () => {
    const route = await import("@/app/api/v1/admin/lesson-config/route");
    const res = await route.PATCH(
      new NextRequest("http://localhost:3000/api/v1/admin/lesson-config", {
        method: "PATCH",
        body: JSON.stringify({
          subjectSlug: "g7-q1-math",
          subjectTargetLessons: 35,
        }),
      })
    );
    expect(res.status).toBe(400);
  });

  it("marks mismatched non-curated CachedLesson stale (melcVersion=null) while preserving isAdminCurated=true", async () => {
    mockOverrideUpsert.mockResolvedValue({
      subjectSlug: "g7-q1-math",
      targetLessons: 10,
    });
    mockCachedLessonsFindMany.mockResolvedValue([
      {
        id: "cl_ai",
        subjectSlug: "g7-q1-math",
        lessons: Array.from({ length: 8 }, (_, i) => ({ number: i + 1 })),
        isAdminCurated: false,
      },
      {
        id: "cl_curated",
        subjectSlug: "g7-q1-eng",
        lessons: Array.from({ length: 8 }, (_, i) => ({ number: i + 1 })),
        isAdminCurated: true,
      },
    ]);

    const route = await import("@/app/api/v1/admin/lesson-config/route");
    const res = await route.PATCH(
      new NextRequest("http://localhost:3000/api/v1/admin/lesson-config", {
        method: "PATCH",
        body: JSON.stringify({
          subjectSlug: "g7-t1-math", // legacy alias normalizes to g7-q1-math
          subjectTargetLessons: 10,
        }),
      })
    );
    expect(res.status).toBe(200);
    expect(mockOverrideUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { subjectSlug: "g7-q1-math" },
        update: expect.objectContaining({ targetLessons: 10 }),
      })
    );
    expect(mockCachedLessonUpdate).toHaveBeenCalledTimes(1);
    expect(mockCachedLessonUpdate).toHaveBeenCalledWith({
      where: { id: "cl_ai" },
      data: { melcVersion: null },
    });
  });
});
