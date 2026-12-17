"use client";

import React from "react";
import Link from "next/link";
import {
  BookOpen,
  FileText,
  ClipboardCheck,
  Bot,
  TrendingUp,
  ArrowRight,
  Route,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { usePublicConfigQuery } from "@/features/settings";
import type { PublicConfig } from "@/features/settings/types/config.types";

interface AcademicWorkflowDemoProps {
  initialConfig?: PublicConfig;
}

export function AcademicWorkflowDemo({ initialConfig }: AcademicWorkflowDemoProps) {
  const { data: publicConfig } = usePublicConfigQuery(initialConfig);
  const trialDays = publicConfig?.trialDurationDays ?? 30;
  const targetLessons = publicConfig?.targetLessonsPerSubject ?? 8;
  const allowFreeTierAllAccess = publicConfig?.allowFreeTierAllAccess ?? true;

  const pipelineSteps = [
    {
      step: "01",
      icon: BookOpen,
      title: "Select Subject",
      description:
        "Choose your Grade 7–10 quarter subject or Grade 11–12 Senior High track and strand.",
      accent: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
    },
    {
      step: "02",
      icon: FileText,
      title: "Read Structured Lesson",
      description: `Review ${targetLessons} concise, curriculum-aligned study modules with clear examples and key takeaways.`,
      accent: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    },
    {
      step: "03",
      icon: ClipboardCheck,
      title: "Practice Study or Exam Quiz",
      description:
        "Test understanding with untimed Study Mode drills or timed Exam Mode simulations.",
      accent: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
    },
    {
      step: "04",
      icon: Bot,
      title: "Get Socratic AI Hints",
      description:
        "Ask the AI tutor for step-by-step guidance in English or Taglish without spoiling the answer.",
      accent: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
    },
    {
      step: "05",
      icon: TrendingUp,
      title: "Track Written-Work Readiness",
      description:
        "Spot weak topics and monitor your raw score alongside an estimated DepEd Written-Work readiness benchmark.",
      accent: "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20",
    },
  ];

  return (
    <section
      id="demo"
      className="py-12 sm:py-16 lg:py-20 bg-muted/30 dark:bg-card/20 relative overflow-hidden transition-colors duration-200"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Eyebrow Header */}
        <div className="flex items-center justify-center gap-3 mb-3">
          <div className="h-px w-8 bg-primary/40" />
          <div className="flex items-center gap-1.5 text-xs font-bold tracking-widest text-primary uppercase">
            <Route className="w-3.5 h-3.5" />
            <span>INTERACTIVE LEARNING PIPELINE</span>
          </div>
          <div className="h-px w-8 bg-primary/40" />
        </div>

        {/* Section Title */}
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-12">
          <h2 className="text-3xl sm:text-4xl font-black text-foreground tracking-tight">
            How Your Study Flow Works, Step by Step
          </h2>
          <p className="mt-3 text-muted-foreground text-sm sm:text-base font-normal">
            From picking a high school subject to tracking quiz readiness—every session follows a simple, guided five-step workflow.
          </p>
        </div>

        {/* 5-Step Flow Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-5 relative">
          {pipelineSteps.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="relative bg-card rounded-3xl p-5 sm:p-6 border border-border shadow-sm hover:shadow-md hover:border-primary/40 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div
                      className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${item.accent}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-2xl font-black text-muted-foreground/25 font-mono select-none">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-card-foreground leading-snug">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                    {item.description}
                  </p>
                </div>

                {idx < pipelineSteps.length - 1 && (
                  <div className="hidden lg:flex items-center justify-end mt-4 text-primary/60">
                    <ArrowRight className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom CTA */}
        <div className="mt-10 text-center">
          <Button
            asChild
            size="lg"
            className="rounded-xl px-8 py-6 text-sm font-bold shadow-lg shadow-primary/20 gap-2"
          >
            <Link href="/register">
              {allowFreeTierAllAccess ? (
                <span>Start {trialDays}-Day Free Trial</span>
              ) : (
                <span>Start Free Account</span>
              )}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
