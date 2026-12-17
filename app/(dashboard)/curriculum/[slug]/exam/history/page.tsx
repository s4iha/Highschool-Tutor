import { notFound } from "next/navigation";
import { getCurrentUser } from "@/features/auth/lib/session";
import { SUBJECT_BY_SLUG } from "@/features/curriculum/utils/curriculum-data";
import { resolveCurriculumAccessContext } from "@/features/curriculum/utils/tier-access.server";
import { CurriculumGuard } from "@/features/curriculum/components/CurriculumGuard";
import { ExamHistoryView } from "@/features/curriculum/components/ExamHistoryView";

interface ExamHistoryPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export async function generateMetadata({ params }: ExamHistoryPageProps) {
  const { slug } = await params;
  const subject = SUBJECT_BY_SLUG.get(slug);

  if (!subject) {
    return { title: "Exam History - HighSchool Tutor" };
  }

  const examLabel =
    subject.level === "Senior High School"
      ? "Semester Exam History"
      : "Quarterly Exam History";

  return {
    title: `${examLabel} • ${subject.name} - HighSchool Tutor`,
    description: `Review past ${subject.name} exam scores, DepEd DO 015 s. 2026 transmuted grades, and itemized answer explanations.`,
  };
}

export default async function SubjectExamHistoryPage({
  params,
}: ExamHistoryPageProps) {
  const { slug } = await params;
  const subject = SUBJECT_BY_SLUG.get(slug);

  if (!subject) {
    notFound();
  }

  const sessionUser = await getCurrentUser();
  const ctx = await resolveCurriculumAccessContext(sessionUser);
  const isEntitledToExam = ctx.isEntitledToExam;

  return (
    <CurriculumGuard>
      <ExamHistoryView subject={subject} isEntitledToExam={isEntitledToExam} />
    </CurriculumGuard>
  );
}
