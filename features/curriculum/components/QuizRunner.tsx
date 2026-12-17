"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Loader2,
  Lightbulb,
  RefreshCw,
  Trophy,
  RotateCcw,
  BookOpen,
  HelpCircle,
  SlidersHorizontal,
  Bot,
  Clock,
  ChevronDown,
} from "lucide-react";
import { useUser } from "@/features/auth/hooks/useUser";
import { isAdminRole } from "@/features/auth/lib/rbac";
import { getTrialStatus } from "../utils/tier-guardrails";
import { usePublicConfigQuery } from "@/features/settings";
import { useAiPromptsModalStore } from "@/shared/hooks/useAiPromptsModalStore";
import { useUpgradeModalStore } from "@/shared/hooks/useUpgradeModalStore";
import type { Subject, QuizQuestion } from "../types/curriculum.types";
import {
  getQuizAction,
  recordQuizAttemptAction,
  batchTranslateAction,
} from "../actions/curriculum.actions";
import {
  createQuizSessionAction,
  createTermExamSessionAction,
  getQuizSessionAction,
  submitQuizSessionAction,
  saveQuizProgressAction,
} from "../actions/quiz-session.actions";
import { MarkdownRenderer } from "@/shared/components/ui/MarkdownRenderer";
import { AiPromptsHelpModal } from "@/shared/components/ui/AiPromptsHelpModal";
import { TranslationControls } from "./TranslationControls";
import { AITutorDrawer } from "./AITutorDrawer";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/shared/components/ui/dropdown-menu";
import { ExamReview } from "./ExamReview";
import { toast } from "sonner";
import { calculateDepEdTransmutation } from "../utils/transmutation";
import { sampleQuizQuestions } from "../utils/quiz-sampler";
import { formatMathAndUnicode } from "../utils/math-format";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/shared/components/ui/card";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Progress } from "@/shared/components/ui/progress";
import { Alert, AlertTitle, AlertDescription } from "@/shared/components/ui/alert";
import { cn } from "@/lib/utils";

interface QuizRunnerProps {
  subject: Subject;
  lessonNumber?: number;
  scope?: "lesson" | "term";
  initialSessionId?: string;
}

export function QuizRunner({
  subject,
  lessonNumber,
  scope,
  initialSessionId,
}: QuizRunnerProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const { user } = useUser();
  const { data: publicConfig } = usePublicConfigQuery();
  const trialDays = publicConfig?.trialDurationDays ?? 30;
  const trialDaysRef = React.useRef(trialDays);
  React.useEffect(() => {
    trialDaysRef.current = trialDays;
  }, [trialDays]);
  const openPromptsModal = useAiPromptsModalStore((s) => s.openModal);

  const effectiveScope: "lesson" | "term" = scope ?? (lessonNumber ? "lesson" : "term");
  const examLabel =
    subject.level === "Senior High School" ? "Semester Exam" : "Quarterly Exam";

  const urlSession = searchParams.get("session") || searchParams.get("sessionId");
  const effectiveInitialSessionId = initialSessionId || urlSession || null;

  const [sessionId, setSessionId] = React.useState<string | null>(effectiveInitialSessionId);
  const [sessionScope, setSessionScope] = React.useState<"lesson" | "term">(effectiveScope);
  const [mode, setMode] = React.useState<"study" | "exam">(
    effectiveScope === "term" ? "exam" : "study"
  );
  const countParam = searchParams.get("count");
  const initialCount = countParam ? Math.max(1, parseInt(countParam, 10)) : 10;

  const [questions, setQuestions] = React.useState<QuizQuestion[]>([]);
  const [selectedCount, setSelectedCount] = React.useState<number>(initialCount);
  const [lessonTitle, setLessonTitle] = React.useState<string>(
    effectiveScope === "term" ? examLabel : `Lesson ${lessonNumber ?? 1}`
  );
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [userAnswers, setUserAnswers] = React.useState<Record<number, "A" | "B" | "C" | "D">>({});
  const [isSubmitted, setIsSubmitted] = React.useState(false);
  const [serverScore, setServerScore] = React.useState<number | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [savingAttempt, setSavingAttempt] = React.useState(false);

  // Timed Exam Mode countdown state (skew-compensated via serverNow)
  const [expiresAtMs, setExpiresAtMs] = React.useState<number | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = React.useState<number>(0);
  const [remainingSeconds, setRemainingSeconds] = React.useState<number | null>(null);
  const autoSubmittedRef = React.useRef(false);

  // Translation State
  const [language, setLanguage] = React.useState("English");
  const [isAiTutorOpen, setIsAiTutorOpen] = React.useState(false);
  const [isTranslating, setIsTranslating] = React.useState(false);
  const [translatedContent, setTranslatedContent] = React.useState<{
    question?: string;
    options?: Record<string, string>;
    explanation?: string;
  }>({});

  const explanationRef = React.useRef<HTMLDivElement>(null);
  const debounceTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSubmittingRef = React.useRef(false);
  const latestProgressRef = React.useRef<{
    sessionId: string | null;
    activeQuestionIndex: number;
    userAnswers: Record<string, "A" | "B" | "C" | "D">;
    isSubmitted: boolean;
    loading: boolean;
  }>({
    sessionId: null,
    activeQuestionIndex: 0,
    userAnswers: {},
    isSubmitted: false,
    loading: true,
  });

  // Auto-scroll to explanation feedback box when an answer is selected in Study Mode
  React.useEffect(() => {
    if (mode === "study" && userAnswers[currentIndex] && explanationRef.current) {
      explanationRef.current.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
    }
  }, [mode, userAnswers, currentIndex]);

  // Synchronize latest ref state for unload/hide flush hooks
  React.useEffect(() => {
    const formattedAnswers: Record<string, "A" | "B" | "C" | "D"> = {};
    for (const [k, v] of Object.entries(userAnswers)) {
      formattedAnswers[k] = v;
    }
    latestProgressRef.current = {
      sessionId,
      activeQuestionIndex: currentIndex,
      userAnswers: formattedAnswers,
      isSubmitted,
      loading,
    };
  }, [sessionId, currentIndex, userAnswers, isSubmitted, loading]);

  const flushProgressBeacon = React.useCallback(() => {
    const snap = latestProgressRef.current;
    if (!snap.sessionId || snap.isSubmitted || snap.loading || isSubmittingRef.current) {
      return;
    }
    const url = `/api/v1/curriculum/quiz-sessions/${snap.sessionId}/progress`;
    const payload = JSON.stringify({
      activeQuestionIndex: snap.activeQuestionIndex,
      userAnswers: snap.userAnswers,
    });

    try {
      if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
        const sent = navigator.sendBeacon(
          url,
          new Blob([payload], { type: "application/json" })
        );
        if (sent) return;
      }
      if (typeof fetch === "function") {
        void fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true,
        }).catch(() => {});
      }
    } catch {
      // Unload-safe best-effort beacon
    }
  }, []);

  // Flush synchronously on tab hide/close and warn before discarding unsubmitted answers
  React.useEffect(() => {
    const handlePageHide = () => {
      flushProgressBeacon();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushProgressBeacon();
      }
    };
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      const snap = latestProgressRef.current;
      if (
        snap.sessionId &&
        !snap.isSubmitted &&
        !snap.loading &&
        !isSubmittingRef.current &&
        Object.keys(snap.userAnswers).length > 0
      ) {
        flushProgressBeacon();
        e.preventDefault();
        e.returnValue = "";
      }
    };

    window.addEventListener("pagehide", handlePageHide);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [flushProgressBeacon]);

  // 300ms debounced auto-save of active question index and answers
  React.useEffect(() => {
    if (!sessionId || isSubmitted || loading || isSubmittingRef.current) return;

    const timer = setTimeout(() => {
      if (isSubmittingRef.current) return;
      const formattedAnswers: Record<string, "A" | "B" | "C" | "D"> = {};
      for (const [k, v] of Object.entries(userAnswers)) {
        formattedAnswers[k] = v;
      }
      saveQuizProgressAction({
        sessionId,
        activeQuestionIndex: currentIndex,
        userAnswers: formattedAnswers,
      }).catch((err) => {
        console.error("Auto-save quiz progress error:", err);
      });
    }, 300);
    debounceTimerRef.current = timer;

    return () => {
      clearTimeout(timer);
      if (debounceTimerRef.current === timer) {
        debounceTimerRef.current = null;
      }
    };
  }, [sessionId, isSubmitted, loading, currentIndex, userAnswers]);

  React.useEffect(() => {
    let isMounted = true;
    const initSession = async () => {
      try {
        let activeSessionId = effectiveInitialSessionId;
        let sessionInitFailed = false;
        if (!activeSessionId) {
          if (effectiveScope === "term") {
            const res = await createTermExamSessionAction({
              subjectSlug: subject.slug,
            });
            if (res.error === "EXAM_MODE_LOCKED") {
              useUpgradeModalStore.getState().openUpgradeModal({
                featureName: "Official Exam Mode & Grade Transmutation",
                reason:
                  "Exam Mode is exclusive to HighSchool Tutor Monthly and Annual Pass subscribers. Upgrade now to simulate official DepEd timed exams with recorded transmutation grades.",
              });
              router.push(`/curriculum/${subject.slug}?upgrade=true&exam=true`);
              return;
            }
            if (res.success && res.sessionId) {
              activeSessionId = res.sessionId;
              if (isMounted) {
                setSessionId(res.sessionId);
                if (typeof window !== "undefined") {
                  window.history.replaceState(
                    null,
                    "",
                    `/curriculum/${subject.slug}/exam?sessionId=${res.sessionId}`
                  );
                }
                if (
                  res.requestedCount &&
                  res.actualCount &&
                  res.actualCount < res.requestedCount
                ) {
                  toast.info(`Exam prepared with ${res.actualCount} items`, {
                    description: `Only ${res.actualCount} unique questions are currently available across lessons in this subject.`,
                  });
                }
              }
            } else if (!res.success) {
              sessionInitFailed = true;
              toast.error(
                res.error || "Unable to prepare your exam right now. Please try again."
              );
            }
          } else {
            const res = await createQuizSessionAction({
              subjectSlug: subject.slug,
              lessonNumber: lessonNumber ?? 1,
              mode: "study",
              count: initialCount,
            });
            if (res.error === "TRIAL_EXPIRED") {
              useUpgradeModalStore.getState().openUpgradeModal({
                featureName: "Interactive Quizzes",
                reason: `Your ${trialDaysRef.current}-day free trial has expired. Upgrade to an Annual or Monthly Pass to continue taking quizzes.`,
              });
              router.push(`/curriculum/${subject.slug}`);
              return;
            }
            if (res.success && res.sessionId) {
              activeSessionId = res.sessionId;
              if (isMounted) {
                setSessionId(res.sessionId);
                latestProgressRef.current.sessionId = res.sessionId;
                if (typeof window !== "undefined") {
                  window.history.replaceState(
                    null,
                    "",
                    `/curriculum/${subject.slug}/quiz/${lessonNumber ?? 1}?mode=study&count=${initialCount}&sessionId=${res.sessionId}`
                  );
                }
              }
            } else if (!res.success) {
              sessionInitFailed = true;
              toast.error(res.error || "Unable to generate quiz questions right now. Please try again.");
            }
          }
        }

        if (activeSessionId) {
          const sessionRes = await getQuizSessionAction(activeSessionId);
          if (isMounted && sessionRes.success && sessionRes.session) {
            setQuestions(sessionRes.session.questions);
            setLessonTitle(sessionRes.session.lessonTitle);
            setMode(sessionRes.session.mode);
            setSessionScope(sessionRes.session.scope);
            setSelectedCount(sessionRes.session.questionCount);
            if (sessionRes.session.expiresAt) {
              const expMs = new Date(sessionRes.session.expiresAt).getTime();
              const srvMs = new Date(sessionRes.session.serverNow).getTime();
              const offset = srvMs - Date.now();
              setServerOffsetMs(offset);
              setExpiresAtMs(expMs);
              setRemainingSeconds(Math.max(0, Math.ceil((expMs - (Date.now() + offset)) / 1000)));
              autoSubmittedRef.current = false;
            } else {
              setExpiresAtMs(null);
              setRemainingSeconds(null);
            }
            if (sessionRes.session.completedAt && sessionRes.session.score !== null) {
              setIsSubmitted(true);
              setServerScore(sessionRes.session.score);
              if (sessionRes.session.userAnswers) {
                const restoredAnswers: Record<number, "A" | "B" | "C" | "D"> = {};
                for (const [k, v] of Object.entries(sessionRes.session.userAnswers)) {
                  restoredAnswers[Number(k)] = v;
                }
                setUserAnswers(restoredAnswers);
              }
            } else {
              if (sessionRes.session.activeQuestionIndex !== undefined) {
                setCurrentIndex(sessionRes.session.activeQuestionIndex);
              }
              if (sessionRes.session.userAnswers) {
                const restoredAnswers: Record<number, "A" | "B" | "C" | "D"> = {};
                for (const [k, v] of Object.entries(sessionRes.session.userAnswers)) {
                  restoredAnswers[Number(k)] = v;
                }
                setUserAnswers(restoredAnswers);
              }
            }
          } else if (isMounted && !sessionRes.success) {
            toast.error(sessionRes.error || "Failed to restore quiz session.");
          }
        } else if (!sessionInitFailed && effectiveScope === "lesson" && lessonNumber) {
          // Fallback only for lesson Study Mode if no sessionId was returned without error
          const res = await getQuizAction(subject.slug, lessonNumber, false);
          if (isMounted) {
            if (res.success && res.questions && res.questions.length > 0) {
              setLessonTitle(res.lessonTitle);
              const sampled = sampleQuizQuestions(res.questions, initialCount);
              setQuestions(sampled);
            } else {
              toast.error(res.error || "Unable to load quiz questions at this time.");
            }
          }
        }
      } catch (err) {
        console.error("Failed to initialize quiz session:", err);
        toast.error("Failed to initialize quiz session. Please refresh or try again.");
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    initSession();

    return () => {
      isMounted = false;
    };
  }, [subject.slug, lessonNumber, effectiveScope, effectiveInitialSessionId, initialCount, router]);

  const loadQuiz = async () => {
    setLoading(true);
    setUserAnswers({});
    setIsSubmitted(false);
    setServerScore(null);
    setCurrentIndex(0);
    setTranslatedContent({});

    try {
      const sessRes =
        sessionScope === "term" || effectiveScope === "term"
          ? await createTermExamSessionAction({ subjectSlug: subject.slug })
          : await createQuizSessionAction({
              subjectSlug: subject.slug,
              lessonNumber: lessonNumber ?? 1,
              mode: "study",
              count: selectedCount,
            });
      if (sessRes.success && sessRes.sessionId) {
        isSubmittingRef.current = false;
        setSessionId(sessRes.sessionId);
        latestProgressRef.current.sessionId = sessRes.sessionId;
        if (typeof window !== "undefined") {
          const isTerm = sessionScope === "term" || effectiveScope === "term";
          const nextUrl = isTerm
            ? `/curriculum/${subject.slug}/exam?sessionId=${sessRes.sessionId}`
            : `/curriculum/${subject.slug}/quiz/${lessonNumber ?? 1}?mode=study&count=${selectedCount}&sessionId=${sessRes.sessionId}`;
          window.history.replaceState(null, "", nextUrl);
        }
        const sessionRes = await getQuizSessionAction(sessRes.sessionId);
        if (sessionRes.success && sessionRes.session) {
          setQuestions(sessionRes.session.questions);
          setLessonTitle(sessionRes.session.lessonTitle);
          setMode(sessionRes.session.mode);
          setSessionScope(sessionRes.session.scope);
          setSelectedCount(sessionRes.session.questionCount);
          if (sessionRes.session.expiresAt) {
            const expMs = new Date(sessionRes.session.expiresAt).getTime();
            const srvMs = new Date(sessionRes.session.serverNow).getTime();
            const offset = srvMs - Date.now();
            setServerOffsetMs(offset);
            setExpiresAtMs(expMs);
            setRemainingSeconds(Math.max(0, Math.ceil((expMs - (Date.now() + offset)) / 1000)));
            autoSubmittedRef.current = false;
          } else {
            setExpiresAtMs(null);
            setRemainingSeconds(null);
          }
        }
      } else {
        toast.error(sessRes.error || "Failed to generate new quiz session.");
      }
    } catch (err) {
      console.error("Error reloading quiz session:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleRetakeSame = () => {
    loadQuiz();
  };

  const handleLanguageChange = (newLang: string) => {
    setLanguage(newLang);
    setTranslatedContent({});
  };

  const handleNext = () => {
    setTranslatedContent({});
    const nextIdx = Math.min(questions.length - 1, currentIndex + 1);
    latestProgressRef.current.activeQuestionIndex = nextIdx;
    setCurrentIndex(nextIdx);
  };

  const handlePrev = () => {
    setTranslatedContent({});
    const prevIdx = Math.max(0, currentIndex - 1);
    latestProgressRef.current.activeQuestionIndex = prevIdx;
    setCurrentIndex(prevIdx);
  };

  const currentQ = questions[currentIndex];

  // Batch translate the current question in a single prompt to prevent 429 bursts
  React.useEffect(() => {
    if (!currentQ || language === "English") {
      return;
    }

    let isMounted = true;
    const doTranslate = async () => {
      setIsTranslating(true);
      const res = await batchTranslateAction({
        question: currentQ.question,
        options: currentQ.options,
        explanation: mode === "exam" ? "" : currentQ.explanation,
        language,
      });

      if (isMounted) {
        if (res.success && res.data) {
          setTranslatedContent({
            question: res.data.question,
            options: res.data.options,
            explanation: res.data.explanation,
          });
        }
        setIsTranslating(false);
      }
    };

    doTranslate();

    return () => {
      isMounted = false;
    };
  }, [currentQ, language, mode]);

  const handleSelectOption = (optionKey: "A" | "B" | "C" | "D") => {
    if (mode === "study" && userAnswers[currentIndex]) {
      return;
    }
    const nextAnswers = { ...userAnswers, [currentIndex]: optionKey };
    const formattedAnswers: Record<string, "A" | "B" | "C" | "D"> = {};
    for (const [k, v] of Object.entries(nextAnswers)) {
      formattedAnswers[k] = v;
    }
    latestProgressRef.current.userAnswers = formattedAnswers;
    setUserAnswers(nextAnswers);
  };

  const calculateScore = React.useCallback(() => {
    if (serverScore !== null) return serverScore;
    let score = 0;
    questions.forEach((q, idx) => {
      if (userAnswers[idx] && userAnswers[idx] === q.answer) score++;
    });
    return score;
  }, [serverScore, questions, userAnswers]);

  const handleSubmitExam = React.useCallback(async () => {
    isSubmittingRef.current = true;
    latestProgressRef.current.isSubmitted = true;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setIsSubmitted(true);
    setSavingAttempt(true);
    try {
      if (sessionId) {
        const subRes = await submitQuizSessionAction(sessionId, userAnswers);
        if (subRes.success) {
          if (subRes.score !== undefined) setServerScore(subRes.score);
          if (subRes.questions) setQuestions(subRes.questions);
        }
      } else if (lessonNumber) {
        const score = calculateScore();
        setServerScore(score);
        await recordQuizAttemptAction({
          subjectSlug: subject.slug,
          subjectCode: subject.code,
          lessonNumber,
          lessonTitle,
          score,
          total: questions.length,
          mode,
        });
      }
      // Invalidate queries so that returning to LessonList or Dashboard updates immediately in real-time
      await queryClient.invalidateQueries({ queryKey: ["subject-progress", subject.slug] });
      await queryClient.invalidateQueries({ queryKey: ["subject-exam-history", subject.slug] });
      await queryClient.invalidateQueries({ queryKey: ["user-exam-history"] });
      await queryClient.invalidateQueries({ queryKey: ["user-quiz-attempts"] });
      await queryClient.invalidateQueries({ queryKey: ["lessons", subject.slug] });
      await queryClient.invalidateQueries({ queryKey: ["student", "dashboard-data"] });
      router.refresh();
    } finally {
      isSubmittingRef.current = false;
      setSavingAttempt(false);
    }
  }, [sessionId, userAnswers, calculateScore, subject.slug, subject.code, lessonNumber, lessonTitle, questions.length, mode, queryClient, router]);

  const handleSubmitExamRef = React.useRef(handleSubmitExam);
  React.useEffect(() => {
    handleSubmitExamRef.current = handleSubmitExam;
  }, [handleSubmitExam]);

  // Live skew-free countdown timer for timed Exam Mode sessions
  React.useEffect(() => {
    if (mode !== "exam" || isSubmitted || !expiresAtMs) return;

    const tick = () => {
      const secs = Math.max(0, Math.ceil((expiresAtMs - (Date.now() + serverOffsetMs)) / 1000));
      setRemainingSeconds(secs);
      if (secs <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        toast.info("Time's Up!", {
          description: "Your exam time has ended. Submitting your recorded answers...",
        });
        void handleSubmitExamRef.current();
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [mode, isSubmitted, expiresAtMs, serverOffsetMs]);

  // Improved AI Loading Card (Item #7) & Mobile Viewport Centering (US4)
  if (loading) {
    return (
      <div
        data-testid="quiz-loading-container"
        className="min-h-[calc(100dvh-8rem)] sm:min-h-[calc(100dvh-10rem)] w-full flex items-center justify-center py-4"
      >
        <Card
          data-testid="quiz-loading-card"
          className="w-full max-w-lg rounded-3xl border border-border bg-card shadow-lg text-center p-6 sm:p-10 space-y-6"
        >
          <div className="relative mx-auto size-16 flex items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Loader2 className="size-8 animate-spin text-primary" />
          </div>
          <div className="space-y-2">
            <h3 className="text-xl font-black text-foreground tracking-tight">
              {effectiveScope === "term" ? "Preparing your exam..." : "Generating your quiz..."}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed animate-pulse">
              {effectiveScope === "term"
                ? `Our AI is assembling your ${examLabel.toLowerCase()} across all lessons in ${subject.name} (${subject.grade} — ${subject.term}).`
                : `Our AI is crafting DepEd-aligned competencies and practice questions tailored to ${lessonTitle}.`}
            </p>
          </div>
          <div className="pt-2">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-muted text-[11px] font-semibold text-muted-foreground border border-border/60">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              <span>DepEd DO 015 s. 2026 MATATAG Standards</span>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center space-y-4">
        <h2 className="text-xl font-bold text-foreground">No questions generated</h2>
        <p className="text-sm text-muted-foreground">Unable to generate quiz questions for this lesson.</p>
        <Button onClick={() => loadQuiz()} className="gap-2">
          <RefreshCw className="size-4" />
          <span>Regenerate Quiz</span>
        </Button>
      </div>
    );
  }

  // Quiz Results Summary View
  if (isSubmitted) {
    const finalScore = calculateScore();

    // DepEd DO 015 s. 2026 Transmutation Formula
    const transmuted = calculateDepEdTransmutation(finalScore, questions.length);

    const isMastered = transmuted >= 75;

    const isTermExamView = sessionScope === "term" || mode === "exam";

    return (
      <div
        data-testid={
          isTermExamView
            ? "exam-completion-container"
            : "practice-completion-container"
        }
        className={
          isTermExamView
            ? "mx-auto w-full max-w-3xl py-2 sm:py-8 space-y-6"
            : "min-h-[calc(100dvh-8rem)] sm:min-h-[calc(100dvh-10rem)] w-full flex items-center justify-center py-4"
        }
      >
        <Card
          data-testid="quiz-completion-card"
          className={cn(
            "w-full text-center shadow-lg border-border/80 rounded-2xl sm:rounded-3xl overflow-hidden",
            !isTermExamView && "max-w-xl"
          )}
        >
          <div className="p-5 sm:p-8 space-y-4">
            <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Trophy className="size-8" />
            </div>
            <div>
              <h2 className="text-2xl font-black text-foreground">
                {mode === "exam" ? "Exam Completed!" : "Practice Completed!"}
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                {subject.name} • {lessonTitle}
              </p>
            </div>

            <div className="flex justify-center py-2">
              <div
                data-testid="score-fraction"
                className="inline-flex items-baseline justify-center gap-1.5 tabular-nums"
              >
                <span className="text-5xl font-black leading-none text-foreground">
                  {finalScore}
                </span>
                <span className="text-lg font-semibold leading-none text-muted-foreground">
                  /
                </span>
                <span className="text-lg font-semibold leading-none text-muted-foreground">
                  {questions.length}
                </span>
              </div>
            </div>

            <div className="pt-2">
              {questions.length >= 10 && isMastered ? (
                <Badge variant="secondary" className="text-sm px-3.5 py-1 font-bold bg-success text-success-foreground">
                  Mastered Competency ({transmuted}%)
                </Badge>
              ) : isMastered ? (
                <div className="flex flex-col items-center gap-1.5">
                  <Badge variant="secondary" className="text-sm px-3.5 py-1 font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                    Practice Proficient ({transmuted}%)
                  </Badge>
                  <p className="text-[11px] text-muted-foreground">
                    Answer 10+ questions to qualify for official DepEd Competency Mastery.
                  </p>
                </div>
              ) : (
                <Badge variant="destructive" className="text-sm px-3.5 py-1 font-bold">
                  Needs Review ({transmuted}% &lt; 75%)
                </Badge>
              )}
            </div>
          </div>

          <CardFooter className="flex flex-wrap items-center justify-center gap-2.5 p-6 bg-muted/20 border-t border-border/40">
            <Button
              onClick={async () => {
                await queryClient.invalidateQueries({ queryKey: ["subject-progress", subject.slug] });
                await queryClient.invalidateQueries({ queryKey: ["subject-exam-history", subject.slug] });
                await queryClient.invalidateQueries({ queryKey: ["user-exam-history"] });
                await queryClient.invalidateQueries({ queryKey: ["user-quiz-attempts"] });
                await queryClient.invalidateQueries({ queryKey: ["student", "dashboard-data"] });
                router.push(`/curriculum/${subject.slug}`);
              }}
              className="min-h-[44px] sm:min-h-9 gap-2 cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl text-xs font-bold"
            >
              <BookOpen className="size-4" />
              <span>Back to Lessons</span>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  aria-label="Completion actions"
                  className="min-h-[44px] sm:min-h-9 gap-1.5 rounded-xl text-xs font-bold cursor-pointer"
                >
                  <span>Actions</span>
                  <ChevronDown className="size-3.5 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleRetakeSame}>
                  <RotateCcw className="size-4 text-muted-foreground" />
                  <span>
                    {sessionScope === "term"
                      ? "Retake Exam"
                      : `Retake Quiz (${questions.length} Qs)`}
                  </span>
                </DropdownMenuItem>
                {sessionScope !== "term" && lessonNumber && (
                  <DropdownMenuItem
                    onClick={() =>
                      router.push(`/curriculum/${subject.slug}?reconfigure=${lessonNumber}`)
                    }
                  >
                    <SlidersHorizontal className="size-4 text-muted-foreground" />
                    <span>Change Options</span>
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </CardFooter>
        </Card>

        {(sessionScope === "term" || mode === "exam") && (
          <ExamReview
            sessionId={sessionId ?? `${subject.slug}-exam`}
            questions={questions}
            userAnswers={userAnswers}
            examLabel={examLabel}
          />
        )}
      </div>
    );
  }

  if (!currentQ) {
    return null;
  }

  const selectedAnswer = userAnswers[currentIndex];
  const isAnswered = Boolean(selectedAnswer);
  const rawQuestion =
    language !== "English" && translatedContent.question
      ? translatedContent.question
      : currentQ.question;
  const displayQuestion = formatMathAndUnicode(rawQuestion);

  const displayOptions = currentQ.options
    ? {
        A: formatMathAndUnicode(currentQ.options.A),
        B: formatMathAndUnicode(currentQ.options.B),
        C: formatMathAndUnicode(currentQ.options.C),
        D: formatMathAndUnicode(currentQ.options.D),
      }
    : undefined;

  const rawExplanation =
    language !== "English" && translatedContent.explanation
      ? translatedContent.explanation
      : currentQ.explanation;
  const displayExplanation = formatMathAndUnicode(rawExplanation);

  const allowFreeTierAllAccess = publicConfig?.allowFreeTierAllAccess ?? true;
  const isPremiumUser =
    isAdminRole(user?.role) ||
    user?.subscription?.status === "ACTIVE" ||
    getTrialStatus(
      user?.createdAt,
      trialDays,
      user?.subscription,
      allowFreeTierAllAccess
    ).isTrialActive;

  return (
    <div className="mx-auto max-w-3xl flex flex-col sm:h-[calc(100dvh-5.5rem)] sm:min-h-[560px] sm:max-h-[880px] pb-24 sm:pb-2">
      {/* Top Bar Navigation: Compact 2-Row Mobile Layout */}
      <div className="shrink-0 flex flex-col gap-2 mb-3">
        {/* Row 1: Back + Timer + Mode Badge */}
        <div className="flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" asChild className="w-fit -ml-2 shrink-0 text-muted-foreground hover:text-foreground">
            <Link href={`/curriculum/${subject.slug}`} className="flex items-center gap-1.5">
              <ArrowLeft className="size-4" />
              <span className="text-xs font-bold">Lessons</span>
            </Link>
          </Button>

          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {/* Live Exam Countdown Timer */}
            {mode === "exam" && remainingSeconds !== null && (
              <Badge
                variant="outline"
                className={cn(
                  "font-mono text-[11px] sm:text-xs font-bold px-2.5 sm:px-3 py-1 rounded-xl border gap-1.5 shadow-xs whitespace-nowrap",
                  remainingSeconds < 60
                    ? "border-destructive/60 bg-destructive/15 text-destructive animate-pulse"
                    : remainingSeconds < 300
                    ? "border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    : "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                )}
              >
                <Clock className="size-3.5" />
                <span>
                  {(() => {
                    const hrs = Math.floor(remainingSeconds / 3600);
                    const mins = Math.floor((remainingSeconds % 3600) / 60);
                    const secs = remainingSeconds % 60;
                    const pad = (n: number) => String(n).padStart(2, "0");
                    return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
                  })()}
                </span>
              </Badge>
            )}

            {/* Locked Static Mode Badge */}
            <Badge
              variant="secondary"
              className={cn(
                "text-[11px] sm:text-xs font-bold px-2.5 sm:px-3 py-1 rounded-xl border shadow-xs whitespace-nowrap",
                mode === "study"
                  ? "bg-primary/10 text-primary border-primary/20"
                  : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
              )}
            >
              {mode === "exam" ? "Exam Mode (Graded)" : "Study Mode (Guided)"}
            </Badge>
          </div>
        </div>

        {/* Row 2: Dialect Selector + AI Study Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TranslationControls
            currentLanguage={language}
            onLanguageChange={handleLanguageChange}
            isTranslating={isTranslating}
            isPremium={isPremiumUser}
          />

          {mode === "study" && (
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsAiTutorOpen(true)}
                className="min-h-11 sm:min-h-8 sm:h-8 gap-1.5 px-2.5 text-[11px] sm:text-xs text-indigo-600 dark:text-indigo-400 border-indigo-500/30 hover:bg-indigo-500/10 rounded-lg sm:rounded-xl font-bold cursor-pointer whitespace-nowrap"
              >
                <Bot className="size-3.5 text-indigo-500 shrink-0" />
                <span>Ask AI Tutor</span>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label="Study actions"
                    className="min-h-11 sm:min-h-8 sm:h-8 gap-1 px-2.5 text-[11px] sm:text-xs text-primary border-primary/30 hover:bg-primary/10 rounded-lg sm:rounded-xl font-bold cursor-pointer whitespace-nowrap"
                  >
                    <span>Actions</span>
                    <ChevronDown className="size-3.5 shrink-0" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={() =>
                      openPromptsModal({
                        topic: lessonTitle || subject.name,
                        subjectSlug: subject.slug,
                        subjectName: subject.name,
                        grade: subject.grade,
                        term: subject.term,
                        questionText: currentQ?.question,
                      })
                    }
                  >
                    <Lightbulb className="size-4 text-amber-500 shrink-0" />
                    <span>AI Study Prompts</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>
      </div>

      {/* Progress Bar & Question Counter */}
      <div className="shrink-0 space-y-1.5 mb-3">
        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
          <span>
            Question {currentIndex + 1} of {questions.length}
          </span>
          <span className="font-mono text-primary font-bold">
            {Math.round(((currentIndex + 1) / questions.length) * 100)}%
          </span>
        </div>
        <Progress value={((currentIndex + 1) / questions.length) * 100} className="h-2" />
      </div>

      {/* Question Card: Natural Page Scroll on Mobile, Viewport-Constrained Internal Scroll on sm+ Desktop */}
      <Card className="flex flex-col border-border/60 shadow-md rounded-2xl sm:rounded-3xl overflow-hidden sm:flex-1 sm:min-h-0">
        <CardHeader className="shrink-0 space-y-2 pb-2 pt-3.5 px-3.5 sm:pt-4 sm:px-6">
          <div className="flex items-center">
            <Badge
              variant="outline"
              className="w-fit max-w-full whitespace-nowrap truncate text-[11px] sm:text-xs font-mono font-bold"
            >
              {sessionScope === "term"
                ? `${subject.code} • ${examLabel}`
                : `${subject.code} • Lesson ${lessonNumber ?? 1}`}
            </Badge>
          </div>
          <CardTitle className="text-base sm:text-lg font-bold leading-snug text-foreground pt-0.5">
            <MarkdownRenderer content={displayQuestion} />
          </CardTitle>
        </CardHeader>

        {/* Question Content (Options & Feedback) */}
        <CardContent className="space-y-2.5 pt-1 pb-4 px-3.5 sm:px-6 sm:flex-1 sm:overflow-y-auto scrollbar-thin">
          {(["A", "B", "C", "D"] as const).map((key) => {
            const isSelected = selectedAnswer === key;
            const isCorrectAnswer = currentQ.answer === key;
            const showStudyFeedback = mode === "study" && isAnswered;

            let buttonStyle = "border-border bg-card hover:bg-muted/50 hover:border-primary/40 text-foreground";
            if (isSelected) {
              buttonStyle = "border-primary bg-primary/10 text-primary font-semibold ring-1 ring-primary";
            }
            if (showStudyFeedback) {
              if (isCorrectAnswer) {
                buttonStyle = "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold ring-1 ring-emerald-500";
              } else if (isSelected && !isCorrectAnswer) {
                buttonStyle = "border-destructive bg-destructive/15 text-destructive font-semibold ring-1 ring-destructive";
              }
            }

            return (
              <button
                key={key}
                type="button"
                onClick={() => handleSelectOption(key)}
                className={`flex w-full min-h-11 items-start sm:items-center justify-between rounded-2xl border p-3 sm:p-4 text-left text-xs sm:text-sm transition-all duration-150 cursor-pointer ${buttonStyle}`}
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <span className="mt-0.5 sm:mt-0 flex size-7 shrink-0 items-center justify-center rounded-xl bg-muted text-xs font-bold text-foreground">
                    {key}
                  </span>
                  <div className="leading-snug min-w-0">
                    <MarkdownRenderer content={displayOptions?.[key] || ""} inline />
                  </div>
                </div>

                {showStudyFeedback && (
                  <div className="shrink-0 ml-2 mt-0.5 sm:mt-0">
                    {isCorrectAnswer && <CheckCircle2 className="size-5 text-emerald-600" />}
                    {isSelected && !isCorrectAnswer && <XCircle className="size-5 text-destructive" />}
                  </div>
                )}
              </button>
            );
          })}

          {/* Study Mode Instant Feedback Box */}
          {mode === "study" && isAnswered && (
            <div ref={explanationRef} className="mt-3 space-y-2.5 pt-1">
              <Alert variant={selectedAnswer === currentQ.answer ? "default" : "destructive"} className="rounded-2xl">
                <div className="flex items-center gap-2">
                  {selectedAnswer === currentQ.answer ? (
                    <CheckCircle2 className="size-4 text-emerald-600" />
                  ) : (
                    <HelpCircle className="size-4 text-amber-600" />
                  )}
                  <AlertTitle className="text-xs font-bold">
                    {selectedAnswer === currentQ.answer ? "Correct!" : "Not quite right"}
                  </AlertTitle>
                </div>
                <AlertDescription className="mt-1 text-xs leading-relaxed">
                  <MarkdownRenderer content={displayExplanation} />
                </AlertDescription>
              </Alert>
            </div>
          )}
        </CardContent>

        {/* Pinned Sticky Bottom Navigation on Mobile / Card Footer on sm+ Desktop */}
        <CardFooter className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-between gap-3 border-t border-border/70 bg-background/95 backdrop-blur-md px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:static sm:z-auto sm:shrink-0 sm:border-border/40 sm:p-4 sm:pb-4 sm:bg-muted/20 sm:backdrop-blur-none">
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrev}
            disabled={currentIndex === 0}
            className="h-11 sm:h-8 px-3.5 gap-1.5 text-xs font-bold rounded-xl"
          >
            <ArrowLeft className="size-3.5" />
            <span>Previous</span>
          </Button>

          {currentIndex === questions.length - 1 ? (
            <Button
              size="sm"
              onClick={handleSubmitExam}
              disabled={savingAttempt || (mode === "study" && Object.keys(userAnswers).length === 0)}
              className="h-11 sm:h-8 px-4 gap-1.5 text-xs font-bold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm"
            >
              <span>{savingAttempt ? "Saving..." : "Finish & Submit"}</span>
              <Trophy className="size-3.5" />
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={handleNext}
              disabled={!isAnswered && mode === "study"}
              className="h-11 sm:h-8 px-4 gap-1.5 text-xs font-bold rounded-xl"
            >
              <span>Next</span>
              <ArrowRight className="size-3.5" />
            </Button>
          )}
        </CardFooter>
      </Card>

      {/* Pre-configured AI Study Prompts Modal */}
      {mode === "study" && <AiPromptsHelpModal />}

      {/* Socratic AI Tutor Drawer */}
      {mode === "study" && currentQ && (
        <AITutorDrawer
          isOpen={isAiTutorOpen}
          onOpenChange={setIsAiTutorOpen}
          subjectName={subject.name}
          subjectSlug={subject.slug}
          lessonNumber={lessonNumber ?? 1}
          lessonTitle={lessonTitle}
          currentQuestion={currentQ}
          language={language}
          persona={(user?.profile?.tutoringPersona as "socratic" | "detailed" | "exam-prep") || "socratic"}
          questionIndex={currentIndex}
          totalQuestions={questions.length}
          userSelectedAnswer={userAnswers[currentIndex]}
        />
      )}
    </div>
  );
}
