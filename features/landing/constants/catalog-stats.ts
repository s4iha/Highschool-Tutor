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
  const maxFreeLessons = config?.maxFreeLessons ?? 3;
  const maxTrialSubjects = config?.maxTrialSubjects ?? 3;
  const allowFreeTierAllAccess = config?.allowFreeTierAllAccess ?? true;

  return {
    totalSubjects: String(UNIQUE_SUBJECT_COUNT),
    subjectSubtext: `${JHS_UNIQUE_SUBJECT_COUNT} JHS Core + ${SHS_UNIQUE_SUBJECT_COUNT} SHS Across ${TRACK_COUNT} Tracks`,
    practiceDrills: "100%",
    drillsSubtext: "Quizzes & lessons tailored to DepEd MELCs",
    lessonModules: String(targetLessons),
    modulesSubtext: "Structured lessons & quizzes per course",
    curriculumStandard: allowFreeTierAllAccess
      ? `${trialDays} Days`
      : `${maxTrialSubjects} Free Subjects`,
    standardSubtext: allowFreeTierAllAccess
      ? `₱0 upfront • ₱${monthlyPrice}/mo after trial`
      : `Lessons 1–${maxFreeLessons} Free • ₱${monthlyPrice}/mo Full Pass`,
    trialTerms: allowFreeTierAllAccess
      ? `${trialDays}-Day Free Pass`
      : "Limited Free Plan",
    trialSubtext: allowFreeTierAllAccess
      ? "₱0 upfront • No card required"
      : `Up to ${maxTrialSubjects} free subjects • No expiry`,
    targetLessonsPerSubject: targetLessons,
    trialDurationDays: trialDays,
    monthlyPricePhp: monthlyPrice,
    annualPricePhp: config?.annualPricePhp ?? 2999,
    allowFreeTierAllAccess,
  };
}

export const CATALOG_BASELINE_STATS: CatalogBaselineStats =
  buildCatalogStatsFromConfig();

export function buildTrialAndPricingPolicy(config?: Partial<PublicConfig>) {
  const trialDays = config?.trialDurationDays ?? 30;
  const monthlyPrice = config?.monthlyPricePhp ?? 299;
  const allowFreeTierAllAccess = config?.allowFreeTierAllAccess ?? true;
  return {
    allowFreeTierAllAccess,
    trialDays,
    trialPricePhp: 0,
    isCreditCardRequired: false,
    postTrialMonthlyPhp: monthlyPrice,
    paymentMethods: ["GCash", "Maya", "Card"] as const,
    cancelPolicy: "Cancel anytime with zero fees",
    microcopy: "₱0 upfront • No credit card required • Cancel anytime",
    primaryCtaLabel: allowFreeTierAllAccess
      ? `Start ${trialDays}-Day Free Trial`
      : "Start Free Account",
    primaryCtaHref: "/login",
  };
}

export const TRIAL_AND_PRICING_POLICY = buildTrialAndPricingPolicy();
