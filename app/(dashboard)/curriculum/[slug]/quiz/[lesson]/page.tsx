import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/features/auth/lib/session";
import { SUBJECT_BY_SLUG } from "@/features/curriculum/utils/curriculum-data";
import { canAccessLesson } from "@/features/curriculum/utils/tier-guardrails";
import {
  isSubjectAccessAllowed,
  resolveCurriculumAccessContext,
} from "@/features/curriculum/utils/tier-access.server";
import { QuizRunner } from "@/features/curriculum/components/QuizRunner";
import { CurriculumGuard } from "@/features/curriculum/components/CurriculumGuard";

interface QuizPageProps {
  params: Promise<{
    slug: string;
    lesson: string;
  }>;
  searchParams?: Promise<{
    session?: string;
    sessionId?: string;
    mode?: string;
    count?: string;
  }>;
}

export async function generateMetadata({ params }: QuizPageProps) {
  const { slug, lesson } = await params;
  const subject = SUBJECT_BY_SLUG.get(slug);
  const lessonNumber = parseInt(lesson, 10);

  if (!subject || isNaN(lessonNumber)) {
    return { title: "Quiz - HighSchool Tutor" };
  }

  return {
    title: `Lesson ${lessonNumber} Quiz • ${subject.name} - HighSchool Tutor`,
    description: `Practice and test your knowledge on Lesson ${lessonNumber} of ${subject.name} with AI Socratic assistance.`,
  };
}

export default async function LessonQuizPage({ params, searchParams }: QuizPageProps) {
  const { slug, lesson } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const subject = SUBJECT_BY_SLUG.get(slug);
  const lessonNumber = parseInt(lesson, 10);

  if (!subject || isNaN(lessonNumber) || lessonNumber < 1 || lessonNumber > 24) {
    notFound();
  }

  const initialSessionId = resolvedSearchParams.session || resolvedSearchParams.sessionId;
  if (resolvedSearchParams.mode === "exam" && !initialSessionId) {
    redirect(`/curriculum/${slug}/exam`);
  }

  // Server-side paywall security guardrail: enforce subject cap & lesson tier access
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
    <div className="container mx-auto max-w-7xl px-0 sm:px-6">
      <CurriculumGuard>
        <QuizRunner
          subject={subject}
          lessonNumber={lessonNumber}
          scope="lesson"
          initialSessionId={initialSessionId}
        />
      </CurriculumGuard>
    </div>
  );
}
