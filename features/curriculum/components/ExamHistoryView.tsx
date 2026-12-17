"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Trophy,
  History,
  RotateCcw,
  Eye,
  Clock,
  ChevronLeft,
  ChevronRight,
  Crown,
} from "lucide-react";
import type { Subject } from "../types/curriculum.types";
import { useSubjectExamHistoryQuery } from "../hooks/useExamHistory";
import { useUpgradeModalStore } from "@/shared/hooks/useUpgradeModalStore";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";

export const EXAM_HISTORY_PAGE_SIZE = 10 as const;

interface ExamHistoryViewProps {
  subject: Subject;
  isEntitledToExam: boolean;
}

export function ExamHistoryView({
  subject,
  isEntitledToExam,
}: ExamHistoryViewProps) {
  const { data: history, isLoading } = useSubjectExamHistoryQuery(subject.slug);
  const openUpgradeModal = useUpgradeModalStore((s) => s.openUpgradeModal);
  const [currentPage, setCurrentPage] = React.useState(1);

  const isShs = subject.level === "Senior High School";
  const examLabel = isShs ? "Semester Exam" : "Quarterly Exam";
  const takeExamLabel = isShs ? "Take Semester Exam" : "Take Quarterly Exam";

  const attempts = history?.attempts ?? [];
  const bestAttempt = history?.bestAttempt ?? null;
  const latestAttempt = history?.latestAttempt ?? null;

  const totalPages = Math.max(
    1,
    Math.ceil(attempts.length / EXAM_HISTORY_PAGE_SIZE)
  );
  const safePage = Math.min(totalPages, Math.max(1, currentPage));
  const startIndex = (safePage - 1) * EXAM_HISTORY_PAGE_SIZE;
  const paginatedAttempts = attempts.slice(
    startIndex,
    startIndex + EXAM_HISTORY_PAGE_SIZE
  );
  const showPagination = attempts.length > EXAM_HISTORY_PAGE_SIZE;

  const handleLockedExamClick = () => {
    openUpgradeModal({
      featureName: "Official Exam Mode & Grade Transmutation",
      reason:
        "Upgrade to an Annual or Monthly Pass to unlock official timed quarterly and semester exams with recorded DepEd DO 015 s. 2026 transmutation grades.",
    });
  };

  return (
    <div className="space-y-6 py-6 max-w-5xl mx-auto min-w-0">
      <div className="flex flex-col gap-4">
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

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">
              <span className="font-mono font-bold uppercase text-primary">
                {subject.code}
              </span>
              <span>•</span>
              <span>
                {subject.grade} — {subject.term}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground font-heading flex items-center gap-2.5">
              <History className="size-6 text-primary shrink-0" />
              <span>{examLabel} History</span>
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Track your {subject.name} exam scores and DepEd DO 015 s. 2026
              transmuted grades, or reopen any completed attempt to review full
              explanations.
            </p>
          </div>

          {attempts.length > 0 && (
            <div className="shrink-0 w-full sm:w-auto">
              {isEntitledToExam ? (
                <Button
                  asChild
                  size="sm"
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-9 gap-2 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <Link href={`/curriculum/${subject.slug}/exam`}>
                    <RotateCcw className="size-3.5" />
                    <span>Retake Exam</span>
                  </Link>
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  onClick={handleLockedExamClick}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-9 gap-2 rounded-xl font-bold bg-amber-500 hover:bg-amber-600 text-white cursor-pointer"
                >
                  <Crown className="size-3.5" />
                  <span>Retake Exam</span>
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
          </div>
          <Skeleton className="h-56 rounded-2xl" />
        </div>
      ) : attempts.length === 0 ? (
        <Card className="rounded-3xl border-border/70 p-8 sm:p-10 text-center space-y-4">
          <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
            <Trophy className="size-6" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-lg font-bold text-foreground font-heading">
              No {examLabel} attempts yet
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Review your lesson guides in Study Mode first, then challenge the{" "}
              {examLabel.toLowerCase()} to earn your DepEd transmuted grade and
              unlock itemized answer reviews.
            </p>
          </div>
          {isEntitledToExam ? (
            <Button
              asChild
              size="sm"
              className="min-h-[44px] sm:min-h-9 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
            >
              <Link href={`/curriculum/${subject.slug}/exam`}>
                <Trophy className="size-4" />
                <span>{takeExamLabel}</span>
              </Link>
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              onClick={handleLockedExamClick}
              className="min-h-[44px] sm:min-h-9 rounded-xl font-bold bg-amber-500 hover:bg-amber-600 text-white gap-2 cursor-pointer"
            >
              <Crown className="size-4" />
              <span>{takeExamLabel}</span>
            </Button>
          )}
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            {bestAttempt && (
              <Card className="rounded-2xl border-emerald-500/30 bg-emerald-500/5">
                <CardContent className="p-5 flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                      <Trophy className="size-3.5" />
                      <span>Best Score</span>
                    </p>
                    <p className="text-2xl font-bold font-mono text-foreground">
                      {bestAttempt.score}/{bestAttempt.total}{" "}
                      <span className="text-base font-semibold text-emerald-700 dark:text-emerald-300">
                        ({bestAttempt.transmutedGrade}%)
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {bestAttempt.remarks}
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {latestAttempt && (
              <Card className="rounded-2xl border-border/70 bg-card">
                <CardContent className="p-5 flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                      <Clock className="size-3.5" />
                      <span>Latest Score</span>
                    </p>
                    <p className="text-2xl font-bold font-mono text-foreground">
                      {latestAttempt.score}/{latestAttempt.total}{" "}
                      <span className="text-base font-semibold text-primary">
                        ({latestAttempt.transmutedGrade}%)
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {latestAttempt.remarks} •{" "}
                      {new Intl.DateTimeFormat("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      }).format(new Date(latestAttempt.completedAt))}
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          <Card className="rounded-2xl border-border/70 overflow-hidden">
            <CardContent className="p-4 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-1">
                <h2 className="text-sm font-bold text-foreground font-heading">
                  Completed Attempts ({attempts.length})
                </h2>
                {showPagination && (
                  <span className="text-xs font-medium text-muted-foreground">
                    Page {safePage} of {totalPages}
                  </span>
                )}
              </div>

              <div className="space-y-2.5">
                {paginatedAttempts.map((attempt) => {
                  const formattedDate = new Intl.DateTimeFormat("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                    hour: "numeric",
                    minute: "numeric",
                  }).format(new Date(attempt.completedAt));

                  return (
                    <div
                      key={attempt.sessionId}
                      className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-border/70 bg-card/80 px-4 py-3"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
                        <span className="font-bold font-mono text-sm text-foreground">
                          {attempt.score}/{attempt.total}
                        </span>
                        <Badge
                          variant="secondary"
                          className="text-[11px] font-bold"
                        >
                          {attempt.transmutedGrade}% • {attempt.remarks}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {formattedDate}
                        </span>
                      </div>

                      <Button
                        size="sm"
                        variant="outline"
                        asChild
                        className="w-full sm:w-auto min-h-[44px] sm:min-h-9 gap-1.5 rounded-xl text-xs font-bold text-primary border-primary/30 hover:bg-primary/10 shrink-0"
                      >
                        <Link
                          href={`/curriculum/${subject.slug}/exam?sessionId=${attempt.sessionId}`}
                        >
                          <Eye className="size-3.5" />
                          <span>Review Answers</span>
                        </Link>
                      </Button>
                    </div>
                  );
                })}
              </div>

              {showPagination && (
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-border/60">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="min-h-[44px] sm:min-h-9 gap-1 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    <ChevronLeft className="size-4" />
                    <span>Previous</span>
                  </Button>
                  <span className="text-xs font-medium text-muted-foreground">
                    Showing {startIndex + 1}–
                    {startIndex + paginatedAttempts.length} of {attempts.length}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={safePage >= totalPages}
                    onClick={() =>
                      setCurrentPage((p) => Math.min(totalPages, p + 1))
                    }
                    className="min-h-[44px] sm:min-h-9 gap-1 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
