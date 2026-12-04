-- AlterTable
ALTER TABLE "cached_lessons"
ADD COLUMN IF NOT EXISTS "target_lessons" INTEGER;

-- CreateTable
CREATE TABLE IF NOT EXISTS "subject_lesson_overrides" (
    "subjectSlug" TEXT NOT NULL,
    "targetLessons" INTEGER NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subject_lesson_overrides_pkey" PRIMARY KEY ("subjectSlug")
);
