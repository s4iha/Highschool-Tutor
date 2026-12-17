"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Play,
  Wand2,
  RefreshCw,
  Trophy,
  Lock,
  Crown,
  Clock,
  Timer,
  History,
  ChevronDown,
} from "lucide-react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Subject, Lesson } from "../types/curriculum.types";
import { getLessonsAction, getSubjectProgressAction } from "../actions/curriculum.actions";
import { canAccessExamMode, canAccessLesson, getTrialStatus } from "../utils/tier-guardrails";
import { useSubjectExamHistoryQuery } from "../hooks/useExamHistory";
import { useUser } from "@/features/auth/hooks/useUser";
import { isAdminRole } from "@/features/auth/lib/rbac";
import { usePublicConfigQuery } from "@/features/settings";
import { useUpgradeModalStore } from "@/shared/hooks/useUpgradeModalStore";
import { cn } from "@/lib/utils";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Progress } from "@/shared/components/ui/progress";
import { Skeleton } from "@/shared/components/ui/skeleton";

import { GradeTermPicker } from "./GradeTermPicker";
import { ActiveQuizResumptionCard } from "./ActiveQuizResumptionCard";
import { SubjectWeakPointsCard } from "./SubjectWeakPointsCard";
import { AiPromptsHelpModal } from "@/shared/components/ui/AiPromptsHelpModal";
import { AiPromptsFab } from "@/shared/components/ui/AiPromptsFab";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/shared/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
} from "@/shared/components/ui/dropdown-menu";

interface LessonListProps {
  subject: Subject;
  isSubscribed?: boolean;
  isSubjectLocked?: boolean;
  enrolledSubjectsCount?: number;
  maxTrialSubjects?: number;
}

export function LessonList({
  subject,
  isSubscribed = false,
  isSubjectLocked = false,
  enrolledSubjectsCount,
  maxTrialSubjects: propMaxTrialSubjects,
}: LessonListProps) {
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = React.useState(false);
  const [selectedLessonForMode, setSelectedLessonForMode] = React.useState<Lesson | null>(null);
  const [userSelectedCount, setUserSelectedCount] = React.useState<number | null>(null);
  const searchParams = useSearchParams();
  const router = useRouter();


  const { openUpgradeModal } = useUpgradeModalStore();
  const { user } = useUser();
  const effectiveIsSubscribed = React.useMemo(() => {
    return isSubscribed || isAdminRole(user?.role) || user?.subscription?.status === "ACTIVE";
  }, [isSubscribed, user?.role, user?.subscription?.status]);

  React.useEffect(() => {
    if (searchParams.get("upgrade") === "true") {
      const isExam = searchParams.get("exam") === "true";
      const isSubjectLimit = searchParams.get("subjectLimit") === "true";
      const lesson = searchParams.get("lesson");
      openUpgradeModal({
        featureName: isExam
          ? "Official Exam Mode & Grade Transmutation"
          : isSubjectLimit
          ? `${subject.name} Subject Access`
          : lesson
          ? `Lesson ${lesson} Quiz`
          : "Premium Curriculum",
        reason: isExam
          ? "Upgrade to an Annual or Monthly Pass to unlock official timed quarterly and semester exams with recorded DepEd DO 015 s. 2026 transmutation grades."
          : isSubjectLimit
          ? `Free accounts can access up to ${propMaxTrialSubjects ?? 3} subjects. Upgrade to unlock ${subject.name} and all DepEd subjects.`
          : "Unlock full access to all curriculum lessons and interactive practice tests.",
      });
    }
  }, [searchParams, openUpgradeModal, subject.name, propMaxTrialSubjects]);

  const { data: config } = usePublicConfigQuery();
  const allowFreeTierAllAccess = config?.allowFreeTierAllAccess ?? true;
  const maxFreeLessons = config?.maxFreeLessons ?? 3;
  const maxTrialSubjects = propMaxTrialSubjects ?? config?.maxTrialSubjects ?? 3;
  const trialDurationDays = config?.trialDurationDays ?? 30;
  const targetLessonsPerSubject = config?.targetLessonsPerSubject ?? 8;
  const examModeQuestionCount = config?.examModeQuestionCount ?? 30;
  const examModeTimeLimitMinutes = config?.examModeTimeLimitMinutes ?? 60;

  const trialStatus = React.useMemo(() => {
    return getTrialStatus(
      user?.createdAt,
      trialDurationDays,
      user?.subscription,
      allowFreeTierAllAccess
    );
  }, [user?.createdAt, trialDurationDays, user?.subscription, allowFreeTierAllAccess]);

  const isTrialActive = trialStatus.isTrialActive;
  const isEntitledToExam = canAccessExamMode(
    effectiveIsSubscribed,
    isAdminRole(user?.role),
    isTrialActive
  );
  const examCtaLabel =
    subject.level === "Senior High School"
      ? "Take Semester Exam"
      : "Take Quarterly Exam";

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
  const setSelectedCount = setUserSelectedCount;

  const { data: lessons = [], isLoading: loadingLessons } = useQuery({
    queryKey: ["lessons", subject.slug],
    queryFn: async () => {
      const res = await getLessonsAction(subject.slug);
      return res.success ? res.lessons : [];
    },
    staleTime: 1000 * 60 * 5,
  });

  const { data: progressData, isLoading: loadingProgress, refetch: refetchProgress } = useQuery({
    queryKey: ["subject-progress", subject.slug],
    queryFn: async () => {
      return await getSubjectProgressAction(subject.slug);
    },
    staleTime: 1000 * 60 * 2,
    refetchOnWindowFocus: false,
  });

  const progress = progressData || {
    lessonScores: {},
    totalAttempted: 0,
    totalMastered: 0,
    totalLessons: 0,
  };

  const loading = loadingLessons || loadingProgress;
  const { data: examHistory } = useSubjectExamHistoryQuery(subject.slug, Boolean(user));
  const examAttemptsCount = examHistory?.attempts?.length ?? 0;
  const bestExamGrade = examHistory?.bestAttempt?.transmutedGrade;

  React.useEffect(() => {
    const reconfigureLessonStr = searchParams.get("reconfigure");
    if (reconfigureLessonStr && lessons.length > 0) {
      const lessonNum = parseInt(reconfigureLessonStr, 10);
      const lesson = lessons.find((l) => l.number === lessonNum);
      if (lesson) {
        // We delay state setting slightly to satisfy React strict mode and avoid set-state-in-render or sync-set-state warnings
        setTimeout(() => {
          setSelectedLessonForMode(lesson);
          router.replace(`/curriculum/${subject.slug}`);
        }, 0);
      }
    }
  }, [searchParams, lessons, router, subject.slug]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["lessons", subject.slug] }),
      queryClient.invalidateQueries({ queryKey: ["subject-progress", subject.slug] }),
    ]);
    await refetchProgress();
    setRefreshing(false);
    toast.success("Progress Synchronized", {
      description: "Latest scores and lesson outlines have been updated.",
    });
  };

  const handleLockedLessonClick = (e: React.MouseEvent, lesson: Lesson) => {
    e.preventDefault();
    openUpgradeModal({
      featureName: lesson.title,
      reason: isSubjectLocked
        ? `Free accounts can enroll in up to ${maxTrialSubjects} subjects. Upgrade to unlock ${subject.name}.`
        : trialStatus.isExpired
        ? `Your ${trialDurationDays}-day trial has expired. Upgrade to unlock all lessons and unlimited AI tutoring.`
        : `Lessons 1–${maxFreeLessons} are free on the Limited Free Plan. Upgrade to unlock Lesson ${lesson.number} & all DepEd competencies for ${subject.name}.`,
    });
  };

  const totalLessonsCount = lessons.length > 0 ? lessons.length : targetLessonsPerSubject;
  const attemptedCount = progress.totalAttempted || 0;
  const masteredCount = progress.totalMastered || 0;

  // Real-time progress percentages
  const progressPercent = Math.min(
    100,
    Math.round((attemptedCount / totalLessonsCount) * 100)
  );
  const masteryPercent = Math.min(
    100,
    Math.round((masteredCount / totalLessonsCount) * 100)
  );

  return (
    <div className="space-y-8 py-6">
      {/* Back Navigation & Subject Overview */}
      <div className="flex flex-col gap-4">
        <Button
          variant="ghost"
          size="sm"
          asChild
          className="w-fit -ml-2 text-muted-foreground hover:text-foreground"
        >
          <Link href="/curriculum" className="flex items-center gap-1.5">
            <ArrowLeft className="size-4" />
            <span>Back to Curriculum Catalog</span>
          </Link>
        </Button>

        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-primary">
                {subject.code}
              </span>
              <span className="text-muted-foreground text-xs">•</span>
              <span className="text-xs font-semibold text-muted-foreground">
                {subject.level}
              </span>
              <span className="text-muted-foreground text-xs">•</span>
              <span className="text-xs font-semibold text-muted-foreground">
                {subject.grade} — {subject.term}
              </span>
              {!effectiveIsSubscribed && (
                isTrialActive ? (
                  <Badge
                    variant="outline"
                    className="text-xs gap-1 font-semibold border-emerald-500/40 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 ml-1"
                  >
                    <Timer className="size-3" />
                    {trialStatus.daysRemaining}d Trial Left
                  </Badge>
                ) : !allowFreeTierAllAccess ? (
                  <Badge
                    variant="outline"
                    className="text-xs gap-1 font-semibold border-primary/40 text-primary bg-primary/10 ml-1"
                  >
                    Limited Free Tier
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="text-xs gap-1 font-semibold border-amber-500/40 text-amber-600 dark:text-amber-400 bg-amber-500/10 ml-1"
                  >
                    Trial Expired
                  </Badge>
                )
              )}
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-4xl text-foreground font-heading">
              {subject.name}
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-3xl">
              Master each lesson competency in Study Mode with AI Socratic hints, then test your mastery across the entire {subject.level === "Senior High School" ? "semester" : "quarter"} with the {subject.level === "Senior High School" ? "Semester" : "Quarterly"} Exam.
            </p>
          </div>

          <div className="flex flex-col items-stretch md:items-end gap-1.5 w-full md:w-auto shrink-0">
            <div className="flex flex-row items-center gap-2 w-full md:w-auto">
              {isEntitledToExam ? (
                <Button
                  size="sm"
                  asChild
                  className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-9 justify-center gap-1.5 rounded-xl font-bold shadow-xs bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Link href={`/curriculum/${subject.slug}/exam`}>
                    <Trophy className="size-3.5 shrink-0" />
                    <span>{examCtaLabel}</span>
                  </Link>
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={() =>
                    openUpgradeModal({
                      featureName: "Official Exam Mode & Grade Transmutation",
                      reason:
                        "Upgrade to an Annual or Monthly Pass to unlock official timed quarterly and semester exams with recorded DepEd DO 015 s. 2026 transmutation grades.",
                    })
                  }
                  className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-9 justify-center gap-1.5 rounded-xl font-bold shadow-xs bg-amber-500 hover:bg-amber-600 text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Crown className="size-3.5 shrink-0" />
                  <span>{examCtaLabel}</span>
                </Button>
              )}

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label="Subject actions"
                    className="min-h-[44px] sm:min-h-9 gap-1.5 rounded-xl font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Actions</span>
                    <ChevronDown className="size-3.5 text-muted-foreground" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLinkItem
                    href={`/curriculum/${subject.slug}/exam/history`}
                    className="justify-between"
                  >
                    <span className="flex items-center gap-2">
                      <History className="size-4 text-primary shrink-0" />
                      <span>Exam History</span>
                    </span>
                    {examAttemptsCount > 0 && (
                      <Badge
                        variant="secondary"
                        className="ml-2 text-[10px] font-bold px-1.5 py-0"
                      >
                        {bestExamGrade ? `${bestExamGrade}%` : examAttemptsCount}
                      </Badge>
                    )}
                  </DropdownMenuLinkItem>

                  {!effectiveIsSubscribed && (
                    <DropdownMenuItem
                      onClick={() =>
                        openUpgradeModal({
                          featureName: subject.name,
                          reason: "Upgrade to unlock all lessons and unlimited AI tutoring.",
                        })
                      }
                    >
                      <Crown className="size-4 text-primary shrink-0" />
                      <span>Upgrade Plan</span>
                    </DropdownMenuItem>
                  )}

                  <DropdownMenuSeparator />

                  <DropdownMenuItem
                    disabled={refreshing || loading}
                    onClick={handleRefresh}
                  >
                    <RefreshCw
                      className={`size-4 text-muted-foreground shrink-0 ${refreshing ? "animate-spin" : ""}`}
                    />
                    <span>Sync Progress</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <p className="text-[11px] font-medium text-muted-foreground md:text-right">
              {examModeQuestionCount} Items •{" "}
              {examModeTimeLimitMinutes > 0
                ? `${examModeTimeLimitMinutes} mins`
                : "Untimed"}
            </p>
          </div>
        </div>
      </div>

      {/* Grade & Term Picker for JHS Subjects */}
      <GradeTermPicker subject={subject} />

      {/* Active Quiz Resumption Card */}
      <ActiveQuizResumptionCard subjectSlug={subject.slug} />

      {/* Progress Card */}
      <Card className="border-primary/20 bg-gradient-to-r from-primary/5 via-primary/5 to-background rounded-2xl">
        <CardContent className="p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Trophy className="size-4 text-amber-500" />
                <span>Subject Mastery Progress</span>
                {attemptedCount > 0 && (
                  <Badge
                    variant="secondary"
                    className="text-[10px] px-2 py-0.5 bg-primary/10 text-primary font-bold"
                  >
                    {masteredCount} Mastered •{" "}
                    {attemptedCount - masteredCount > 0
                      ? `${attemptedCount - masteredCount} Needs Review`
                      : "All Mastered"}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {attemptedCount} of {totalLessonsCount} lessons completed •{" "}
                {masteredCount} mastered
              </p>
            </div>
            <div className="flex items-center gap-3 w-full sm:w-64">
              <Progress value={progressPercent} className="h-2.5 flex-1" />
              <div className="flex flex-col items-end shrink-0">
                <span className="font-mono text-sm font-bold text-primary">
                  {progressPercent}%
                </span>
                <span className="text-[10px] text-muted-foreground font-medium">
                  {masteryPercent}% mastered
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Diagnostic Weak Points Card */}
      <SubjectWeakPointsCard subjectSlug={subject.slug} />

      {/* Lessons List */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold tracking-tight text-foreground flex items-center gap-2 font-heading">
            <BookOpen className="size-5 text-primary" />
            <span>Curriculum Lessons ({lessons.length})</span>
          </h2>
          {!effectiveIsSubscribed && (
            <span className="text-xs text-muted-foreground font-medium">
              {isSubjectLocked
                ? `Free Subject Cap Reached (${enrolledSubjectsCount ?? maxTrialSubjects}/${maxTrialSubjects}) • Upgrade to Unlock`
                : isTrialActive
                ? `All Lessons Unlocked during ${trialDurationDays}-Day Free Trial`
                : !allowFreeTierAllAccess
                ? `Lessons 1–${maxFreeLessons} Free • Upgrade for Lessons ${maxFreeLessons + 1}+ & Official Exams`
                : "Free Trial Expired • Upgrade to Access All Lessons"}
            </span>
          )}
        </div>

        {isSubjectLocked && !effectiveIsSubscribed && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs">
            <div className="space-y-1">
              <p className="font-bold text-foreground">
                Subject Cap Reached ({enrolledSubjectsCount ?? maxTrialSubjects} / {maxTrialSubjects} Free Subjects)
              </p>
              <p className="text-muted-foreground">
                You have already enrolled in {maxTrialSubjects} free subjects. Upgrade to a Full Access Pass to study {subject.name} and unlock all DepEd courses.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() =>
                openUpgradeModal({
                  featureName: subject.name,
                  reason: `Unlock ${subject.name} and unlimited DepEd subjects across JHS & SHS.`,
                })
              }
              className="shrink-0 gap-1.5 rounded-xl font-semibold min-h-11 sm:min-h-9"
            >
              <Crown className="size-3.5" />
              <span>Upgrade to Unlock</span>
            </Button>
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-28 w-full rounded-2xl" />
            ))}
          </div>
        ) : lessons.length === 0 ? (
          <Card className="p-8 text-center rounded-2xl border-dashed border-border/70">
            <p className="text-sm text-muted-foreground">
              No lessons loaded yet for this subject.
            </p>
            <Button onClick={handleRefresh} size="sm" className="mt-4 gap-2 rounded-xl">
              <Wand2 className="size-4" />
              <span>Generate Curriculum Outline</span>
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {lessons.map((lesson) => {
              const stat = progress.lessonScores[lesson.number];
              const isMastered = stat?.status === "Mastered";
              const isNeedsReview = stat?.status === "Needs Review";
              const isAccessible =
                !isSubjectLocked &&
                canAccessLesson(
                  lesson.number,
                  effectiveIsSubscribed,
                  maxFreeLessons,
                  isTrialActive,
                  trialStatus.isExpired
                );

              return (
                <Card
                  key={lesson.number}
                  onClick={(e) => {
                    if (isAccessible) {
                      router.push(`/curriculum/${subject.slug}/lesson/${lesson.number}`);
                    } else {
                      handleLockedLessonClick(e, lesson);
                    }
                  }}
                  className={`group cursor-pointer transition-all duration-200 rounded-2xl border border-border/60 hover:shadow-md ${
                    !isAccessible
                      ? "opacity-80 bg-muted/30 hover:border-amber-500/40"
                      : isMastered
                      ? "border-success/40 bg-success/5 hover:border-success/60"
                      : "hover:border-primary/50 bg-card"
                  }`}
                >
                  <CardHeader className="pb-3 space-y-2">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex size-7 items-center justify-center rounded-lg font-mono text-xs font-bold shrink-0 ${
                            !isAccessible
                              ? "bg-muted text-muted-foreground"
                              : "bg-primary/10 text-primary"
                          }`}
                        >
                          {lesson.number}
                        </span>
                        <CardTitle className="text-base font-bold text-foreground group-hover:text-primary transition-colors truncate">
                          {lesson.title}
                        </CardTitle>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {!isAccessible ? (
                          <Badge
                            variant="outline"
                            className="gap-1 text-xs border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10"
                          >
                            <Lock className="size-3" />
                            <span>Premium Tier</span>
                          </Badge>
                        ) : isMastered ? (
                          <Badge variant="default" className="gap-1 text-xs bg-success text-success-foreground hover:bg-success">
                            <CheckCircle2 className="size-3" />
                            <span>Mastered ({stat.transmutedGrade}%)</span>
                          </Badge>
                        ) : (stat?.status === "Practice Passed" || stat?.status === "Practice Proficient") ? (
                          <Badge variant="secondary" className="gap-1 text-xs bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="size-3" />
                            <span>Practice Proficient ({stat.transmutedGrade}%)</span>
                          </Badge>
                        ) : isNeedsReview ? (
                          <Badge variant="secondary" className="gap-1 text-xs bg-warning/20 text-warning-foreground">
                            <AlertCircle className="size-3" />
                            <span>Needs Review ({stat.transmutedGrade}%)</span>
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="text-xs text-muted-foreground"
                          >
                            Not Started
                          </Badge>
                        )}
                      </div>
                    </div>
                    <CardDescription className="text-xs leading-relaxed pt-0.5 line-clamp-2">
                      {lesson.summary}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="flex flex-col gap-3 pt-0 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap gap-1.5">
                        {lesson.keyConcepts.map((concept, idx) => (
                          <span
                            key={idx}
                            className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
                          >
                            {concept}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/40 w-full sm:w-auto justify-end">
                      {isAccessible ? (
                        <div className="flex items-center gap-2 w-full sm:w-auto">
                          <Button
                            variant="outline"
                            size="sm"
                            asChild
                            onClick={(e) => e.stopPropagation()}
                            className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-9 rounded-xl text-xs font-semibold gap-1.5 border-border/80 hover:bg-primary/5 hover:text-primary cursor-pointer"
                          >
                            <Link href={`/curriculum/${subject.slug}/lesson/${lesson.number}`}>
                              <BookOpen className="size-3.5 text-primary" />
                              <span>View Lesson</span>
                            </Link>
                          </Button>

                          <Button
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedLessonForMode(lesson);
                            }}
                            className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-9 rounded-xl text-xs font-bold gap-1.5 bg-primary text-primary-foreground shadow-xs cursor-pointer"
                          >
                            <Play className="size-3.5 fill-current" />
                            <span>Take Quiz</span>
                          </Button>
                        </div>
                      ) : (
                        <Button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleLockedLessonClick(e, lesson);
                          }}
                          variant="secondary"
                          size="sm"
                          className="w-full sm:w-auto min-h-[44px] sm:min-h-9 gap-1.5 text-xs rounded-xl text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 cursor-pointer"
                        >
                          <Lock className="size-3.5" />
                          <span>Unlock Lesson</span>
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Mode & Quiz Setup Selection Modal */}
      {selectedLessonForMode && (
        <Dialog
          open={!!selectedLessonForMode}
          onOpenChange={(open) => !open && setSelectedLessonForMode(null)}
        >
          <DialogContent className="sm:max-w-lg rounded-3xl p-4 sm:p-6">
            <DialogHeader className="space-y-2 pr-8">
              <div className="flex items-center gap-2 text-primary text-xs font-bold uppercase tracking-wider">
                <BookOpen className="size-4" />
                <span>Lesson {selectedLessonForMode.number}</span>
              </div>
              <DialogTitle className="text-xl font-bold font-heading text-foreground">
                {selectedLessonForMode.title}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Choose how many practice questions to review in Study Mode for this DepEd competency.
              </DialogDescription>
            </DialogHeader>

            {/* Study Mode Question Count Selection */}
            <div className="space-y-2.5 pt-2">
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-xs font-bold text-foreground block">
                    Study Mode Question Count
                  </label>
                  <span className="text-[10px] text-muted-foreground">
                    Untimed &amp; guided with instant feedback and AI Socratic hints
                  </span>
                </div>
                <span className="text-[11px] text-muted-foreground flex items-center gap-1 font-medium">
                  <Clock className="size-3 text-primary" />
                  Est. {Math.max(1, Math.round(selectedCount * 1.5))} mins
                </span>
              </div>

              <div
                className={cn(
                  "grid gap-2",
                  questionCountOptions.length <= 4
                    ? "grid-cols-4"
                    : questionCountOptions.length === 5
                    ? "grid-cols-5"
                    : "grid-cols-3 sm:grid-cols-6"
                )}
              >
                {questionCountOptions.map((count) => {
                  const isSelected = selectedCount === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setSelectedCount(count)}
                      className={cn(
                        "min-h-[44px] py-2 px-1 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center",
                        isSelected
                          ? "border-primary bg-primary/10 text-primary font-bold shadow-xs scale-102 ring-1 ring-primary"
                          : "border-border/60 text-muted-foreground hover:text-foreground hover:border-border hover:bg-muted/40"
                      )}
                    >
                      <span className="text-sm font-extrabold font-mono">{count}</span>
                      <span className="text-[9px] uppercase tracking-wider font-semibold">Qs</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Study Mode Launch Card */}
            <div className="pt-2">
              <div className="p-4 rounded-2xl border border-border bg-card hover:border-primary/50 transition-all flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
                      <BookOpen className="size-4" />
                    </div>
                    <Badge variant="secondary" className="text-[10px] bg-primary/10 text-primary">
                      Untimed &amp; Guided
                    </Badge>
                  </div>
                  <h3 className="font-bold text-sm text-foreground">Study Mode</h3>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    Instant feedback, Socratic hints, and step-by-step Gemini AI explanations.
                  </p>
                </div>

                <Button asChild size="sm" className="w-full min-h-[44px] sm:min-h-10 rounded-xl text-xs font-bold gap-1.5 cursor-pointer">
                  <Link
                    href={`/curriculum/${subject.slug}/quiz/${selectedLessonForMode.number}?mode=study&count=${selectedCount}`}
                    onClick={() => setSelectedLessonForMode(null)}
                  >
                    <Play className="size-3.5 fill-current" />
                    <span>Start Study Mode ({selectedCount} Qs)</span>
                  </Link>
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Pre-configured AI Study Prompts Help Modal & Floating Action Button */}
      <AiPromptsHelpModal />
      <AiPromptsFab
        payload={{
          topic: subject.name,
          subjectSlug: subject.slug,
          subjectName: subject.name,
          grade: subject.grade,
          term: subject.term,
        }}
      />
    </div>
  );
}

