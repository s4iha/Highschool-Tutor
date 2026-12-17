"use server";

import { z } from "zod";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/features/auth/lib/session";
import { isAdminRole } from "@/features/auth/lib/rbac";
import { SUBJECT_BY_SLUG } from "../utils/curriculum-data";
import { generateLessonContentWithGemini } from "../api/gemini-service";
import { getLessonsAction, ensureSubjectEnrolledAction } from "./curriculum.actions";
import { canAccessLesson, getTrialStatus } from "../utils/tier-guardrails";
import {
  getLessonMelcBundle,
  getSubjectLessonMelcBundles,
} from "../utils/melcs-registry";
import {
  CURRENT_MELC_VERSION,
  CURRENT_LESSON_MATERIAL_VERSION,
  type LessonMelcBundle,
} from "../types/melcs.types";
import { runSingleFlight } from "../utils/single-flight";
import { resolveEffectiveTargetLessons } from "@/features/settings/lib/public-config.server";
import { sanitizeAiActionError } from "../utils/ai-error";

export interface LessonMaterialData {
  id?: string;
  subjectSlug: string;
  lessonNumber: number;
  lessonTitle: string;
  content: string;
  summary?: string | null;
  keyTakeaways?: string[] | null;
  melcCodes?: string[] | null;
  melcCompetencies?: string[] | null;
  melcVersion?: string | null;
  isAdminCurated?: boolean;
  isAiGenerated?: boolean;
  updatedAt?: Date;
}

function buildMelcStudyGuideFallback(
  subjectName: string,
  lessonNumber: number,
  title: string,
  concepts: string[],
  melcBundle: LessonMelcBundle | null
): { content: string; summary: string; keyTakeaways: string[] } {
  const competencies =
    melcBundle?.melcCompetencies.length
      ? melcBundle.melcCompetencies
      : [`Master the core DepEd competencies for ${title} in ${subjectName}.`];
  const codes = melcBundle?.melcCodes ?? [];
  const standards = melcBundle?.contentStandards ?? [];
  const perfStandards = melcBundle?.performanceStandards ?? [];
  const focusTopics = concepts.length > 0 ? concepts : competencies.slice(0, 3);

  const summary = competencies.slice(0, 2).join(" • ");
  const takeaways = [
    ...competencies.slice(0, 3),
    ...focusTopics.slice(0, 2).map((c) => `Key Concept: ${c}`),
  ].slice(0, 5);

  const primaryConcept = focusTopics[0] || title;
  const secondaryConcept = focusTopics[1] || competencies[0] || title;
  const tertiaryConcept = focusTopics[2] || `${title} application`;

  const content = `# ${title}

**Subject**: ${subjectName} • Lesson ${lessonNumber}${melcBundle?.weekRange ? ` (${melcBundle.weekRange})` : ""}
${codes.length > 0 ? `**DepEd K-12 CG Codes**: ${codes.map((c) => `\`${c}\``).join(", ")}\n` : ""}**Overview & DepEd Learning Targets**: ${summary}

---

## 1. Learning Objectives & MELC Targets
${competencies.map((c, idx) => `${idx + 1}. ${c}${codes[idx] ? ` (\`${codes[idx]}\`)` : ""}`).join("\n")}
${standards.length > 0 ? `\n**Content Standards**: ${standards.join(" ")}\n` : ""}${perfStandards.length > 0 ? `**Performance Standards**: ${perfStandards.join(" ")}\n` : ""}
## 2. Core Concepts & Detailed Explanations
${focusTopics
  .map(
    (topic) =>
      `- **${topic}**: Break down the formal definition, underlying principles, and how it satisfies DepEd assessment criteria for **${title}**.`
  )
  .join("\n")}

## 3. Philippine-Context Worked Examples
1. **Example 1 — Everyday Community Scenario (${primaryConcept})**: Identify the given conditions in a household or barangay problem, relate them to **${primaryConcept}**, and verify each step sequentially.
2. **Example 2 — School & Academic Application (${secondaryConcept})**: Translate verbal clues into structured reasoning using **${secondaryConcept}**, checking units, labels, and logical consistency.
3. **Example 3 — Quarterly Assessment Transfer (${tertiaryConcept})**: Compare two plausible interpretations and eliminate distractors by testing directly against the target DepEd competency.

## 4. Common Pitfalls & Study Tips
- **Misreading Qualifier Words**: Watch closely for terms like *always*, *except*, *least*, or *not* in Philippine assessment items.
- **Skipping Intermediate Reasoning**: Always verify each step against the official DepEd MELC statement before choosing an answer.

## 5. Key Takeaways
${takeaways.map((item) => `- ${item}`).join("\n")}

## 6. Self-Check Questions
1. Which official DepEd MELC is the primary focus of Lesson ${lessonNumber} (**${title}**)?
2. Explain **${primaryConcept}** in your own words and give one concrete Philippine example.
3. What common mistake should you check for when applying **${secondaryConcept}**?

**Answer Key**:
1. ${competencies[0]}
2. A valid explanation defines ${primaryConcept} accurately and links it to a real local scenario.
3. Check qualifiers, units/signs, and verify all constraints from the problem statement.
`;

  return { content, summary, keyTakeaways: takeaways };
}

const SaveLessonMaterialSchema = z.object({
  subjectSlug: z.string().min(1),
  lessonNumber: z.number().int().min(1).max(30),
  lessonTitle: z.string().min(1).max(200),
  content: z.string().min(10, "Lesson content must be at least 10 characters long"),
  summary: z.string().optional(),
});

function mapDbMaterialToData(
  dbMaterial: {
    id: string;
    subjectSlug: string;
    lessonNumber: number;
    lessonTitle: string;
    content: string;
    summary: string | null;
    keyTakeaways: unknown;
    melcCodes: unknown;
    melcCompetencies: unknown;
    melcVersion: string | null;
    isAdminCurated: boolean;
    updatedAt: Date;
  },
  localBundle: LessonMelcBundle | null
): LessonMaterialData {
  const parsedTakeaways = Array.isArray(dbMaterial.keyTakeaways)
    ? (dbMaterial.keyTakeaways as string[])
    : null;
  const parsedCodes =
    Array.isArray(dbMaterial.melcCodes) && dbMaterial.melcCodes.length > 0
      ? (dbMaterial.melcCodes as string[])
      : localBundle?.melcCodes ?? [];
  const parsedCompetencies =
    Array.isArray(dbMaterial.melcCompetencies) && dbMaterial.melcCompetencies.length > 0
      ? (dbMaterial.melcCompetencies as string[])
      : localBundle?.melcCompetencies ?? [];

  return {
    id: dbMaterial.id,
    subjectSlug: dbMaterial.subjectSlug,
    lessonNumber: dbMaterial.lessonNumber,
    lessonTitle: dbMaterial.lessonTitle,
    content: dbMaterial.content,
    summary: dbMaterial.summary,
    keyTakeaways: parsedTakeaways,
    melcCodes: parsedCodes,
    melcCompetencies: parsedCompetencies,
    melcVersion: dbMaterial.melcVersion,
    isAdminCurated: dbMaterial.isAdminCurated,
    isAiGenerated: !dbMaterial.isAdminCurated,
    updatedAt: dbMaterial.updatedAt,
  };
}

/**
 * Fetch lesson material for students or admin preview.
 * Falls back to structured curriculum outline if no custom material has been saved yet.
 */
export async function getLessonMaterialAction(
  subjectSlug: string,
  lessonNumber: number
): Promise<{ success: boolean; material?: LessonMaterialData; error?: string }> {
  try {
    const num = Number(lessonNumber);
    if (isNaN(num) || num < 1) {
      return { success: false, error: "Invalid lesson number" };
    }

    // 0. Enforce Free Tier / Trial Gate and Subscription Check
    const sessionUser = await getCurrentUser();
    if (sessionUser?.id && !isAdminRole(sessionUser.role)) {
      const activeSub = await prisma.subscription.findFirst({
        where: {
          userId: sessionUser.id,
          status: "ACTIVE",
          expiresAt: { gte: new Date() },
        },
      });
      const isSubscribed = !!activeSub;
      let allowFreeTierAllAccess = true;
      let maxFreeLessons = 3;
      let trialDurationDays: number | undefined = undefined;
      try {
        const cfg = await prisma.adminConfig.findFirst({
          select: {
            allowFreeTierAllAccess: true,
            maxFreeLessons: true,
            trialDurationDays: true,
          },
        });
        if (typeof cfg?.allowFreeTierAllAccess === "boolean") {
          allowFreeTierAllAccess = cfg.allowFreeTierAllAccess;
        }
        if (typeof cfg?.maxFreeLessons === "number" && cfg.maxFreeLessons >= 1) {
          maxFreeLessons = cfg.maxFreeLessons;
        }
        if (typeof cfg?.trialDurationDays === "number" && cfg.trialDurationDays >= 1) {
          trialDurationDays = cfg.trialDurationDays;
        }
      } catch {
        // Fallback cleanly to defaults
      }

      const trialStatus = getTrialStatus(
        sessionUser.createdAt,
        trialDurationDays,
        sessionUser.subscription,
        allowFreeTierAllAccess
      );

      if (!canAccessLesson(num, isSubscribed, maxFreeLessons, trialStatus.isTrialActive, trialStatus.isExpired)) {
        return {
          success: false,
          error: trialStatus.isExpired ? "TRIAL_EXPIRED" : "LOCKED_LESSON",
        };
      }

      // Auto-enroll authenticated student and enforce subject enrollment cap BEFORE reading/generating lesson material
      const enrollCheck = await ensureSubjectEnrolledAction(subjectSlug);
      if (!enrollCheck.success) {
        return {
          success: false,
          error: enrollCheck.error || "SUBJECT_LIMIT_REACHED",
        };
      }
    }

    const subject = SUBJECT_BY_SLUG.get(subjectSlug);

    // 1. Check PostgreSQL for saved/generated lesson material FIRST (zero outline or AI calls on hit)
    const dbMaterial = await prisma.lessonMaterial.findUnique({
      where: {
        subjectSlug_lessonNumber: {
          subjectSlug,
          lessonNumber: num,
        },
      },
    });

    const isAlignedOrCurated =
      dbMaterial &&
      (dbMaterial.isAdminCurated === true ||
        dbMaterial.melcVersion === CURRENT_LESSON_MATERIAL_VERSION);

    if (isAlignedOrCurated && dbMaterial) {
      const { targetLessons } = await resolveEffectiveTargetLessons(subjectSlug);
      const localBundle = getLessonMelcBundle(subjectSlug, num, targetLessons);
      console.info(
        `[LessonMaterial] DB short-circuit hit for ${subjectSlug} L${num} (curated=${Boolean(
          dbMaterial.isAdminCurated
        )}, version=${dbMaterial.melcVersion ?? "legacy"})`
      );
      return {
        success: true,
        material: mapDbMaterialToData(dbMaterial, localBundle),
      };
    }

    // 2. Coalesce concurrent cache-miss / stale material generation via single-flight slot
    const { value: resolvedMaterial, coalesced } = await runSingleFlight(
      `material:${subjectSlug}:${num}`,
      async () => {
        const rechecked = await prisma.lessonMaterial.findUnique({
          where: {
            subjectSlug_lessonNumber: {
              subjectSlug,
              lessonNumber: num,
            },
          },
        });
        const isRecheckedAligned =
          rechecked &&
          (rechecked.isAdminCurated === true ||
            rechecked.melcVersion === CURRENT_LESSON_MATERIAL_VERSION);

        if (isRecheckedAligned && rechecked) {
          const { targetLessons } = await resolveEffectiveTargetLessons(subjectSlug);
          return mapDbMaterialToData(rechecked, getLessonMelcBundle(subjectSlug, num, targetLessons));
        }

        const lessonsResult = await getLessonsAction(subjectSlug);
        const lesson = lessonsResult.lessons?.find((l) => l.number === num);
        const { targetLessons } = await resolveEffectiveTargetLessons(subjectSlug);
        const melcBundle = getLessonMelcBundle(
          subjectSlug,
          num,
          lessonsResult.lessons?.length || targetLessons
        );

        const subjectName = subject?.name || subjectSlug;
        const title = lesson?.title || melcBundle?.suggestedTitle || `Lesson ${num} Competencies`;
        const concepts = lesson?.keyConcepts || melcBundle?.melcCodes || [];

        try {
          const generated = await generateLessonContentWithGemini(
            subjectName,
            num,
            title,
            concepts,
            melcBundle,
            subject
          );

          const melcCodes = melcBundle?.melcCodes ?? [];
          const melcCompetencies = melcBundle?.melcCompetencies ?? [];

          const saved = await prisma.lessonMaterial.upsert({
            where: {
              subjectSlug_lessonNumber: {
                subjectSlug,
                lessonNumber: num,
              },
            },
            update: {
              lessonTitle: generated.title || title,
              content: generated.content,
              summary: generated.summary,
              keyTakeaways: generated.keyTakeaways,
              melcCodes,
              melcCompetencies,
              melcVersion: CURRENT_LESSON_MATERIAL_VERSION,
              isAdminCurated: false,
            },
            create: {
              subjectSlug,
              lessonNumber: num,
              lessonTitle: generated.title || title,
              content: generated.content,
              summary: generated.summary,
              keyTakeaways: generated.keyTakeaways,
              melcCodes,
              melcCompetencies,
              melcVersion: CURRENT_LESSON_MATERIAL_VERSION,
              isAdminCurated: false,
            },
          });

          return {
            id: saved.id,
            subjectSlug: saved.subjectSlug,
            lessonNumber: saved.lessonNumber,
            lessonTitle: saved.lessonTitle,
            content: saved.content,
            summary: saved.summary,
            keyTakeaways: generated.keyTakeaways,
            melcCodes,
            melcCompetencies,
            melcVersion: CURRENT_LESSON_MATERIAL_VERSION,
            isAdminCurated: false,
            isAiGenerated: true,
            updatedAt: saved.updatedAt,
          } as LessonMaterialData;
        } catch (genErr) {
          console.warn("On-demand MELCs lesson generation failed, serving structured MELCs fallback:", genErr);
          const fallback = buildMelcStudyGuideFallback(
            subjectName,
            num,
            title,
            concepts,
            melcBundle
          );

          return {
            subjectSlug,
            lessonNumber: num,
            lessonTitle: title,
            content: fallback.content,
            summary: fallback.summary,
            keyTakeaways: fallback.keyTakeaways,
            melcCodes: melcBundle?.melcCodes ?? [],
            melcCompetencies: melcBundle?.melcCompetencies ?? [],
            melcVersion: null,
            isAdminCurated: false,
            isAiGenerated: false,
          } as LessonMaterialData;
        }
      }
    );

    if (coalesced) {
      console.info(`[LessonMaterial] Coalesced waiter resolved for ${subjectSlug} L${num}`);
    }

    return { success: true, material: resolvedMaterial };
  } catch (error) {
    console.error("Error fetching lesson material:", error);
    return { success: false, error: "Failed to load lesson material" };
  }
}

/**
 * Fetch all saved lesson materials for a subject to support the Admin Lesson Directory overview.
 */
export async function getSubjectLessonMaterialsAction(subjectSlug: string) {
  try {
    const materials = await prisma.lessonMaterial.findMany({
      where: { subjectSlug },
      select: {
        id: true,
        subjectSlug: true,
        lessonNumber: true,
        lessonTitle: true,
        summary: true,
        melcCodes: true,
        melcCompetencies: true,
        melcVersion: true,
        isAdminCurated: true,
        updatedAt: true,
      },
      orderBy: { lessonNumber: "asc" },
    });
    return { success: true, materials };
  } catch (error) {
    console.error("Error fetching subject lesson materials:", error);
    return { success: false, materials: [], error: "Failed to load materials" };
  }
}

/**
 * Admin action to save or update curated lesson material.
 * Marks the lesson as `isAdminCurated: true` so automated MELCs refreshes never overwrite it silently.
 */
export async function saveLessonMaterialAction(input: z.infer<typeof SaveLessonMaterialSchema>) {
  try {
    const user = await getCurrentUser();
    if (!user || !isAdminRole(user.role)) {
      return { success: false, error: "Unauthorized: Admin access required" };
    }

    const validated = SaveLessonMaterialSchema.parse(input);
    const melcBundle = getLessonMelcBundle(validated.subjectSlug, validated.lessonNumber);
    const melcCodes = melcBundle?.melcCodes ?? [];
    const melcCompetencies = melcBundle?.melcCompetencies ?? [];

    const saved = await prisma.lessonMaterial.upsert({
      where: {
        subjectSlug_lessonNumber: {
          subjectSlug: validated.subjectSlug,
          lessonNumber: validated.lessonNumber,
        },
      },
      update: {
        lessonTitle: validated.lessonTitle,
        content: validated.content,
        summary: validated.summary || null,
        melcCodes,
        melcCompetencies,
        isAdminCurated: true,
      },
      create: {
        subjectSlug: validated.subjectSlug,
        lessonNumber: validated.lessonNumber,
        lessonTitle: validated.lessonTitle,
        content: validated.content,
        summary: validated.summary || null,
        melcCodes,
        melcCompetencies,
        melcVersion: CURRENT_LESSON_MATERIAL_VERSION,
        isAdminCurated: true,
      },
    });

    return { success: true, material: saved };
  } catch (error) {
    console.error("Error saving lesson material:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to save lesson material",
    };
  }
}

/**
 * Admin action to auto-generate high-quality MELCs-grounded lesson material using Gemini.
 * Protects manually curated (`isAdminCurated: true`) records unless `forceOverwriteCurated` is true.
 */
export async function generateLessonMaterialAiAction(
  subjectSlug: string,
  lessonNumber: number,
  lessonTitleOverride?: string,
  forceOverwriteCurated: boolean = false
): Promise<{
  success: boolean;
  requiresConfirmation?: boolean;
  material?: LessonMaterialData;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user || !isAdminRole(user.role)) {
      return { success: false, error: "Unauthorized: Admin access required" };
    }

    const existing = await prisma.lessonMaterial.findUnique({
      where: {
        subjectSlug_lessonNumber: {
          subjectSlug,
          lessonNumber,
        },
      },
      select: { isAdminCurated: true },
    });

    if (existing?.isAdminCurated && !forceOverwriteCurated) {
      return {
        success: false,
        requiresConfirmation: true,
        error: "CURATED_OVERWRITE_REQUIRED",
      };
    }

    const subject = SUBJECT_BY_SLUG.get(subjectSlug);
    const subjectName = subject?.name || subjectSlug;

    // Resolve lesson details & official MELCs bundle
    const lessonsResult = await getLessonsAction(subjectSlug);
    const lesson = lessonsResult.lessons?.find((l) => l.number === lessonNumber);
    const melcBundle = getLessonMelcBundle(
      subjectSlug,
      lessonNumber,
      lessonsResult.lessons?.length || 8
    );
    const title =
      lessonTitleOverride ||
      lesson?.title ||
      melcBundle?.suggestedTitle ||
      `Lesson ${lessonNumber}`;
    const keyConcepts = lesson?.keyConcepts || melcBundle?.melcCodes || [];

    const generated = await generateLessonContentWithGemini(
      subjectName,
      lessonNumber,
      title,
      keyConcepts,
      melcBundle,
      subject,
      { tier: "batch" }
    );

    const melcCodes = melcBundle?.melcCodes ?? [];
    const melcCompetencies = melcBundle?.melcCompetencies ?? [];

    // Save directly to PostgreSQL
    const saved = await prisma.lessonMaterial.upsert({
      where: {
        subjectSlug_lessonNumber: {
          subjectSlug,
          lessonNumber,
        },
      },
      update: {
        lessonTitle: generated.title || title,
        content: generated.content,
        summary: generated.summary,
        keyTakeaways: generated.keyTakeaways,
        melcCodes,
        melcCompetencies,
        melcVersion: CURRENT_LESSON_MATERIAL_VERSION,
        isAdminCurated: false,
      },
      create: {
        subjectSlug,
        lessonNumber,
        lessonTitle: generated.title || title,
        content: generated.content,
        summary: generated.summary,
        keyTakeaways: generated.keyTakeaways,
        melcCodes,
        melcCompetencies,
        melcVersion: CURRENT_LESSON_MATERIAL_VERSION,
        isAdminCurated: false,
      },
    });

    return {
      success: true,
      material: {
        id: saved.id,
        subjectSlug: saved.subjectSlug,
        lessonNumber: saved.lessonNumber,
        lessonTitle: saved.lessonTitle,
        content: saved.content,
        summary: saved.summary,
        keyTakeaways: generated.keyTakeaways,
        melcCodes,
        melcCompetencies,
        melcVersion: CURRENT_LESSON_MATERIAL_VERSION,
        isAdminCurated: false,
        isAiGenerated: true,
        updatedAt: saved.updatedAt,
      },
    };
  } catch (error) {
    console.error("Error auto-generating lesson material:", error);
    return {
      success: false,
      error: sanitizeAiActionError(error, "Failed to generate lesson material. Please try again."),
    };
  }
}

/**
 * Bulk Admin action to regenerate missing or legacy uncurated lessons for a subject
 * strictly from DepEd MELCs, while preserving `isAdminCurated: true` records.
 */
export async function regenerateSubjectLessonsMelcsAction(
  subjectSlug: string,
  options?: { overwriteCurated?: boolean; forceAi?: boolean }
): Promise<{
  success: boolean;
  generatedCount: number;
  skippedCuratedCount: number;
  skippedAlreadyAlignedCount: number;
  failedLessons: number[];
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user || !isAdminRole(user.role)) {
      return {
        success: false,
        generatedCount: 0,
        skippedCuratedCount: 0,
        skippedAlreadyAlignedCount: 0,
        failedLessons: [],
        error: "Unauthorized: Admin access required",
      };
    }

    const subject = SUBJECT_BY_SLUG.get(subjectSlug);
    if (!subject) {
      return {
        success: false,
        generatedCount: 0,
        skippedCuratedCount: 0,
        skippedAlreadyAlignedCount: 0,
        failedLessons: [],
        error: "Subject not found",
      };
    }

    const overwriteCurated = options?.overwriteCurated ?? false;
    const forceAi = options?.forceAi ?? false;

    // Refresh lesson outline if uncurated and stale (or forceAi)
    const existingOutline = await prisma.cachedLesson.findUnique({
      where: { subjectSlug },
      select: { isAdminCurated: true, melcVersion: true },
    });
    if (
      existingOutline &&
      (!existingOutline.isAdminCurated || overwriteCurated) &&
      (forceAi || existingOutline.melcVersion !== CURRENT_MELC_VERSION)
    ) {
      await prisma.cachedLesson.delete({ where: { subjectSlug } }).catch(() => {});
    }

    const lessonsRes = await getLessonsAction(subjectSlug);
    const { targetLessons } = await resolveEffectiveTargetLessons(subjectSlug);
    const melcBundles = getSubjectLessonMelcBundles(
      subjectSlug,
      lessonsRes.lessons.length || targetLessons
    );

    const existingMaterials = await prisma.lessonMaterial.findMany({
      where: { subjectSlug },
      select: {
        lessonNumber: true,
        isAdminCurated: true,
        melcVersion: true,
      },
    });
    const existingByNum = new Map(
      existingMaterials.map((m) => [m.lessonNumber, m])
    );

    const lessonNums =
      lessonsRes.lessons.length > 0
        ? lessonsRes.lessons.map((l) => l.number)
        : melcBundles.map((b) => b.lessonNumber);

    let generatedCount = 0;
    let skippedCuratedCount = 0;
    let skippedAlreadyAlignedCount = 0;
    const failedLessons: number[] = [];

    for (const num of lessonNums) {
      const existing = existingByNum.get(num);
      if (existing?.isAdminCurated && !overwriteCurated) {
        skippedCuratedCount++;
        continue;
      }
      if (
        !forceAi &&
        existing &&
        !existing.isAdminCurated &&
        existing.melcVersion === CURRENT_LESSON_MATERIAL_VERSION
      ) {
        skippedAlreadyAlignedCount++;
        continue;
      }

      const res = await generateLessonMaterialAiAction(
        subjectSlug,
        num,
        undefined,
        overwriteCurated
      );
      if (res.success) {
        generatedCount++;
      } else {
        failedLessons.push(num);
      }
    }

    return {
      success: true,
      generatedCount,
      skippedCuratedCount,
      skippedAlreadyAlignedCount,
      failedLessons,
    };
  } catch (error) {
    console.error("regenerateSubjectLessonsMelcsAction error:", error);
    return {
      success: false,
      generatedCount: 0,
      skippedCuratedCount: 0,
      skippedAlreadyAlignedCount: 0,
      failedLessons: [],
      error:
        error instanceof Error
          ? error.message
          : "Failed to regenerate MELCs lessons",
    };
  }
}
