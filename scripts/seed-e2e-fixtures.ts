import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();
import { PrismaClient, SubPlan, SubStatus } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const connectionString =
  process.env.DATABASE_URL ||
  "postgresql://postgres:postgres@localhost:5432/highschool_tutor_local?schema=public";

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

interface SeedQuestion {
  question: string;
  options: { A: string; B: string; C: string; D: string };
  answer: "A" | "B" | "C" | "D";
  explanation: string;
}

function buildSampleQuestions(
  topicPrefix: string,
  count: number
): SeedQuestion[] {
  const answers: Array<"A" | "B" | "C" | "D"> = ["A", "B", "C", "D"];
  return Array.from({ length: count }, (_, idx) => {
    const n = idx + 1;
    const correct = answers[idx % answers.length];
    return {
      question: `[${topicPrefix}] Practice competency item ${n}: Which option accurately solves problem ${n}?`,
      options: {
        A: `${topicPrefix} choice A for item ${n}`,
        B: `${topicPrefix} choice B for item ${n}`,
        C: `${topicPrefix} choice C for item ${n}`,
        D: `${topicPrefix} choice D for item ${n}`,
      },
      answer: correct,
      explanation: `Option ${correct} satisfies the DepEd MELCs rule for ${topicPrefix} (item ${n}).`,
    };
  });
}

async function main() {
  const adminEmail = (process.env.ADMIN_EMAIL || "admin@highschooltutor.ph")
    .trim()
    .toLowerCase();

  const adminUser = await prisma.user.findUnique({
    where: { email: adminEmail },
    include: {
      subscriptions: {
        where: { status: SubStatus.ACTIVE },
        take: 1,
      },
    },
  });

  if (adminUser && adminUser.subscriptions.length === 0) {
    await prisma.subscription.create({
      data: {
        userId: adminUser.id,
        plan: SubPlan.ANNUAL,
        status: SubStatus.ACTIVE,
        amountPhp: 2999,
        startedAt: new Date(),
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      },
    });
    console.log(`✅ Seeded ACTIVE Annual Pass subscription for ${adminEmail}`);
  }

  const g7MathLessons = [
    { lessonNumber: 1, lessonTitle: "Well-Defined Sets and Subsets" },
    { lessonNumber: 2, lessonTitle: "Set Operations and Venn Diagrams" },
    { lessonNumber: 3, lessonTitle: "Absolute Value and Integers" },
    { lessonNumber: 4, lessonTitle: "Addition and Subtraction of Integers" },
    { lessonNumber: 5, lessonTitle: "Multiplication and Division of Integers" },
    { lessonNumber: 6, lessonTitle: "Properties of Operations on Integers" },
    { lessonNumber: 7, lessonTitle: "Rational Numbers and Operations" },
    { lessonNumber: 8, lessonTitle: "Principal Roots and Scientific Notation" },
  ];

  for (const lesson of g7MathLessons) {
    await prisma.cachedQuiz.upsert({
      where: {
        subjectSlug_lessonNumber: {
          subjectSlug: "g7-q1-math",
          lessonNumber: lesson.lessonNumber,
        },
      },
      update: {},
      create: {
        subjectSlug: "g7-q1-math",
        lessonNumber: lesson.lessonNumber,
        lessonTitle: lesson.lessonTitle,
        questions: buildSampleQuestions(
          `G7 Math L${lesson.lessonNumber}`,
          8
        ) as unknown as object,
        melcVersion: "melcs-v1",
        isAdminCurated: false,
      },
    });
  }

  await prisma.cachedQuiz.upsert({
    where: {
      subjectSlug_lessonNumber: {
        subjectSlug: "g11-s1-philosophy",
        lessonNumber: 1,
      },
    },
    update: {},
    create: {
      subjectSlug: "g11-s1-philosophy",
      lessonNumber: 1,
      lessonTitle: "Doing Philosophy: Holistic vs. Partial Perspective",
      questions: buildSampleQuestions("G11 Philosophy L1", 8) as unknown as object,
      melcVersion: "melcs-v1",
      isAdminCurated: false,
    },
  });

  console.log("✅ Seeded offline E2E CachedQuiz fixtures for g7-q1-math (L1-L8) and g11-s1-philosophy (L1)");
}

main()
  .catch((err) => {
    console.error("❌ E2E fixture seeding failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
