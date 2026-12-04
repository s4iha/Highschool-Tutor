import { NextRequest } from "next/server";
import {
  resolveEffectiveRole,
  isAdminRole,
  isSuperAdminRole,
  classifyRoleChange,
} from "@/features/auth/lib/rbac";

const mockGetCurrentUser = jest.fn();
const mockFindUniqueUser = jest.fn();
const mockUserRoleCount = jest.fn();
const mockUserRoleUpsert = jest.fn();
const mockUserRoleDeleteMany = jest.fn();
const mockAuditCreate = jest.fn();

jest.mock("@/features/auth/lib/session", () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

jest.mock("@/lib/prisma", () => ({
  __esModule: true,
  default: {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        user: {
          findUnique: (...args: unknown[]) => mockFindUniqueUser(...args),
        },
        userRole: {
          count: (...args: unknown[]) => mockUserRoleCount(...args),
          upsert: (...args: unknown[]) => mockUserRoleUpsert(...args),
          deleteMany: (...args: unknown[]) => mockUserRoleDeleteMany(...args),
        },
        rbacAuditLog: {
          create: (...args: unknown[]) => mockAuditCreate(...args),
        },
      }),
  },
}));

import { POST as updateRolePost } from "@/app/api/v1/admin/roles/route";

describe("Full RBAC Hierarchy, Guards & Role Management", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.ADMIN_EMAIL = "owner@highschooltutor.ph";
  });

  describe("Role Precedence & Helpers", () => {
    it("resolves effective role by strict precedence SUPER_ADMIN > ADMIN > STUDENT", () => {
      expect(resolveEffectiveRole([{ role: "STUDENT" }, { role: "ADMIN" }])).toBe("ADMIN");
      expect(
        resolveEffectiveRole([{ role: "STUDENT" }, { role: "ADMIN" }, { role: "SUPER_ADMIN" }])
      ).toBe("SUPER_ADMIN");
      expect(resolveEffectiveRole([])).toBe("STUDENT");
    });

    it("correctly identifies admin and super admin roles", () => {
      expect(isAdminRole("SUPER_ADMIN")).toBe(true);
      expect(isAdminRole("ADMIN")).toBe(true);
      expect(isAdminRole("STUDENT")).toBe(false);
      expect(isSuperAdminRole("SUPER_ADMIN")).toBe(true);
      expect(isSuperAdminRole("ADMIN")).toBe(false);
    });

    it("classifies role transitions accurately", () => {
      expect(classifyRoleChange("STUDENT", "ADMIN")).toBe("PROMOTE_TO_ADMIN");
      expect(classifyRoleChange("ADMIN", "SUPER_ADMIN")).toBe("PROMOTE_TO_SUPER_ADMIN");
      expect(classifyRoleChange("SUPER_ADMIN", "ADMIN")).toBe("DEMOTE_TO_ADMIN");
      expect(classifyRoleChange("ADMIN", "STUDENT")).toBe("REVOKE_ADMIN");
      expect(classifyRoleChange("ADMIN", "ADMIN")).toBeNull();
    });
  });

  describe("POST /api/v1/admin/roles Guardrails", () => {
    const makeReq = (body: Record<string, unknown>) =>
      new NextRequest("http://localhost:3000/api/v1/admin/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.1" },
        body: JSON.stringify(body),
      });

    it("blocks regular ADMIN users with 403 Forbidden", async () => {
      mockGetCurrentUser.mockResolvedValue({
        id: "admin_1",
        email: "staff@highschooltutor.ph",
        role: "ADMIN",
      });

      const res = await updateRolePost(
        makeReq({ targetUserId: "student_1", targetRole: "ADMIN" })
      );
      expect(res.status).toBe(403);
    });

    it("blocks self-demotion by SUPER_ADMIN with 400", async () => {
      mockGetCurrentUser.mockResolvedValue({
        id: "sa_1",
        email: "sa2@highschooltutor.ph",
        role: "SUPER_ADMIN",
      });

      const res = await updateRolePost(
        makeReq({ targetUserId: "sa_1", targetRole: "ADMIN" })
      );
      expect(res.status).toBe(400);
    });

    it("blocks demotion of primary ADMIN_EMAIL with 403", async () => {
      mockGetCurrentUser.mockResolvedValue({
        id: "sa_2",
        email: "sa2@highschooltutor.ph",
        role: "SUPER_ADMIN",
      });
      mockFindUniqueUser.mockResolvedValue({
        id: "sa_owner",
        email: "owner@highschooltutor.ph",
        roles: [{ role: "SUPER_ADMIN" }],
      });

      const res = await updateRolePost(
        makeReq({ targetUserId: "sa_owner", targetRole: "ADMIN" })
      );
      expect(res.status).toBe(403);
    });

    it("blocks demotion of last remaining SUPER_ADMIN with 409", async () => {
      mockGetCurrentUser.mockResolvedValue({
        id: "sa_actor",
        email: "actor@highschooltutor.ph",
        role: "SUPER_ADMIN",
      });
      mockFindUniqueUser.mockResolvedValue({
        id: "sa_other",
        email: "other@highschooltutor.ph",
        roles: [{ role: "SUPER_ADMIN" }],
      });
      mockUserRoleCount.mockResolvedValue(1);

      const res = await updateRolePost(
        makeReq({ targetUserId: "sa_other", targetRole: "ADMIN" })
      );
      expect(res.status).toBe(409);
    });

    it("promotes a student to ADMIN and records an immutable RbacAuditLog", async () => {
      mockGetCurrentUser.mockResolvedValue({
        id: "sa_1",
        email: "owner@highschooltutor.ph",
        role: "SUPER_ADMIN",
      });
      mockFindUniqueUser.mockResolvedValue({
        id: "stu_1",
        email: "student@school.ph",
        roles: [{ role: "STUDENT" }],
      });

      const res = await updateRolePost(
        makeReq({
          targetUserId: "stu_1",
          targetRole: "ADMIN",
          reason: "Coordinator access",
        })
      );
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.data.newRole).toBe("ADMIN");
      expect(mockUserRoleUpsert).toHaveBeenCalled();
      expect(mockAuditCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          actorId: "sa_1",
          targetUserId: "stu_1",
          action: "PROMOTE_TO_ADMIN",
          previousRole: "STUDENT",
          newRole: "ADMIN",
          reason: "Coordinator access",
          ipAddress: "10.0.0.1",
        }),
      });
    });
  });
});
