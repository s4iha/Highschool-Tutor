import {
  canAccessLesson,
  canAccessSubject,
  getTierEntitlements,
  getTrialStatus,
  FREE_TIER_MAX_TRIAL_SUBJECTS,
  FREE_TIER_MAX_LESSONS_PER_SUBJECT,
} from "@/features/curriculum/utils/tier-guardrails";

describe("Tier Guardrails & Entitlement Logic", () => {
  describe("Free Tier Constraints", () => {
    it("should allow access to lessons 1, 2, and 3 for free tier users", () => {
      expect(canAccessLesson(1, false)).toBe(true);
      expect(canAccessLesson(2, false)).toBe(true);
      expect(canAccessLesson(3, false)).toBe(true);
    });

    it("should block access to lesson 4 and above for free tier users", () => {
      expect(canAccessLesson(4, false)).toBe(false);
      expect(canAccessLesson(8, false)).toBe(false);
      expect(canAccessLesson(12, false)).toBe(false);
    });

    it("should allow free users to access subjects up to the trial limit", () => {
      const enrolled = ["genmath", "earthsci"];
      expect(canAccessSubject(enrolled, "precalc", false)).toBe(true);
    });

    it("should block free users when reaching the max trial subjects limit of 3", () => {
      const enrolled = ["genmath", "earthsci", "precalc"];
      expect(canAccessSubject(enrolled, "bascalc", false)).toBe(false);
      // But allow access to already enrolled subject
      expect(canAccessSubject(enrolled, "genmath", false)).toBe(true);
    });

    it("should return correct entitlements metadata for free tier", () => {
      const entitlements = getTierEntitlements(false);
      expect(entitlements.isSubscribed).toBe(false);
      expect(entitlements.maxTrialSubjects).toBe(FREE_TIER_MAX_TRIAL_SUBJECTS);
      expect(entitlements.maxLessonsPerSubject).toBe(FREE_TIER_MAX_LESSONS_PER_SUBJECT);
      expect(entitlements.canAccessAllLessons).toBe(false);
      expect(entitlements.canAccessAllSubjects).toBe(false);
    });
  });

  describe("Premium Tier Entitlements", () => {
    it("should allow access to any lesson number for premium users", () => {
      expect(canAccessLesson(1, true)).toBe(true);
      expect(canAccessLesson(4, true)).toBe(true);
      expect(canAccessLesson(12, true)).toBe(true);
      expect(canAccessLesson(99, true)).toBe(true);
    });

    it("should allow access to any subject regardless of enrollment count for premium users", () => {
      const enrolled = ["s1", "s2", "s3", "s4", "s5"];
      expect(canAccessSubject(enrolled, "s6", true)).toBe(true);
    });

    it("should return correct entitlements metadata for premium tier", () => {
      const entitlements = getTierEntitlements(true);
      expect(entitlements.isSubscribed).toBe(true);
      expect(entitlements.canAccessAllLessons).toBe(true);
      expect(entitlements.canAccessAllSubjects).toBe(true);
      expect(entitlements.unlimitedAiTutor).toBe(true);
    });
  });

  describe("30-Day Free Trial Model (Task 024)", () => {
    it("should return active trial status for recently registered user", () => {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const status = getTrialStatus(yesterday, 30);

      expect(status.isTrialActive).toBe(true);
      expect(status.isExpired).toBe(false);
      expect(status.daysRemaining).toBe(29);
      expect(status.percentRemaining).toBeGreaterThan(90);
    });

    it("should return expired trial status for user registered beyond 30 days", () => {
      const thirtyOneDaysAgo = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
      const status = getTrialStatus(thirtyOneDaysAgo, 30);

      expect(status.isTrialActive).toBe(false);
      expect(status.isExpired).toBe(true);
      expect(status.daysRemaining).toBe(0);
      expect(status.hoursRemaining).toBe(0);
      expect(status.percentRemaining).toBe(0);
    });

    it("should allow access to all lessons and subjects when trial is active", () => {
      // Free user but trial is active: lesson 8 and above should be allowed
      expect(canAccessLesson(8, false, 3, true)).toBe(true);
      expect(canAccessLesson(12, false, 3, true)).toBe(true);

      // Subject enrollment limit bypassed during active trial
      const enrolled = ["s1", "s2", "s3", "s4", "s5"];
      expect(canAccessSubject(enrolled, "s6", false, 3, true)).toBe(true);
    });

    it("should block lesson 4+ and subject 4+ once trial expires without subscription", () => {
      expect(canAccessLesson(4, false, 3, false)).toBe(false);

      const enrolled = ["s1", "s2", "s3"];
      expect(canAccessSubject(enrolled, "s4", false, 3, false)).toBe(false);
    });

    it("should grant full entitlements when user has an active trial", () => {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const entitlements = getTierEntitlements(false, {
        userCreatedAt: yesterday,
        trialDurationDays: 30,
      });

      expect(entitlements.isTrialActive).toBe(true);
      expect(entitlements.canAccessAllLessons).toBe(true);
      expect(entitlements.canAccessAllSubjects).toBe(true);
      expect(entitlements.maxTrialSubjects).toBe(Infinity);
      expect(entitlements.maxLessonsPerSubject).toBe(Infinity);
      expect(entitlements.canAccessExamMode).toBe(true);
      expect(entitlements.canAccessTranslation).toBe(true);
      expect(entitlements.unlimitedAiTutor).toBe(false);
    });

    it("should revoke exam mode, translation, and lesson access once trial expires without subscription", () => {
      const twoMonthsAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
      const expired = getTierEntitlements(false, {
        userCreatedAt: twoMonthsAgo,
        trialDurationDays: 30,
      });

      expect(expired.isTrialActive).toBe(false);
      expect(expired.isHardLocked).toBe(true);
      expect(expired.canAccessExamMode).toBe(false);
      expect(expired.canAccessTranslation).toBe(false);
    });

    it("should grant exam mode, translation, and unlimited AI to paid subscribers and admins", () => {
      const paidEntitlements = getTierEntitlements(true);
      expect(paidEntitlements.canAccessExamMode).toBe(true);
      expect(paidEntitlements.canAccessTranslation).toBe(true);
      expect(paidEntitlements.unlimitedAiTutor).toBe(true);
    });
  });

  describe("Free Tier All-Access Mode Toggle & StudentTierMode (Feature 016)", () => {
    it("should resolve subscribed mode for paid subscribers and admins regardless of allowFreeTierAllAccess", () => {
      for (const allowFreeTierAllAccess of [true, false]) {
        const sub = getTierEntitlements(true, { allowFreeTierAllAccess });
        expect(sub.mode).toBe("subscribed");
        expect(sub.isHardLocked).toBe(false);
        expect(sub.canAccessExamMode).toBe(true);
        expect(sub.canAccessTranslation).toBe(true);
        expect(sub.canAccessAllLessons).toBe(true);

        const admin = getTierEntitlements(false, {
          isAdmin: true,
          allowFreeTierAllAccess,
        });
        expect(admin.mode).toBe("subscribed");
        expect(admin.isHardLocked).toBe(false);
        expect(admin.canAccessAllSubjects).toBe(true);
      }
    });

    it("should return persistent limited_free status with no expiration hard-lock when allowFreeTierAllAccess is false", () => {
      const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
      const statusOld = getTrialStatus(sixtyDaysAgo, 30, null, false);
      expect(statusOld.isTrialActive).toBe(false);
      expect(statusOld.isExpired).toBe(false);
      expect(statusOld.daysRemaining).toBe(0);
      expect(statusOld.hoursRemaining).toBe(0);
      expect(statusOld.percentRemaining).toBe(0);
      expect(statusOld.expiresAt.getTime()).toBe(0);

      const statusExpiredOverride = getTrialStatus(
        new Date(),
        30,
        { status: "EXPIRED" },
        false
      );
      expect(statusExpiredOverride.isTrialActive).toBe(false);
      expect(statusExpiredOverride.isExpired).toBe(false);

      const limited = getTierEntitlements(false, {
        allowFreeTierAllAccess: false,
        maxTrialSubjects: 3,
        maxLessonsPerSubject: 3,
        userCreatedAt: sixtyDaysAgo,
        trialDurationDays: 30,
        subscriptionOverride: { status: "EXPIRED" },
      });
      expect(limited.mode).toBe("limited_free");
      expect(limited.allowFreeTierAllAccess).toBe(false);
      expect(limited.isTrialActive).toBe(false);
      expect(limited.isExpired).toBe(false);
      expect(limited.isHardLocked).toBe(false);
      expect(limited.maxTrialSubjects).toBe(3);
      expect(limited.maxLessonsPerSubject).toBe(3);
      expect(limited.canAccessAllLessons).toBe(false);
      expect(limited.canAccessAllSubjects).toBe(false);
      expect(limited.canAccessExamMode).toBe(false);
      expect(limited.canAccessTranslation).toBe(false);
      expect(canAccessLesson(1, false, 3, false, false)).toBe(true);
      expect(canAccessLesson(3, false, 3, false, false)).toBe(true);
      expect(canAccessLesson(4, false, 3, false, false)).toBe(false);
      expect(canAccessSubject(["s1", "s2", "s3"], "s4", false, 3, false, false)).toBe(false);
      expect(canAccessSubject(["s1", "s2", "s3"], "s2", false, 3, false, false)).toBe(true);
    });

    it("should restore full_trial or trial_expired when allowFreeTierAllAccess is toggled back to true", () => {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const activeTrial = getTierEntitlements(false, {
        allowFreeTierAllAccess: true,
        userCreatedAt: yesterday,
        trialDurationDays: 30,
      });
      expect(activeTrial.mode).toBe("full_trial");
      expect(activeTrial.allowFreeTierAllAccess).toBe(true);
      expect(activeTrial.isHardLocked).toBe(false);
      expect(activeTrial.canAccessExamMode).toBe(true);
      expect(activeTrial.canAccessTranslation).toBe(true);

      const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
      const expiredTrial = getTierEntitlements(false, {
        allowFreeTierAllAccess: true,
        userCreatedAt: sixtyDaysAgo,
        trialDurationDays: 30,
      });
      expect(expiredTrial.mode).toBe("trial_expired");
      expect(expiredTrial.allowFreeTierAllAccess).toBe(true);
      expect(expiredTrial.isHardLocked).toBe(true);
      expect(expiredTrial.canAccessExamMode).toBe(false);
      expect(expiredTrial.canAccessTranslation).toBe(false);
    });
  });
});
