"use client";

import * as React from "react";
import {
  CheckCircle2,
  XCircle,
  HelpCircle,
  Filter,
  BookOpen,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { QuizQuestion } from "../types/curriculum.types";
import type { QuizAnswerKey } from "../types/quiz-session.types";
import {
  useExamReviewStore,
  EXAM_REVIEW_PAGE_SIZE,
} from "../hooks/useExamReviewStore";
import { formatMathAndUnicode } from "../utils/math-format";
import { MarkdownRenderer } from "@/shared/components/ui/MarkdownRenderer";
import { Card, CardHeader, CardTitle, CardContent } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/lib/utils";

interface ExamReviewProps {
  sessionId: string;
  questions: QuizQuestion[];
  userAnswers: Record<number, QuizAnswerKey>;
  examLabel: string;
}

export function ExamReview({
  sessionId,
  questions,
  userAnswers,
  examLabel,
}: ExamReviewProps) {
  const wrongOnly = useExamReviewStore((s) => s.wrongOnly);
  const currentPage = useExamReviewStore((s) => s.currentPage);
  const setWrongOnly = useExamReviewStore((s) => s.setWrongOnly);
  const setCurrentPage = useExamReviewStore((s) => s.setCurrentPage);
  const resetForSession = useExamReviewStore((s) => s.resetForSession);

  React.useEffect(() => {
    resetForSession(sessionId);
  }, [sessionId, resetForSession]);

  const items = React.useMemo(() => {
    return questions.map((q, index) => {
      const studentAnswer = userAnswers[index] ?? null;
      const isUnanswered = studentAnswer === null;
      const isCorrect = !isUnanswered && studentAnswer === q.answer;
      return {
        originalNumber: index + 1,
        question: q,
        studentAnswer,
        isUnanswered,
        isCorrect,
      };
    });
  }, [questions, userAnswers]);

  const correctCount = items.filter((i) => i.isCorrect).length;
  const unansweredCount = items.filter((i) => i.isUnanswered).length;
  const incorrectCount = items.length - correctCount - unansweredCount;

  const visibleItems = wrongOnly ? items.filter((i) => !i.isCorrect) : items;
  const totalPages = Math.max(
    1,
    Math.ceil(visibleItems.length / EXAM_REVIEW_PAGE_SIZE)
  );
  const safePage = Math.min(totalPages, Math.max(1, currentPage));
  const startIndex = (safePage - 1) * EXAM_REVIEW_PAGE_SIZE;
  const paginatedItems = visibleItems.slice(
    startIndex,
    startIndex + EXAM_REVIEW_PAGE_SIZE
  );
  const rangeStart = visibleItems.length === 0 ? 0 : startIndex + 1;
  const rangeEnd = startIndex + paginatedItems.length;
  const showPagination = visibleItems.length > EXAM_REVIEW_PAGE_SIZE;

  const pageWindow = React.useMemo(() => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const start = Math.max(1, Math.min(safePage - 2, totalPages - 4));
    return Array.from({ length: 5 }, (_, i) => start + i);
  }, [safePage, totalPages]);

  const handleJumpToItem = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const targetNumber = Number(e.target.value);
    if (!Number.isFinite(targetNumber)) return;
    const itemIndex = visibleItems.findIndex(
      (i) => i.originalNumber === targetNumber
    );
    if (itemIndex === -1) return;
    const targetPage = Math.floor(itemIndex / EXAM_REVIEW_PAGE_SIZE) + 1;
    setCurrentPage(targetPage);
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        document
          .getElementById(`exam-review-item-${targetNumber}`)
          ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    }
  };

  return (
    <section aria-label={`${examLabel} Answer Review`} className="space-y-4 mt-8">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-border/70 bg-card p-4 shadow-xs">
        <div className="space-y-1">
          <h3 className="text-base font-bold text-foreground font-heading">
            Answer Review &amp; Explanations
          </h3>
          <p className="text-xs font-medium text-muted-foreground">
            <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
              {correctCount} Correct
            </span>
            {" • "}
            <span className="text-red-700 dark:text-red-300 font-semibold">
              {incorrectCount} Incorrect
            </span>
            {" • "}
            <span className="text-amber-800 dark:text-amber-300 font-semibold">
              {unansweredCount} Unanswered
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {showPagination && (
            <select
              aria-label="Jump to item"
              value=""
              onChange={handleJumpToItem}
              className="min-h-[44px] sm:min-h-9 rounded-xl border border-border/80 bg-background px-3 text-xs font-semibold text-foreground shadow-xs focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="" disabled>
                Jump to item...
              </option>
              {visibleItems.map((item) => (
                <option key={item.originalNumber} value={String(item.originalNumber)}>
                  Go to Item #{item.originalNumber}
                </option>
              ))}
            </select>
          )}

          <Button
            type="button"
            variant={wrongOnly ? "default" : "outline"}
            size="sm"
            aria-pressed={wrongOnly}
            onClick={() => setWrongOnly(!wrongOnly)}
            className="min-h-[44px] sm:min-h-9 gap-1.5 rounded-xl text-xs font-bold w-fit cursor-pointer"
          >
            <Filter className="size-3.5" />
            <span>Wrong only</span>
          </Button>
        </div>
      </div>

      {showPagination && (
        <div className="flex items-center justify-between px-1 text-xs font-medium text-muted-foreground">
          <span>
            Showing {rangeStart}–{rangeEnd} of {visibleItems.length} items
          </span>
          <span>
            Page {safePage} of {totalPages}
          </span>
        </div>
      )}

      {/* Empty filter state for 100% score */}
      {wrongOnly && visibleItems.length === 0 ? (
        <Card className="rounded-3xl border-emerald-500/40 bg-emerald-500/10 p-8 text-center space-y-3">
          <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-800 dark:text-emerald-200">
            <CheckCheck className="size-6" />
          </div>
          <p className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
            Perfect score! All items answered correctly.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setWrongOnly(false)}
            className="min-h-[44px] sm:min-h-9 rounded-xl text-xs font-bold cursor-pointer"
          >
            Show all items
          </Button>
        </Card>
      ) : (
        <div className="space-y-4">
          {paginatedItems.map((item) => {
            const { originalNumber, question, studentAnswer, isUnanswered, isCorrect } =
              item;

            return (
              <Card
                id={`exam-review-item-${originalNumber}`}
                key={`${sessionId}-item-${originalNumber}`}
                className="rounded-2xl sm:rounded-3xl border-border/70 shadow-xs overflow-hidden"
              >
                <CardHeader className="pb-3 pt-4 sm:pt-5 px-3.5 sm:px-6 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className="font-mono text-xs font-bold"
                      >
                        Item #{originalNumber}
                      </Badge>
                      {question.sourceLessonNumber !== undefined && (
                        <Badge
                          variant="secondary"
                          className="text-[11px] font-medium gap-1"
                        >
                          <BookOpen className="size-3 text-primary" />
                          <span>
                            Lesson {question.sourceLessonNumber}
                            {question.sourceLessonTitle
                              ? `: ${question.sourceLessonTitle}`
                              : ""}
                          </span>
                        </Badge>
                      )}
                    </div>

                    {isCorrect ? (
                      <Badge className="gap-1 bg-emerald-100 text-emerald-950 border border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-100 dark:border-emerald-700 font-bold text-xs">
                        <CheckCircle2 className="size-3.5" />
                        <span>Correct</span>
                      </Badge>
                    ) : isUnanswered ? (
                      <Badge className="gap-1 bg-amber-100 text-amber-950 border border-amber-300 dark:bg-amber-950/70 dark:text-amber-100 dark:border-amber-700 font-bold text-xs">
                        <HelpCircle className="size-3.5" />
                        <span>No answer</span>
                      </Badge>
                    ) : (
                      <Badge className="gap-1 bg-red-100 text-red-950 border border-red-300 dark:bg-red-950/70 dark:text-red-100 dark:border-red-700 font-bold text-xs">
                        <XCircle className="size-3.5" />
                        <span>Incorrect</span>
                      </Badge>
                    )}
                  </div>

                  <CardTitle className="text-sm sm:text-base font-bold leading-snug text-foreground pt-1">
                    <MarkdownRenderer
                      content={formatMathAndUnicode(question.question)}
                    />
                  </CardTitle>
                </CardHeader>

                <CardContent className="space-y-3 px-3.5 sm:px-6 pb-4 sm:pb-5">
                  <div className="space-y-2">
                    {(["A", "B", "C", "D"] as const).map((key) => {
                      const isCorrectOption = question.answer === key;
                      const isStudentChoice = studentAnswer === key;

                      let optionClasses =
                        "border-border/70 bg-card text-foreground";
                      if (isCorrectOption) {
                        optionClasses =
                          "border-emerald-600 bg-emerald-100 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-100 font-semibold";
                      } else if (isStudentChoice && !isCorrectOption) {
                        optionClasses =
                          "border-red-600 bg-red-100 text-red-950 dark:border-red-500 dark:bg-red-950/60 dark:text-red-100 font-semibold";
                      }

                      return (
                        <div
                          key={key}
                          className={cn(
                            "flex flex-col items-start sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 rounded-2xl border p-3 text-xs sm:text-sm",
                            optionClasses
                          )}
                        >
                          <div className="flex items-start sm:items-center gap-3 min-w-0">
                            <span className="mt-0.5 sm:mt-0 flex size-7 shrink-0 items-center justify-center rounded-xl bg-background/80 border border-border/60 text-xs font-bold">
                              {key}
                            </span>
                            <div className="leading-snug min-w-0">
                              <MarkdownRenderer
                                content={formatMathAndUnicode(
                                  question.options?.[key] || ""
                                )}
                                inline
                              />
                            </div>
                          </div>

                          {(isStudentChoice || isCorrectOption) && (
                            <div className="flex flex-wrap items-center gap-1.5 shrink-0 pl-10 sm:pl-0 text-[11px] font-bold">
                              {isStudentChoice && (
                                <span className="px-2 py-0.5 rounded-full bg-background/80 border border-current/20">
                                  Your answer
                                </span>
                              )}
                              {isCorrectOption && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white dark:bg-emerald-500 dark:text-emerald-950">
                                  Correct answer
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Explanation */}
                  <div className="rounded-2xl border border-border/60 bg-muted/40 p-3.5 space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Explanation
                    </p>
                    <div className="text-xs sm:text-sm text-foreground leading-relaxed">
                      <MarkdownRenderer
                        content={formatMathAndUnicode(
                          question.explanation || "No explanation provided."
                        )}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {showPagination && (
            <nav
              aria-label="Exam review pagination"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card p-3 sm:p-4 shadow-xs"
            >
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage(safePage - 1)}
                className="min-h-[44px] sm:min-h-9 gap-1 rounded-xl px-3 text-xs font-bold cursor-pointer"
              >
                <ChevronLeft className="size-4" />
                <span>Previous</span>
              </Button>

              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {pageWindow.map((pageNum) => {
                  const isActive = pageNum === safePage;
                  return (
                    <Button
                      key={pageNum}
                      type="button"
                      variant={isActive ? "default" : "outline"}
                      size="sm"
                      aria-label={`Page ${pageNum}`}
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => setCurrentPage(pageNum)}
                      className="min-h-[44px] min-w-[44px] sm:min-h-9 sm:min-w-9 rounded-xl px-2.5 text-xs font-bold cursor-pointer"
                    >
                      {pageNum}
                    </Button>
                  );
                })}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage(safePage + 1)}
                className="min-h-[44px] sm:min-h-9 gap-1 rounded-xl px-3 text-xs font-bold cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="size-4" />
              </Button>
            </nav>
          )}
        </div>
      )}
    </section>
  );
}
