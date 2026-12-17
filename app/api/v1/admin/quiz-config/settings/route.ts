import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma, runAsAdmin } from "@/lib/prisma";
import { QuizGlobalSettingsSchema } from "@/features/admin/schemas/adminSchemas";
import { requireAdmin } from "@/features/auth/lib/rbac-server";
import { isSuperAdminRole } from "@/features/auth/lib/rbac";

const QUIZ_SETTINGS_DEFAULTS = {
  availableQuestionCounts: "5, 10, 15, 20",
  examModeQuestionCount: 30,
  examModeTimeLimitMinutes: 60,
  examDistributionStrategy: "even" as const,
};

export async function GET() {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  try {
    const config = await prisma.adminConfig.findFirst({
      orderBy: { updatedAt: "desc" },
      select: {
        availableQuestionCounts: true,
        examModeQuestionCount: true,
        examModeTimeLimitMinutes: true,
        examDistributionStrategy: true,
      },
    });

    return NextResponse.json({
      success: true,
      data: config ?? QUIZ_SETTINGS_DEFAULTS,
    });
  } catch (error) {
    console.warn("Error fetching quiz config settings, returning defaults:", error);
    return NextResponse.json({
      success: true,
      data: QUIZ_SETTINGS_DEFAULTS,
    });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  try {
    const rawBody = await req.json();
    const parsed = QuizGlobalSettingsSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid quiz settings" },
        { status: 400 }
      );
    }

    if (
      parsed.data.examDistributionStrategy !== undefined &&
      !isSuperAdminRole(auth.user?.role)
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Forbidden. Only Super Administrators can modify the exam distribution strategy.",
        },
        { status: 403 }
      );
    }

    // Explicitly pick only quiz configuration fields (strict RBAC isolation)
    const updateData: {
      availableQuestionCounts?: string;
      examModeQuestionCount?: number;
      examModeTimeLimitMinutes?: number;
      examDistributionStrategy?: "even" | "melc_weighted" | "random";
    } = {};

    if (parsed.data.availableQuestionCounts !== undefined) {
      updateData.availableQuestionCounts = parsed.data.availableQuestionCounts;
    }
    if (parsed.data.examModeQuestionCount !== undefined) {
      updateData.examModeQuestionCount = parsed.data.examModeQuestionCount;
    }
    if (parsed.data.examModeTimeLimitMinutes !== undefined) {
      updateData.examModeTimeLimitMinutes = parsed.data.examModeTimeLimitMinutes;
    }
    if (parsed.data.examDistributionStrategy !== undefined) {
      updateData.examDistributionStrategy = parsed.data.examDistributionStrategy;
    }

    const updated = await runAsAdmin(async (tx) => {
      const existing = await tx.adminConfig.findFirst({
        orderBy: { updatedAt: "desc" },
      });

      if (existing) {
        return tx.adminConfig.update({
          where: { id: existing.id },
          data: {
            ...updateData,
            updatedAt: new Date(),
          },
          select: {
            availableQuestionCounts: true,
            examModeQuestionCount: true,
            examModeTimeLimitMinutes: true,
            examDistributionStrategy: true,
          },
        });
      }

      return tx.adminConfig.create({
        data: {
          ...QUIZ_SETTINGS_DEFAULTS,
          ...updateData,
        },
        select: {
          availableQuestionCounts: true,
          examModeQuestionCount: true,
          examModeTimeLimitMinutes: true,
          examDistributionStrategy: true,
        },
      });
    });

    revalidatePath("/admin/quiz-config");

    return NextResponse.json({
      success: true,
      message: "Quiz configuration settings updated.",
      data: updated,
    });
  } catch (error) {
    console.error("Failed to update quiz config settings:", error);
    return NextResponse.json(
      { success: false, error: (error as Error).message },
      { status: 500 }
    );
  }
}
