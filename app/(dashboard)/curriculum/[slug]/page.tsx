import { notFound } from "next/navigation";
import { getCurrentUser } from "@/features/auth/lib/session";
import { SUBJECT_BY_SLUG } from "@/features/curriculum/utils/curriculum-data";
import { LessonList } from "@/features/curriculum/components/LessonList";
import { CurriculumGuard } from "@/features/curriculum/components/CurriculumGuard";
import {
  isSubjectAccessAllowed,
  resolveCurriculumAccessContext,
} from "@/features/curriculum/utils/tier-access.server";

interface SubjectPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export async function generateMetadata({ params }: SubjectPageProps) {
  const { slug } = await params;
  const subject = SUBJECT_BY_SLUG.get(slug);

  if (!subject) {
    return { title: "Subject Not Found - HighSchool Tutor" };
  }

  return {
    title: `${subject.name} (${subject.grade}) - HighSchool Tutor`,
    description: `Master ${subject.name} competencies for ${subject.grade} (${subject.term}) with DepEd curriculum modules and Gemini AI tutoring.`,
  };
}

export default async function SubjectLessonsPage({ params }: SubjectPageProps) {
  const { slug } = await params;
  const subject = SUBJECT_BY_SLUG.get(slug);

  if (!subject) {
    notFound();
  }

  const sessionUser = await getCurrentUser();
  const ctx = await resolveCurriculumAccessContext(sessionUser);
  const isSubjectLocked = !isSubjectAccessAllowed(ctx, slug, Boolean(sessionUser?.id));

  return (
    <div className="container mx-auto max-w-7xl px-4 sm:px-6">
      <CurriculumGuard>
        <LessonList
          subject={subject}
          isSubscribed={ctx.isSubscribed}
          isSubjectLocked={isSubjectLocked}
          enrolledSubjectsCount={ctx.enrolledSlugs.length}
          maxTrialSubjects={ctx.maxTrialSubjects}
        />
      </CurriculumGuard>
    </div>
  );
}
