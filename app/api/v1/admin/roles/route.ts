import { NextRequest, NextResponse } from "next/server";
import { AppRole } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireSuperAdmin } from "@/features/auth/lib/rbac-server";
import {
  classifyRoleChange,
  getProtectedPrimaryAdminEmail,
  resolveEffectiveRole,
  type RoleLevel,
} from "@/features/auth/lib/rbac";
import { getClientIp } from "@/features/auth/lib/rate-limit";
import { RoleUpdateSchema } from "@/features/admin/schemas/rbacSchemas";

export async function GET(req: NextRequest) {
  const auth = await requireSuperAdmin();
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const search = (searchParams.get("search") || "").trim();
    const roleFilter = (searchParams.get("role") || "ALL").trim().toUpperCase();
    const includeCandidates = searchParams.get("includeCandidates") === "true";

    const primaryAdminEmail = getProtectedPrimaryAdminEmail();

    const adminUsers = await prisma.user.findMany({
      where: {
        roles: {
          some: {
            role: { in: [AppRole.SUPER_ADMIN, AppRole.ADMIN] },
          },
        },
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: "insensitive" } },
                { email: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        roles: true,
        profile: { select: { fullName: true } },
      },
      orderBy: { createdAt: "asc" },
    });

    const members = adminUsers
      .map((u) => {
        const effectiveRole = resolveEffectiveRole(u.roles);
        return {
          id: u.id,
          name: u.name || u.profile?.fullName || "Administrator",
          email: u.email,
          role: effectiveRole,
          emailVerified: u.emailVerified,
          isPrimaryAdmin: u.email.trim().toLowerCase() === primaryAdminEmail,
          createdAt: u.createdAt.toISOString(),
        };
      })
      .filter((m) => {
        if (roleFilter === "SUPER_ADMIN") return m.role === "SUPER_ADMIN";
        if (roleFilter === "ADMIN") return m.role === "ADMIN";
        return m.role === "SUPER_ADMIN" || m.role === "ADMIN";
      });

    let candidates: Array<{
      id: string;
      name: string;
      email: string;
      role: RoleLevel;
      emailVerified: boolean;
    }> = [];

    if (includeCandidates && search.length >= 2) {
      const studentUsers = await prisma.user.findMany({
        where: {
          roles: {
            none: {
              role: { in: [AppRole.SUPER_ADMIN, AppRole.ADMIN] },
            },
          },
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
          ],
        },
        include: {
          roles: true,
          profile: { select: { fullName: true } },
        },
        take: 10,
        orderBy: { createdAt: "desc" },
      });

      candidates = studentUsers.map((u) => ({
        id: u.id,
        name: u.name || u.profile?.fullName || "Student User",
        email: u.email,
        role: resolveEffectiveRole(u.roles),
        emailVerified: u.emailVerified,
      }));
    }

    return NextResponse.json({
      success: true,
      data: {
        members,
        candidates,
      },
    });
  } catch (error) {
    console.error("[RBAC] Failed to list team roles:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load administrative team." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireSuperAdmin();
  if (auth.response) return auth.response;

  const actor = auth.user;

  try {
    const rawBody = await req.json().catch(() => ({}));
    const parsed = RoleUpdateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Invalid role update payload.",
        },
        { status: 400 }
      );
    }

    const { targetUserId, targetRole, reason } = parsed.data;
    const primaryAdminEmail = getProtectedPrimaryAdminEmail();
    const ipAddress = getClientIp(req);

    // Prevent self-demotion upfront
    if (actor.id === targetUserId && targetRole !== "SUPER_ADMIN") {
      return NextResponse.json(
        { success: false, error: "You cannot demote your own Super Admin account." },
        { status: 400 }
      );
    }

    const outcome = await prisma.$transaction(async (tx) => {
      const targetUser = await tx.user.findUnique({
        where: { id: targetUserId },
        include: { roles: true },
      });

      if (!targetUser) {
        return { status: 404 as const, error: "Target user not found." };
      }

      const targetEmail = targetUser.email.trim().toLowerCase();
      if (targetEmail === primaryAdminEmail && targetRole !== "SUPER_ADMIN") {
        return {
          status: 403 as const,
          error: "The primary system Super Admin account cannot be demoted.",
        };
      }

      const previousRole = resolveEffectiveRole(targetUser.roles);
      const action = classifyRoleChange(previousRole, targetRole);
      if (!action) {
        return {
          status: 400 as const,
          error: `User already holds the ${targetRole} role.`,
        };
      }

      // Guard against demoting the last remaining SUPER_ADMIN
      if (previousRole === "SUPER_ADMIN" && targetRole !== "SUPER_ADMIN") {
        const superAdminCount = await tx.userRole.count({
          where: { role: AppRole.SUPER_ADMIN },
        });
        if (superAdminCount <= 1) {
          return {
            status: 409 as const,
            error: "Cannot demote the last remaining Super Admin.",
          };
        }
      }

      if (targetRole === "SUPER_ADMIN") {
        await tx.userRole.upsert({
          where: {
            userId_role: {
              userId: targetUserId,
              role: AppRole.SUPER_ADMIN,
            },
          },
          update: {},
          create: {
            userId: targetUserId,
            role: AppRole.SUPER_ADMIN,
          },
        });
      } else if (targetRole === "ADMIN") {
        await tx.userRole.deleteMany({
          where: { userId: targetUserId, role: AppRole.SUPER_ADMIN },
        });
        await tx.userRole.upsert({
          where: {
            userId_role: {
              userId: targetUserId,
              role: AppRole.ADMIN,
            },
          },
          update: {},
          create: {
            userId: targetUserId,
            role: AppRole.ADMIN,
          },
        });
      } else {
        // Revoke all administrative roles and ensure STUDENT role exists
        await tx.userRole.deleteMany({
          where: {
            userId: targetUserId,
            role: { in: [AppRole.SUPER_ADMIN, AppRole.ADMIN] },
          },
        });
        await tx.userRole.upsert({
          where: {
            userId_role: {
              userId: targetUserId,
              role: AppRole.STUDENT,
            },
          },
          update: {},
          create: {
            userId: targetUserId,
            role: AppRole.STUDENT,
          },
        });
      }

      await tx.rbacAuditLog.create({
        data: {
          actorId: actor.id,
          actorEmail: actor.email,
          targetUserId,
          targetEmail: targetUser.email,
          action,
          previousRole: previousRole as AppRole,
          newRole: targetRole as AppRole,
          reason: reason?.trim() || null,
          ipAddress,
        },
      });

      return {
        status: 200 as const,
        data: {
          userId: targetUserId,
          email: targetUser.email,
          previousRole,
          newRole: targetRole,
          action,
        },
      };
    });

    if (outcome.status !== 200) {
      return NextResponse.json(
        { success: false, error: outcome.error },
        { status: outcome.status }
      );
    }

    return NextResponse.json({
      success: true,
      data: outcome.data,
    });
  } catch (error) {
    console.error("[RBAC] Failed to update user role:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update user role." },
      { status: 500 }
    );
  }
}
