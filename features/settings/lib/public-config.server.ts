import { prisma } from "@/lib/prisma";
import { normalizeMelcSubjectSlug } from "@/features/curriculum/utils/melcs-registry";
import type { ExamDistributionStrategy } from "@/features/curriculum/types/quiz-session.types";
import {
  DEFAULT_PUBLIC_CONFIG,
  type PublicConfig,
} from "../types/config.types";

const VALID_STRATEGIES = new Set<ExamDistributionStrategy>(["even", "melc_weighted", "random"]);

export function normalizeExamDistributionStrategy(
  raw: unknown
): ExamDistributionStrategy {
  if (typeof raw === "string" && VALID_STRATEGIES.has(raw as ExamDistributionStrategy)) {
    return raw as ExamDistributionStrategy;
  }
  return "even";
}

/**
 * Fetches authoritative global platform settings from AdminConfig, falling back
 * to DEFAULT_PUBLIC_CONFIG on cold start or DB unavailability.
 */
export async function getPublicPlatformConfig(): Promise<PublicConfig> {
  try {
    const config = await prisma.adminConfig.findFirst({
      orderBy: { updatedAt: "desc" },
    });

    if (!config) {
      return { ...DEFAULT_PUBLIC_CONFIG };
    }

    return {
      monthlyPricePhp: config.monthlyPricePhp,
      annualPricePhp: config.annualPricePhp,
      maxTrialSubjects: config.maxTrialSubjects,
      maxFreeLessons: config.maxFreeLessons,
      targetLessonsPerSubject: config.targetLessonsPerSubject,
      trialDurationDays: config.trialDurationDays,
      availableQuestionCounts: config.availableQuestionCounts ?? "5, 10, 15, 20",
      examModeQuestionCount: config.examModeQuestionCount ?? 30,
      examModeTimeLimitMinutes: config.examModeTimeLimitMinutes ?? 60,
      examDistributionStrategy: normalizeExamDistributionStrategy(
        (config as { examDistributionStrategy?: unknown }).examDistributionStrategy
      ),
      gcashReceiverNumber: config.gcashReceiverNumber,
      gcashAccountName: config.gcashAccountName,
      mayaReceiverNumber: config.mayaReceiverNumber,
      mayaAccountName: config.mayaAccountName,
      enableAiTutorTrial: config.enableAiTutorTrial,
      promoDiscountPercent: config.promoDiscountPercent,
      allowFreeTierAllAccess: config.allowFreeTierAllAccess ?? true,
    };
  } catch (error) {
    console.warn("Error fetching public platform config, using defaults:", error);
    return { ...DEFAULT_PUBLIC_CONFIG };
  }
}

/**
 * Resolves effective lesson count for a subject:
 * 1. Canonical SubjectLessonOverride (if set)
 * 2. Global AdminConfig.targetLessonsPerSubject
 * 3. Default 8
 */
export async function resolveEffectiveTargetLessons(
  subjectSlug: string
): Promise<{
  targetLessons: number;
  globalDefault: number;
  isOverride: boolean;
  canonicalSlug: string;
}> {
  const canonicalSlug = normalizeMelcSubjectSlug(subjectSlug);
  try {
    const [override, config] = await Promise.all([
      prisma.subjectLessonOverride?.findUnique
        ? prisma.subjectLessonOverride.findUnique({
            where: { subjectSlug: canonicalSlug },
          })
        : Promise.resolve(null),
      prisma.adminConfig?.findFirst
        ? prisma.adminConfig.findFirst({
            orderBy: { updatedAt: "desc" },
            select: { targetLessonsPerSubject: true },
          })
        : Promise.resolve(null),
    ]);

    const globalDefault = Math.max(
      1,
      Math.min(30, config?.targetLessonsPerSubject ?? 8)
    );
    if (override) {
      return {
        targetLessons: Math.max(1, Math.min(30, override.targetLessons)),
        globalDefault,
        isOverride: true,
        canonicalSlug,
      };
    }

    return {
      targetLessons: globalDefault,
      globalDefault,
      isOverride: false,
      canonicalSlug,
    };
  } catch (error) {
    console.warn("Failed to resolve effective targetLessons, using 8:", error);
    return {
      targetLessons: 8,
      globalDefault: 8,
      isOverride: false,
      canonicalSlug,
    };
  }
}

export async function getAllSubjectLessonOverridesMap(): Promise<
  Record<string, number>
> {
  try {
    const rows = await prisma.subjectLessonOverride.findMany({
      orderBy: { subjectSlug: "asc" },
    });
    const out: Record<string, number> = {};
    for (const row of rows) {
      out[row.subjectSlug] = row.targetLessons;
    }
    return out;
  } catch {
    return {};
  }
}
