import {
  JHS_UNIQUE_SUBJECT_COUNT,
  SHS_UNIQUE_SUBJECT_COUNT,
  TRACK_COUNT,
  UNIQUE_SUBJECT_COUNT,
} from "@/features/curriculum/utils/curriculum-data";
import type { PublicConfig } from "@/features/settings/types/config.types";
import type { CatalogBaselineStats, LandingStatsData } from "../types/landing.types";

export function buildCatalogStatsFromConfig(
  config?: Partial<PublicConfig>
): LandingStatsData {
  const targetLessons = config?.targetLessonsPerSubject ?? 8;
  const trialDays = config?.trialDurationDays ?? 30;
  const monthlyPrice = config?.monthlyPricePhp ?? 299;

  return {
    totalSubjects: String(UNIQUE_SUBJECT_COUNT),
    subjectSubtext: `${JHS_UNIQUE_SUBJECT_COUNT} JHS Core + ${SHS_UNIQUE_SUBJECT_COUNT} SHS Across ${TRACK_COUNT} Tracks`,
    practiceDrills: "100%",
    drillsSubtext: "Quizzes & lessons tailored to DepEd MELCs",
    lessonModules: String(targetLessons),
    modulesSubtext: "Structured lessons & quizzes per course",
    curriculumStandard: `${trialDays} Days`,
    standardSubtext: `₱0 upfront • ₱${monthlyPrice}/mo after trial`,
    trialTerms: `${trialDays}-Day Free Pass`,
    trialSubtext: "₱0 upfront • No card required",
    targetLessonsPerSubject: targetLessons,
    trialDurationDays: trialDays,
    monthlyPricePhp: monthlyPrice,
    annualPricePhp: config?.annualPricePhp ?? 2999,
  };
}

export const CATALOG_BASELINE_STATS: CatalogBaselineStats =
  buildCatalogStatsFromConfig();

export function buildTrialAndPricingPolicy(config?: Partial<PublicConfig>) {
  const trialDays = config?.trialDurationDays ?? 30;
  const monthlyPrice = config?.monthlyPricePhp ?? 299;
  return {
    trialDays,
    trialPricePhp: 0,
    isCreditCardRequired: false,
    postTrialMonthlyPhp: monthlyPrice,
    paymentMethods: ["GCash", "Maya", "Card"] as const,
    cancelPolicy: "Cancel anytime with zero fees",
    microcopy: "₱0 upfront • No credit card required • Cancel anytime",
    primaryCtaLabel: `Start ${trialDays}-Day Free Trial`,
    primaryCtaHref: "/login",
  };
}

export const TRIAL_AND_PRICING_POLICY = buildTrialAndPricingPolicy();
