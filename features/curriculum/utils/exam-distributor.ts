import type { QuizQuestion } from "../types/curriculum.types";
import type { ExamDistributionStrategy } from "../types/quiz-session.types";
import { normalizeQuestionStem } from "./question-stem";
import { sampleQuizQuestions } from "./quiz-sampler";

export interface LessonQuotaInput {
  lessonNumber: number;
  melcCount: number;
  availableCount: number;
}

export interface LessonPoolInput {
  lessonNumber: number;
  lessonTitle: string;
  melcCount: number;
  questions: QuizQuestion[];
}

export interface DistributedExamResult {
  questions: QuizQuestion[];
  requestedCount: number;
  actualCount: number;
}

/**
 * Fisher-Yates in-place shuffle on a shallow copy.
 */
function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Runs async tasks over `items` with bounded concurrency (`limit`).
 * Preserves input order in the returned array.
 */
export async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return [];
  const concurrency = Math.max(1, Math.min(limit, items.length));
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function runWorker() {
    while (true) {
      const idx = nextIndex++;
      if (idx >= items.length) return;
      results[idx] = await worker(items[idx], idx);
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => runWorker()));
  return results;
}

/**
 * Computes per-lesson target item quotas according to the configured strategy.
 */
export function computeExamQuotas(
  lessons: LessonQuotaInput[],
  targetCount: number,
  strategy: ExamDistributionStrategy
): Map<number, number> {
  const quotas = new Map<number, number>();
  if (lessons.length === 0 || targetCount <= 0) {
    for (const l of lessons) quotas.set(l.lessonNumber, 0);
    return quotas;
  }

  if (strategy === "even") {
    if (targetCount < lessons.length) {
      for (const l of lessons) quotas.set(l.lessonNumber, 0);
      const chosen = shuffleArray(lessons).slice(0, targetCount);
      for (const l of chosen) quotas.set(l.lessonNumber, 1);
      return quotas;
    }

    const base = Math.floor(targetCount / lessons.length);
    const remainder = targetCount % lessons.length;
    for (const l of lessons) quotas.set(l.lessonNumber, base);

    if (remainder > 0) {
      const bonusLessons = shuffleArray(lessons).slice(0, remainder);
      for (const l of bonusLessons) {
        quotas.set(l.lessonNumber, (quotas.get(l.lessonNumber) ?? base) + 1);
      }
    }
    return quotas;
  }

  if (strategy === "melc_weighted") {
    // Hamilton (largest remainder) method; lessons with 0 MELCs receive weight 1
    const weights = lessons.map((l) => ({
      lessonNumber: l.lessonNumber,
      weight: Math.max(1, l.melcCount),
    }));
    const totalWeight = weights.reduce((sum, w) => sum + w.weight, 0);

    const allocations = weights.map((w) => {
      const exact = (targetCount * w.weight) / totalWeight;
      const floor = Math.floor(exact);
      return {
        lessonNumber: w.lessonNumber,
        floor,
        remainder: exact - floor,
      };
    });

    let remaining =
      targetCount - allocations.reduce((sum, a) => sum + a.floor, 0);

    // Shuffle before sorting by remainder so exact ties break randomly
    const sortedForRemainder = shuffleArray(allocations).sort(
      (a, b) => b.remainder - a.remainder
    );

    for (const item of sortedForRemainder) {
      if (remaining <= 0) break;
      item.floor += 1;
      remaining -= 1;
    }

    for (const item of allocations) {
      quotas.set(item.lessonNumber, item.floor);
    }
    return quotas;
  }

  // "random": distribute randomly weighted by available items (used if quotas are inspected)
  for (const l of lessons) quotas.set(l.lessonNumber, 0);
  const totalAvailable = lessons.reduce((sum, l) => sum + Math.max(0, l.availableCount), 0);
  const effectiveTarget = Math.min(targetCount, totalAvailable);
  const ticketBag: number[] = [];
  for (const l of lessons) {
    for (let i = 0; i < l.availableCount; i++) {
      ticketBag.push(l.lessonNumber);
    }
  }
  const drawn = shuffleArray(ticketBag).slice(0, effectiveTarget);
  for (const lessonNum of drawn) {
    quotas.set(lessonNum, (quotas.get(lessonNum) ?? 0) + 1);
  }
  return quotas;
}

/**
 * Deduplicates questions across lessons using normalizeQuestionStem.
 * Processes smaller pools first so items are preserved in smaller lessons before larger ones.
 */
export function deduplicateLessonPools(pools: LessonPoolInput[]): LessonPoolInput[] {
  const seenStems = new Set<string>();
  const indexed = pools.map((pool, idx) => ({ pool, idx }));
  // Sort ascending by pool size so smaller lessons keep unique ownership of shared stems
  indexed.sort((a, b) => a.pool.questions.length - b.pool.questions.length);

  const dedupedByIndex = new Map<number, LessonPoolInput>();

  for (const { pool, idx } of indexed) {
    const filtered: QuizQuestion[] = [];
    for (const q of pool.questions) {
      const norm = normalizeQuestionStem(q.question);
      if (!norm || seenStems.has(norm)) {
        continue;
      }
      seenStems.add(norm);
      filtered.push(q);
    }
    dedupedByIndex.set(idx, {
      ...pool,
      questions: filtered,
    });
  }

  return pools.map((_, idx) => dedupedByIndex.get(idx)!);
}

/**
 * Distributes up to `targetCount` unique questions across all lesson pools
 * according to `strategy`, redistributing any per-lesson shortfalls across
 * surplus lessons and randomizing the final question order.
 */
export function distributeExamQuestions(
  pools: LessonPoolInput[],
  targetCount: number,
  strategy: ExamDistributionStrategy
): DistributedExamResult {
  if (pools.length === 0 || targetCount <= 0) {
    return { questions: [], requestedCount: targetCount, actualCount: 0 };
  }

  const dedupedPools = deduplicateLessonPools(pools);

  const taggedPools = dedupedPools.map((pool) => ({
    ...pool,
    questions: sampleQuizQuestions(
      pool.questions.map((q) => ({
        ...q,
        sourceLessonNumber: pool.lessonNumber,
        sourceLessonTitle: pool.lessonTitle,
      })),
      pool.questions.length
    ),
  }));

  if (strategy === "random") {
    const combined = shuffleArray(taggedPools.flatMap((p) => p.questions));
    const sliced = combined.slice(0, targetCount);
    return {
      questions: sliced,
      requestedCount: targetCount,
      actualCount: sliced.length,
    };
  }

  const quotas = computeExamQuotas(
    taggedPools.map((p) => ({
      lessonNumber: p.lessonNumber,
      melcCount: p.melcCount,
      availableCount: p.questions.length,
    })),
    targetCount,
    strategy
  );

  const selected: QuizQuestion[] = [];
  const surplusPool: QuizQuestion[] = [];

  for (const pool of taggedPools) {
    const quota = quotas.get(pool.lessonNumber) ?? 0;
    const takeCount = Math.min(quota, pool.questions.length);
    selected.push(...pool.questions.slice(0, takeCount));
    if (pool.questions.length > takeCount) {
      surplusPool.push(...pool.questions.slice(takeCount));
    }
  }

  if (selected.length < targetCount && surplusPool.length > 0) {
    const needed = targetCount - selected.length;
    selected.push(...shuffleArray(surplusPool).slice(0, needed));
  }

  const randomized = shuffleArray(selected);
  return {
    questions: randomized,
    requestedCount: targetCount,
    actualCount: randomized.length,
  };
}
