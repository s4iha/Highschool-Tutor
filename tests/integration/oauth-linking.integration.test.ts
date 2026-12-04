import {
  handleGoogleAccountCreated,
  mapOAuthErrorCodeToMessage,
} from "@/features/auth/lib/oauth-helpers";
import { prisma } from "@/lib/prisma";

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

describe("Google OAuth Account Linking & Error Recovery Integration (FR-004)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("promotes emailVerified=true and ensures Profile + STUDENT role when linking Google to existing unverified user", async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: "user_123",
      email: "student@gmail.com",
      name: "Juan Dela Cruz",
      emailVerified: false,
    });
    (prisma.user.update as jest.Mock).mockResolvedValue({ id: "user_123", emailVerified: true });
    (prisma.profile.upsert as jest.Mock).mockResolvedValue({ id: "user_123" });
    (prisma.userRole.upsert as jest.Mock).mockResolvedValue({ id: "role_1" });

    await handleGoogleAccountCreated({
      userId: "user_123",
      providerId: "google",
    });

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: "user_123" },
      data: { emailVerified: true },
    });
    expect(prisma.profile.upsert).toHaveBeenCalled();
    expect(prisma.userRole.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId_role: { userId: "user_123", role: "STUDENT" } },
      })
    );
  });

  it("ignores non-google providers for emailVerified promotion", async () => {
    await handleGoogleAccountCreated({
      userId: "user_123",
      providerId: "credential",
    });

    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("maps invalid_code and unable_to_link_account to friendly student notices", () => {
    const invalidMsg = mapOAuthErrorCodeToMessage("invalid_code");
    expect(invalidMsg.toLowerCase()).toContain("google");
    expect(invalidMsg).not.toContain("CODE: invalid_code");

    const linkMsg = mapOAuthErrorCodeToMessage("unable_to_link_account");
    expect(linkMsg.toLowerCase()).toContain("link");
  });
});
