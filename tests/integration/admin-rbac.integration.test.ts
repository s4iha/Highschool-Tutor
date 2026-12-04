import { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import * as rbacServer from "@/features/auth/lib/rbac-server";

jest.mock("@/features/auth/lib/rbac-server", () => ({
  requireAdmin: jest.fn(),
  requireSuperAdmin: jest.fn(),
  requireAdminPage: jest.fn(),
  requireSuperAdminPage: jest.fn(),
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

jest.mock("@/lib/prisma", () => ({
  prisma: {
    adminConfig: { findFirst: jest.fn(), update: jest.fn(), create: jest.fn() },
    subjectLessonOverride: { findMany: jest.fn(), findUnique: jest.fn(), upsert: jest.fn(), deleteMany: jest.fn() },
    cachedLesson: { findMany: jest.fn(), update: jest.fn() },
    user: { findMany: jest.fn(), count: jest.fn() },
  },
  runAsAdmin: jest.fn(async (fn) => fn({
    adminConfig: { findFirst: jest.fn(), update: jest.fn(), create: jest.fn() },
    subjectLessonOverride: { upsert: jest.fn(), deleteMany: jest.fn() },
    cachedLesson: { findMany: jest.fn().mockResolvedValue([]), update: jest.fn() },
  })),
}));

const forbiddenAdmin = () =>
  NextResponse.json(
    { success: false, error: "Forbidden. Super Admin privileges required." },
    { status: 403 }
  );

describe("Strict Admin RBAC Enforcement (FR-002, FR-003)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("blocks regular ADMIN (403) from /api/v1/admin/students GET & PATCH and /enroll POST", async () => {
    (rbacServer.requireSuperAdmin as jest.Mock).mockResolvedValue({
      response: forbiddenAdmin(),
    });

    const studentsRoute = await import("@/app/api/v1/admin/students/route");
    const enrollRoute = await import("@/app/api/v1/admin/students/enroll/route");

    const getRes = await studentsRoute.GET(
      new NextRequest("http://localhost:3000/api/v1/admin/students")
    );
    expect(getRes.status).toBe(403);

    const patchRes = await studentsRoute.PATCH(
      new NextRequest("http://localhost:3000/api/v1/admin/students", {
        method: "PATCH",
        body: JSON.stringify({ userId: "u1", status: "ACTIVE" }),
      })
    );
    expect(patchRes.status).toBe(403);

    const enrollRes = await enrollRoute.POST(
      new NextRequest("http://localhost:3000/api/v1/admin/students/enroll", {
        method: "POST",
        body: JSON.stringify({ email: "s@school.edu.ph", plan: "MONTHLY" }),
      })
    );
    expect(enrollRes.status).toBe(403);
  });

  it("blocks regular ADMIN (403) from GET /api/v1/admin/settings", async () => {
    (rbacServer.requireSuperAdmin as jest.Mock).mockResolvedValue({
      response: forbiddenAdmin(),
    });

    const settingsRoute = await import("@/app/api/v1/admin/settings/route");
    const res = await settingsRoute.GET();
    expect(res.status).toBe(403);
  });

  it("allows ADMIN (200) to access /api/v1/admin/quiz-config/settings and /api/v1/admin/lesson-config", async () => {
    (rbacServer.requireAdmin as jest.Mock).mockResolvedValue({
      user: { id: "admin_1", role: "ADMIN", email: "admin@school.ph" },
    });

    const quizSettingsRoute = await import(
      "@/app/api/v1/admin/quiz-config/settings/route"
    );
    const lessonConfigRoute = await import(
      "@/app/api/v1/admin/lesson-config/route"
    );

    const qRes = await quizSettingsRoute.GET();
    expect(qRes.status).toBe(200);

    const lRes = await lessonConfigRoute.GET(
      new NextRequest("http://localhost:3000/api/v1/admin/lesson-config")
    );
    expect(lRes.status).toBe(200);
  });
});
