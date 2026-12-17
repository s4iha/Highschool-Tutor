"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/features/auth/lib/session";
import { isAdminRole } from "@/features/auth/lib/rbac";
import { SUBJECT_BY_SLUG } from "../utils/curriculum-data";
import {
  generateLessonsForSubject,
  generateQuizForLesson,
  generateTutorReply,
  translateText,
  batchTranslateQuizQuestion,
} from "../api/gemini-service";
import {
  askTutorInputSchema,
  translateInputSchema,
  batchTranslateQuizInputSchema,
  recordAttemptInputSchema,
  targetedPracticeInputSchema,
} from "../schemas/curriculum.schema";
import { selectTargetedPracticeQuestions } from "../utils/quiz-sampler";
import { normalizeQuestionStem as normalizeStemKey } from "../utils/question-stem";
import {
  getSubjectLessonMelcBundles,
  getLessonMelcBundle,
} from "../utils/melcs-registry";
import { CURRENT_MELC_VERSION } from "../types/melcs.types";
import { runSingleFlight } from "../utils/single-flight";
import { acquireTutorSlot } from "../utils/tutor-rate-limiter";
import { getSubjectScopeDefinition } from "../utils/subject-scope-data";
import { resolveEffectiveTargetLessons } from "@/features/settings/lib/public-config.server";
import {
  calculateDepEdTransmutation,
  getDepEdTransmutationRemarks,
} from "../utils/transmutation";
import {
  checkAndConsumeAiCredit,
  getAiCreditBalance,
  sanitizeStudentInput,
  validateEducationalQuery,
} from "../utils/ai-credits";
import {
  canAccessSubject,
  canAccessLesson,
  getTrialStatus,
  FREE_TIER_MAX_TRIAL_SUBJECTS,
  FREE_TIER_MAX_LESSONS_PER_SUBJECT,
} from "../utils/tier-guardrails";
import { sanitizeAiActionError } from "../utils/ai-error";
import type {
  Lesson,
  QuizQuestion,
  LessonProgressStatus,
} from "../types/curriculum.types";

export async function getLessonsAction(subjectSlug: string): Promise<{
  success: boolean;
  lessons: Lesson[];
  error?: string;
}> {
  try {
    const subject = SUBJECT_BY_SLUG.get(subjectSlug);
    if (!subject) {
      return { success: false, lessons: [], error: `Subject not found for slug: ${subjectSlug}` };
    }

    const resolved = await resolveEffectiveTargetLessons(subjectSlug);
    const targetLessons = resolved.targetLessons;

    const melcBundles = getSubjectLessonMelcBundles(subjectSlug, targetLessons);
    const expectedLessonCount = melcBundles.length > 0 ? melcBundles.length : targetLessons;
    const bundleByNum = new Map(melcBundles.map((b) => [b.lessonNumber, b]));

    const attachBundleMetadata = (lessons: Lesson[]): Lesson[] =>
      lessons.map((l) => {
        const b = bundleByNum.get(l.number);
        if (!b) return l;
        return {
          ...l,
          melcCodes: l.melcCodes?.length ? l.melcCodes : b.melcCodes,
          melcCompetencies: l.melcCompetencies?.length ? l.melcCompetencies : b.melcCompetencies,
          contentStandards: l.contentStandards?.length ? l.contentStandards : b.contentStandards,
          weekRange: l.weekRange || b.weekRange,
          component: l.component || b.component,
        };
      });

    // 1. Check PostgreSQL cache (preserve admin-curated or aligned melcs-v1 outlines)
    const cached = await prisma.cachedLesson.findUnique({
      where: { subjectSlug },
    });

    const isAlignedOrCurated =
      cached &&
      Array.isArray(cached.lessons) &&
      cached.lessons.length > 0 &&
      (cached.isAdminCurated === true ||
        ((cached.melcVersion === CURRENT_MELC_VERSION ||
          cached.melcVersion === undefined) &&
          cached.lessons.length === expectedLessonCount));

    if (isAlignedOrCurated && cached) {
      return {
        success: true,
        lessons: attachBundleMetadata(cached.lessons as unknown as Lesson[]),
      };
    }

    // 2. Coalesce concurrent misses / stale outline generations via single-flight slot
    const { value: generated, coalesced } = await runSingleFlight(
      `outline:${subjectSlug}`,
      async () => {
        // Post-lock DB re-check handles commits completed right before slot acquisition
        const rechecked = await prisma.cachedLesson.findUnique({
          where: { subjectSlug },
        });
        const isRecheckedAligned =
          rechecked &&
          Array.isArray(rechecked.lessons) &&
          rechecked.lessons.length > 0 &&
          (rechecked.isAdminCurated === true ||
            ((rechecked.melcVersion === CURRENT_MELC_VERSION ||
              rechecked.melcVersion === undefined) &&
              rechecked.lessons.length === expectedLessonCount));

        if (isRecheckedAligned && rechecked) {
          return attachBundleMetadata(rechecked.lessons as unknown as Lesson[]);
        }

        // Generate via Gemini AI strictly grounded in DepEd MELCs, with deterministic MELCs fallback
        let outline: Lesson[];
        try {
          outline = attachBundleMetadata(
            await generateLessonsForSubject(subject, melcBundles)
          );
        } catch (genErr) {
          console.warn(
            "generateLessonsForSubject failed, falling back to deterministic DepEd MELCs syllabus:",
            genErr
          );
          if (melcBundles.length > 0) {
            outline = melcBundles.map((b) => ({
              number: b.lessonNumber,
              title: b.suggestedTitle,
              summary:
                b.melcCompetencies.slice(0, 2).join(" • ") ||
                `Core DepEd MELCs for ${subject.name} (${subject.grade} ${subject.term}).`,
              keyConcepts:
                b.melcCodes.length > 0
                  ? [...b.melcCodes.slice(0, 3), ...(b.component ? [b.component] : [])]
                  : [b.component || subject.name, subject.grade, subject.term],
              melcCodes: b.melcCodes,
              melcCompetencies: b.melcCompetencies,
              contentStandards: b.contentStandards,
              weekRange: b.weekRange,
              component: b.component,
            }));
          } else {
            const staticScope = getSubjectScopeDefinition(subjectSlug);
            if (staticScope && Array.isArray(staticScope.lessons) && staticScope.lessons.length > 0) {
              outline = staticScope.lessons.map((l) => ({
                number: l.lessonNumber,
                title: l.title,
                summary: l.summary,
                keyConcepts: l.keyConcepts,
              }));
            } else {
              throw genErr;
            }
          }
        }

        await prisma.cachedLesson.upsert({
          where: { subjectSlug },
          update: {
            subjectLabel: subject.name,
            lessons: outline as unknown as object,
            targetLessons: outline.length,
            melcVersion: CURRENT_MELC_VERSION,
            isAdminCurated: false,
          },
          create: {
            subjectSlug,
            subjectLabel: subject.name,
            lessons: outline as unknown as object,
            targetLessons: outline.length,
            melcVersion: CURRENT_MELC_VERSION,
            isAdminCurated: false,
          },
        });

        return outline;
      }
    );

    if (coalesced) {
      console.info(`[Lessons] Coalesced outline waiter resolved for ${subjectSlug}`);
    }

    return { success: true, lessons: generated };
  } catch (error) {
    console.error("getLessonsAction error:", error);
    return {
      success: false,
      lessons: [],
      error: sanitizeAiActionError(error, "Failed to load lessons. Please try again."),
    };
  }
}

export async function ensureSubjectEnrolledAction(subjectSlug: string): Promise<{
  success: boolean;
  enrolled: boolean;
  error?: string;
}> {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser) {
      return { success: true, enrolled: false };
    }

    const existing = await prisma.trialSubject.findUnique({
      where: {
        userId_subjectSlug: {
          userId: sessionUser.id,
          subjectSlug,
        },
      },
    });

    if (existing) {
      return { success: true, enrolled: true };
    }

    const activeSub = await prisma.subscription.findFirst({
      where: {
        userId: sessionUser.id,
        status: "ACTIVE",
      },
    });
    const isSubscribed = !!activeSub;

    const enrolled = await prisma.trialSubject.findMany({
      where: { userId: sessionUser.id },
      select: { subjectSlug: true },
    });
    const enrolledSlugs = enrolled.map((e) => e.subjectSlug);

    const user = prisma.user
      ? await prisma.user.findUnique({
          where: { id: sessionUser.id },
          select: { createdAt: true },
        })
      : null;

    let adminConfig: {
      allowFreeTierAllAccess?: boolean;
      maxTrialSubjects?: number;
      trialDurationDays?: number;
    } | null = null;
    try {
      adminConfig = await prisma.adminConfig.findFirst({
        select: {
          allowFreeTierAllAccess: true,
          maxTrialSubjects: true,
          trialDurationDays: true,
        },
      });
    } catch (cfgErr) {
      console.warn("prisma.adminConfig.findFirst failed in ensureSubjectEnrolledAction, using defaults:", cfgErr);
    }
    const allowFreeTierAllAccess = adminConfig?.allowFreeTierAllAccess ?? true;
    const maxTrialSubjects = adminConfig?.maxTrialSubjects ?? FREE_TIER_MAX_TRIAL_SUBJECTS;
    const trialDays = adminConfig?.trialDurationDays ?? 30;
    const trialStatus = getTrialStatus(
      user?.createdAt,
      trialDays,
      sessionUser.subscription,
      allowFreeTierAllAccess
    );
    const isAdmin = isAdminRole(sessionUser.role);

    if (!canAccessSubject(enrolledSlugs, subjectSlug, isSubscribed || isAdmin, maxTrialSubjects, trialStatus.isTrialActive, trialStatus.isExpired)) {
      return {
        success: false,
        enrolled: false,
        error: allowFreeTierAllAccess
          ? `Free tier limit reached: Your ${trialDays}-day free trial has ended or you have reached the maximum allowed trial subjects (${maxTrialSubjects}). Upgrade to HighSchool Tutor Pass to unlock all subjects.`
          : `Free tier limit reached: Limited Free Plan accounts can enroll in up to maximum free subjects (${maxTrialSubjects}). Upgrade to HighSchool Tutor Pass to unlock all subjects.`,
      };
    }

    const subject = SUBJECT_BY_SLUG.get(subjectSlug);
    await prisma.trialSubject.create({
      data: {
        userId: sessionUser.id,
        subjectSlug,
        subjectLabel: subject?.name || subjectSlug,
      },
    });

    return { success: true, enrolled: true };
  } catch (error) {
    console.error("ensureSubjectEnrolledAction error:", error);
    return {
      success: false,
      enrolled: false,
      error: error instanceof Error ? error.message : "Failed to enroll subject",
    };
  }
}

export async function getQuizAction(
  subjectSlug: string,
  lessonNumber: number,
  refresh: boolean = false,
  minRequiredCount: number = 24
): Promise<{
  success: boolean;
  questions: QuizQuestion[];
  lessonTitle: string;
  error?: string;
}> {
  try {
    const subject = SUBJECT_BY_SLUG.get(subjectSlug);
    if (!subject) {
      return { success: false, questions: [], lessonTitle: "", error: "Subject not found" };
    }

    // 0. Auto-enroll student or verify trial subject access limit
    const sessionUser = await getCurrentUser();
    if (sessionUser?.id) {
      const enrollCheck = await ensureSubjectEnrolledAction(subjectSlug);
      if (!enrollCheck.success) {
        return {
          success: false,
          questions: [],
          lessonTitle: "",
          error: enrollCheck.error || "Trial subject limit reached",
        };
      }
    }

    // 1. Resolve lesson title, summary & official DepEd MELCs bundle
    const lessonsResult = await getLessonsAction(subjectSlug);
    const matchedLesson = lessonsResult.lessons.find((l) => l.number === lessonNumber);
    const lessonTitle = matchedLesson?.title || `Lesson ${lessonNumber}`;
    const melcBundle = getLessonMelcBundle(
      subjectSlug,
      lessonNumber,
      lessonsResult.lessons.length || 8
    );

    const targetPoolSize = Math.max(30, minRequiredCount);

    // 2. Check cached quiz in DB if not refreshing
    const cached = !refresh
      ? await prisma.cachedQuiz.findUnique({
          where: {
            subjectSlug_lessonNumber: {
              subjectSlug,
              lessonNumber,
            },
          },
        })
      : null;

    const cachedQuestions =
      cached && Array.isArray(cached.questions)
        ? (cached.questions as unknown as QuizQuestion[])
        : [];

    const isCacheAlignedOrCurated =
      cached &&
      cachedQuestions.length > 0 &&
      (cached.isAdminCurated === true ||
        cached.melcVersion === CURRENT_MELC_VERSION ||
        cached.melcVersion === undefined);

    // Return immediately when aligned/curated cache already satisfies minRequiredCount
    if (isCacheAlignedOrCurated && cached && cachedQuestions.length >= minRequiredCount) {
      return {
        success: true,
        questions: cachedQuestions,
        lessonTitle: cached.lessonTitle,
      };
    }

    // 3. Coalesce concurrent quiz generation or shortfall top-up per subject+lesson
    const slotKey = `quiz:${subjectSlug}:${lessonNumber}${refresh ? ":refresh" : ""}`;
    const { value: slotResult, coalesced } = await runSingleFlight(slotKey, async () => {
      const slotCached = !refresh
        ? await prisma.cachedQuiz.findUnique({
            where: {
              subjectSlug_lessonNumber: {
                subjectSlug,
                lessonNumber,
              },
            },
          })
        : null;

      const slotQuestions =
        slotCached && Array.isArray(slotCached.questions)
          ? (slotCached.questions as unknown as QuizQuestion[])
          : [];

      const isSlotAligned =
        slotCached &&
        slotQuestions.length > 0 &&
        (slotCached.isAdminCurated === true ||
          slotCached.melcVersion === CURRENT_MELC_VERSION ||
          slotCached.melcVersion === undefined);

      if (isSlotAligned && slotCached && slotQuestions.length >= minRequiredCount) {
        return {
          questions: slotQuestions,
          lessonTitle: slotCached.lessonTitle,
        };
      }

      // Auto top-up when cache is aligned or admin-curated but smaller than minRequiredCount
      if (isSlotAligned && slotCached && slotQuestions.length < minRequiredCount) {
        try {
          const shortfall = targetPoolSize - slotQuestions.length;
          const existingStems = slotQuestions.map((q) => q.question);
          const topUp = await generateQuizForLesson(
            subject,
            lessonNumber,
            slotCached.lessonTitle || lessonTitle,
            {
              melcBundle,
              targetCount: Math.max(1, shortfall),
              existingQuestionStems: existingStems,
              lessonSummary: matchedLesson?.summary,
            }
          );

          const seen = new Set(existingStems.map((s) => normalizeStemKey(s)));
          const merged = [...slotQuestions];
          for (const q of topUp) {
            const norm = normalizeStemKey(q.question);
            if (norm && !seen.has(norm)) {
              seen.add(norm);
              merged.push(q);
            }
          }

          await prisma.cachedQuiz.upsert({
            where: {
              subjectSlug_lessonNumber: {
                subjectSlug,
                lessonNumber,
              },
            },
            update: {
              lessonTitle: slotCached.lessonTitle || lessonTitle,
              questions: merged as unknown as object,
              melcVersion: slotCached.isAdminCurated ? slotCached.melcVersion : CURRENT_MELC_VERSION,
            },
            create: {
              subjectSlug,
              lessonNumber,
              lessonTitle: slotCached.lessonTitle || lessonTitle,
              questions: merged as unknown as object,
              melcVersion: CURRENT_MELC_VERSION,
              isAdminCurated: false,
            },
          });

          return {
            questions: merged,
            lessonTitle: slotCached.lessonTitle || lessonTitle,
          };
        } catch (topUpErr) {
          console.warn("getQuizAction top-up failed; returning existing cached questions:", topUpErr);
          return {
            questions: slotQuestions,
            lessonTitle: slotCached.lessonTitle || lessonTitle,
          };
        }
      }

      // Fresh MELCs-aligned generation (uncached, refresh requested, or uncurated legacy cache)
      const questions = await generateQuizForLesson(subject, lessonNumber, lessonTitle, {
        melcBundle,
        targetCount: targetPoolSize,
        lessonSummary: matchedLesson?.summary,
      });

      if (questions.length === 0) {
        throw new Error("Unable to generate quiz questions right now. Please try again.");
      }

      if (questions.length < minRequiredCount && questions.length < 5) {
        throw new Error("Unable to generate enough quiz questions right now. Please try again.");
      }

      await prisma.cachedQuiz.upsert({
        where: {
          subjectSlug_lessonNumber: {
            subjectSlug,
            lessonNumber,
          },
        },
        update: {
          lessonTitle,
          questions: questions as unknown as object,
          melcVersion: CURRENT_MELC_VERSION,
          isAdminCurated: false,
        },
        create: {
          subjectSlug,
          lessonNumber,
          lessonTitle,
          questions: questions as unknown as object,
          melcVersion: CURRENT_MELC_VERSION,
          isAdminCurated: false,
        },
      });

      return { questions, lessonTitle };
    });

    if (coalesced) {
      console.info(`[Quiz] Coalesced waiter resolved for ${subjectSlug} L${lessonNumber}`);
    }

    return {
      success: true,
      questions: slotResult.questions,
      lessonTitle: slotResult.lessonTitle,
    };
  } catch (error) {
    console.error("getQuizAction error:", error);
    return {
      success: false,
      questions: [],
      lessonTitle: "",
      error: sanitizeAiActionError(
        error,
        "Our AI encountered a temporary formatting issue while building your quiz. Please try again."
      ),
    };
  }
}

export async function askTutorAction(rawInput: unknown): Promise<{
  success: boolean;
  reply?: string;
  error?: string;
  rateLimited?: boolean;
  retryAfterSeconds?: number;
  creditsRemaining?: number;
  isUnlimited?: boolean;
}> {
  try {
    const input = askTutorInputSchema.parse(rawInput);
    const sessionUser = await getCurrentUser();

    // Enforce Trial Hard Gate ONLY when Free Tier All-Access Mode is enabled
    if (sessionUser?.id && !isAdminRole(sessionUser.role)) {
      const activeSub = await prisma.subscription.findFirst({
        where: {
          userId: sessionUser.id,
          status: "ACTIVE",
          expiresAt: { gte: new Date() },
        },
      });
      let allowFreeTierAllAccess = true;
      let liveTrialDays = 30;
      try {
        const adminConfig = await prisma.adminConfig?.findFirst({
          select: { allowFreeTierAllAccess: true, trialDurationDays: true },
        });
        if (typeof adminConfig?.allowFreeTierAllAccess === "boolean") {
          allowFreeTierAllAccess = adminConfig.allowFreeTierAllAccess;
        }
        if (typeof adminConfig?.trialDurationDays === "number" && adminConfig.trialDurationDays >= 1) {
          liveTrialDays = adminConfig.trialDurationDays;
        }
      } catch {
        // Fallback safely when AdminConfig mock/table unavailable
      }
      const trialStatus = getTrialStatus(
        sessionUser.createdAt,
        liveTrialDays,
        sessionUser.subscription,
        allowFreeTierAllAccess
      );
      if (!activeSub && trialStatus.isExpired) {
        return {
          success: false,
          error: "TRIAL_EXPIRED",
        };
      }
    }

    // Educational content and jailbreak moderation check
    const validation = validateEducationalQuery(input.message);
    if (!validation.allowed) {
      return {
        success: false,
        error: validation.reason || "Please keep your questions focused on academic subjects and DepEd K-12 lessons.",
      };
    }

    // Per-student concurrency & sliding-window burst limit BEFORE deducting AI credits
    const slotDecision = acquireTutorSlot({
      key: sessionUser?.id ?? `anon:${input.subjectSlug}`,
      isAdmin: isAdminRole(sessionUser?.role),
    });
    if (!slotDecision.allowed) {
      console.warn(
        `[AITutor] Rate-limited turn (reason=${slotDecision.reason}, retryAfter=${slotDecision.retryAfterSeconds}s)`
      );
      return {
        success: false,
        rateLimited: true,
        retryAfterSeconds: slotDecision.retryAfterSeconds,
        error:
          slotDecision.reason === "CONCURRENT_IN_FLIGHT"
            ? "Please wait for your previous tutor question to finish before sending another."
            : `You are sending messages too quickly. Please wait ${slotDecision.retryAfterSeconds ?? 5}s before asking again.`,
      };
    }

    try {
      // Check daily AI credits
      const creditCheck = await checkAndConsumeAiCredit(sessionUser?.id, "ai_tutor");
      if (!creditCheck.allowed) {
        return {
          success: false,
          error: creditCheck.error,
          creditsRemaining: 0,
          isUnlimited: false,
        };
      }

      const subject = SUBJECT_BY_SLUG.get(input.subjectSlug);
      const subjectName = subject?.name || input.subjectSlug;
      const sanitizedMessage = sanitizeStudentInput(input.message, 500);

      // Resolve official DepEd MELCs context for the active lesson
      const subjectBundles = getSubjectLessonMelcBundles(input.subjectSlug);
      const activeMelcBundle =
        (input.lessonNumber ? getLessonMelcBundle(input.subjectSlug, input.lessonNumber) : null) ??
        subjectBundles.find(
          (b) => b.suggestedTitle.toLowerCase() === input.lessonTitle.toLowerCase()
        ) ??
        subjectBundles[0] ??
        null;

      const reply = await generateTutorReply({
        subjectName,
        lessonTitle: input.lessonTitle,
        question: input.question,
        options: input.options,
        answer: input.answer,
        explanation: input.explanation,
        language: input.language,
        history: input.history,
        message: sanitizedMessage,
        persona: input.persona,
        questionIndex: input.questionIndex,
        totalQuestions: input.totalQuestions,
        userSelectedAnswer: input.userSelectedAnswer,
        melcCodes: activeMelcBundle?.melcCodes,
        melcCompetencies: activeMelcBundle?.melcCompetencies,
        tier: "interactive",
      });

      return {
        success: true,
        reply,
        creditsRemaining: creditCheck.remaining,
        isUnlimited: creditCheck.isUnlimited,
      };
    } finally {
      slotDecision.release();
    }
  } catch (error) {
    console.error("askTutorAction error:", error);
    let errorMessage = "Tutor reply failed";
    if (error instanceof Error) {
      errorMessage = error.name === "ZodError" ? "Invalid input: Please check your message and try again." : error.message;
    }
    return {
      success: false,
      error: errorMessage,
    };
  }
}

export async function getAiCreditsStatusAction(): Promise<{
  success: boolean;
  remaining: number;
  totalMax: number;
  isUnlimited: boolean;
}> {
  try {
    const sessionUser = await getCurrentUser();
    const balance = await getAiCreditBalance(sessionUser?.id);
    return { success: true, ...balance };
  } catch {
    return { success: false, remaining: 20, totalMax: 20, isUnlimited: false };
  }
}

export async function batchTranslateAction(rawInput: unknown): Promise<{
  success: boolean;
  data?: {
    question: string;
    options: { A: string; B: string; C: string; D: string };
    explanation: string;
  };
  error?: string;
}> {
  try {
    const input = batchTranslateQuizInputSchema.parse(rawInput);
    if (!input.language || input.language.toLowerCase() === "english") {
      return {
        success: true,
        data: {
          question: input.question,
          options: input.options,
          explanation: input.explanation,
        },
      };
    }

    const sessionUser = await getCurrentUser();
    const isFreeDialect =
      input.language.toLowerCase() === "english" ||
      input.language.toLowerCase() === "taglish";

    if (!isFreeDialect) {
      const activeSub = sessionUser?.id
        ? await prisma.subscription.findFirst({
            where: {
              userId: sessionUser.id,
              status: "ACTIVE",
              expiresAt: { gte: new Date() },
            },
          })
        : null;

      let adminConfig: { trialDurationDays?: number; allowFreeTierAllAccess?: boolean } | null = null;
      try {
        if (prisma.adminConfig?.findFirst) {
          adminConfig = await prisma.adminConfig.findFirst({
            select: { trialDurationDays: true, allowFreeTierAllAccess: true },
          });
        }
      } catch {
        // Fallback cleanly to defaults
      }
      const liveTrialDays = adminConfig?.trialDurationDays ?? 30;
      const allowFreeTierAllAccess = adminConfig?.allowFreeTierAllAccess ?? true;
      const trialStatus = getTrialStatus(
        sessionUser?.createdAt,
        liveTrialDays,
        sessionUser?.subscription,
        allowFreeTierAllAccess
      );
      const hasAdminAccess = isAdminRole(sessionUser?.role);

      if (!activeSub && !trialStatus.isTrialActive && !hasAdminAccess) {
        return {
          success: false,
          error: allowFreeTierAllAccess
            ? "DIALECT_PREMIUM_REQUIRED: Regional mother-tongue dialects (Cebuano, Ilocano, Hiligaynon, etc.) require an active HighSchool Tutor pass or active free trial."
            : "DIALECT_PREMIUM_REQUIRED: Regional mother-tongue dialects require an active HighSchool Tutor pass on the Limited Free Plan (English and Taglish are always free).",
        };
      }
    }

    const creditCheck = await checkAndConsumeAiCredit(sessionUser?.id, "translation");
    if (!creditCheck.allowed) {
      return { success: false, error: creditCheck.error };
    }

    const hasExplanation = input.explanation.trim().length > 0;
    const translated = await batchTranslateQuizQuestion(
      {
        question: input.question,
        options: input.options,
        explanation: hasExplanation ? input.explanation : "",
      },
      input.language
    );

    return {
      success: true,
      data: {
        ...translated,
        explanation: hasExplanation ? translated.explanation : "",
      },
    };
  } catch (error) {
    console.error("batchTranslateAction error:", error);
    return {
      success: false,
      error: sanitizeAiActionError(error, "Translation failed. Please try again."),
    };
  }
}

export async function translateAction(rawInput: unknown): Promise<{
  success: boolean;
  text?: string;
  error?: string;
}> {
  try {
    const input = translateInputSchema.parse(rawInput);
    const translated = await translateText(input.text, input.language);
    return { success: true, text: translated };
  } catch (error) {
    console.error("translateAction error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Translation failed",
    };
  }
}

export async function recordQuizAttemptAction(rawInput: unknown): Promise<{
  success: boolean;
  attemptId?: string;
  error?: string;
}> {
  try {
    const input = recordAttemptInputSchema.parse(rawInput);
    const sessionUser = await getCurrentUser();

    const attempt = await prisma.quizAttempt.create({
      data: {
        userId: sessionUser?.id ?? null,
        subjectSlug: input.subjectSlug,
        subjectCode: input.subjectCode,
        lessonNumber: input.lessonNumber,
        lessonTitle: input.lessonTitle,
        score: input.score,
        total: input.total,
        mode: input.mode,
      },
    });

    // Auto-enroll trial subject on completed attempt if authenticated
    if (sessionUser?.id) {
      await ensureSubjectEnrolledAction(input.subjectSlug);
    }

    return { success: true, attemptId: attempt.id };
  } catch (error) {
    console.error("recordQuizAttemptAction error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to record attempt",
    };
  }
}

export interface LessonProgressScore {
  bestScore: number;
  rawScore: number;
  totalQuestions: number;
  transmutedGrade: number;
  status: LessonProgressStatus;
  attemptsCount: number;
}

export async function getSubjectProgressAction(subjectSlug: string): Promise<{
  lessonScores: Record<number, LessonProgressScore>;
  totalAttempted: number;
  totalMastered: number;
  totalLessons: number;
}> {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser?.id) {
      return {
        lessonScores: {},
        totalAttempted: 0,
        totalMastered: 0,
        totalLessons: 0,
      };
    }

    const attempts = await prisma.quizAttempt.findMany({
      where: {
        subjectSlug,
        userId: sessionUser.id,
        mode: { not: "exam" },
      },
      orderBy: { createdAt: "desc" },
    });

    const lessonScores: Record<number, LessonProgressScore> = {};

    for (const a of attempts) {
      const percentage = a.total > 0 ? (a.score / a.total) * 100 : 0;
      // DepEd DO 015 s. 2026 Transmutation:
      const transmuted = calculateDepEdTransmutation(a.score, a.total);

      // In DepEd DO 015, passing grade is >= 75% transmuted.
      // Full Competency Mastery requires at least 10 questions.
      const isPassing = transmuted >= 75;
      const isMastered = isPassing && a.total >= 10;
      const status: LessonProgressStatus = isMastered
        ? "Mastered"
        : isPassing
        ? "Practice Proficient"
        : "Needs Review";

      if (!lessonScores[a.lessonNumber]) {
        lessonScores[a.lessonNumber] = {
          bestScore: percentage,
          rawScore: a.score,
          totalQuestions: a.total,
          transmutedGrade: transmuted,
          status,
          attemptsCount: 1,
        };
      } else {
        lessonScores[a.lessonNumber].attemptsCount += 1;
        if (percentage > lessonScores[a.lessonNumber].bestScore) {
          lessonScores[a.lessonNumber].bestScore = percentage;
          lessonScores[a.lessonNumber].rawScore = a.score;
          lessonScores[a.lessonNumber].totalQuestions = a.total;
          lessonScores[a.lessonNumber].transmutedGrade = transmuted;
          lessonScores[a.lessonNumber].status = status;
        }
      }
    }

    const totalAttempted = Object.keys(lessonScores).length;
    const totalMastered = Object.values(lessonScores).filter(
      (l) => l.status === "Mastered"
    ).length;

    return {
      lessonScores,
      totalAttempted,
      totalMastered,
      totalLessons: Object.keys(lessonScores).length,
    };
  } catch (error) {
    console.error("getSubjectProgressAction error:", error);
    return {
      lessonScores: {},
      totalAttempted: 0,
      totalMastered: 0,
      totalLessons: 0,
    };
  }
}

export interface UserQuizAttemptItem {
  id: string;
  lessonNumber: number;
  title: string;
  subject: string;
  subjectSlug: string;
  rawScore: string;
  score: number;
  total: number;
  transmutedGrade: number;
  status: string;
  date: string;
  mode: string;
}

export async function getUserQuizAttemptsAction(limit = 10): Promise<{
  success: boolean;
  attempts: UserQuizAttemptItem[];
}> {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser?.id) {
      return { success: true, attempts: [] };
    }

    const records = await prisma.quizAttempt.findMany({
      where: { userId: sessionUser.id, mode: { not: "exam" } },
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    const attempts: UserQuizAttemptItem[] = records.map((rec) => {
      // DepEd DO 015 s. 2026 transmutation formula:
      const transmuted = calculateDepEdTransmutation(rec.score, rec.total);
      const descriptor = getDepEdTransmutationRemarks(transmuted);

      const dateFormatted = new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
      }).format(new Date(rec.createdAt));

      return {
        id: rec.id,
        lessonNumber: rec.lessonNumber,
        title: `Lesson ${rec.lessonNumber}: ${rec.lessonTitle}`,
        subject: rec.subjectCode || rec.subjectSlug,
        subjectSlug: rec.subjectSlug,
        rawScore: `${rec.score} / ${rec.total}`,
        score: rec.score,
        total: rec.total,
        transmutedGrade: transmuted,
        status: descriptor,
        date: dateFormatted,
        mode: rec.mode,
      };
    });

    return { success: true, attempts };
  } catch (err) {
    console.error("getUserQuizAttemptsAction error:", err);
    return { success: false, attempts: [] };
  }
}


/**
 * Diagnostic Weak Points: Identifies topics within a subject where the student's
 * most recent quiz attempt falls below the DepEd DO 015 s. 2026 passing threshold (< 75%).
 * Implements the Latest Attempt Rule.
 */
export async function getSubjectWeakPointsAction(subjectSlug: string): Promise<{
  success: boolean;
  subjectSlug: string;
  weakPoints: Array<{
    lessonNumber: number;
    lessonTitle: string;
    rawScore: number;
    total: number;
    transmutedScore: number;
    status: "Needs Review";
    keyConcepts: string[];
    lastAttemptDate: Date;
  }>;
  totalWeakPoints: number;
  totalAttemptedLessons: number;
  passingThreshold: number;
  error?: string;
}> {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser?.id) {
      return {
        success: true,
        subjectSlug,
        weakPoints: [],
        totalWeakPoints: 0,
        totalAttemptedLessons: 0,
        passingThreshold: 75,
      };
    }

    // Query attempts in reverse chronological order (excluding legacy per-lesson exams)
    const attempts = await prisma.quizAttempt.findMany({
      where: {
        subjectSlug,
        userId: sessionUser.id,
        mode: { not: "exam" },
      },
      orderBy: { createdAt: "desc" },
    });

    // Latest Attempt Rule: First attempt seen per lessonNumber is the most recent
    const latestAttemptByLesson = new Map<number, typeof attempts[0]>();
    for (const att of attempts) {
      if (!latestAttemptByLesson.has(att.lessonNumber)) {
        latestAttemptByLesson.set(att.lessonNumber, att);
      }
    }

    // Fetch curriculum lessons to resolve keyConcepts
    const lessonsResult = await getLessonsAction(subjectSlug);
    const lessonMap = new Map((lessonsResult.lessons || []).map((l) => [l.number, l]));

    const weakPoints: Array<{
      lessonNumber: number;
      lessonTitle: string;
      rawScore: number;
      total: number;
      transmutedScore: number;
      status: "Needs Review";
      keyConcepts: string[];
      lastAttemptDate: Date;
    }> = [];

    for (const [lessonNum, att] of latestAttemptByLesson.entries()) {
      // DepEd DO 015 Passing Threshold: Transmuted score < 75 is a weak point
      const transmuted = calculateDepEdTransmutation(att.score, att.total);
      if (transmuted < 75) {
        const lesson = lessonMap.get(lessonNum);
        weakPoints.push({
          lessonNumber: lessonNum,
          lessonTitle: att.lessonTitle || lesson?.title || `Lesson ${lessonNum}`,
          rawScore: att.score,
          total: att.total,
          transmutedScore: transmuted,
          status: "Needs Review",
          keyConcepts: lesson?.keyConcepts || [],
          lastAttemptDate: att.createdAt,
        });
      }
    }

    // Sort ascending by lesson number
    weakPoints.sort((a, b) => a.lessonNumber - b.lessonNumber);

    return {
      success: true,
      subjectSlug,
      weakPoints,
      totalWeakPoints: weakPoints.length,
      totalAttemptedLessons: latestAttemptByLesson.size,
      passingThreshold: 75,
    };
  } catch (err) {
    console.error("getSubjectWeakPointsAction error:", err);
    return {
      success: false,
      subjectSlug,
      weakPoints: [],
      totalWeakPoints: 0,
      totalAttemptedLessons: 0,
      passingThreshold: 75,
      error: err instanceof Error ? err.message : "Failed to load weak points",
    };
  }
}

/**
 * Creates a targeted practice quiz session for a diagnosed weak point topic.
 */
export async function createTargetedPracticeAction(rawInput: unknown): Promise<{
  success: boolean;
  sessionId?: string;
  redirectUrl?: string;
  error?: string;
}> {
  try {
    const input = targetedPracticeInputSchema.parse(rawInput);
    const sessionUser = await getCurrentUser();

    // Check tier / trial / limited-free access with live AdminConfig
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

    let adminConfig: {
      allowFreeTierAllAccess?: boolean;
      maxFreeLessons?: number;
      trialDurationDays?: number;
    } | null = null;
    try {
      if (prisma.adminConfig?.findFirst) {
        adminConfig = await prisma.adminConfig.findFirst({
          select: {
            allowFreeTierAllAccess: true,
            maxFreeLessons: true,
            trialDurationDays: true,
          },
        });
      }
    } catch {
      // Fallback cleanly to defaults
    }
    const allowFreeTierAllAccess = adminConfig?.allowFreeTierAllAccess ?? true;
    const maxFreeLessons = adminConfig?.maxFreeLessons ?? FREE_TIER_MAX_LESSONS_PER_SUBJECT;
    const trialDays = adminConfig?.trialDurationDays ?? 30;

    const trialStatus = getTrialStatus(
      sessionUser?.createdAt,
      trialDays,
      sessionUser?.subscription,
      allowFreeTierAllAccess
    );
    if (!canAccessLesson(input.lessonNumber, isSubscribed, maxFreeLessons, trialStatus.isTrialActive, trialStatus.isExpired)) {
      return {
        success: false,
        error: trialStatus.isExpired ? "TRIAL_EXPIRED" : "Lesson locked. Upgrade to unlock all lessons.",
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

    const quizResult = await getQuizAction(input.subjectSlug, input.lessonNumber);
    if (!quizResult.success || !quizResult.questions || quizResult.questions.length === 0) {
      return { success: false, error: "Failed to load questions for targeted practice" };
    }

    // 1. Fetch user's previous quiz sessions for this lesson to identify missed questions (Tier 1)
    const previousSessions = sessionUser?.id
      ? await prisma.quizSession.findMany({
          where: {
            userId: sessionUser.id,
            subjectSlug: input.subjectSlug,
            lessonNumber: input.lessonNumber,
            NOT: { mode: "exam", scope: "lesson" },
          },
          orderBy: { createdAt: "desc" },
          take: 5,
        })
      : [];

    const missedQuestionTexts: string[] = [];
    for (const s of previousSessions) {
      if (Array.isArray(s.questions)) {
        const qList = s.questions as Array<{ question?: string; answer?: string }>;
        const answers = (s.userAnswers as Record<string, string>) || {};
        qList.forEach((q, idx) => {
          if (q && q.question) {
            const studentAns = answers[String(idx)] ?? answers[idx];
            if (!studentAns || studentAns !== q.answer) {
              missedQuestionTexts.push(q.question);
            }
          }
        });
      }
    }

    // 2. Fetch lesson keyConcepts (Tier 2)
    const lessonsResult = await getLessonsAction(input.subjectSlug);
    const lesson = (lessonsResult.lessons || []).find((l) => l.number === input.lessonNumber);
    const keyConcepts = lesson?.keyConcepts || [];

    // 3. Select 3-tier prioritized targeted questions
    const sampled = selectTargetedPracticeQuestions({
      availableQuestions: quizResult.questions,
      missedQuestionTexts,
      keyConcepts,
      count: input.questionCount || 10,
    });
    const session = await prisma.quizSession.create({
      data: {
        userId: sessionUser?.id ?? null,
        subjectSlug: input.subjectSlug,
        lessonNumber: input.lessonNumber,
        lessonTitle: quizResult.lessonTitle || input.lessonTitle || `Lesson ${input.lessonNumber}`,
        mode: "study",
        questionCount: sampled.length,
        questions: sampled as unknown as object,
      },
    });

    return {
      success: true,
      sessionId: session.id,
      redirectUrl: `/curriculum/${input.subjectSlug}/quiz/${input.lessonNumber}?sessionId=${session.id}&mode=study`,
    };
  } catch (err) {
    console.error("createTargetedPracticeAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to create targeted practice session",
    };
  }
}
