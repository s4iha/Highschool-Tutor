# Phase 1 Data Model: Free Tier All-Access Toggle, Consolidated Toolbars & Mobile Viewport Polish

**Feature Branch**: `016-free-tier-toggle-cta-mobile-centering`  
**Date**: 2026-12-17  
**Related Spec**: `specs/016-free-tier-toggle-cta-mobile-centering/spec.md`

---

## 1. Prisma Schema Extension (`prisma/schema.prisma`)

### 1.1 `AdminConfig` (`@@map("admin_config")`) — Additive Column

| Field | Prisma Type | SQL Type | Default | Description |
|---|---|---|---|---|
| `allowFreeTierAllAccess` | `Boolean` | `BOOLEAN NOT NULL` | `true` | Controls Free Tier behavior for unsubscribed non-admin accounts: `true` = time-limited Full-Access Trial (`trialDurationDays`) with hard-lock after expiry; `false` = persistent Limited Free Tier (no time-based expiration hard-lock, capped at `maxTrialSubjects` and `maxFreeLessons`, Exam Mode & regional dialects beyond English/Taglish gated). |

All existing columns on `AdminConfig` (`monthlyPricePhp`, `annualPricePhp`, `maxTrialSubjects` default `3`, `maxFreeLessons` default `3`, `targetLessonsPerSubject` default `8`, `trialDurationDays` default `30`, `availableQuestionCounts`, `examModeQuestionCount`, `examModeTimeLimitMinutes`, `examDistributionStrategy`, GCash/Maya fields, `enableAiTutorTrial`, `promoDiscountPercent`) remain unchanged.

### 1.2 Migration & Seed Discipline (Global Rule 10)
- **Tracked Migration Command**:
  ```powershell
  npx prisma migrate dev --name add_allow_free_tier_all_access
  ```
- **Generated Migration SQL (`prisma/migrations/<timestamp>_add_allow_free_tier_all_access/migration.sql`)**:
  ```sql
  -- AlterTable
  ALTER TABLE "admin_config" ADD COLUMN "allowFreeTierAllAccess" BOOLEAN NOT NULL DEFAULT true;
  ```
- **Idempotent Seeding (`prisma/seed.ts` & `scripts/ensure-admin.ts`)**:
  - `prisma.adminConfig.upsert({ where: { id: "default_config" }, update: {}, create: { ..., allowFreeTierAllAccess: true } })`
  - `update: {}` MUST remain empty so re-running seed or admin scripts never overwrites a live administrator's ON/OFF choice.
- **Forbidden**: `prisma db push` MUST NEVER be used for this change.

---

## 2. TypeScript & Zod Contract Shapes

### 2.1 `PublicConfig` (`features/settings/types/config.types.ts`)
- Add `allowFreeTierAllAccess: boolean;` to `PublicConfig`.
- Add `allowFreeTierAllAccess: true` to `DEFAULT_PUBLIC_CONFIG`.
- `getPublicPlatformConfig()` (`features/settings/lib/public-config.server.ts`) maps `allowFreeTierAllAccess: config.allowFreeTierAllAccess ?? true`.

### 2.2 `AdminConfigUpdateSchema` (`features/admin/schemas/adminSchemas.ts`)
- Extend `AdminConfigUpdateSchema` with:
  ```ts
  allowFreeTierAllAccess: z.boolean().optional(),
  ```
- `QuizGlobalSettingsSchema` intentionally does NOT include `allowFreeTierAllAccess` (preserving strict field isolation for Standard `ADMIN` quiz configuration).
- `AdminSettingsData` (`features/admin/hooks/useAdminPortal.ts`) adds `allowFreeTierAllAccess?: boolean;`.
- `DEFAULT_CONFIG` in `app/api/v1/admin/settings/route.ts` adds `allowFreeTierAllAccess: true`.

### 2.3 `TierEntitlements` & `TrialStatus` (`features/curriculum/utils/tier-guardrails.ts`)

```ts
export type StudentTierMode =
  | "subscribed"
  | "full_trial"
  | "trial_expired"
  | "limited_free";

export interface TierEntitlements {
  mode: StudentTierMode;
  allowFreeTierAllAccess: boolean;
  isSubscribed: boolean;
  isTrialActive: boolean;
  trialStatus?: TrialStatus;
  maxTrialSubjects: number;
  maxLessonsPerSubject: number;
  canAccessAllLessons: boolean;
  canAccessAllSubjects: boolean;
  unlimitedAiTutor: boolean;
  canAccessExamMode: boolean;
  canAccessTranslation: boolean;
  isHardLocked: boolean;
}
```

Updated helper signatures (backward-compatible defaults):
```ts
export function getTrialStatus(
  createdAt?: string | Date | null,
  trialDays: number = DEFAULT_TRIAL_DURATION_DAYS,
  subscriptionOverride?: SubscriptionTrialOverride | null,
  allowFreeTierAllAccess: boolean = true
): TrialStatus
```
And `getTierEntitlements`:
```ts
export function getTierEntitlements(
  isSubscribed: boolean = false,
  limits?: {
    isAdmin?: boolean;
    allowFreeTierAllAccess?: boolean;
    maxTrialSubjects?: number;
    maxLessonsPerSubject?: number;
    enableAiTutorTrial?: boolean;
    userCreatedAt?: string | Date | null;
    trialDurationDays?: number;
    subscriptionOverride?: SubscriptionTrialOverride | null;
  }
): TierEntitlements
```

---

## 3. Entitlement State Resolution Truth Table

| Account Type / Admin Toggle | `allowFreeTierAllAccess` | Account Age / `Subscription` Override | Resolved `mode` | `isTrialActive` | `isHardLocked` (`trialStatus.isExpired`) | Allowed Subjects (`canAccessSubject`) | Allowed Lessons (`canAccessLesson`) | Exam Mode (`canAccessExamMode`) | Dialects Beyond English & Taglish | AI Tutor (`askTutorAction`) |
|---|---|---|---|---|---|---|---|---|---|---|
| **Paid Active Pass** (`ACTIVE`, `expiresAt >= now`) | `true` or `false` | Any | `"subscribed"` | `false` | `false` | All (`Infinity`) | All (`Infinity`) | Allowed | Allowed | Unlimited (fair-use ceiling) |
| **Admin / Super Admin** | `true` or `false` | Any | `"subscribed"` | `false` | `false` | All (`Infinity`) | All (`Infinity`) | Allowed | Allowed | Unlimited |
| **Unsubscribed Student** (within window or `TRIAL` override active) | `true` (ON) | `age <= trialDurationDays` or `TRIAL` `expiresAt > now` | `"full_trial"` | `true` | `false` | All (`Infinity`) | All (`Infinity`) | Allowed | Allowed | 20 daily credits |
| **Unsubscribed Student** (window elapsed or `EXPIRED` override) | `true` (ON) | `age > trialDurationDays` or `EXPIRED` | `"trial_expired"` | `false` | `true` | Locked (`0`) | Locked (`0`) | Locked | Locked (English/Taglish free only if unblocked; lesson/tutor locked) | Locked (`TRIAL_EXPIRED`) |
| **Unsubscribed Student** (any account age, even `> 30d` or prior `EXPIRED` sub) | `false` (OFF) | Any (`createdAt` age ignored for expiry) | `"limited_free"` | `false` | `false` | Enrolled slugs + new slugs while `enrolled.length < maxTrialSubjects` (default `3`) | `lessonNumber <= maxFreeLessons` (default `3`, Lessons 1–3) | Locked (`EXAM_MODE_LOCKED`) | Locked (`DIALECT_PREMIUM_REQUIRED`; English & Taglish free) | 20 daily credits (no `TRIAL_EXPIRED` lockout) |

### Key State Transitions on Live Admin Toggle
1. **ON → OFF for Trial-Expired Student**:
   - Student previously saw `mode = "trial_expired"` (`isHardLocked = true`, `0` subjects/lessons).
   - Immediately upon `PATCH /api/v1/admin/settings { allowFreeTierAllAccess: false }`, `mode` becomes `"limited_free"`, `isHardLocked` becomes `false`, and the student regains read/download/Practice Quiz access to Lessons `1..maxFreeLessons` for their enrolled subjects (or up to `maxTrialSubjects` if fewer).
2. **ON → OFF for Trial Student Who Explored > `maxTrialSubjects` (e.g., 5 Subjects)**:
   - Previously enrolled 5 rows in `trial_subjects` remain accessible for Lessons `1..maxFreeLessons` (`enrolledSubjectSlugs.includes(targetSubjectSlug)` is `true` in `canAccessSubject`), while attempting to open or enroll in a 6th un-enrolled subject (`!enrolledSubjectSlugs.includes(slug) && enrolled.length >= maxTrialSubjects`) is blocked with the Upgrade Prompt.
3. **OFF → ON**:
   - Accounts within `trialDurationDays` immediately transition from `"limited_free"` to `"full_trial"` (unlocking all subjects, Lesson 4+, Exam Mode, and all dialects).
   - Accounts past `trialDurationDays` transition from `"limited_free"` to `"trial_expired"` (`isHardLocked = true`) until subscribed or granted a trial extension by Admin.
4. **Numeric Cap Adjustment While OFF (`maxTrialSubjects`, `maxFreeLessons`)**:
   - Raising or lowering `maxTrialSubjects` or `maxFreeLessons` immediately alters `canAccessSubject` / `canAccessLesson` enforcement and UI copy via `getPublicPlatformConfig()` and `usePublicConfigQuery`.
