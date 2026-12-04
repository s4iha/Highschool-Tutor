import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSuperAdmin } from "@/features/auth/lib/rbac-server";
import { AuditLogQuerySchema } from "@/features/admin/schemas/rbacSchemas";

export async function GET(req: NextRequest) {
  const auth = await requireSuperAdmin();
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const parsed = AuditLogQuerySchema.safeParse({
      action: searchParams.get("action") || "ALL",
      search: searchParams.get("search") || "",
      page: searchParams.get("page") || 1,
      limit: searchParams.get("limit") || 20,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid audit log query parameters." },
        { status: 400 }
      );
    }

    const { action, search, page, limit } = parsed.data;
    const where: Record<string, unknown> = {};

    if (action !== "ALL") {
      where.action = action;
    }

    if (search) {
      where.OR = [
        { actorEmail: { contains: search, mode: "insensitive" } },
        { targetEmail: { contains: search, mode: "insensitive" } },
        { reason: { contains: search, mode: "insensitive" } },
      ];
    }

    const [logs, total] = await Promise.all([
      prisma.rbacAuditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.rbacAuditLog.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        logs: logs.map((l) => ({
          ...l,
          createdAt: l.createdAt.toISOString(),
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      },
    });
  } catch (error) {
    console.error("[RBAC] Failed to fetch audit logs:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load RBAC audit logs." },
      { status: 500 }
    );
  }
}
