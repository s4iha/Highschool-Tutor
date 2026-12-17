"use server";

import { prisma } from "@/lib/prisma";
import { AppRole } from "@prisma/client";
import { getPublicPlatformConfig } from "@/features/settings/lib/public-config.server";
import { buildCatalogStatsFromConfig } from "../constants/catalog-stats";
import type { LandingStatsResponse } from "../types/landing.types";

/**
 * Server Action to fetch landing page statistics merged with live AdminConfig
 * (`trialDurationDays`, `monthlyPricePhp`, `targetLessonsPerSubject`) and
 * authoritative catalog/MELCs totals.
 */
export async function getLandingStatsAction(): Promise<LandingStatsResponse> {
  const publicConfig = await getPublicPlatformConfig();
  const baseStats = buildCatalogStatsFromConfig(publicConfig);

  try {
    const [liveStudents, studyQuizzesCount, termExamsCount] = await Promise.all([
      prisma.user.count({
        where: {
          roles: {
            some: {
              role: AppRole.STUDENT,
            },
          },
        },
      }),
      prisma.quizAttempt.count({
        where: { mode: { not: "exam" } },
      }),
      prisma.quizSession?.count
        ? prisma.quizSession.count({
            where: {
              scope: "term",
              mode: "exam",
              completedAt: { not: null },
            },
          })
        : Promise.resolve(0),
    ]);

    const liveQuizzesTaken = studyQuizzesCount + termExamsCount;

    if (liveStudents > 0 || liveQuizzesTaken > 0) {
      return {
        success: true,
        source: "live",
        data: {
          ...baseStats,
          liveStudents,
          liveQuizzesTaken,
        },
      };
    }

    return {
      success: true,
      source: "catalog_fallback",
      data: baseStats,
    };
  } catch (error) {
    console.warn("Unable to fetch live landing stats, falling back to catalog baseline:", error);
    return {
      success: true,
      source: "catalog_fallback",
      data: baseStats,
      error: error instanceof Error ? error.message : "Database query failed",
    };
  }
}
