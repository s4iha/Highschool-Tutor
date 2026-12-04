import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma, runAsAdmin } from "@/lib/prisma";
import { LessonConfigPatchSchema } from "@/features/admin/schemas/adminSchemas";
import { requireAdmin } from "@/features/auth/lib/rbac-server";
import { getSubjectBySlug } from "@/features/curriculum/utils/curriculum-data";
import {
  getMelcsForSubject,
  normalizeMelcSubjectSlug,
} from "@/features/curriculum/utils/melcs-registry";

function computeExpectedCount(slug: string, effectiveTarget: number): number {
  const melcsCount = getMelcsForSubject(slug).length;
  if (melcsCount > 0 && melcsCount < effectiveTarget) {
    return melcsCount;
  }
  return effectiveTarget;
}

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  try {
    const subjectSlugParam = req.nextUrl.searchParams.get("subjectSlug");
    const [config, overrides] = await Promise.all([
      prisma.adminConfig.findFirst({
        orderBy: { updatedAt: "desc" },
        select: { targetLessonsPerSubject: true },
      }),
      prisma.subjectLessonOverride.findMany({
        orderBy: { subjectSlug: "asc" },
      }),
    ]);

    const targetLessonsPerSubject = config?.targetLessonsPerSubject ?? 8;

    let subjectInfo:
      | {
          canonicalSlug: string;
          resolvedTargetLessons: number;
          isOverride: boolean;
        }
      | undefined;

    if (subjectSlugParam) {
      const canonicalSlug = normalizeMelcSubjectSlug(subjectSlugParam);
      const match = overrides.find((o) => o.subjectSlug === canonicalSlug);
      subjectInfo = {
        canonicalSlug,
        resolvedTargetLessons: match ? match.targetLessons : targetLessonsPerSubject,
        isOverride: Boolean(match),
      };
    }

    return NextResponse.json({
      success: true,
      data: {
        targetLessonsPerSubject,
        overrides,
        ...(subjectInfo ? { subject: subjectInfo } : {}),
      },
    });
  } catch (error) {
    console.warn("Error fetching lesson config, returning defaults:", error);
    return NextResponse.json({
      success: true,
      data: {
        targetLessonsPerSubject: 8,
        overrides: [],
      },
    });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  try {
    const rawBody = await req.json();
    const parsed = LessonConfigPatchSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Invalid lesson configuration",
        },
        { status: 400 }
      );
    }

    const { targetLessonsPerSubject, subjectSlug, subjectTargetLessons } =
      parsed.data;

    let canonicalSlug: string | undefined;
    if (subjectSlug) {
      canonicalSlug = normalizeMelcSubjectSlug(subjectSlug);
      if (!getSubjectBySlug(canonicalSlug) && !getSubjectBySlug(subjectSlug)) {
        return NextResponse.json(
          { success: false, error: `Unknown subject slug: ${subjectSlug}` },
          { status: 400 }
        );
      }
    }

    const result = await runAsAdmin(async (tx) => {
      const existingConfig = await tx.adminConfig.findFirst({
        orderBy: { updatedAt: "desc" },
      });

      let newGlobalDefault = existingConfig?.targetLessonsPerSubject ?? 8;
      if (targetLessonsPerSubject !== undefined) {
        newGlobalDefault = targetLessonsPerSubject;
        if (existingConfig) {
          await tx.adminConfig.update({
            where: { id: existingConfig.id },
            data: {
              targetLessonsPerSubject,
              updatedAt: new Date(),
            },
          });
        } else {
          await tx.adminConfig.create({
            data: { targetLessonsPerSubject },
          });
        }
      }

      if (canonicalSlug && subjectTargetLessons !== undefined) {
        if (subjectTargetLessons === null) {
          await tx.subjectLessonOverride.deleteMany({
            where: { subjectSlug: canonicalSlug },
          });
        } else {
          await tx.subjectLessonOverride.upsert({
            where: { subjectSlug: canonicalSlug },
            update: {
              targetLessons: subjectTargetLessons,
              updatedById: auth.user.id,
            },
            create: {
              subjectSlug: canonicalSlug,
              targetLessons: subjectTargetLessons,
              updatedById: auth.user.id,
            },
          });
        }
      }

      const overrides = await tx.subjectLessonOverride.findMany({
        orderBy: { subjectSlug: "asc" },
      });
      const overrideMap = new Map(
        overrides.map((o) => [o.subjectSlug, o.targetLessons])
      );
      if (canonicalSlug && subjectTargetLessons !== undefined) {
        if (subjectTargetLessons === null) {
          overrideMap.delete(canonicalSlug);
        } else {
          overrideMap.set(canonicalSlug, subjectTargetLessons);
        }
      }

      // Selectively mark mismatched AI-generated (non-curated) outlines stale
      const cachedRows = await tx.cachedLesson.findMany({
        where: { isAdminCurated: false },
        select: {
          id: true,
          subjectSlug: true,
          lessons: true,
          isAdminCurated: true,
        },
      });

      let invalidatedCount = 0;
      for (const row of cachedRows) {
        if (row.isAdminCurated) continue;
        const rowCanonical = normalizeMelcSubjectSlug(row.subjectSlug);
        if (
          targetLessonsPerSubject === undefined &&
          canonicalSlug &&
          rowCanonical !== canonicalSlug
        ) {
          continue;
        }
        const effectiveTarget =
          overrideMap.get(rowCanonical) ?? newGlobalDefault;
        const expectedCount = computeExpectedCount(
          rowCanonical,
          effectiveTarget
        );
        const currentLength = Array.isArray(row.lessons)
          ? row.lessons.length
          : 0;
        if (currentLength !== expectedCount) {
          await tx.cachedLesson.update({
            where: { id: row.id },
            data: { melcVersion: null },
          });
          invalidatedCount++;
        }
      }

      return {
        targetLessonsPerSubject: newGlobalDefault,
        overrides,
        invalidatedCount,
      };
    });

    revalidatePath("/");
    revalidatePath("/tracks");
    revalidatePath("/subjects");
    revalidatePath("/admin/lessons");
    revalidatePath("/admin/quiz-config");

    return NextResponse.json({
      success: true,
      message: "Lesson configuration updated.",
      data: result,
    });
  } catch (error) {
    console.error("Failed to update lesson config:", error);
    return NextResponse.json(
      { success: false, error: (error as Error).message },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  const subjectSlug = req.nextUrl.searchParams.get("subjectSlug");
  if (!subjectSlug) {
    return NextResponse.json(
      { success: false, error: "subjectSlug query parameter is required" },
      { status: 400 }
    );
  }

  const canonicalSlug = normalizeMelcSubjectSlug(subjectSlug);

  try {
    const result = await runAsAdmin(async (tx) => {
      await tx.subjectLessonOverride.deleteMany({
        where: { subjectSlug: canonicalSlug },
      });
      const cfg = await tx.adminConfig.findFirst({
        orderBy: { updatedAt: "desc" },
        select: { targetLessonsPerSubject: true },
      });
      const globalDefault = cfg?.targetLessonsPerSubject ?? 8;
      const expectedCount = computeExpectedCount(canonicalSlug, globalDefault);

      const cachedRows = await tx.cachedLesson.findMany({
        where: { isAdminCurated: false },
        select: { id: true, subjectSlug: true, lessons: true, isAdminCurated: true },
      });

      let invalidatedCount = 0;
      for (const row of cachedRows) {
        if (row.isAdminCurated) continue;
        if (normalizeMelcSubjectSlug(row.subjectSlug) !== canonicalSlug) continue;
        const len = Array.isArray(row.lessons) ? row.lessons.length : 0;
        if (len !== expectedCount) {
          await tx.cachedLesson.update({
            where: { id: row.id },
            data: { melcVersion: null },
          });
          invalidatedCount++;
        }
      }

      return { targetLessonsPerSubject: globalDefault, invalidatedCount };
    });

    revalidatePath("/");
    revalidatePath("/tracks");
    revalidatePath("/subjects");
    revalidatePath("/admin/lessons");

    return NextResponse.json({
      success: true,
      message: "Per-subject lesson override removed.",
      data: result,
    });
  } catch (error) {
    console.error("Failed to remove subject lesson override:", error);
    return NextResponse.json(
      { success: false, error: (error as Error).message },
      { status: 500 }
    );
  }
}
