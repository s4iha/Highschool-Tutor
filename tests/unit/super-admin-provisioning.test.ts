import { prisma } from "@/lib/prisma";
import {
  getConfiguredSuperAdminEmails,
  isConfiguredSuperAdminEmail,
} from "@/features/auth/lib/rbac";
import { handleGoogleAccountCreated } from "@/features/auth/lib/oauth-helpers";

jest.mock("@/lib/prisma", () => ({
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
});
