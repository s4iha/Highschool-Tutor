import { redirect } from "next/navigation";
import { getCurrentUser } from "@/features/auth/lib/session";
import { isAdminRole } from "@/features/auth/lib/rbac";
import { buildPageMetadata } from "@/features/seo";
import { getPublicPlatformConfig } from "@/features/settings/lib/public-config.server";
import { getLandingStatsAction } from "@/features/landing/actions/get-landing-stats.action";
import {
  HeroSection,
  StatsBar,
  AboutSection,
  MelcsAlignmentSection,
  AcademicWorkflowDemo,
  CategorySection,
  PopularSubjectsSection,
  TrialNoticeSection,
  CtaBanner,
} from "@/features/landing/components";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "HighSchool Tutor - DepEd K-12 AI Learning Platform",
  description:
    "Master Junior and Senior High School subjects with DepEd MELCs-aligned lessons, practice quizzes, and real-time Google Gemini Socratic tutoring.",
  path: "/",
});

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user) {
    if (isAdminRole(user.role)) {
      redirect("/admin");
    }
    redirect("/dashboard");
  }

  const [publicConfig, landingStats] = await Promise.all([
    getPublicPlatformConfig(),
    getLandingStatsAction(),
  ]);

  return (
    <div className="flex flex-col overflow-x-clip">
      {/* 1. Hero Experience (PLG Value Proposition & Dynamic Trial CTA) */}
      <HeroSection initialConfig={publicConfig} />

      {/* 2. Stats Bar (Verified Curriculum Realities & Live Config) */}
      <StatsBar initialData={landingStats.data} />

      {/* 3. Problem & Solution Framing */}
      <AboutSection initialConfig={publicConfig} />

      {/* 4. Official DepEd MELCs Alignment Showcase */}
      <MelcsAlignmentSection />

      {/* 5. Consolidated 5-Step Learning Pipeline */}
      <AcademicWorkflowDemo initialConfig={publicConfig} />

      {/* 6. Academic Tracks & Strands (All 9 DepEd Tracks) */}
      <CategorySection initialConfig={publicConfig} />

      {/* 7. Popular High School Subjects */}
      <PopularSubjectsSection />

      {/* 8. Dynamic Free Trial & Transparent Subscription Pricing */}
      <TrialNoticeSection initialConfig={publicConfig} />

      {/* 9. Final High-Converting Trial Action Push */}
      <CtaBanner initialConfig={publicConfig} />
    </div>
  );
}
