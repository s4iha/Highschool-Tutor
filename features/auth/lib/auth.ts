import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "@/lib/prisma";
import {
  buildTrustedOrigins,
  handleGoogleAccountCreated,
  resolveOAuthBaseURL,
} from "./oauth-helpers";
import { isConfiguredSuperAdminEmail } from "./rbac";

const resolvedBaseURL = resolveOAuthBaseURL();
const trustedOrigins = buildTrustedOrigins(resolvedBaseURL);

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  baseURL: resolvedBaseURL,
  trustedOrigins,
  emailAndPassword: {
    enabled: true,
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
      overrideUserInfoOnSignIn: true,
      prompt: "select_account",
    },
  },
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google"],
      allowDifferentEmails: false,
      requireLocalEmailVerified: false,
      updateUserInfoOnLink: true,
    },
  },
  onAPIError: {
    errorURL: "/login",
    onError: async (error, ctx) => {
      console.error("[Auth OAuth Error]", {
        error: error instanceof Error ? { name: error.name, message: error.message } : error,
        baseURL: ctx?.baseURL ?? resolvedBaseURL,
      });
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          try {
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
            console.error("Error in Better Auth user.create.after hook:", err);
          }
        },
      },
    },
    account: {
      create: {
        after: async (account) => {
          await handleGoogleAccountCreated({
            userId: account.userId,
            providerId: account.providerId,
          });
        },
      },
    },
  },
});
