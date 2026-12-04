import { notFound } from "next/navigation";
import { TrackDetail } from "@/features/landing/components";
import { TRACKS_DATA } from "@/features/landing/constants/tracks-data";
import {
  getAllSubjectLessonOverridesMap,
  getPublicPlatformConfig,
} from "@/features/settings/lib/public-config.server";
import {
  JsonLd,
  buildCourseSchema,
  buildBreadcrumbSchema,
  buildPageMetadata,
} from "@/features/seo";

export const dynamic = "force-dynamic";

interface TrackPageProps {
  params: Promise<{
    id: string;
  }>;
}

export function generateStaticParams() {
  return Object.keys(TRACKS_DATA).map((id) => ({
    id,
  }));
}

export async function generateMetadata({ params }: TrackPageProps) {
  const { id } = await params;
  const track = TRACKS_DATA[id];

  if (!track) {
    return buildPageMetadata({
      title: "Track Not Found",
      description: "Academic track not found.",
      path: `/tracks/${id}`,
      noIndex: true,
    });
  }

  return buildPageMetadata({
    title: `${track.name} (${track.grades})`,
    description: track.overview,
    path: `/tracks/${id}`,
  });
}

export default async function TrackPage({ params }: TrackPageProps) {
  const { id } = await params;
  const track = TRACKS_DATA[id];

  if (!track) {
    notFound();
  }

  const [publicConfig, overrides] = await Promise.all([
    getPublicPlatformConfig(),
    getAllSubjectLessonOverridesMap(),
  ]);

  const courseSchema = buildCourseSchema(track);
  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Home", path: "/" },
    { name: "Academic Tracks & Strands", path: "/tracks" },
    { name: `${track.name} (${track.grades})`, path: `/tracks/${id}` },
  ]);

  return (
    <>
      <JsonLd schema={courseSchema} />
      <JsonLd schema={breadcrumbSchema} />
      <TrackDetail
        trackId={id}
        initialTargetLessons={publicConfig.targetLessonsPerSubject}
        subjectOverrides={overrides}
      />
    </>
  );
}
