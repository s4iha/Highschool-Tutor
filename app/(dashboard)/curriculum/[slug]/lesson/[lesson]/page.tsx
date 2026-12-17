import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/features/auth/lib/session";
import { SUBJECT_BY_SLUG } from "@/features/curriculum/utils/curriculum-data";
import { canAccessLesson } from "@/features/curriculum/utils/tier-guardrails";
import {
  isSubjectAccessAllowed,
  resolveCurriculumAccessContext,
} from "@/features/curriculum/utils/tier-access.server";
import { CurriculumGuard } from "@/features/curriculum/components/CurriculumGuard";
import { LessonReaderView } from "@/features/curriculum/components/LessonReaderView";

interface LessonReaderPageProps {
  params: Promise<{
    slug: string;
    lesson: string;
  }>;
}

export async function generateMetadata({ params }: LessonReaderPageProps) {
  const { slug, lesson } = await params;
  const subject = SUBJECT_BY_SLUG.get(slug);
  const lessonNumber = parseInt(lesson, 10);

  if (!subject || isNaN(lessonNumber) || lessonNumber < 1 || lessonNumber > 30) {
    return { title: "Lesson Guide - HighSchool Tutor" };
  }

  return {
    title: `Lesson ${lessonNumber} • ${subject.name} - HighSchool Tutor`,
    description: `Comprehensive DepEd MELCs study guide for Lesson ${lessonNumber} of ${subject.name} (${subject.grade} — ${subject.term}).`,
  };
}

export default async function SubjectLessonReaderPage({
  params,
}: LessonReaderPageProps) {
  const { slug, lesson } = await params;
  const subject = SUBJECT_BY_SLUG.get(slug);
  const lessonNumber = parseInt(lesson, 10);

  if (!subject || isNaN(lessonNumber) || lessonNumber < 1 || lessonNumber > 30) {
    notFound();
  }

  const sessionUser = await getCurrentUser();
  const ctx = await resolveCurriculumAccessContext(sessionUser);

  if (!isSubjectAccessAllowed(ctx, slug, Boolean(sessionUser?.id))) {
    redirect(`/curriculum/${slug}?upgrade=true&subjectLimit=true`);
  }

  if (
    !canAccessLesson(
      lessonNumber,
      ctx.isSubscribed,
      ctx.maxFreeLessons,
      ctx.trialStatus.isTrialActive,
      ctx.trialStatus.isExpired
    )
  ) {
    redirect(`/curriculum/${slug}?upgrade=true&lesson=${lessonNumber}`);
  }

  return (
    <CurriculumGuard>
      <LessonReaderView subject={subject} lessonNumber={lessonNumber} />
    </CurriculumGuard>
  );
}
