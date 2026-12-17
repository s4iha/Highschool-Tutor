import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/features/auth/lib/session";
import { SUBJECT_BY_SLUG } from "@/features/curriculum/utils/curriculum-data";
import {
  isSubjectAccessAllowed,
  resolveCurriculumAccessContext,
} from "@/features/curriculum/utils/tier-access.server";
import { QuizRunner } from "@/features/curriculum/components/QuizRunner";
import { CurriculumGuard } from "@/features/curriculum/components/CurriculumGuard";

interface ExamPageProps {
  params: Promise<{
    slug: string;
  }>;
  searchParams?: Promise<{
    session?: string;
    sessionId?: string;
  }>;
}

export async function generateMetadata({ params }: ExamPageProps) {
  const { slug } = await params;
  const subject = SUBJECT_BY_SLUG.get(slug);

  if (!subject) {
    return { title: "Exam - HighSchool Tutor" };
  }

  const examLabel =
    subject.level === "Senior High School" ? "Semester Exam" : "Quarterly Exam";

  return {
    title: `${examLabel} • ${subject.name} - HighSchool Tutor`,
    description: `Take the ${examLabel} covering all lessons in ${subject.name} (${subject.grade} — ${subject.term}).`,
  };
}

export default async function SubjectTermExamPage({
  params,
  searchParams,
}: ExamPageProps) {
  const { slug } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const subject = SUBJECT_BY_SLUG.get(slug);

  if (!subject) {
    notFound();
  }

  const sessionUser = await getCurrentUser();
  const ctx = await resolveCurriculumAccessContext(sessionUser);

  if (!isSubjectAccessAllowed(ctx, slug, Boolean(sessionUser?.id))) {
    redirect(`/curriculum/${slug}?upgrade=true&subjectLimit=true`);
  }

  if (!ctx.isEntitledToExam) {
    redirect(`/curriculum/${slug}?upgrade=true&exam=true`);
  }

  const initialSessionId =
    resolvedSearchParams.session || resolvedSearchParams.sessionId;

  return (
    <div className="container mx-auto max-w-7xl px-0 sm:px-6">
      <CurriculumGuard>
        <QuizRunner
          subject={subject}
          scope="term"
          initialSessionId={initialSessionId}
        />
      </CurriculumGuard>
    </div>
  );
}
