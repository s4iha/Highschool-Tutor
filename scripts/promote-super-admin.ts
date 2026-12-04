import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

import { AppRole } from "@prisma/client";
import { prisma } from "../lib/prisma";
import {
  classifyRoleChange,
  resolveEffectiveRole,
  type RoleLevel,
} from "../features/auth/lib/rbac";

function parseArgs(argv: string[]): { email?: string; role: "SUPER_ADMIN" | "ADMIN" } {
  let email: string | undefined;
  let role: "SUPER_ADMIN" | "ADMIN" = "SUPER_ADMIN";

  for (const arg of argv) {
    if (arg.startsWith("--role=")) {
      const val = arg.slice("--role=".length).trim().toUpperCase();
      if (val === "ADMIN" || val === "SUPER_ADMIN") {
        role = val;
      } else {
        throw new Error(`Invalid --role value "${val}". Expected SUPER_ADMIN or ADMIN.`);
      }
    } else if (!arg.startsWith("--") && !email) {
      email = arg.trim().toLowerCase();
    }
  }

  return { email, role };
}

async function main() {
  const { email, role } = parseArgs(process.argv.slice(2));

  if (!email || !email.includes("@")) {
    console.error(
      "Usage: npx tsx scripts/promote-super-admin.ts <user-email@gmail.com> [--role=SUPER_ADMIN|ADMIN]"
    );
    process.exit(1);
  }

  const user = await prisma.user.findFirst({
    where: {
      email: {
        equals: email,
        mode: "insensitive",
      },
    },
    include: {
      roles: true,
      profile: true,
    },
  });

  if (!user) {
    console.error(
      `❌ No user found with email "${email}". Ask them to sign in once via Google OAuth (or register), then re-run this command.`
    );
    process.exit(1);
  }

  const previousRole: RoleLevel = resolveEffectiveRole(user.roles);
  const targetRoleEnum =
    role === "SUPER_ADMIN" ? AppRole.SUPER_ADMIN : AppRole.ADMIN;

  if (previousRole === role) {
    await prisma.profile.upsert({
      where: { id: user.id },
      update: { hasOnboarded: true },
      create: {
        id: user.id,
        email: user.email,
        fullName: user.name || "Administrator",
        hasOnboarded: true,
      },
    });
    console.log(`ℹ️ ${user.email} already has role ${role}.`);
    return;
  }

  const auditAction =
    classifyRoleChange(previousRole, role) ?? "PROMOTE_TO_SUPER_ADMIN";

  await prisma.$transaction(async (tx) => {
    if (!user.emailVerified) {
      await tx.user.update({
        where: { id: user.id },
        data: { emailVerified: true },
      });
    }

    await tx.userRole.upsert({
      where: {
        userId_role: {
          userId: user.id,
          role: targetRoleEnum,
        },
      },
      update: {},
      create: {
        userId: user.id,
        role: targetRoleEnum,
      },
    });

    await tx.profile.upsert({
      where: { id: user.id },
      update: { hasOnboarded: true },
      create: {
        id: user.id,
        email: user.email,
        fullName: user.name || "Administrator",
        hasOnboarded: true,
      },
    });

    await tx.rbacAuditLog.create({
      data: {
        actorId: "cli:promote-super-admin",
        actorEmail: "system-cli@highschooltutor.ph",
        targetUserId: user.id,
        targetEmail: user.email,
        action: auditAction,
        previousRole:
          previousRole === "SUPER_ADMIN"
            ? AppRole.SUPER_ADMIN
            : previousRole === "ADMIN"
            ? AppRole.ADMIN
            : AppRole.STUDENT,
        newRole: targetRoleEnum,
        reason: "Promoted via production CLI (scripts/promote-super-admin.ts)",
        ipAddress: "127.0.0.1",
      },
    });
  });

  console.log(
    `✅ Promoted ${user.email} (${previousRole} → ${role}) and preserved existing OAuth/password credentials.`
  );
}

main()
  .catch((err) => {
    console.error("❌ Failed to promote user:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
