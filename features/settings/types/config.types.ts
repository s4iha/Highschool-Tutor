export interface PublicConfig {
  monthlyPricePhp: number;
  annualPricePhp: number;
  maxTrialSubjects: number;
  maxFreeLessons: number;
  targetLessonsPerSubject: number;
  trialDurationDays: number;
  availableQuestionCounts: string;
  examModeQuestionCount: number;
  examModeTimeLimitMinutes: number;
  gcashReceiverNumber: string;
  gcashAccountName: string;
  mayaReceiverNumber: string;
  mayaAccountName: string;
  enableAiTutorTrial: boolean;
  promoDiscountPercent: number;
}

export const DEFAULT_PUBLIC_CONFIG: PublicConfig = {
  monthlyPricePhp: 299,
  annualPricePhp: 2999,
  maxTrialSubjects: 3,
  maxFreeLessons: 3,
  targetLessonsPerSubject: 8,
  trialDurationDays: 30,
  availableQuestionCounts: "5, 10, 15, 20",
  examModeQuestionCount: 30,
  examModeTimeLimitMinutes: 60,
  gcashReceiverNumber: "0917-888-4321",
  gcashAccountName: "HIGHSCHOOL TUTOR PH",
  mayaReceiverNumber: "0918-999-8765",
  mayaAccountName: "HIGHSCHOOL TUTOR PH",
  enableAiTutorTrial: true,
  promoDiscountPercent: 20,
};
