"use client";

import React from "react";
import Link from "next/link";
import {
  Clock,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  Gift,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { usePublicConfigQuery } from "@/features/settings";
import { UNIQUE_SUBJECT_COUNT } from "@/features/curriculum/utils/curriculum-data";
import type { PublicConfig } from "@/features/settings/types/config.types";

interface TrialNoticeSectionProps {
  initialConfig?: PublicConfig;
}

export function TrialNoticeSection({ initialConfig }: TrialNoticeSectionProps) {
  const { data: publicConfig } = usePublicConfigQuery(initialConfig);
  const trialDays = publicConfig?.trialDurationDays ?? 30;
  const monthlyPrice = publicConfig?.monthlyPricePhp ?? 299;
  const targetLessons = publicConfig?.targetLessonsPerSubject ?? 8;

  const trialPerks = [
    {
      title: `Full Access to All ${UNIQUE_SUBJECT_COUNT} Subjects`,
      description:
        "No locked curriculum tracks. Explore Junior High (Grades 7–10) and all Senior High tracks (Core, STEM, ABM, HUMSS, GAS, Arts & Design, Sports, TVL) freely.",
    },
    {
      title: `All ${targetLessons} Lesson Modules Unlocked`,
      description:
        "Read complete concept breakdowns and quizzes 100% tailored to official DepEd MELCs.",
    },
    {
      title: "Socratic AI Tutor & Adaptive Quizzes",
      description:
        "Practice Study Mode and Exam Mode quizzes with instant 'Bakit Mali Ito?' hints in English, Taglish, Cebuano, and Ilocano.",
    },
    {
      title: `Transparent ${trialDays}-Day Countdown`,
      description:
        "Track your active trial days right inside your student dashboard with a real-time progress indicator.",
    },
  ];

  return (
    <section
      id="free-trial"
      className="relative py-12 sm:py-16 lg:py-20 bg-muted/40 dark:bg-card/20 border-y border-border/60"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-br from-card via-card to-primary/5 p-5 sm:p-8 lg:p-12 shadow-2xl">
          {/* Decorative Background Accents */}
          <div className="absolute top-0 right-0 -mr-16 -mt-16 w-80 h-80 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 -ml-16 -mb-16 w-80 h-80 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            {/* Left Column: Heading and Details */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-xs font-bold uppercase tracking-wider border border-emerald-500/30">
                <Gift className="size-3.5" />
                <span>{trialDays}-Day Full Access Trial</span>
              </div>

              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-foreground tracking-tight font-heading leading-[1.15]">
                Experience Everything Free for{" "}
                <span className="text-primary">{trialDays} Full Days</span>
              </h2>

              <p className="text-muted-foreground text-sm sm:text-base leading-relaxed">
                We believe every Filipino learner deserves world-class DepEd
                academic support. That’s why all new students receive a complete{" "}
                <strong className="text-foreground">
                  {trialDays}-day all-access trial
                </strong>{" "}
                covering every subject and lesson module from day one —{" "}
                <span className="text-foreground font-semibold">
                  no credit card or upfront payment required
                </span>
                .
              </p>

              {/* Perk Points */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                {trialPerks.map((perk, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col gap-1 rounded-2xl border border-border/70 bg-background/80 p-4 shadow-xs"
                  >
                    <div className="flex items-center gap-2 font-heading font-bold text-xs sm:text-sm text-foreground">
                      <CheckCircle2 className="size-4 text-emerald-500 shrink-0" />
                      <span>{perk.title}</span>
                    </div>
                    <p className="text-[11px] sm:text-xs text-muted-foreground pl-6 leading-relaxed">
                      {perk.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Column: Pricing & Trial Card */}
            <div className="lg:col-span-5">
              <div className="relative rounded-3xl border border-border/80 bg-background p-5 sm:p-6 lg:p-8 shadow-xl flex flex-col gap-6">
                <div className="flex items-center justify-between">
                  <Badge
                    variant="outline"
                    className="text-xs font-semibold px-2.5 py-1 border-primary/30 text-primary bg-primary/5"
                  >
                    <Clock className="size-3 mr-1 text-primary" />
                    {trialDays} Days Active Pass
                  </Badge>
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <ShieldCheck className="size-3.5" />
                    Zero Risk
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl sm:text-5xl font-black text-foreground font-heading">
                      ₱0
                    </span>
                    <span className="text-sm font-semibold text-muted-foreground">
                      for first {trialDays} days
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Continue after {trialDays} days for only{" "}
                    <strong className="text-foreground">
                      ₱{monthlyPrice} / month
                    </strong>{" "}
                    via GCash or Maya. Cancel anytime.
                  </p>
                </div>

                {/* What happens during trial list */}
                <div className="space-y-2.5 text-xs text-muted-foreground py-2 border-y border-border/60">
                  <div className="flex items-center justify-between gap-3">
                    <span>Curriculum Access:</span>
                    <strong className="text-foreground text-right">
                      100% Unlocked (All Lessons)
                    </strong>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span>DepEd DO 015 s. 2026:</span>
                    <strong className="text-foreground text-right">
                      Written-Work Readiness Estimator
                    </strong>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span>Socratic AI Assistant:</span>
                    <strong className="text-foreground text-right">
                      Exam Mode &amp; Multi-dialect
                    </strong>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span>Card Required:</span>
                    <strong className="text-emerald-600 dark:text-emerald-400 text-right">
                      None (Sign Up &amp; Study)
                    </strong>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <Button
                    asChild
                    size="lg"
                    className="w-full rounded-xl text-xs sm:text-sm font-bold shadow-md gap-2"
                  >
                    <Link href="/login">
                      <span>Start {trialDays}-Day Free Trial</span>
                      <ArrowRight className="size-4" />
                    </Link>
                  </Button>
                  <p className="text-[11px] text-center text-muted-foreground">
                    Students can track remaining trial days in real-time on
                    their dashboard.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
