import * as fs from "fs";
import * as path from "path";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getConfiguredSuperAdminEmails,
  isConfiguredSuperAdminEmail,
} from "@/features/auth/lib/rbac";
import { handleGoogleAccountCreated } from "@/features/auth/lib/oauth-helpers";

const mockDefaultPrisma = {
  user: {
    findUnique: jest.fn(),
    create: jest.fn(),
  },
  authRateLimit: {
    findUnique: jest.fn(),
    upsert: jest.fn(),
    update: jest.fn(),
    deleteMany: jest.fn(),
  },
  verification: {
    deleteMany: jest.fn(),
    create: jest.fn(),
    findFirst: jest.fn(),
  },
};

jest.mock("@/lib/prisma", () => ({
  __esModule: true,
  default: {
    get user() {
      return mockDefaultPrisma.user;
    },
    get authRateLimit() {
      return mockDefaultPrisma.authRateLimit;
    },
    get verification() {
      return mockDefaultPrisma.verification;
    },
  },
  prisma: {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    profile: {
      upsert: jest.fn(),
    },
    userRole: {
      upsert: jest.fn(),
    },
  },
}));

jest.mock("@/features/auth/lib/rate-limit", () => ({
  consumeRateLimit: jest.fn().mockResolvedValue({ allowed: true, retryAfterSeconds: 0 }),
  getClientIp: jest.fn().mockReturnValue("127.0.0.1"),
  RATE_LIMIT_POLICIES: { REGISTER_IP: { limit: 10, windowMs: 60000 } },
}));

jest.mock("@/features/auth/services/auth-email.service", () => ({
  sendVerificationEmail: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("@/lib/jwt", () => ({
  signToken: jest.fn().mockResolvedValue("mock-jwt-token"),
}));

jest.mock("jose", () => ({
  jwtVerify: jest.fn(),
  SignJWT: jest.fn(),
}));

describe("Production SUPER_ADMIN Provisioning for Existing Gmail Accounts", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = {
      ...originalEnv,
      ADMIN_EMAIL: "primary@highschooltutor.ph",
      SUPER_ADMIN_EMAILS: " Owner@Gmail.com , co-admin@gmail.com , invalid-email ",
    };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("parses comma-separated SUPER_ADMIN_EMAILS case-insensitively and ignores invalid tokens", () => {
    const emails = getConfiguredSuperAdminEmails();
    expect(emails).toContain("primary@highschooltutor.ph");
    expect(emails).toContain("owner@gmail.com");
    expect(emails).toContain("co-admin@gmail.com");
    expect(emails).not.toContain("invalid-email");
    expect(isConfiguredSuperAdminEmail("OWNER@GMAIL.COM")).toBe(true);
    expect(isConfiguredSuperAdminEmail("student@gmail.com")).toBe(false);
  });

  it("automatically grants SUPER_ADMIN and completes onboarding on Google OAuth sign-in for allowlisted Gmail", async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: "usr_gmail_1",
      email: "owner@gmail.com",
      name: "Owner Name",
      emailVerified: true,
    });

    await handleGoogleAccountCreated({
      userId: "usr_gmail_1",
      providerId: "google",
    });

    expect(prisma.profile.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "usr_gmail_1" },
        update: { hasOnboarded: true },
      })
    );

    expect(prisma.userRole.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId_role: { userId: "usr_gmail_1", role: "SUPER_ADMIN" },
        },
        create: { userId: "usr_gmail_1", role: "SUPER_ADMIN" },
      })
    );
  });

  it("keeps standard STUDENT role for non-allowlisted Gmail accounts", async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: "usr_student_1",
      email: "learner@gmail.com",
      name: "Learner",
      emailVerified: true,
    });

    await handleGoogleAccountCreated({
      userId: "usr_student_1",
      providerId: "google",
    });

    const roleCalls = (prisma.userRole.upsert as jest.Mock).mock.calls;
    expect(roleCalls).toHaveLength(1);
    expect(roleCalls[0][0].create.role).toBe("STUDENT");
  });

  it("handles quoted, semicolon-, and whitespace-delimited SUPER_ADMIN_EMAILS cleanly", () => {
    process.env.SUPER_ADMIN_EMAILS = ' "Owner@Gmail.com"; co-admin@gmail.com \n third@school.ph ';
    expect(isConfiguredSuperAdminEmail("owner@gmail.com")).toBe(true);
    expect(isConfiguredSuperAdminEmail("co-admin@gmail.com")).toBe(true);
    expect(isConfiguredSuperAdminEmail("third@school.ph")).toBe(true);
    expect(isConfiguredSuperAdminEmail("student@gmail.com")).toBe(false);
  });

  it("grants SUPER_ADMIN once at credentials registration for allowlisted SUPER_ADMIN_EMAILS", async () => {
    mockDefaultPrisma.user.findUnique.mockResolvedValue(null);
    mockDefaultPrisma.user.create.mockResolvedValue({
      id: "usr_reg_sa",
      email: "owner@gmail.com",
      name: "Owner Admin",
      emailVerified: true,
      roles: [{ role: "SUPER_ADMIN" }],
      profile: { hasOnboarded: true },
    });

    const { POST } = await import("@/app/api/auth/register/route");
    const req = new Request("http://localhost:3000/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Owner Admin",
        email: "Owner@Gmail.com",
        password: "StrongPassword1!",
        confirmPassword: "StrongPassword1!",
        acceptTerms: true,
      }),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.user.role).toBe("SUPER_ADMIN");
    expect(json.user.emailVerified).toBe(true);
    expect(mockDefaultPrisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: "owner@gmail.com",
          emailVerified: true,
          roles: { create: { role: "SUPER_ADMIN" } },
          profile: {
            create: expect.objectContaining({
              hasOnboarded: true,
            }),
          },
        }),
      })
    );
  });

  it("uses isAdminRole (supporting SUPER_ADMIN) in dashboard header, access guard, and tour, and routes Google OAuth via /", () => {
    const repoRoot = path.resolve(__dirname, "../..");
    const headerSrc = fs.readFileSync(
      path.join(repoRoot, "features/dashboard/components/DashboardHeader.tsx"),
      "utf-8"
    );
    const dashboardSrc = fs.readFileSync(
      path.join(repoRoot, "features/dashboard/components/StudentDashboardView.tsx"),
      "utf-8"
    );
    const tourSrc = fs.readFileSync(
      path.join(repoRoot, "features/dashboard/hooks/useDashboardTour.ts"),
      "utf-8"
    );
    const authPageSrc = fs.readFileSync(
      path.join(repoRoot, "features/auth/components/AuthPage.tsx"),
      "utf-8"
    );

    expect(headerSrc).toContain("isAdminRole(user?.role)");
    expect(headerSrc).not.toContain('user?.role === "ADMIN"');
    expect(dashboardSrc).toContain("isAdminRole(user?.role)");
    expect(dashboardSrc).not.toContain('user?.role === "ADMIN"');
    expect(tourSrc).toContain("isAdminRole(user.role)");
    expect(tourSrc).not.toContain('user.role === "ADMIN"');
    expect(authPageSrc).toContain('callbackURL: callbackUrlParam || "/"');
  });

  it("allows Better Auth Google OAuth sessions on / to reach HomePage role-based redirect instead of forcing /dashboard", async () => {
    const { proxy } = await import("@/proxy");

    const homeReq = new NextRequest("http://localhost:3000/", {
      headers: { cookie: "better-auth.session_token=tok_123" },
    });
    const homeRes = await proxy(homeReq);
    expect(homeRes.status).toBe(200);

    const loginReq = new NextRequest("http://localhost:3000/login", {
      headers: { cookie: "better-auth.session_token=tok_123" },
    });
    const loginRes = await proxy(loginReq);
    expect(loginRes.status).toBe(307);
    expect(new URL(loginRes.headers.get("location")!).pathname).toBe("/");
  });
});
