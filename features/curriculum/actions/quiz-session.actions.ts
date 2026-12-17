"use server";

import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/features/auth/lib/session";
import { isAdminRole } from "@/features/auth/lib/rbac";
import { SUBJECT_BY_SLUG } from "../utils/curriculum-data";
import { canAccessExamMode, canAccessLesson, getTrialStatus } from "../utils/tier-guardrails";
import {
  ensureSubjectEnrolledAction,
  getLessonsAction,
  getQuizAction,
  recordQuizAttemptAction,
} from "./curriculum.actions";
import { sampleQuizQuestions } from "../utils/quiz-sampler";
import {
  computeExamQuotas,
  distributeExamQuestions,
  runWithConcurrency,
  type LessonPoolInput,
} from "../utils/exam-distributor";
import { getSubjectLessonMelcBundles } from "../utils/melcs-registry";
import { normalizeExamDistributionStrategy } from "@/features/settings/lib/public-config.server";
import { Prisma } from "@prisma/client";
import type { QuizQuestion } from "../types/curriculum.types";
import {
  calculateDepEdTransmutation,
  getDepEdTransmutationRemarks,
} from "../utils/transmutation";
import type {
  ExamDistributionStrategy,
  ExamScope,
  SubjectExamHistory,
  TermExamAttemptSummary,
} from "../types/quiz-session.types";
import {
  createTermExamSessionInputSchema,
  saveQuizProgressInputSchema,
} from "../schemas/curriculum.schema";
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
    let trialDurationDays = 30;
    let maxFreeLessons = 3;
    let allowFreeTierAllAccess = true;

    try {
      const config = await prisma.adminConfig?.findFirst({
        select: {
          availableQuestionCounts: true,
          trialDurationDays: true,
          maxFreeLessons: true,
          allowFreeTierAllAccess: true,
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
      if (typeof config?.trialDurationDays === "number" && config.trialDurationDays >= 1) {
        trialDurationDays = config.trialDurationDays;
      }
      if (typeof config?.maxFreeLessons === "number" && config.maxFreeLessons >= 1) {
        maxFreeLessons = config.maxFreeLessons;
      }
      if (typeof config?.allowFreeTierAllAccess === "boolean") {
        allowFreeTierAllAccess = config.allowFreeTierAllAccess;
      }
    } catch (cfgErr) {
      console.warn("Failed to fetch AdminConfig quiz settings, using defaults:", cfgErr);
    }

    const isAdmin = isAdminRole(sessionUser?.role);
    let isSubscribed = isAdmin;
    if (!isSubscribed && sessionUser?.id) {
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
      sessionUser?.subscription,
      allowFreeTierAllAccess
    );
    const isTrialExpired = trialStatus.isExpired;
    const isTrialActive = trialStatus.isTrialActive;

    if (!canAccessLesson(lessonNum, isSubscribed, maxFreeLessons, isTrialActive, isTrialExpired)) {
      return {
        success: false,
        error: isTrialExpired
          ? "TRIAL_EXPIRED"
          : `Lesson ${lessonNum} is locked. Please upgrade to unlock all curriculum lessons.`,
      };
    }

    if (sessionUser?.id && !isAdmin) {
      const enrollCheck = await ensureSubjectEnrolledAction(input.subjectSlug);
      if (!enrollCheck.success) {
        return {
          success: false,
          error: enrollCheck.error || "SUBJECT_LIMIT_REACHED",
        };
      }
    }

    // 2. Enforce Study Mode only for per-lesson quizzes
    if (input.mode === "exam") {
      return {
        success: false,
        error: "Per-lesson Exam Mode has been replaced by the Quarter/Semester Exam.",
      };
    }

    const clientCount = Number(input.count);
    const count = allowedCounts.includes(clientCount) ? clientCount : 10;

    // 3. Fetch Quiz Questions Pool
    const quizResult = await getQuizAction(input.subjectSlug, lessonNum, false, count);
    if (!quizResult.success || !quizResult.questions || quizResult.questions.length === 0) {
      return { success: false, error: quizResult.error || "Failed to load quiz questions" };
    }

    // 4. Sample the specific questions for this session
    const sampled = sampleQuizQuestions(quizResult.questions, count);

    // 5. Create immutable Study QuizSession record
    const session = await prisma.quizSession.create({
      data: {
        userId: sessionUser?.id ?? null,
        subjectSlug: input.subjectSlug,
        scope: "lesson",
        lessonNumber: lessonNum,
        lessonTitle: quizResult.lessonTitle,
        mode: "study",
        questionCount: sampled.length,
        timeLimitMinutes: null,
        expiresAt: null,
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

/**
 * Creates a server-locked Quarter-Wide (JHS) or Semester-Wide (SHS) Exam Mode session.
 * Draws items across all lessons in the subject according to AdminConfig.examDistributionStrategy,
 * generating missing lesson quiz pools in parallel with bounded concurrency (3).
 */
export async function createTermExamSessionAction(rawInput: unknown): Promise<{
  success: boolean;
  sessionId?: string;
  requestedCount?: number;
  actualCount?: number;
  distributionStrategy?: ExamDistributionStrategy;
  error?: string;
}> {
  try {
    const parsedInput = createTermExamSessionInputSchema.safeParse(rawInput);
    if (!parsedInput.success) {
      return { success: false, error: "Invalid exam request" };
    }
    const { subjectSlug } = parsedInput.data;

    const subject = SUBJECT_BY_SLUG.get(subjectSlug);
    if (!subject) {
      return { success: false, error: "Subject not found" };
    }

    const sessionUser = await getCurrentUser();
    const isAdmin = isAdminRole(sessionUser?.role);

    let examModeQuestionCount = 30;
    let examModeTimeLimitMinutes = 60;
    let distributionStrategy: ExamDistributionStrategy = "even";
    let trialDurationDays = 30;
    let allowFreeTierAllAccess = true;

    try {
      const config = await prisma.adminConfig?.findFirst({
        select: {
          examModeQuestionCount: true,
          examModeTimeLimitMinutes: true,
          examDistributionStrategy: true,
          trialDurationDays: true,
          allowFreeTierAllAccess: true,
        },
      });
      if (typeof config?.examModeQuestionCount === "number" && config.examModeQuestionCount >= 10) {
        examModeQuestionCount = Math.min(100, Math.max(10, config.examModeQuestionCount));
      }
      if (typeof config?.examModeTimeLimitMinutes === "number" && config.examModeTimeLimitMinutes >= 0) {
        examModeTimeLimitMinutes = Math.min(240, Math.max(0, config.examModeTimeLimitMinutes));
      }
      distributionStrategy = normalizeExamDistributionStrategy(config?.examDistributionStrategy);
      if (typeof config?.trialDurationDays === "number" && config.trialDurationDays >= 1) {
        trialDurationDays = config.trialDurationDays;
      }
      if (typeof config?.allowFreeTierAllAccess === "boolean") {
        allowFreeTierAllAccess = config.allowFreeTierAllAccess;
      }
    } catch (cfgErr) {
      console.warn("Failed to fetch AdminConfig term exam settings, using defaults:", cfgErr);
    }

    let isSubscribed = isAdmin;
    if (!isSubscribed && sessionUser?.id) {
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
      sessionUser?.subscription,
      allowFreeTierAllAccess
    );

    if (!canAccessExamMode(isSubscribed, isAdmin, trialStatus.isTrialActive)) {
      return {
        success: false,
        error: "EXAM_MODE_LOCKED",
      };
    }

    if (sessionUser?.id && !isAdmin) {
      const enrollCheck = await ensureSubjectEnrolledAction(subjectSlug);
      if (!enrollCheck.success) {
        return {
          success: false,
          error: enrollCheck.error || "SUBJECT_LIMIT_REACHED",
        };
      }
    }

    const lessonsRes = await getLessonsAction(subjectSlug);
    if (!lessonsRes.success || lessonsRes.lessons.length === 0) {
      return {
        success: false,
        error: lessonsRes.error || "Unable to load lessons for this subject.",
      };
    }
    const lessons = lessonsRes.lessons;
    const melcBundles = getSubjectLessonMelcBundles(subjectSlug, lessons.length);
    const melcCountByLesson = new Map<number, number>(
      melcBundles.map((b) => [b.lessonNumber, b.melcs?.length ?? b.melcCodes?.length ?? 0])
    );

    const cachedRows = prisma.cachedQuiz?.findMany
      ? await prisma.cachedQuiz.findMany({
          where: { subjectSlug },
          select: { lessonNumber: true, lessonTitle: true, questions: true },
        })
      : [];

    const cachedMap = new Map<number, { lessonTitle: string; questions: QuizQuestion[] }>();
    for (const row of cachedRows) {
      const qs = Array.isArray(row.questions) ? (row.questions as unknown as QuizQuestion[]) : [];
      cachedMap.set(row.lessonNumber, {
        lessonTitle: row.lessonTitle,
        questions: qs,
      });
    }

    const quotaInputs = lessons.map((l) => ({
      lessonNumber: l.number,
      melcCount: melcCountByLesson.get(l.number) ?? l.melcCodes?.length ?? 0,
      availableCount: cachedMap.get(l.number)?.questions.length ?? 0,
    }));

    const estimatedQuotas =
      distributionStrategy === "random"
        ? new Map(
            lessons.map((l) => [
              l.number,
              Math.max(1, Math.ceil(examModeQuestionCount / lessons.length)),
            ])
          )
        : computeExamQuotas(quotaInputs, examModeQuestionCount, distributionStrategy);

    const lessonsNeedingFetch = lessons.filter((l) => {
      const cachedCount = cachedMap.get(l.number)?.questions.length ?? 0;
      const needed = Math.max(1, estimatedQuotas.get(l.number) ?? 1);
      return cachedCount < needed;
    });

    if (lessonsNeedingFetch.length > 0) {
      await runWithConcurrency(lessonsNeedingFetch, 3, async (lesson) => {
        try {
          const minRequired = Math.max(12, estimatedQuotas.get(lesson.number) ?? 10);
          const quizRes = await getQuizAction(subjectSlug, lesson.number, false, minRequired);
          if (quizRes.success && quizRes.questions.length > 0) {
            cachedMap.set(lesson.number, {
              lessonTitle: quizRes.lessonTitle || lesson.title,
              questions: quizRes.questions,
            });
          }
        } catch (err) {
          console.warn(
            `Term exam pool generation skipped/failed for ${subjectSlug} lesson ${lesson.number}:`,
            err
          );
        }
      });
    }

    const pools: LessonPoolInput[] = lessons.map((lesson) => {
      const cached = cachedMap.get(lesson.number);
      return {
        lessonNumber: lesson.number,
        lessonTitle: cached?.lessonTitle || lesson.title,
        melcCount: melcCountByLesson.get(lesson.number) ?? lesson.melcCodes?.length ?? 0,
        questions: cached?.questions ?? [],
      };
    });

    const distributed = distributeExamQuestions(
      pools,
      examModeQuestionCount,
      distributionStrategy
    );

    if (distributed.questions.length === 0) {
      return {
        success: false,
        error: "No quiz questions are available for this subject yet. Please try again shortly.",
      };
    }

    const timeLimitMinutes = examModeTimeLimitMinutes;
    const expiresAt =
      timeLimitMinutes > 0
        ? new Date(Date.now() + timeLimitMinutes * 60_000)
        : null;

    const scopeLabel =
      subject.level === "Senior High School" ? "Semester Exam" : "Quarterly Exam";

    const session = await prisma.quizSession.create({
      data: {
        userId: sessionUser?.id ?? null,
        subjectSlug,
        scope: "term",
        lessonNumber: null,
        lessonTitle: scopeLabel,
        mode: "exam",
        distributionStrategy,
        questionCount: distributed.actualCount,
        timeLimitMinutes,
        expiresAt,
        questions: distributed.questions as unknown as Prisma.InputJsonValue,
      },
    });

    return {
      success: true,
      sessionId: session.id,
      requestedCount: distributed.requestedCount,
      actualCount: distributed.actualCount,
      distributionStrategy,
    };
  } catch (err) {
    console.error("createTermExamSessionAction error:", err);
    return {
      success: false,
      error: sanitizeAiActionError(err, "Failed to prepare exam. Please try again."),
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
    scope: ExamScope;
    lessonNumber: number | null;
    lessonTitle: string;
    mode: "study" | "exam";
    distributionStrategy: ExamDistributionStrategy | null;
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

    const effectiveScope: ExamScope =
      (session as { scope?: string }).scope === "term" ? "term" : "lesson";

    // Legacy per-lesson Exam Mode records are hidden everywhere in the UI (FR-014)
    if (session.mode === "exam" && effectiveScope === "lesson") {
      return { success: false, error: "Quiz session not found or no longer available" };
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

      if (effectiveScope === "lesson" && session.lessonNumber !== null) {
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
      }

      completedAt = now;
      score = verifiedScore;
      total = questions.length;
    }

    // If Exam mode and not yet submitted, hide correct answer, explanation, and source lesson metadata
    if (session.mode === "exam" && !completedAt) {
      questions = questions.map((q) => ({
        question: q.question,
        options: q.options,
        answer: "",
        explanation: "",
      }));
    }

    const rawStrategy = (session as { distributionStrategy?: string | null }).distributionStrategy;
    const distributionStrategy = rawStrategy
      ? normalizeExamDistributionStrategy(rawStrategy)
      : null;

    return {
      success: true,
      session: {
        id: session.id,
        subjectSlug: session.subjectSlug,
        scope: effectiveScope,
        lessonNumber: session.lessonNumber ?? null,
        lessonTitle: session.lessonTitle,
        mode: session.mode as "study" | "exam",
        distributionStrategy,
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

    // Record verified attempt in PostgreSQL only for per-lesson Study sessions
    const effectiveScope: ExamScope =
      (session as { scope?: string }).scope === "term" ? "term" : "lesson";
    if (effectiveScope === "lesson" && session.lessonNumber !== null) {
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
    }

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
    scope: ExamScope;
    lessonNumber: number | null;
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
        NOT: { mode: "exam", scope: "lesson" },
        ...(subjectSlug ? { subjectSlug } : {}),
      },
      orderBy: { createdAt: "desc" },
    });

    if (!session) {
      return { success: true, activeSession: null };
    }

    const userAnswers = (session.userAnswers as Record<string, string>) || {};
    const answeredCount = Object.keys(userAnswers).length;
    const scope: ExamScope =
      (session as { scope?: string }).scope === "term" ? "term" : "lesson";

    return {
      success: true,
      activeSession: {
        id: session.id,
        subjectSlug: session.subjectSlug,
        scope,
        lessonNumber: session.lessonNumber ?? null,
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
    const trimmedSessionId = sessionId?.trim();
    if (!trimmedSessionId) {
      return { success: true };
    }

    const session = await prisma.quizSession.findUnique({
      where: { id: trimmedSessionId },
    });

    if (!session) {
      return { success: true };
    }

    const sessionUser = await getCurrentUser();
    if (session.userId && sessionUser?.id && session.userId !== sessionUser.id) {
      return { success: false, error: "Unauthorized access to discard quiz session" };
    }

    try {
      await prisma.quizSession.delete({
        where: { id: trimmedSessionId },
      });
    } catch (deleteErr) {
      const prismaCode = (deleteErr as { code?: string } | null)?.code;
      const errMessage = deleteErr instanceof Error ? deleteErr.message : String(deleteErr);
      if (
        prismaCode === "P2025" ||
        /no record was found for a delete|record to delete does not exist/i.test(errMessage)
      ) {
        return { success: true };
      }
      throw deleteErr;
    }

    return {
      success: true,
    };
  } catch (err) {
    console.error("discardQuizSessionAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to discard quiz session",
    };
  }
}

function mapQuizSessionToExamSummary(row: {
  id: string;
  subjectSlug: string;
  lessonTitle: string;
  distributionStrategy: string | null;
  timeLimitMinutes: number | null;
  questionCount: number;
  score: number | null;
  total: number | null;
  completedAt: Date | null;
}): TermExamAttemptSummary {
  const subject = SUBJECT_BY_SLUG.get(row.subjectSlug);
  const score = row.score ?? 0;
  const total = row.total ?? row.questionCount;
  const transmutedGrade = calculateDepEdTransmutation(score, total);
  const remarks = getDepEdTransmutationRemarks(transmutedGrade);
  const scopeLabel =
    subject?.level === "Senior High School" ? "Semester Exam" : "Quarterly Exam";

  return {
    sessionId: row.id,
    subjectSlug: row.subjectSlug,
    subjectCode: subject?.code || row.subjectSlug.toUpperCase(),
    subjectName: subject?.name || row.subjectSlug,
    scopeLabel,
    score,
    total,
    transmutedGrade,
    remarks,
    distributionStrategy: normalizeExamDistributionStrategy(row.distributionStrategy),
    timeLimitMinutes: row.timeLimitMinutes ?? null,
    completedAt: (row.completedAt ?? new Date()).toISOString(),
  };
}

/**
 * Fetches all completed quarter/semester exam attempts for a subject,
 * returning ordered attempts plus bestAttempt and latestAttempt summaries.
 */
export async function getSubjectExamHistoryAction(
  subjectSlug: string
): Promise<{
  success: boolean;
  history: SubjectExamHistory;
  error?: string;
}> {
  const emptyHistory: SubjectExamHistory = {
    attempts: [],
    bestAttempt: null,
    latestAttempt: null,
  };

  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser?.id) {
      return { success: true, history: emptyHistory };
    }

    const rows = await prisma.quizSession.findMany({
      where: {
        userId: sessionUser.id,
        subjectSlug,
        scope: "term",
        mode: "exam",
        completedAt: { not: null },
      },
      orderBy: { completedAt: "desc" },
    });

    const attempts = rows.map(mapQuizSessionToExamSummary);
    const latestAttempt = attempts[0] ?? null;

    let bestAttempt: TermExamAttemptSummary | null = null;
    for (const attempt of attempts) {
      if (!bestAttempt) {
        bestAttempt = attempt;
        continue;
      }
      if (attempt.transmutedGrade > bestAttempt.transmutedGrade) {
        bestAttempt = attempt;
      } else if (attempt.transmutedGrade === bestAttempt.transmutedGrade) {
        const attemptRatio = attempt.score / Math.max(1, attempt.total);
        const bestRatio = bestAttempt.score / Math.max(1, bestAttempt.total);
        if (attemptRatio > bestRatio) {
          bestAttempt = attempt;
        } else if (
          attemptRatio === bestRatio &&
          new Date(attempt.completedAt).getTime() >
            new Date(bestAttempt.completedAt).getTime()
        ) {
          bestAttempt = attempt;
        }
      }
    }

    return {
      success: true,
      history: {
        attempts,
        bestAttempt,
        latestAttempt,
      },
    };
  } catch (err) {
    console.error("getSubjectExamHistoryAction error:", err);
    return {
      success: false,
      history: emptyHistory,
      error: err instanceof Error ? err.message : "Failed to load exam history",
    };
  }
}

/**
 * Fetches recent completed quarter/semester exam attempts across all subjects
 * for the authenticated student's dashboard.
 */
export async function getUserExamHistoryAction(limit = 20): Promise<{
  success: boolean;
  attempts: TermExamAttemptSummary[];
  error?: string;
}> {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser?.id) {
      return { success: true, attempts: [] };
    }

    const rows = await prisma.quizSession.findMany({
      where: {
        userId: sessionUser.id,
        scope: "term",
        mode: "exam",
        completedAt: { not: null },
      },
      orderBy: { completedAt: "desc" },
      take: limit,
    });

    return {
      success: true,
      attempts: rows.map(mapQuizSessionToExamSummary),
    };
  } catch (err) {
    console.error("getUserExamHistoryAction error:", err);
    return {
      success: false,
      attempts: [],
      error: err instanceof Error ? err.message : "Failed to load exam history",
    };
  }
}
