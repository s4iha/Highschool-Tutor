import prisma from "@/lib/prisma";
import { isAdminRole } from "@/features/auth/lib/rbac";
import {
  canAccessExamMode,
  canAccessSubject,
  FREE_TIER_MAX_LESSONS_PER_SUBJECT,
  FREE_TIER_MAX_TRIAL_SUBJECTS,
  getTrialStatus,
  type SubscriptionTrialOverride,
  type TrialStatus,
} from "./tier-guardrails";

export interface SessionAccessUser {
  id: string;
  role?: string | null;
  createdAt?: string | Date | null;
  subscription?: SubscriptionTrialOverride | null;
}

export interface CurriculumAccessContext {
  isAdmin: boolean;
  isSubscribed: boolean;
  enrolledSlugs: string[];
  allowFreeTierAllAccess: boolean;
  maxTrialSubjects: number;
  maxFreeLessons: number;
  trialDurationDays: number;
  trialStatus: TrialStatus;
  isEntitledToExam: boolean;
}

export async function resolveCurriculumAccessContext(
  sessionUser: SessionAccessUser | null | undefined
): Promise<CurriculumAccessContext> {
  const isAdmin = isAdminRole(sessionUser?.role);

  let hasActiveSub = false;
  let enrolledSlugs: string[] = [];
  let allowFreeTierAllAccess = true;
  let maxTrialSubjects = FREE_TIER_MAX_TRIAL_SUBJECTS;
  let maxFreeLessons = FREE_TIER_MAX_LESSONS_PER_SUBJECT;
  let trialDurationDays = 30;

  try {
    const [activeSub, enrolledRows, adminConfig] = await Promise.all([
      !isAdmin && sessionUser?.id
        ? prisma.subscription.findFirst({
            where: {
              userId: sessionUser.id,
              status: "ACTIVE",
              expiresAt: { gte: new Date() },
            },
            select: { id: true },
          })
        : Promise.resolve(null),
      !isAdmin && sessionUser?.id
        ? prisma.trialSubject.findMany({
            where: { userId: sessionUser.id },
            select: { subjectSlug: true },
          })
        : Promise.resolve([]),
      prisma.adminConfig.findFirst({
        select: {
          allowFreeTierAllAccess: true,
          maxTrialSubjects: true,
          maxFreeLessons: true,
          trialDurationDays: true,
        },
      }),
    ]);

    hasActiveSub = Boolean(activeSub);
    enrolledSlugs = enrolledRows.map((row) => row.subjectSlug);
    if (typeof adminConfig?.allowFreeTierAllAccess === "boolean") {
      allowFreeTierAllAccess = adminConfig.allowFreeTierAllAccess;
    }
    if (
      typeof adminConfig?.maxTrialSubjects === "number" &&
      adminConfig.maxTrialSubjects >= 1
    ) {
      maxTrialSubjects = adminConfig.maxTrialSubjects;
    }
    if (
      typeof adminConfig?.maxFreeLessons === "number" &&
      adminConfig.maxFreeLessons >= 1
    ) {
      maxFreeLessons = adminConfig.maxFreeLessons;
    }
    if (
      typeof adminConfig?.trialDurationDays === "number" &&
      adminConfig.trialDurationDays >= 1
    ) {
      trialDurationDays = adminConfig.trialDurationDays;
    }
  } catch (err) {
    console.warn("Failed to resolve curriculum access context:", err);
  }

  const isSubscribed = isAdmin || hasActiveSub;
  const trialStatus = getTrialStatus(
    sessionUser?.createdAt,
    trialDurationDays,
    sessionUser?.subscription,
    allowFreeTierAllAccess
  );
  const isEntitledToExam = canAccessExamMode(
    isSubscribed,
    isAdmin,
    trialStatus.isTrialActive
  );

  return {
    isAdmin,
    isSubscribed,
    enrolledSlugs,
    allowFreeTierAllAccess,
    maxTrialSubjects,
    maxFreeLessons,
    trialDurationDays,
    trialStatus,
    isEntitledToExam,
  };
}

export function isSubjectAccessAllowed(
  ctx: CurriculumAccessContext,
  subjectSlug: string,
  hasAuthenticatedUser: boolean
): boolean {
  if (!hasAuthenticatedUser) return true;
  return canAccessSubject(
    ctx.enrolledSlugs,
    subjectSlug,
    ctx.isSubscribed,
    ctx.maxTrialSubjects,
    ctx.trialStatus.isTrialActive,
    ctx.trialStatus.isExpired
  );
}
