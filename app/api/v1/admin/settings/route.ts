import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma, runAsAdmin } from "@/lib/prisma";
import { AdminConfigUpdateSchema } from "@/features/admin/schemas/adminSchemas";
import { requireSuperAdmin } from "@/features/auth/lib/rbac-server";

function safeRevalidateLandingPaths() {
  for (const route of ["/", "/tracks", "/subjects", "/terms"]) {
    try {
      revalidatePath(route);
    } catch {
      // No Next.js static generation store in unit test runtime
    }
  }
}

const DEFAULT_CONFIG = {
  id: "default_config",
  monthlyPricePhp: 299,
  annualPricePhp: 2999,
  maxTrialSubjects: 3,
  maxFreeLessons: 3,
  targetLessonsPerSubject: 8,
  trialDurationDays: 30,
  availableQuestionCounts: "5, 10, 15, 20",
  examModeQuestionCount: 30,
  examModeTimeLimitMinutes: 60,
  examDistributionStrategy: "even",
  gcashReceiverNumber: "0917-888-4321",
  gcashAccountName: "HIGHSCHOOL TUTOR PH",
  mayaReceiverNumber: "0918-999-8765",
  mayaAccountName: "HIGHSCHOOL TUTOR PH",
  enableAiTutorTrial: true,
  promoDiscountPercent: 20,
  allowFreeTierAllAccess: true,
};

export async function GET() {
  const auth = await requireSuperAdmin();
  if (auth.response) return auth.response;

  try {
    let config = await prisma.adminConfig.findFirst({
      orderBy: { updatedAt: "desc" },
    });

    if (!config) {
      config = await runAsAdmin(async (tx) => {
        return tx.adminConfig.create({
          data: DEFAULT_CONFIG,
        });
      });
    }

    safeRevalidateLandingPaths();

    return NextResponse.json({
      success: true,
      data: config,
    });
  } catch (error) {
    console.warn("DB offline or error loading settings, returning default:", error);
    safeRevalidateLandingPaths();

    return NextResponse.json({
      success: true,
      data: {
        ...DEFAULT_CONFIG,
        updatedAt: new Date().toISOString(),
      },
    });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireSuperAdmin();
  if (auth.response) return auth.response;

  try {
    const rawBody = await req.json();
    const parsed = AdminConfigUpdateSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.format() },
        { status: 400 }
      );
    }

    const updated = await runAsAdmin(async (tx) => {
      const existing = await tx.adminConfig.findFirst({
        orderBy: { updatedAt: "desc" },
      });

      if (existing) {
        return tx.adminConfig.update({
          where: { id: existing.id },
          data: {
            ...parsed.data,
            updatedAt: new Date(),
          },
        });
      } else {
        return tx.adminConfig.create({
          data: {
            ...DEFAULT_CONFIG,
            ...parsed.data,
          },
        });
      }
    });

    safeRevalidateLandingPaths();

    return NextResponse.json({
      success: true,
      message: "Admin configuration updated successfully.",
      data: updated,
    });
  } catch (error) {
    console.error("Failed to update admin config:", error);
    return NextResponse.json(
      { success: false, error: (error as Error).message },
      { status: 500 }
    );
  }
}
