"use client";

import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  ChevronRight,
  BookMarked,
  BrainCircuit,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { usePublicConfigQuery } from "@/features/settings";
import {
  TRACKS_DATA,
  getTrackCanonicalSubjects,
  type TrackData,
} from "@/features/landing/constants/tracks-data";

export { TRACKS_DATA, type TrackData };

const TRACK_SUBJECTS_URL_MAP: Record<string, string> = {
  "junior-high-core": "/subjects?level=JHS",
  "stem-strand": "/subjects?track=STEM",
  "abm-strand": "/subjects?track=ABM",
  "humss-strand": "/subjects?track=HUMSS",
  "shs-core": "/subjects?level=SHS&track=Core",
  "gas-strand": "/subjects?track=GAS",
  "tvl-track": "/subjects?track=TVL",
  "arts-design-track": "/subjects?track=Arts+%26+Design",
  "sports-track": "/subjects?track=Sports",
};

interface TrackDetailProps {
  trackId: string;
  initialTargetLessons?: number;
  subjectOverrides?: Record<string, number>;
}

export function TrackDetail({
  trackId,
  initialTargetLessons,
  subjectOverrides = {},
}: TrackDetailProps) {
  const track = TRACKS_DATA[trackId];
  const { data: publicConfig } = usePublicConfigQuery();
  const effectiveLessons =
    initialTargetLessons ?? publicConfig?.targetLessonsPerSubject ?? 8;

  if (!track) {
    return notFound();
  }

  const canonicalSubjects = getTrackCanonicalSubjects(
    trackId,
    effectiveLessons,
    subjectOverrides
  );
  const totalMelcsInTrack = canonicalSubjects.reduce(
    (sum, s) => sum + s.melcCount,
    0
  );
  const subjectsHref = TRACK_SUBJECTS_URL_MAP[trackId] ?? "/subjects";

  return (
    <div className="min-h-screen pb-20 pt-8 sm:pt-12 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Navigation Breadcrumb & Back */}
        <div className="flex items-center justify-between">
          <Link
            href="/#categories"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors group"
          >
            <ArrowLeft className="size-4 group-hover:-translate-x-1 transition-transform" />
            <span>Back to All Academic Strands</span>
          </Link>

          <Badge
            variant="outline"
            className={`${track.pill} border-0 text-xs font-bold px-3 py-1`}
          >
            {track.badge}
          </Badge>
        </div>

        {/* Hero Header Card */}
        <div className="relative overflow-hidden rounded-3xl bg-card border border-border p-6 sm:p-10 shadow-lg">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="space-y-4 max-w-3xl">
              <div>
                <h1 className="text-2xl sm:text-4xl font-black text-foreground font-heading tracking-tight">
                  {track.name}
                </h1>
                <p className="text-xs sm:text-sm font-bold text-muted-foreground mt-1">
                  DepEd K-12 Curriculum • {track.grades} •{" "}
                  {totalMelcsInTrack.toLocaleString("en-US")} Official Competencies
                </p>
              </div>

              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                {track.overview}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col gap-3 w-full lg:w-auto shrink-0">
              <Link href={subjectsHref} className="w-full">
                <Button className="w-full rounded-2xl h-12 font-bold text-sm shadow-md gap-2">
                  <ArrowRight className="size-4" />
                  <span>Browse Subject Scopes</span>
                </Button>
              </Link>
              <Link href="/#categories" className="w-full">
                <Button
                  variant="outline"
                  className="w-full rounded-2xl h-12 font-semibold text-sm"
                >
                  View Other Tracks
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* 2-Column Grid: Canonical Subjects & Key Competencies */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column (2 Cols): All Canonical Track Subjects */}
          <div className="lg:col-span-2 space-y-6">
            <div className="flex flex-wrap items-start sm:items-center justify-between gap-2.5">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold font-heading text-foreground">
                  Subjects &amp; Modules
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Complete DepEd subject list with live lesson module counts and curriculum competency coverage.
                </p>
              </div>
              <span className="text-xs font-bold text-primary px-3 py-1 rounded-full bg-primary/10 shrink-0 whitespace-nowrap">
                {canonicalSubjects.length} Subjects • {totalMelcsInTrack} Competencies
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {canonicalSubjects.map((subject) => (
                <div
                  key={subject.slug}
                  className="bg-card rounded-2xl p-5 border border-border shadow-xs hover:border-primary/40 hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded bg-muted text-muted-foreground">
                        {subject.code}
                      </span>
                      <span className="text-[11px] font-semibold text-primary">
                        {subject.modules} Lessons • {subject.melcCount} Competencies
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-foreground">
                      {subject.title}
                    </h3>
                    <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                      {subject.description}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-border/50 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-muted-foreground flex items-center gap-1">
                      <BookMarked className="size-3 text-primary" />
                      DepEd Aligned
                    </span>
                    <Link
                      href={`/subjects/${subject.slug}`}
                      className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1"
                    >
                      View Scope <ChevronRight className="size-3" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            {/* AI Socratic Tutoring Capabilities */}
            <div className="rounded-3xl bg-gradient-to-br from-primary/5 via-card to-card border border-primary/20 p-6 sm:p-8 space-y-4 shadow-sm">
              <div className="flex items-center gap-2.5">
                <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <BrainCircuit className="size-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold font-heading text-foreground">
                    Socratic AI Tutor for {track.name}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Context-aware guidance with multi-dialect support (English, Taglish, Cebuano, Ilocano)
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {track.aiTutorCapabilities.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 p-3 rounded-xl bg-background/60 border border-border/40 text-xs text-muted-foreground leading-relaxed"
                  >
                    <CheckCircle2 className="size-4 text-primary shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Learning Goals & Career Pathways */}
          <div className="space-y-6">
            {/* Learning Goals */}
            <div className="bg-card rounded-3xl p-6 border border-border shadow-xs space-y-4">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="size-5 text-success" />
                <h3 className="text-base font-bold font-heading text-foreground">
                  Core Learning Goals
                </h3>
              </div>
              <ul className="space-y-3">
                {track.learningGoals.map((goal, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-xs text-muted-foreground leading-relaxed"
                  >
                    <span className="size-1.5 rounded-full bg-primary shrink-0 mt-1.5" />
                    <span>{goal}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* University & Career Readiness */}
            <div className="bg-card rounded-3xl p-6 border border-border shadow-xs space-y-4">
              <div className="flex items-center gap-2">
                <GraduationCap className="size-5 text-primary" />
                <h3 className="text-base font-bold font-heading text-foreground">
                  College &amp; Career Readiness
                </h3>
              </div>
              <ul className="space-y-3">
                {track.careerPathways.map((pathway, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-xs text-muted-foreground leading-relaxed"
                  >
                    <ChevronRight className="size-3.5 text-primary shrink-0 mt-0.5" />
                    <span>{pathway}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* CTA Box */}
            <div className="bg-primary/10 rounded-3xl p-6 border border-primary/20 text-center space-y-3">
              <h4 className="text-sm font-bold text-foreground">
                Ready to excel in {track.name}?
              </h4>
              <p className="text-xs text-muted-foreground">
                Access structured lesson modules, AI hints, and our DepEd DO 015 s. 2026 Written-Work &amp; Exam Readiness Estimator.
              </p>
              <Link href={subjectsHref} className="block pt-1">
                <Button className="w-full rounded-xl text-xs font-bold h-10 shadow-sm">
                  Explore Full Curriculum
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
