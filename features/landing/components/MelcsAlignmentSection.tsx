"use client";

import React from "react";
import Link from "next/link";
import {
  BookOpenCheck,
  CheckCircle2,
  FileCheck2,
  Layers,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import {
  CANONICAL_SUBJECT_COUNT,
  UNIQUE_SUBJECT_COUNT,
} from "@/features/curriculum/utils/curriculum-data";

export function MelcsAlignmentSection() {
  const pillars = [
    {
      icon: BookOpenCheck,
      title: "100% Grounded in Official DepEd MELCs",
      description:
        "Every generated lesson outline, study note, and quiz question maps directly to the official DepEd Most Essential Learning Competencies across Grades 7–12.",
    },
    {
      icon: Layers,
      title: "Quarter & Semester Curriculum Codes",
      description:
        "Competencies are organized with their official Curriculum Guide (CG) codes, Content Standards, and Performance Standards so students review what actually appears in class.",
    },
    {
      icon: FileCheck2,
      title: "Built for Written-Work & Exam Mastery",
      description:
        "Quizzes focus on conceptual mastery and problem solving per MELC competency, pairing raw scores with an estimated DepEd DO 015 s. 2026 Written-Work readiness benchmark.",
    },
  ];

  return (
    <section
      id="melcs-alignment"
      className="py-12 sm:py-16 lg:py-20 bg-background border-y border-border/50 transition-colors duration-200"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Narrative */}
          <div className="lg:col-span-5 space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold tracking-wider uppercase border border-emerald-500/25">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>OFFICIAL DEPED MELCS ALIGNED</span>
            </div>

            <h2 className="text-3xl sm:text-4xl font-black text-foreground tracking-tight leading-[1.15]">
              Every Lesson &amp; Quiz Built Around{" "}
              <span className="text-primary">DepEd MELCs</span>
            </h2>

            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Instead of generic AI trivia, HighSchool Tutor anchors every study module and practice quiz to the official{" "}
              <strong className="text-foreground">
                Most Essential Learning Competencies (MELCs)
              </strong>{" "}
              published by the Department of Education across{" "}
              <strong className="text-foreground">
                {UNIQUE_SUBJECT_COUNT} subjects
              </strong>{" "}
              ({CANONICAL_SUBJECT_COUNT} Grade 7–12 quarter and semester offerings).
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              <Badge variant="outline" className="text-xs font-mono px-3 py-1">
                100% MELCs-Tailored Lessons &amp; Quizzes
              </Badge>
              <Badge variant="outline" className="text-xs font-mono px-3 py-1">
                Grades 7–12 • 9 DepEd Tracks
              </Badge>
              <Badge variant="outline" className="text-xs font-mono px-3 py-1">
                Official CG Codes Included
              </Badge>
            </div>

            <div className="pt-2">
              <Button asChild variant="outline" className="rounded-xl gap-2 font-semibold">
                <Link href="/subjects">
                  <span>Inspect MELCs Subject Scopes</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </Button>
            </div>
          </div>

          {/* Right 3 Alignment Cards */}
          <div className="lg:col-span-7 grid grid-cols-1 gap-4">
            {pillars.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="flex items-start gap-4 p-5 rounded-2xl bg-card border border-border/70 shadow-xs hover:border-primary/40 transition-colors"
                >
                  <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-card-foreground">
                        {pillar.title}
                      </h3>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    </div>
                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                      {pillar.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
