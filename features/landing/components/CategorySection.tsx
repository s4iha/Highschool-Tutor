"use client";

import React from "react";
import Link from "next/link";
import { LayoutGrid, ArrowRight } from "lucide-react";
import { usePublicConfigQuery } from "@/features/settings";
import type { PublicConfig } from "@/features/settings/types/config.types";

interface CategorySectionProps {
  initialConfig?: PublicConfig;
}

export function CategorySection({ initialConfig }: CategorySectionProps) {
  const { data: publicConfig } = usePublicConfigQuery(initialConfig);
  const targetLessons = publicConfig?.targetLessonsPerSubject ?? 8;

  const categories = [
    {
      id: 1,
      slug: "junior-high-core",
      name: "Junior High Core",
      count: "8 Core (128 Quarter Offerings)",
      desc: "Grades 7–10: English, Math, Science, AP, Filipino, MAPEH, TLE & EsP",
      accent: "hover:border-blue-300 dark:hover:border-blue-700 hover:shadow-blue-500/10",
      pill: "bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300",
    },
    {
      id: 2,
      slug: "shs-core",
      name: "SHS Core Subjects",
      count: "18 DepEd Core Subjects",
      desc: "Oral Communication, Komunikasyon, 21st Century Lit, General Math & Earth Sci",
      accent: "hover:border-teal-300 dark:hover:border-teal-700 hover:shadow-teal-500/10",
      pill: "bg-teal-100 text-teal-700 dark:bg-teal-900/60 dark:text-teal-300",
    },
    {
      id: 3,
      slug: "stem-strand",
      name: "STEM Strand",
      count: "11 Specialized Subjects",
      desc: "Pre-Calculus, Basic Calculus, General Biology, Chemistry & Physics",
      accent: "hover:border-emerald-300 dark:hover:border-emerald-700 hover:shadow-emerald-500/10",
      pill: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300",
    },
    {
      id: 4,
      slug: "abm-strand",
      name: "ABM Strand",
      count: "9 Specialized Subjects",
      desc: "Business Mathematics, Organization & Management, Marketing & Accounting",
      accent: "hover:border-amber-300 dark:hover:border-amber-700 hover:shadow-amber-500/10",
      pill: "bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300",
    },
    {
      id: 5,
      slug: "humss-strand",
      name: "HUMSS Strand",
      count: "9 Specialized Subjects",
      desc: "Philippine Politics & Governance, Creative Writing, World Religions & Trends",
      accent: "hover:border-purple-300 dark:hover:border-purple-700 hover:shadow-purple-500/10",
      pill: "bg-purple-100 text-purple-700 dark:bg-purple-900/60 dark:text-purple-300",
    },
    {
      id: 6,
      slug: "gas-strand",
      name: "GAS Strand",
      count: "7 Specialized Subjects",
      desc: "Humanities, Social Science, Applied Economics, Org & Management & DRRR",
      accent: "hover:border-indigo-300 dark:hover:border-indigo-700 hover:shadow-indigo-500/10",
      pill: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300",
    },
    {
      id: 7,
      slug: "arts-design-track",
      name: "Arts & Design",
      count: "8 Specialized Subjects",
      desc: "Creative Industries, Performing Arts, Filipino Identity & Arts Production",
      accent: "hover:border-pink-300 dark:hover:border-pink-700 hover:shadow-pink-500/10",
      pill: "bg-pink-100 text-pink-700 dark:bg-pink-900/60 dark:text-pink-300",
    },
    {
      id: 8,
      slug: "sports-track",
      name: "Sports Track",
      count: "9 Specialized Subjects",
      desc: "Human Movement, Coaching, Sports Officiating, Safety & Fitness Testing",
      accent: "hover:border-cyan-300 dark:hover:border-cyan-700 hover:shadow-cyan-500/10",
      pill: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/60 dark:text-cyan-300",
    },
    {
      id: 9,
      slug: "tvl-track",
      name: "TVL Track",
      count: "22 Specialized Subjects",
      desc: "CSS NC II, Computer Programming, Cookery, SMAW, EIM, Carpentry & Tourism",
      accent: "hover:border-rose-300 dark:hover:border-rose-700 hover:shadow-rose-500/10",
      pill: "bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-300",
    },
  ];

  return (
    <section
      id="categories"
      className="py-12 sm:py-16 lg:py-20 bg-card/40 relative transition-colors duration-200"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Eyebrow Header */}
        <div className="flex items-center justify-center gap-3 mb-3">
          <div className="h-px w-8 bg-primary/40" />
          <div className="flex items-center gap-1.5 text-xs font-bold tracking-widest text-primary uppercase">
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>K-12 ACADEMIC DISCIPLINES</span>
          </div>
          <div className="h-px w-8 bg-primary/40" />
        </div>

        {/* Section Title */}
        <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-12">
          <h2 className="text-3xl sm:text-4xl font-black text-foreground tracking-tight">
            Explore Subjects by Academic Track &amp; Strand
          </h2>
          <p className="mt-3 text-muted-foreground text-sm sm:text-base font-normal">
            Every subject includes {targetLessons} structured lesson modules and interactive practice quizzes with Socratic AI guidance.
          </p>
        </div>

        {/* Category Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/tracks/${category.slug}`}
              className={`bg-card rounded-3xl p-5 sm:p-6 border border-border shadow-md hover:shadow-xl transition-all duration-300 flex flex-col justify-between group transform hover:-translate-y-1 cursor-pointer ${category.accent}`}
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${category.pill}`}
                  >
                    {category.count}
                  </span>
                </div>

                <h3 className="text-lg font-bold text-card-foreground group-hover:text-primary transition-colors">
                  {category.name}
                </h3>

                <p className="mt-2 text-xs text-muted-foreground leading-relaxed font-normal">
                  {category.desc}
                </p>
              </div>

              {/* Bottom Action Link */}
              <div className="mt-6 pt-4 border-t border-border flex items-center justify-between">
                <span className="text-xs font-bold text-card-foreground group-hover:text-primary transition-colors">
                  View Curriculum
                </span>
                <div className="w-7 h-7 rounded-full bg-muted text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground flex items-center justify-center transition-colors shrink-0">
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
