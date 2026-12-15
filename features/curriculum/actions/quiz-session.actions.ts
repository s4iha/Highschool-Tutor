"use server";

import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/features/auth/lib/session";
import { isAdminRole } from "@/features/auth/lib/rbac";
import { SUBJECT_BY_SLUG } from "../utils/curriculum-data";
import { canAccessLesson, getTrialStatus } from "../utils/tier-guardrails";
import { getQuizAction, recordQuizAttemptAction } from "./curriculum.actions";
import { sampleQuizQuestions } from "../utils/quiz-sampler";
import { Prisma } from "@prisma/client";
import type { QuizQuestion } from "../types/curriculum.types";
import { saveQuizProgressInputSchema } from "../schemas/curriculum.schema";
import { sanitizeAiActionError } from "../utils/ai-error";

export interface CreateQuizSessionInput {
  subjectSlug: string;
  lessonNumber: number;
  mode: "study" | "exam";
  count: number;
}

/**
 * Creates a server-locked quiz session.
 * Enforces server-side lesson paywalls, validates question counts,
 * and locks quiz parameters to prevent client URL manipulation.
 */
export async function createQuizSessionAction(input: CreateQuizSessionInput): Promise<{
  success: boolean;
  sessionId?: string;
  error?: string;
}> {
  try {
    const subject = SUBJECT_BY_SLUG.get(input.subjectSlug);
    if (!subject) {
      return { success: false, error: "Subject not found" };
    }

    const lessonNum = Number(input.lessonNumber);
    if (isNaN(lessonNum) || lessonNum < 1 || lessonNum > 20) {
      return { success: false, error: "Invalid lesson number" };
    }

    const sessionUser = await getCurrentUser();

    // 1. Fetch AdminConfig quiz/trial settings & enforce server-side access guardrails
    let allowedCounts = [5, 10, 15, 20, 24];
    let examModeQuestionCount = 30;
    let examModeTimeLimitMinutes = 60;
    let trialDurationDays = 30;

    try {
      const config = await prisma.adminConfig?.findFirst({
        select: {
          availableQuestionCounts: true,
          examModeQuestionCount: true,
          examModeTimeLimitMinutes: true,
          trialDurationDays: true,
        },
      });
      if (config?.availableQuestionCounts) {
        const parsed = config.availableQuestionCounts
          .split(",")
          .map((s) => parseInt(s.trim(), 10))
          .filter((n) => !isNaN(n) && n > 0);
        if (parsed.length > 0) {
          allowedCounts = Array.from(new Set([...parsed, 24]));
        }
      }
      if (typeof config?.examModeQuestionCount === "number" && config.examModeQuestionCount >= 10) {
        examModeQuestionCount = Math.min(100, Math.max(10, config.examModeQuestionCount));
      }
      if (typeof config?.examModeTimeLimitMinutes === "number" && config.examModeTimeLimitMinutes >= 0) {
        examModeTimeLimitMinutes = Math.min(240, Math.max(0, config.examModeTimeLimitMinutes));
      }
      if (typeof config?.trialDurationDays === "number" && config.trialDurationDays >= 1) {
        trialDurationDays = config.trialDurationDays;
      }
    } catch (cfgErr) {
      console.warn("Failed to fetch AdminConfig quiz settings, using defaults:", cfgErr);
    }

    let isSubscribed = false;
    if (sessionUser?.id) {
      const activeSub = await prisma.subscription.findFirst({
        where: {
          userId: sessionUser.id,
          status: "ACTIVE",
          expiresAt: { gte: new Date() },
        },
      });
      isSubscribed = !!activeSub;
    }

    const trialStatus = getTrialStatus(
      sessionUser?.createdAt,
      trialDurationDays,
      sessionUser?.subscription
    );
    const isTrialExpired = trialStatus.isExpired;
    const isTrialActive = trialStatus.isTrialActive;

    if (!canAccessLesson(lessonNum, isSubscribed, 3, isTrialActive, isTrialExpired)) {
      return {
        success: false,
        error: isTrialExpired
          ? "TRIAL_EXPIRED"
          : `Lesson ${lessonNum} is locked. Please upgrade to unlock all curriculum lessons.`,
      };
    }

    // 2. Validate Mode and Clamp Allowed Question Counts dynamically from AdminConfig
    const requestedMode = input.mode === "exam" ? "exam" : "study";
    if (
      requestedMode === "exam" &&
      !isSubscribed &&
      !isTrialActive &&
      !isAdminRole(sessionUser?.role)
    ) {
      return {
        success: false,
        error: "EXAM_MODE_LOCKED",
      };
    }
    const mode = requestedMode;

    let count: number;
    let timeLimitMinutes: number | null = null;
    let expiresAt: Date | null = null;

    if (mode === "exam") {
      // Exam Mode strictly ignores client-supplied count and enforces AdminConfig snapshot
      count = examModeQuestionCount;
      timeLimitMinutes = examModeTimeLimitMinutes;
      expiresAt =
        timeLimitMinutes > 0
          ? new Date(Date.now() + timeLimitMinutes * 60_000)
          : null;
    } else {
      const clientCount = Number(input.count);
      count = allowedCounts.includes(clientCount) ? clientCount : 10;
    }

    // 3. Fetch Quiz Questions Pool (auto-topping up if Exam Mode count exceeds cached pool)
    const quizResult = await getQuizAction(input.subjectSlug, lessonNum, false, count);
    if (!quizResult.success || !quizResult.questions || quizResult.questions.length === 0) {
      return { success: false, error: quizResult.error || "Failed to load quiz questions" };
    }

    // 4. Sample the specific questions for this session
    const sampled = sampleQuizQuestions(quizResult.questions, count);

    // 5. Create immutable QuizSession record
    const session = await prisma.quizSession.create({
      data: {
        userId: sessionUser?.id ?? null,
        subjectSlug: input.subjectSlug,
        lessonNumber: lessonNum,
        lessonTitle: quizResult.lessonTitle,
        mode,
        questionCount: sampled.length,
        timeLimitMinutes,
        expiresAt,
        questions: sampled as unknown as Prisma.InputJsonValue,
      },
    });

    return {
      success: true,
      sessionId: session.id,
    };
  } catch (err) {
    console.error("createQuizSessionAction error:", err);
    return {
      success: false,
      error: sanitizeAiActionError(err, "Failed to create quiz session. Please try again."),
    };
  }
}

const EXAM_DEADLINE_GRACE_MS = 30_000;

/**
 * Retrieves a quiz session by ID.
 * In exam mode, correct answers and explanations are stripped until completion
 * to prevent devtools inspection. Automatically finalizes expired timed exam sessions.
 */
export async function getQuizSessionAction(sessionId: string): Promise<{
  success: boolean;
  session?: {
    id: string;
    subjectSlug: string;
    lessonNumber: number;
    lessonTitle: string;
    mode: "study" | "exam";
    questionCount: number;
    timeLimitMinutes: number | null;
    expiresAt: string | null;
    serverNow: string;
    questions: QuizQuestion[];
    completedAt: Date | null;
    score: number | null;
    total: number | null;
    activeQuestionIndex?: number;
    userAnswers?: Record<string, "A" | "B" | "C" | "D">;
  };
  error?: string;
}> {
  try {
    const session = await prisma.quizSession.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      return { success: false, error: "Quiz session not found or expired" };
    }

    const sessionUser = await getCurrentUser();
    // If session was created by an authenticated user, require matching user
    if (session.userId && sessionUser?.id && session.userId !== sessionUser.id) {
      return { success: false, error: "Unauthorized access to quiz session" };
    }

    let questions = session.questions as unknown as QuizQuestion[];
    let completedAt = session.completedAt;
    let score = session.score;
    let total = session.total;
    const savedAnswers = (session.userAnswers as Record<string, "A" | "B" | "C" | "D">) ?? {};

    // Auto-finalize timed exam session if server deadline (+ grace window) has elapsed
    if (
      session.mode === "exam" &&
      !completedAt &&
      session.expiresAt &&
      Date.now() > session.expiresAt.getTime() + EXAM_DEADLINE_GRACE_MS
    ) {
      let verifiedScore = 0;
      questions.forEach((q, idx) => {
        const ans = savedAnswers[String(idx)];
        if (ans && ans === q.answer) {
          verifiedScore++;
        }
      });

      const now = new Date();
      await prisma.quizSession.update({
        where: { id: session.id },
        data: {
          score: verifiedScore,
          total: questions.length,
          completedAt: now,
        },
      });

      const subject = SUBJECT_BY_SLUG.get(session.subjectSlug);
      await recordQuizAttemptAction({
        subjectSlug: session.subjectSlug,
        subjectCode: subject?.code || session.subjectSlug,
        lessonNumber: session.lessonNumber,
        lessonTitle: session.lessonTitle,
        score: verifiedScore,
        total: questions.length,
        mode: "exam",
      });

      completedAt = now;
      score = verifiedScore;
      total = questions.length;
    }

    // If Exam mode and not yet submitted, hide correct answer & explanation
    if (session.mode === "exam" && !completedAt) {
      questions = questions.map((q) => ({
        ...q,
        answer: "" as unknown as QuizQuestion["answer"],
        explanation: "",
      }));
    }

    return {
      success: true,
      session: {
        id: session.id,
        subjectSlug: session.subjectSlug,
        lessonNumber: session.lessonNumber,
        lessonTitle: session.lessonTitle,
        mode: session.mode as "study" | "exam",
        questionCount: session.questionCount,
        timeLimitMinutes: session.timeLimitMinutes ?? null,
        expiresAt: session.expiresAt ? session.expiresAt.toISOString() : null,
        serverNow: new Date().toISOString(),
        questions,
        completedAt,
        score,
        total,
        activeQuestionIndex: session.activeQuestionIndex ?? 0,
        userAnswers: savedAnswers,
      },
    };
  } catch (err) {
    console.error("getQuizSessionAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load quiz session",
    };
  }
}

/**
 * Evaluates student answers against the server-stored session questions.
 * Idempotent on already-completed sessions and enforces timed exam deadlines.
 */
export async function submitQuizSessionAction(
  sessionId: string,
  userAnswers: Record<number, "A" | "B" | "C" | "D">
): Promise<{
  success: boolean;
  score?: number;
  total?: number;
  questions?: QuizQuestion[];
  error?: string;
}> {
  try {
    const session = await prisma.quizSession.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      return { success: false, error: "Quiz session not found" };
    }

    const sessionUser = await getCurrentUser();
    if (session.userId && sessionUser?.id && session.userId !== sessionUser.id) {
      return { success: false, error: "Unauthorized access to submit quiz session" };
    }

    const questions = session.questions as unknown as QuizQuestion[];
    const total = questions.length;

    // Idempotency: return persisted verified score if already completed
    if (session.completedAt !== null) {
      return {
        success: true,
        score: session.score ?? 0,
        total: session.total ?? total,
        questions,
      };
    }

    // If timed exam submission arrives past deadline + grace window, grade against server-saved answers
    const isPastDeadline =
      session.mode === "exam" &&
      session.expiresAt !== null &&
      Date.now() > session.expiresAt.getTime() + EXAM_DEADLINE_GRACE_MS;

    const savedAnswersMap =
      (session.userAnswers as Record<string, "A" | "B" | "C" | "D">) ?? {};
    const answersToGrade: Record<number, "A" | "B" | "C" | "D"> = isPastDeadline
      ? Object.fromEntries(
          Object.entries(savedAnswersMap).map(([k, v]) => [Number(k), v])
        )
      : userAnswers;

    // Server-Side Verification: Compare answers against original stored questions
    let verifiedScore = 0;
    questions.forEach((q, idx) => {
      if (answersToGrade[idx] && answersToGrade[idx] === q.answer) {
        verifiedScore++;
      }
    });

    // Mark session as completed with server-verified score
    await prisma.quizSession.update({
      where: { id: sessionId },
      data: {
        userAnswers: answersToGrade as unknown as Prisma.InputJsonValue,
        score: verifiedScore,
        total,
        completedAt: new Date(),
      },
    });

    // Record verified attempt in PostgreSQL
    const subject = SUBJECT_BY_SLUG.get(session.subjectSlug);
    await recordQuizAttemptAction({
      subjectSlug: session.subjectSlug,
      subjectCode: subject?.code || session.subjectSlug,
      lessonNumber: session.lessonNumber,
      lessonTitle: session.lessonTitle,
      score: verifiedScore,
      total,
      mode: session.mode as "study" | "exam",
    });

    return {
      success: true,
      score: verifiedScore,
      total,
      questions,
    };
  } catch (err) {
    console.error("submitQuizSessionAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to submit quiz session",
    };
  }
}


/**
 * Saves incremental quiz progress (current question index and answers)
 * to support accidental tab closure recovery.
 */
export async function saveQuizProgressAction(rawInput: unknown): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const parseResult = saveQuizProgressInputSchema.safeParse(rawInput);
    if (!parseResult.success) {
      return { success: false, error: "Invalid progress payload" };
    }
    const input = parseResult.data;

    const session = await prisma.quizSession.findUnique({
      where: { id: input.sessionId },
    });

    if (!session) {
      return { success: false, error: "Quiz session not found" };
    }

    const sessionUser = await getCurrentUser();
    if (session.userId && sessionUser?.id && session.userId !== sessionUser.id) {
      return { success: false, error: "Unauthorized access to save quiz progress" };
    }

    if (session.completedAt) {
      return { success: false, error: "Quiz session already completed" };
    }

    await prisma.quizSession.update({
      where: { id: input.sessionId },
      data: {
        activeQuestionIndex: input.activeQuestionIndex,
        userAnswers: input.userAnswers as unknown as Prisma.InputJsonValue,
      },
    });

    return { success: true };
  } catch (err) {
    console.error("saveQuizProgressAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to save quiz progress",
    };
  }
}

/**
 * Retrieves the latest uncompleted quiz session for the current student.
 * Optionally filtered by subjectSlug.
 */
export async function getActiveQuizSessionAction(subjectSlug?: string): Promise<{
  success: boolean;
  activeSession: {
    id: string;
    subjectSlug: string;
    lessonNumber: number;
    lessonTitle: string;
    mode: "study" | "exam";
    questionCount: number;
    answeredCount: number;
    activeQuestionIndex: number;
    createdAt: Date;
  } | null;
  error?: string;
}> {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser?.id) {
      return { success: true, activeSession: null };
    }

    const session = await prisma.quizSession.findFirst({
      where: {
        userId: sessionUser.id,
        completedAt: null,
        ...(subjectSlug ? { subjectSlug } : {}),
      },
      orderBy: { createdAt: "desc" },
    });

    if (!session) {
      return { success: true, activeSession: null };
    }

    const userAnswers = (session.userAnswers as Record<string, string>) || {};
    const answeredCount = Object.keys(userAnswers).length;

    return {
      success: true,
      activeSession: {
        id: session.id,
        subjectSlug: session.subjectSlug,
        lessonNumber: session.lessonNumber,
        lessonTitle: session.lessonTitle,
        mode: session.mode as "study" | "exam",
        questionCount: session.questionCount,
        answeredCount,
        activeQuestionIndex: session.activeQuestionIndex ?? 0,
        createdAt: session.createdAt,
      },
    };
  } catch (err) {
    console.error("getActiveQuizSessionAction error:", err);
    return {
      success: false,
      activeSession: null,
      error: err instanceof Error ? err.message : "Failed to fetch active quiz session",
    };
  }
}

/**
 * Discards an active uncompleted quiz session.
 */
export async function discardQuizSessionAction(sessionId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const session = await prisma.quizSession.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      return { success: true };
    }

    const sessionUser = await getCurrentUser();
    if (session.userId && sessionUser?.id && session.userId !== sessionUser.id) {
      return { success: false, error: "Unauthorized access to discard quiz session" };
    }

    await prisma.quizSession.delete({
      where: { id: sessionId },
    });

    return { success: true };
  } catch (err) {
    console.error("discardQuizSessionAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to discard quiz session",
    };
  }
}
