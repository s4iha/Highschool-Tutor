import { prisma } from "@/lib/prisma";
import { isConfiguredSuperAdminEmail } from "./rbac";
export { mapOAuthErrorCodeToMessage } from "./oauth-errors";

export function resolveOAuthBaseURL(): string {
  const raw =
    process.env.BETTER_AUTH_URL ||
    process.env.NEXTAUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000";
  return raw.trim().replace(/\/+$/, "");
}

export function buildTrustedOrigins(baseURL = resolveOAuthBaseURL()): string[] {
  const origins = new Set<string>();

  const addOriginVariants = (candidate?: string | null) => {
    if (!candidate) return;
    try {
      const parsed = new URL(candidate.trim());
      origins.add(parsed.origin);
      // Include www/apex sibling for production host resilience
      if (parsed.hostname.startsWith("www.")) {
        origins.add(`${parsed.protocol}//${parsed.hostname.slice(4)}${parsed.port ? `:${parsed.port}` : ""}`);
      } else if (
        parsed.hostname !== "localhost" &&
        parsed.hostname !== "127.0.0.1" &&
        parsed.hostname.includes(".")
      ) {
        origins.add(`${parsed.protocol}//www.${parsed.hostname}${parsed.port ? `:${parsed.port}` : ""}`);
      }
    } catch {
      // Ignore malformed env origin
    }
  };

  addOriginVariants(baseURL);
  addOriginVariants(process.env.NEXTAUTH_URL);
  addOriginVariants(process.env.BETTER_AUTH_URL);
  addOriginVariants(process.env.NEXT_PUBLIC_APP_URL);

  if (process.env.NODE_ENV !== "production") {
    origins.add("http://localhost:3000");
    origins.add("http://127.0.0.1:3000");
  }

  return Array.from(origins);
}

export function getBetterAuthConfigSummary() {
  const baseURL = resolveOAuthBaseURL();
  const trustedOrigins = buildTrustedOrigins(baseURL);
  return {
    baseURL,
    trustedOrigins,
    googlePrompt: "select_account" as const,
    overrideUserInfoOnSignIn: true,
    accountLinkingEnabled: true,
    trustedProviders: ["google"] as const,
    allowDifferentEmails: false,
    requireLocalEmailVerified: false,
    errorURL: "/login" as const,
  };
}

/**
 * Ensures any user linked or signing in via Google OAuth has `emailVerified: true`,
 * a Profile record, and a default STUDENT role.
 */
export async function handleGoogleAccountCreated(account: {
  userId: string;
  providerId: string;
}): Promise<void> {
  if (account.providerId !== "google") {
    return;
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: account.userId },
      select: { id: true, email: true, name: true, emailVerified: true },
    });

    if (!user) return;

    if (!user.emailVerified) {
      await prisma.user.update({
        where: { id: user.id },
        data: { emailVerified: true },
      });
    }

    const isSuperAdmin = isConfiguredSuperAdminEmail(user.email);

    await prisma.profile.upsert({
      where: { id: user.id },
      update: isSuperAdmin ? { hasOnboarded: true } : {},
      create: {
        id: user.id,
        email: user.email,
        fullName: user.name || "",
        hasOnboarded: isSuperAdmin,
      },
    });

    await prisma.userRole.upsert({
      where: {
        userId_role: {
          userId: user.id,
          role: "STUDENT",
        },
      },
      update: {},
      create: {
        userId: user.id,
        role: "STUDENT",
      },
    });

    if (isSuperAdmin) {
      await prisma.userRole.upsert({
        where: {
          userId_role: {
            userId: user.id,
            role: "SUPER_ADMIN",
          },
        },
        update: {},
        create: {
          userId: user.id,
          role: "SUPER_ADMIN",
        },
      });
    }
  } catch (err) {
    console.error("[Auth Google Account Hook Error]:", err);
  }
}
