"use client";

import React from "react";
import { BookOpen, Award, FileText, CheckCircle2 } from "lucide-react";
import { useLandingStatsQuery } from "../hooks/use-landing-stats";
import { CATALOG_BASELINE_STATS } from "../constants/catalog-stats";
import type { LandingStatsData } from "../types/landing.types";

interface StatsBarProps {
  initialData?: LandingStatsData;
}

export function StatsBar({ initialData }: StatsBarProps) {
  const { data: statsData } = useLandingStatsQuery(initialData);
  const data: LandingStatsData = statsData ?? CATALOG_BASELINE_STATS;

  const cards = [
    {
      icon: BookOpen,
      value: data.totalSubjects,
      label: "DepEd Subjects",
      sub: data.subjectSubtext,
      color: "text-primary bg-primary/10",
    },
    {
      icon: Award,
      value: data.practiceDrills,
      label: "MELCs-Tailored",
      sub: data.drillsSubtext,
      color: "text-emerald-600 dark:text-emerald-400 bg-emerald-100/80 dark:bg-emerald-950/80",
    },
    {
      icon: FileText,
      value: data.lessonModules,
      label: "Lessons / Course",
      sub: data.modulesSubtext,
      color: "text-amber-600 dark:text-amber-400 bg-amber-100/80 dark:bg-amber-950/80",
    },
    {
      icon: CheckCircle2,
      value: data.curriculumStandard,
      label:
        data.allowFreeTierAllAccess === false
          ? "Limited Free Plan"
          : "Free All-Access Trial",
      sub: data.standardSubtext,
      color: "text-teal-600 dark:text-teal-400 bg-teal-100/80 dark:bg-teal-950/80",
    },
  ];

  return (
    <section className="relative z-20 -mt-4 sm:-mt-6 pb-6 sm:pb-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="bg-card/90 backdrop-blur-md rounded-3xl p-4 sm:p-6 lg:p-8 shadow-xl shadow-border/50 border border-border transition-all duration-200">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 lg:gap-0 lg:divide-x lg:divide-border">
          {cards.map((card, index) => {
            const Icon = card.icon;
            return (
              <div
                key={index}
                className="flex items-center gap-3.5 sm:gap-4 text-left p-3.5 sm:p-4 lg:p-0 lg:px-6 lg:first:pl-0 lg:last:pr-0 rounded-2xl lg:rounded-none bg-muted/35 lg:bg-transparent border border-border/60 lg:border-0"
              >
                <div
                  className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl ${card.color} flex items-center justify-center shrink-0 shadow-xs`}
                >
                  <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <div className="min-w-0">
                  <span className="text-xl sm:text-2xl lg:text-3xl font-black text-card-foreground tracking-tight block leading-tight">
                    {card.value}
                  </span>
                  <p className="text-xs sm:text-sm font-bold text-card-foreground/90 leading-snug">
                    {card.label}
                  </p>
                  <p className="text-[11px] text-muted-foreground leading-snug">
                    {card.sub}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
