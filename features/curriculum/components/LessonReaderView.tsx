"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Printer,
  Download,
  Play,
  HelpCircle,
  Target,
  Lightbulb,
  AlertTriangle,
  CheckCircle2,
  ListChecks,
  FileText,
  ChevronDown,
  Clock,
  Lock,
} from "lucide-react";
import { toast } from "sonner";
import type { Subject } from "../types/curriculum.types";
import {
  getLessonMaterialAction,
  type LessonMaterialData,
} from "../actions/lesson-material.actions";
import { getLessonsAction } from "../actions/curriculum.actions";
import { getLessonMelcBundle } from "../utils/melcs-registry";
import { formatMathAndUnicode } from "../utils/math-format";
import {
  parseLessonSections,
  type LessonSectionKind,
} from "../utils/lesson-sections";
import {
  buildLessonMarkdownFilename,
  buildLessonMarkdownDownload,
  downloadLessonMarkdown,
} from "../utils/lesson-export";
import { canAccessLesson, getTrialStatus } from "../utils/tier-guardrails";
import { useUser } from "@/features/auth/hooks/useUser";
import { isAdminRole } from "@/features/auth/lib/rbac";
import { usePublicConfigQuery } from "@/features/settings";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/shared/components/ui/dropdown-menu";
import { useUpgradeModalStore } from "@/shared/hooks/useUpgradeModalStore";
import { useAiPromptsModalStore } from "@/shared/hooks/useAiPromptsModalStore";
import { AiPromptsHelpModal } from "@/shared/components/ui/AiPromptsHelpModal";
import { MarkdownRenderer } from "@/shared/components/ui/MarkdownRenderer";
import { Card, CardHeader, CardTitle, CardContent } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/shared/components/ui/dialog";
import { cn } from "@/lib/utils";

interface LessonReaderViewProps {
  subject: Subject;
  lessonNumber: number;
}

function getSectionVisuals(kind: LessonSectionKind) {
  switch (kind) {
    case "objectives":
      return {
        cardClass: "border-emerald-500/30 bg-emerald-500/[0.03]",
        iconBg: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
        Icon: Target,
      };
    case "examples":
      return {
        cardClass: "border-sky-500/30 bg-sky-500/[0.03]",
        iconBg: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
        Icon: Lightbulb,
      };
    case "pitfalls":
      return {
        cardClass: "border-amber-500/35 bg-amber-500/[0.04]",
        iconBg: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
        Icon: AlertTriangle,
      };
    case "takeaways":
      return {
        cardClass: "border-primary/35 bg-primary/[0.04]",
        iconBg: "bg-primary/15 text-primary",
        Icon: CheckCircle2,
      };
    case "self-check":
      return {
        cardClass: "border-violet-500/30 bg-violet-500/[0.03]",
        iconBg: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
        Icon: ListChecks,
      };
    case "concepts":
      return {
        cardClass: "border-border/75 bg-card",
        iconBg: "bg-primary/10 text-primary",
        Icon: BookOpen,
      };
    default:
      return {
        cardClass: "border-border/70 bg-card",
        iconBg: "bg-muted text-muted-foreground",
        Icon: FileText,
      };
  }
}

export function LessonReaderView({ subject, lessonNumber }: LessonReaderViewProps) {
  const { user } = useUser();
  const { data: config } = usePublicConfigQuery();
  const openUpgradeModal = useUpgradeModalStore((s) => s.openUpgradeModal);
  const openAiPrompts = useAiPromptsModalStore((s) => s.openModal);

  const [isQuizModalOpen, setIsQuizModalOpen] = React.useState(false);
  const [userSelectedCount, setUserSelectedCount] = React.useState<number | null>(null);
  const [isMobileTocOpen, setIsMobileTocOpen] = React.useState(false);

  const allowFreeTierAllAccess = config?.allowFreeTierAllAccess ?? true;
  const maxFreeLessons = config?.maxFreeLessons ?? 3;
  const trialDurationDays = config?.trialDurationDays ?? 30;
  const targetLessons = config?.targetLessonsPerSubject ?? 8;

  const effectiveIsSubscribed =
    isAdminRole(user?.role) || user?.subscription?.status === "ACTIVE";
  const trialStatus = React.useMemo(
    () =>
      getTrialStatus(
        user?.createdAt,
        trialDurationDays,
        user?.subscription,
        allowFreeTierAllAccess
      ),
    [user?.createdAt, trialDurationDays, user?.subscription, allowFreeTierAllAccess]
  );

  const questionCountOptions = React.useMemo(() => {
    const raw = config?.availableQuestionCounts || "5, 10, 15, 20";
    const parsed = raw
      .split(",")
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => !isNaN(n) && n > 0);
    return parsed.length > 0 ? parsed : [5, 10, 15, 20];
  }, [config?.availableQuestionCounts]);

  const selectedCount =
    userSelectedCount !== null && questionCountOptions.includes(userSelectedCount)
      ? userSelectedCount
      : (questionCountOptions[0] ?? 10);

  const { data: lessons = [] } = useQuery({
    queryKey: ["lessons", subject.slug],
    queryFn: async () => {
      const res = await getLessonsAction(subject.slug);
      return res.success ? res.lessons : [];
    },
    staleTime: 1000 * 60 * 5,
  });

  const { data: materialRes, isLoading } = useQuery({
    queryKey: ["lesson-material", subject.slug, lessonNumber],
    queryFn: async () => {
      return await getLessonMaterialAction(subject.slug, lessonNumber);
    },
    staleTime: 1000 * 60 * 10,
    retry: 1,
  });

  const material: LessonMaterialData | undefined = materialRes?.material;
  const localBundle = React.useMemo(
    () => getLessonMelcBundle(subject.slug, lessonNumber, lessons.length || targetLessons),
    [subject.slug, lessonNumber, lessons.length, targetLessons]
  );

  const lessonOutlineMatch = lessons.find((l) => l.number === lessonNumber);
  const resolvedTitle =
    material?.lessonTitle ||
    lessonOutlineMatch?.title ||
    localBundle?.suggestedTitle ||
    `Lesson ${lessonNumber}`;
  const activeMelcCodes =
    material?.melcCodes && material.melcCodes.length > 0
      ? material.melcCodes
      : localBundle?.melcCodes ?? [];
  const activeMelcCompetencies =
    material?.melcCompetencies && material.melcCompetencies.length > 0
      ? material.melcCompetencies
      : localBundle?.melcCompetencies ?? [];

  const sections = React.useMemo(
    () => parseLessonSections(material?.content),
    [material?.content]
  );

  const totalLessons = lessons.length > 0 ? lessons.length : targetLessons;
  const hasPrevLesson = lessonNumber > 1;
  const hasNextLesson = lessonNumber < totalLessons;
  const isNextAccessible = canAccessLesson(
    lessonNumber + 1,
    effectiveIsSubscribed,
    maxFreeLessons,
    trialStatus.isTrialActive,
    trialStatus.isExpired
  );

  const handleDownloadMarkdown = () => {
    if (!material) {
      toast.error("Lesson guide is still loading.");
      return;
    }
    const markdown = buildLessonMarkdownDownload({ subject, material });
    const filename = buildLessonMarkdownFilename({
      subjectSlug: subject.slug,
      lessonNumber,
      lessonTitle: resolvedTitle,
    });
    downloadLessonMarkdown(filename, markdown);
    toast.success("Downloaded Markdown Study Guide", {
      description: filename,
    });
  };

  const handlePrintPdf = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  return (
    <div className="space-y-6 py-6 max-w-6xl mx-auto min-w-0 lesson-print-container">
      {/* Print-Only DepEd Handout Header */}
      <div className="hidden print:block border-b border-slate-300 pb-4 mb-6 space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
          DepEd K-12 &amp; MATATAG Study Handout
        </p>
        <p className="text-sm font-semibold text-slate-800">
          {subject.name} ({subject.code}) • {subject.grade} — {subject.term}
        </p>
        <h1 className="text-2xl font-bold text-black">
          Lesson {lessonNumber}: {resolvedTitle}
        </h1>
        {activeMelcCodes.length > 0 && (
          <p className="text-xs text-slate-700">
            <strong>DepEd CG Codes:</strong> {activeMelcCodes.join(", ")}
          </p>
        )}
        {activeMelcCompetencies.length > 0 && (
          <ul className="list-disc pl-5 text-xs text-slate-800 space-y-0.5">
            {activeMelcCompetencies.map((comp, idx) => (
              <li key={idx}>{comp}</li>
            ))}
          </ul>
        )}
      </div>

      {/* Screen Header & Action Toolbar */}
      <div className="space-y-4 lesson-print-hide">
        <Button
          variant="ghost"
          size="sm"
          asChild
          className="w-fit -ml-2 min-h-[44px] sm:min-h-9 text-muted-foreground hover:text-foreground"
        >
          <Link
            href={`/curriculum/${subject.slug}`}
            className="flex items-center gap-1.5"
          >
            <ArrowLeft className="size-4" />
            <span>Back to {subject.name}</span>
          </Link>
        </Button>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">
              <span className="font-mono font-bold uppercase text-primary">
                {subject.code}
              </span>
              <span>•</span>
              <span>
                {subject.grade} — {subject.term}
              </span>
              <span>•</span>
              <Badge variant="secondary" className="text-[11px] font-bold">
                Lesson {lessonNumber}
              </Badge>
              {material?.isAdminCurated ? (
                <Badge className="text-[11px] bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-500/30">
                  Admin Curated
                </Badge>
              ) : material?.melcVersion ? (
                <Badge variant="outline" className="text-[11px] font-mono">
                  {material.melcVersion}
                </Badge>
              ) : null}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground font-heading break-words">
              {resolvedTitle}
            </h1>
          </div>

          <div
            data-lesson-toolbar
            className="flex flex-wrap items-center gap-2 shrink-0"
          >
            <Button
              type="button"
              size="sm"
              onClick={() => setIsQuizModalOpen(true)}
              className="min-h-[44px] sm:min-h-9 gap-1.5 rounded-xl text-xs font-bold bg-primary text-primary-foreground shadow-xs cursor-pointer"
            >
              <Play className="size-3.5 fill-current" />
              <span>Take Practice Quiz</span>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label="Lesson actions"
                  className="min-h-[44px] sm:min-h-9 gap-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  <span>Actions</span>
                  <ChevronDown className="size-3.5 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  disabled={isLoading || !material}
                  onClick={handlePrintPdf}
                >
                  <Printer className="size-4 text-muted-foreground" />
                  <span>Download PDF Handout</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={isLoading || !material}
                  onClick={handleDownloadMarkdown}
                >
                  <Download className="size-4 text-muted-foreground" />
                  <span>Download Markdown</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() =>
                    openAiPrompts({
                      topic: `${subject.name}: Lesson ${lessonNumber} — ${resolvedTitle}`,
                      subjectSlug: subject.slug,
                      subjectName: subject.name,
                      grade: subject.grade,
                      term: subject.term,
                    })
                  }
                >
                  <HelpCircle className="size-4 text-primary" />
                  <span>AI Study Prompts</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      {/* Official DepEd MELCs Alignment Card */}
      {(activeMelcCodes.length > 0 || activeMelcCompetencies.length > 0) && (
        <Card className="rounded-2xl border-emerald-500/30 bg-emerald-500/5 lesson-print-surface lesson-print-hide">
          <CardContent className="p-4 sm:p-5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Official DepEd MELCs Alignment
              </span>
              <div className="flex flex-wrap gap-1.5">
                {activeMelcCodes.map((code) => (
                  <Badge
                    key={code}
                    variant="outline"
                    className="text-[11px] font-mono border-emerald-500/30 bg-background/70 text-emerald-700 dark:text-emerald-300"
                  >
                    {code}
                  </Badge>
                ))}
              </div>
            </div>
            {activeMelcCompetencies.length > 0 && (
              <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {activeMelcCompetencies.map((comp, idx) => (
                  <li key={idx}>{comp}</li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {/* Main Content Area */}
      {isLoading ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="hidden lg:block lg:col-span-3">
            <Skeleton className="h-64 w-full rounded-2xl" />
          </div>
          <div className="lg:col-span-9 space-y-4">
            <Skeleton className="h-36 w-full rounded-2xl" />
            <Skeleton className="h-56 w-full rounded-2xl" />
            <Skeleton className="h-44 w-full rounded-2xl" />
          </div>
        </div>
      ) : !material?.content ? (
        <Card className="rounded-3xl p-8 text-center space-y-3">
          <BookOpen className="size-8 mx-auto text-muted-foreground" />
          <p className="text-sm font-semibold text-foreground">
            {materialRes?.error === "TRIAL_EXPIRED" ||
            materialRes?.error === "LOCKED_LESSON"
              ? "Upgrade required to read this lesson."
              : materialRes?.error || "Lesson content is currently unavailable."}
          </p>
          <Button asChild variant="outline" size="sm" className="min-h-[44px] sm:min-h-9 rounded-xl">
            <Link href={`/curriculum/${subject.slug}`}>Return to Lessons</Link>
          </Button>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Sticky Desktop TOC + Mobile Collapsible TOC */}
          {sections.length > 1 && (
            <aside
              data-lesson-toc
              aria-label="Lesson table of contents"
              className="lg:col-span-3 lg:sticky lg:top-20 lesson-print-hide min-w-0"
            >
              {/* Mobile collapsible TOC */}
              <div className="lg:hidden rounded-2xl border border-border/70 bg-card overflow-hidden">
                <button
                  type="button"
                  aria-expanded={isMobileTocOpen}
                  onClick={() => setIsMobileTocOpen((v) => !v)}
                  className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between text-xs font-bold text-foreground cursor-pointer"
                >
                  <span>Jump to Section ({sections.length})</span>
                  <ChevronDown
                    className={cn(
                      "size-4 transition-transform",
                      isMobileTocOpen && "rotate-180"
                    )}
                  />
                </button>
                {isMobileTocOpen && (
                  <nav className="border-t border-border/60 px-3 py-2 flex flex-col gap-1">
                    {sections.map((section) => (
                      <a
                        key={section.id}
                        href={`#${section.id}`}
                        onClick={() => setIsMobileTocOpen(false)}
                        className={cn(
                          "min-h-[44px] flex items-center rounded-xl px-2.5 py-2 text-xs font-medium text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors",
                          section.level === 3 && "pl-5 text-[11px]"
                        )}
                      >
                        {section.heading}
                      </a>
                    ))}
                  </nav>
                )}
              </div>

              {/* Desktop sticky TOC */}
              <Card className="hidden lg:block rounded-2xl border-border/70">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Lesson Sections
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-3 pb-4 pt-0">
                  <nav className="flex flex-col gap-1">
                    {sections.map((section) => (
                      <a
                        key={section.id}
                        href={`#${section.id}`}
                        className={cn(
                          "rounded-xl px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors",
                          section.level === 3 && "pl-5 text-[11px]"
                        )}
                      >
                        {section.heading}
                      </a>
                    ))}
                  </nav>
                </CardContent>
              </Card>
            </aside>
          )}

          {/* Section Cards */}
          <article
            className={cn(
              "space-y-4 min-w-0",
              sections.length > 1 ? "lg:col-span-9" : "lg:col-span-12"
            )}
          >
            {sections.map((section) => {
              const { cardClass, iconBg, Icon } = getSectionVisuals(section.kind);

              return (
                <Card
                  key={section.id}
                  id={section.id}
                  className={cn(
                    "scroll-mt-24 rounded-2xl sm:rounded-3xl shadow-xs overflow-hidden lesson-callout-card lesson-print-surface",
                    cardClass
                  )}
                >
                  <CardHeader className="pb-2 pt-5 px-4 sm:px-6">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={cn(
                          "flex size-8 shrink-0 items-center justify-center rounded-xl",
                          iconBg
                        )}
                      >
                        <Icon className="size-4" />
                      </span>
                      <h2
                        className={cn(
                          "font-bold font-heading text-foreground break-words",
                          section.level === 3 ? "text-base" : "text-lg sm:text-xl"
                        )}
                      >
                        {section.heading}
                      </h2>
                    </div>
                  </CardHeader>
                  <CardContent className="px-4 sm:px-6 pb-5 pt-1 text-sm sm:text-base text-foreground leading-relaxed min-w-0">
                    <MarkdownRenderer
                      content={formatMathAndUnicode(section.bodyMarkdown)}
                      enableHeadingIds={false}
                    />
                  </CardContent>
                </Card>
              );
            })}
          </article>
        </div>
      )}

      {/* Bottom Previous / Next Lesson Stepper */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-4 border-t border-border/60 lesson-print-hide">
        {hasPrevLesson ? (
          <Button
            variant="outline"
            size="sm"
            asChild
            className="min-h-[44px] sm:min-h-9 rounded-xl gap-2 text-xs font-semibold justify-center sm:justify-start"
          >
            <Link href={`/curriculum/${subject.slug}/lesson/${lessonNumber - 1}`}>
              <ArrowLeft className="size-4" />
              <span>Previous Lesson (L{lessonNumber - 1})</span>
            </Link>
          </Button>
        ) : (
          <div />
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => setIsQuizModalOpen(true)}
            className="min-h-[44px] sm:min-h-9 rounded-xl gap-2 text-xs font-bold bg-primary text-primary-foreground cursor-pointer"
          >
            <Play className="size-3.5 fill-current" />
            <span>Take Practice Quiz</span>
          </Button>

          {hasNextLesson &&
            (isNextAccessible ? (
              <Button
                variant="outline"
                size="sm"
                asChild
                className="min-h-[44px] sm:min-h-9 rounded-xl gap-2 text-xs font-semibold justify-center sm:justify-end"
              >
                <Link href={`/curriculum/${subject.slug}/lesson/${lessonNumber + 1}`}>
                  <span>Next Lesson (L{lessonNumber + 1})</span>
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  openUpgradeModal({
                    featureName: `Lesson ${lessonNumber + 1}`,
                    reason: trialStatus.isExpired
                      ? "Your free trial has expired. Upgrade to unlock all lessons and AI tutoring."
                      : `Lessons 1–${maxFreeLessons} are free on the Limited Free Plan. Upgrade to unlock Lesson ${lessonNumber + 1} & all DepEd competencies for ${subject.name}.`,
                  })
                }
                className="min-h-[44px] sm:min-h-9 rounded-xl gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300 cursor-pointer"
              >
                <Lock className="size-3.5" />
                <span>Unlock Lesson {lessonNumber + 1}</span>
              </Button>
            ))}
        </div>
      </div>

      {/* Study Mode Practice Quiz Question Count Dialog */}
      <Dialog open={isQuizModalOpen} onOpenChange={setIsQuizModalOpen}>
        <DialogContent className="sm:max-w-lg rounded-3xl p-4 sm:p-6">
          <DialogHeader className="space-y-2 pr-8">
            <div className="flex items-center gap-2 text-primary text-xs font-bold uppercase tracking-wider">
              <BookOpen className="size-4" />
              <span>Lesson {lessonNumber} • Study Mode</span>
            </div>
            <DialogTitle className="text-xl font-bold font-heading text-foreground">
              {resolvedTitle}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Choose how many practice questions to review with instant feedback and AI Socratic hints.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2.5 pt-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-foreground block">
                Study Mode Question Count
              </label>
              <span className="text-[11px] text-muted-foreground flex items-center gap-1 font-medium">
                <Clock className="size-3 text-primary" />
                Est. {Math.max(1, Math.round(selectedCount * 1.5))} mins
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {questionCountOptions.map((count) => {
                const isSelected = selectedCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setUserSelectedCount(count)}
                    className={cn(
                      "min-h-[44px] py-2 px-1 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center",
                      isSelected
                        ? "border-primary bg-primary/10 text-primary font-bold shadow-xs ring-1 ring-primary"
                        : "border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/40"
                    )}
                  >
                    <span className="text-sm font-extrabold font-mono">{count}</span>
                    <span className="text-[9px] uppercase tracking-wider font-semibold">
                      Qs
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <Button
            asChild
            size="sm"
            className="w-full min-h-[44px] sm:min-h-10 rounded-xl text-xs font-bold gap-1.5 mt-2 cursor-pointer"
          >
            <Link
              href={`/curriculum/${subject.slug}/quiz/${lessonNumber}?mode=study&count=${selectedCount}`}
              onClick={() => setIsQuizModalOpen(false)}
            >
              <Play className="size-3.5 fill-current" />
              <span>Start Study Mode ({selectedCount} Qs)</span>
            </Link>
          </Button>
        </DialogContent>
      </Dialog>

      <AiPromptsHelpModal />
    </div>
  );
}
