-- AlterTable
ALTER TABLE "admin_config" ADD COLUMN     "examDistributionStrategy" TEXT NOT NULL DEFAULT 'even';

-- AlterTable
ALTER TABLE "lesson_materials" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "payment_transactions" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "quiz_sessions" ADD COLUMN     "distributionStrategy" TEXT,
ADD COLUMN     "scope" TEXT NOT NULL DEFAULT 'lesson',
ALTER COLUMN "lessonNumber" DROP NOT NULL;

-- AlterTable
ALTER TABLE "subject_lesson_overrides" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- CreateIndex
CREATE INDEX "quiz_sessions_userId_subjectSlug_scope_completedAt_idx" ON "quiz_sessions"("userId", "subjectSlug", "scope", "completedAt");
