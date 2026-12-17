import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

import { prisma } from "../lib/prisma";
import { SUBJECTS } from "../features/curriculum/utils/curriculum-data";
import { getSubjectLessonMelcBundles } from "../features/curriculum/utils/melcs-registry";
import {
  generateLessonsForSubject,
  generateLessonContentWithGemini,
  generateQuizForLesson,
} from "../features/curriculum/api/gemini-service";
import {
  CURRENT_MELC_VERSION,
  CURRENT_LESSON_MATERIAL_VERSION,
} from "../features/curriculum/types/melcs.types";
import type { Lesson, Subject } from "../features/curriculum/types/curriculum.types";

interface CliOptions {
  subjectSlug?: string;
  level?: "jhs" | "shs";
  includeQuizzes: boolean;
  forceAi: boolean;
  forceCurated: boolean;
  concurrency: number;
  dryRun: boolean;
}

function parseCliArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    includeQuizzes: false,
    forceAi: false,
    forceCurated: false,
    concurrency: 2,
    dryRun: false,
  };

  for (const arg of argv) {
    if (arg.startsWith("--subject=")) {
      opts.subjectSlug = arg.slice("--subject=".length).trim().toLowerCase();
    } else if (arg.startsWith("--level=")) {
      const lv = arg.slice("--level=".length).trim().toLowerCase();
      if (lv === "jhs" || lv === "shs") opts.level = lv;
    } else if (arg === "--include-quizzes") {
      opts.includeQuizzes = true;
    } else if (arg === "--force-ai") {
      opts.forceAi = true;
    } else if (arg === "--force-curated") {
      opts.forceCurated = true;
    } else if (arg.startsWith("--concurrency=")) {
      const n = parseInt(arg.slice("--concurrency=".length), 10);
      if (!isNaN(n) && n >= 1 && n <= 10) opts.concurrency = n;
    } else if (arg === "--dry-run") {
      opts.dryRun = true;
    }
  }

  return opts;
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
    }
  }
  throw lastErr;
}

async function processSubject(
  subject: Subject,
  targetLessonsPerSubject: number,
  examModeCount: number,
  opts: CliOptions,
  stats: {
    lessonsGenerated: number;
    lessonsSkippedAligned: number;
    lessonsSkippedCurated: number;
    lessonsFailed: number;
    quizzesGenerated: number;
    quizzesSkipped: number;
    quizzesFailed: number;
  }
) {
  const bundles = getSubjectLessonMelcBundles(subject.slug, targetLessonsPerSubject);
  if (bundles.length === 0) {
    console.warn(`[SKIP] ${subject.slug}: No MELCs bundles resolved.`);
    return;
  }

  // 1. Ensure CachedLesson outline is MELCs-aligned (respecting isAdminCurated)
  let outlineLessons: Lesson[] = bundles.map((b) => ({
    number: b.lessonNumber,
    title: b.suggestedTitle,
    summary: b.melcCompetencies.slice(0, 2).join(" • "),
    keyConcepts: b.melcCodes.length > 0 ? b.melcCodes.slice(0, 3) : [subject.name],
    melcCodes: b.melcCodes,
    melcCompetencies: b.melcCompetencies,
    contentStandards: b.contentStandards,
    weekRange: b.weekRange,
    component: b.component,
  }));

  if (!opts.dryRun) {
    const existingOutline = await prisma.cachedLesson.findUnique({
      where: { subjectSlug: subject.slug },
    });

    const outlineNeedsRefresh =
      !existingOutline ||
      (opts.forceAi && (!existingOutline.isAdminCurated || opts.forceCurated)) ||
      (!existingOutline.isAdminCurated &&
        existingOutline.melcVersion !== CURRENT_MELC_VERSION);

    if (outlineNeedsRefresh) {
      try {
        outlineLessons = await withRetry(() =>
          generateLessonsForSubject(subject, bundles, { tier: "batch" })
        );
      } catch {
        // Keep deterministic MELCs outline on AI failure
      }
      await prisma.cachedLesson.upsert({
        where: { subjectSlug: subject.slug },
        update: {
          subjectLabel: subject.name,
          lessons: outlineLessons as unknown as object,
          melcVersion: CURRENT_MELC_VERSION,
          isAdminCurated: false,
        },
        create: {
          subjectSlug: subject.slug,
          subjectLabel: subject.name,
          lessons: outlineLessons as unknown as object,
          melcVersion: CURRENT_MELC_VERSION,
          isAdminCurated: false,
        },
      });
    } else if (Array.isArray(existingOutline.lessons)) {
      outlineLessons = existingOutline.lessons as unknown as Lesson[];
    }
  }

  // 2. Process LessonMaterial rows
  const existingMaterials = opts.dryRun
    ? []
    : await prisma.lessonMaterial.findMany({
        where: { subjectSlug: subject.slug },
        select: {
          lessonNumber: true,
          isAdminCurated: true,
          melcVersion: true,
        },
      });
  const materialMap = new Map(existingMaterials.map((m) => [m.lessonNumber, m]));

  for (const bundle of bundles) {
    const lessonMeta = outlineLessons.find((l) => l.number === bundle.lessonNumber);
    const title = lessonMeta?.title || bundle.suggestedTitle;
    const keyConcepts = lessonMeta?.keyConcepts || bundle.melcCodes;
    const existing = materialMap.get(bundle.lessonNumber);

    if (existing?.isAdminCurated && !opts.forceCurated) {
      stats.lessonsSkippedCurated++;
      console.log(`  [PRESERVED] ${subject.slug} L${bundle.lessonNumber} (admin curated)`);
      continue;
    }

    if (
      !opts.forceAi &&
      existing &&
      !existing.isAdminCurated &&
      existing.melcVersion === CURRENT_LESSON_MATERIAL_VERSION
    ) {
      stats.lessonsSkippedAligned++;
      continue;
    }

    if (opts.dryRun) {
      stats.lessonsGenerated++;
      console.log(
        `  [DRY-RUN] Would generate ${subject.slug} L${bundle.lessonNumber}: "${title}" (${bundle.melcCodes.join(", ") || "MELCs"})`
      );
      continue;
    }

    try {
      const generated = await withRetry(() =>
        generateLessonContentWithGemini(
          subject.name,
          bundle.lessonNumber,
          title,
          keyConcepts,
          bundle,
          subject,
          { tier: "batch" }
        )
      );

      await prisma.lessonMaterial.upsert({
        where: {
          subjectSlug_lessonNumber: {
            subjectSlug: subject.slug,
            lessonNumber: bundle.lessonNumber,
          },
        },
        update: {
          lessonTitle: generated.title || title,
          content: generated.content,
          summary: generated.summary,
          keyTakeaways: generated.keyTakeaways,
          melcCodes: bundle.melcCodes,
          melcCompetencies: bundle.melcCompetencies,
          melcVersion: CURRENT_LESSON_MATERIAL_VERSION,
          isAdminCurated: false,
        },
        create: {
          subjectSlug: subject.slug,
          lessonNumber: bundle.lessonNumber,
          lessonTitle: generated.title || title,
          content: generated.content,
          summary: generated.summary,
          keyTakeaways: generated.keyTakeaways,
          melcCodes: bundle.melcCodes,
          melcCompetencies: bundle.melcCompetencies,
          melcVersion: CURRENT_LESSON_MATERIAL_VERSION,
          isAdminCurated: false,
        },
      });
      stats.lessonsGenerated++;
      console.log(`  [GENERATED] ${subject.slug} L${bundle.lessonNumber}: ${title}`);
    } catch (err) {
      stats.lessonsFailed++;
      console.error(
        `  [FAILED] ${subject.slug} L${bundle.lessonNumber}:`,
        err instanceof Error ? err.message : err
      );
    }

    // Optional Quiz Bank Pre-Generation
    if (opts.includeQuizzes) {
      const existingQuiz = await prisma.cachedQuiz.findUnique({
        where: {
          subjectSlug_lessonNumber: {
            subjectSlug: subject.slug,
            lessonNumber: bundle.lessonNumber,
          },
        },
      });
      const qCount = Array.isArray(existingQuiz?.questions)
        ? existingQuiz.questions.length
        : 0;
      const needed = Math.max(30, examModeCount);

      if (existingQuiz?.isAdminCurated && !opts.forceCurated) {
        stats.quizzesSkipped++;
        continue;
      }
      if (
        !opts.forceAi &&
        existingQuiz?.melcVersion === CURRENT_MELC_VERSION &&
        qCount >= needed
      ) {
        stats.quizzesSkipped++;
        continue;
      }

      try {
        const questions = await withRetry(() =>
          generateQuizForLesson(subject, bundle.lessonNumber, title, {
            melcBundle: bundle,
            targetCount: needed,
            lessonSummary: lessonMeta?.summary,
            tier: "batch",
          })
        );
        await prisma.cachedQuiz.upsert({
          where: {
            subjectSlug_lessonNumber: {
              subjectSlug: subject.slug,
              lessonNumber: bundle.lessonNumber,
            },
          },
          update: {
            lessonTitle: title,
            questions: questions as unknown as object,
            melcVersion: CURRENT_MELC_VERSION,
            isAdminCurated: false,
          },
          create: {
            subjectSlug: subject.slug,
            lessonNumber: bundle.lessonNumber,
            lessonTitle: title,
            questions: questions as unknown as object,
            melcVersion: CURRENT_MELC_VERSION,
            isAdminCurated: false,
          },
        });
        stats.quizzesGenerated++;
      } catch (qErr) {
        stats.quizzesFailed++;
        console.error(
          `  [QUIZ FAILED] ${subject.slug} L${bundle.lessonNumber}:`,
          qErr instanceof Error ? qErr.message : qErr
        );
      }
    }
  }
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));

  // Filter canonical subjects (skip legacy -t1/-t2/-t3 trimester aliases)
  let targets = SUBJECTS.filter(
    (s) => !/^g(7|8|9|10)-t(1|2|3)-/.test(s.slug)
  );

  if (opts.subjectSlug) {
    targets = targets.filter((s) => s.slug === opts.subjectSlug);
  }
  if (opts.level === "jhs") {
    targets = targets.filter((s) => s.level === "Junior High School");
  } else if (opts.level === "shs") {
    targets = targets.filter((s) => s.level === "Senior High School");
  }

  if (targets.length === 0) {
    console.error("No matching canonical subjects found for the provided filters.");
    process.exit(1);
  }

  let targetLessonsPerSubject = 8;
  let examModeCount = 30;
  try {
    const cfg = await prisma.adminConfig.findFirst({
      select: { targetLessonsPerSubject: true, examModeQuestionCount: true },
    });
    if (cfg?.targetLessonsPerSubject) targetLessonsPerSubject = cfg.targetLessonsPerSubject;
    if (cfg?.examModeQuestionCount) examModeCount = cfg.examModeQuestionCount;
  } catch {
    // Use defaults if DB unavailable during dry-run
  }

  console.log(
    `=== MELCs Batch Pre-Generation (${opts.dryRun ? "DRY RUN" : "LIVE"}) ===`
  );
  console.log(
    `Subjects: ${targets.length} | Concurrency: ${opts.concurrency} | Quizzes: ${opts.includeQuizzes}`
  );

  const stats = {
    lessonsGenerated: 0,
    lessonsSkippedAligned: 0,
    lessonsSkippedCurated: 0,
    lessonsFailed: 0,
    quizzesGenerated: 0,
    quizzesSkipped: 0,
    quizzesFailed: 0,
  };

  let cursor = 0;
  const workers = Array.from({ length: opts.concurrency }, async () => {
    while (cursor < targets.length) {
      const idx = cursor++;
      const subj = targets[idx];
      console.log(`[${idx + 1}/${targets.length}] Processing ${subj.slug} (${subj.name})...`);
      await processSubject(
        subj,
        targetLessonsPerSubject,
        examModeCount,
        opts,
        stats
      );
    }
  });

  await Promise.all(workers);

  console.log("\n=== Batch Pre-Generation Summary ===");
  console.log(`Lessons generated        : ${stats.lessonsGenerated}`);
  console.log(`Lessons skipped (aligned): ${stats.lessonsSkippedAligned}`);
  console.log(`Lessons skipped (curated): ${stats.lessonsSkippedCurated}`);
  console.log(`Lessons failed           : ${stats.lessonsFailed}`);
  if (opts.includeQuizzes) {
    console.log(`Quizzes generated        : ${stats.quizzesGenerated}`);
    console.log(`Quizzes skipped          : ${stats.quizzesSkipped}`);
    console.log(`Quizzes failed           : ${stats.quizzesFailed}`);
  }
}

main()
  .catch((err) => {
    console.error("Fatal error in pregenerate-melcs-lessons:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect().catch(() => {});
  });
