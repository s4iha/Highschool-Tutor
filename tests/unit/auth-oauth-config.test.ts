import { getBetterAuthConfigSummary } from "@/features/auth/lib/oauth-helpers";

describe("Better Auth Google OAuth Configuration (FR-004)", () => {
  it("normalizes baseURL without trailing slash and registers trustedOrigins", () => {
    const config = getBetterAuthConfigSummary();
    expect(config.baseURL.endsWith("/")).toBe(false);
    expect(config.trustedOrigins.length).toBeGreaterThanOrEqual(1);
    expect(config.trustedOrigins).toContain(new URL(config.baseURL).origin);
  });

  it("configures Google provider with prompt select_account and user info override", () => {
    const config = getBetterAuthConfigSummary();
    expect(config.googlePrompt).toBe("select_account");
    expect(config.overrideUserInfoOnSignIn).toBe(true);
  });

  it("enables trusted accountLinking for Google and routes OAuth errors to /login", () => {
    const config = getBetterAuthConfigSummary();
    expect(config.accountLinkingEnabled).toBe(true);
    expect(config.trustedProviders).toContain("google");
    expect(config.allowDifferentEmails).toBe(false);
    expect(config.errorURL).toBe("/login");
  });
});
