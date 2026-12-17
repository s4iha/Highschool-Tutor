import { z } from "zod";
import { DIALECTS } from "../utils/curriculum-data";

export const subjectSchema = z.object({
  code: z.string().min(3),
  slug: z.string().regex(/^[a-z0-9-]+$/, "slug must be lowercase kebab-case"),
  name: z.string().min(2),
  grade: z.string().regex(/^Grade (7|8|9|10|11|12)$/),
  term: z.string().regex(/^(Quarter [1-4]|Trimester [1-3]|Semester [1-2])$/),
  level: z.enum(["Junior High School", "Senior High School"]),
});

export const quizQuestionSchema = z.object({
  question: z.string().min(5),
  options: z.object({
    A: z.string().min(1),
    B: z.string().min(1),
    C: z.string().min(1),
    D: z.string().min(1),
  }),
  answer: z.enum(["A", "B", "C", "D"]),
  explanation: z.string().min(5),
});

export const lessonSchema = z.object({
  number: z.number().int().min(1),
  title: z.string().min(3),
  summary: z.string().min(10),
  keyConcepts: z.array(z.string()).min(1),
  melcCodes: z.array(z.string()).optional(),
  melcCompetencies: z.array(z.string()).optional(),
  contentStandards: z.array(z.string()).optional(),
  weekRange: z.string().optional(),
  component: z.string().optional(),
});

export const askTutorInputSchema = z.object({
  subjectSlug: z.string(),
  lessonNumber: z.number().int().min(1).optional(),
  lessonTitle: z.string(),
  question: z.string(),
  options: z.record(z.string(), z.string()),
  answer: z.string(),
  explanation: z.string(),
  language: z.string().default("English"),
  persona: z.enum(["socratic", "detailed", "exam-prep"]).default("socratic"),
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() }))
    .max(20),
  message: z.string().min(1).max(2000),
  questionIndex: z.number().int().optional(),
  totalQuestions: z.number().int().optional(),
  userSelectedAnswer: z.string().optional(),
});

export const translateInputSchema = z.object({
  text: z.string().min(1).max(6000),
  language: z.string(),
});

export const batchTranslateQuizInputSchema = z.object({
  question: z.string().min(1),
  options: z.object({
    A: z.string().min(1),
    B: z.string().min(1),
    C: z.string().min(1),
    D: z.string().min(1),
  }),
  explanation: z.string().default(""),
  language: z.enum(DIALECTS),
});

export const examDistributionStrategySchema = z.enum(["even", "melc_weighted", "random"]);

export const examScopeSchema = z.enum(["lesson", "term"]);

export const createTermExamSessionInputSchema = z.object({
  subjectSlug: z.string().min(1),
});

export const recordAttemptInputSchema = z.object({
  subjectSlug: z.string(),
  subjectCode: z.string(),
  lessonNumber: z.number().int(),
  lessonTitle: z.string(),
  score: z.number().int().min(0),
  total: z.number().int().min(1),
  mode: z.enum(["study", "exam"]),
});

// -----------------------------------------------------------------------------
// Session Persistence & Resumption Schemas
// -----------------------------------------------------------------------------

export const saveQuizProgressInputSchema = z.object({
  sessionId: z.string().min(1),
  activeQuestionIndex: z.number().int().min(0),
  userAnswers: z.record(z.string(), z.enum(["A", "B", "C", "D"])),
});

export const quizSessionProgressBodySchema = z.object({
  activeQuestionIndex: z.number().int().min(0).max(500),
  userAnswers: z.record(
    z.string().regex(/^\d+$/, "Question index key must be a non-negative integer string"),
    z.enum(["A", "B", "C", "D"])
  ),
});

// -----------------------------------------------------------------------------
// Weak Points & Targeted Practice Schemas
// -----------------------------------------------------------------------------

export const weakPointsQuerySchema = z.object({
  subjectSlug: z.string().min(1),
});

export const targetedPracticeInputSchema = z.object({
  subjectSlug: z.string().min(1),
  lessonNumber: z.number().int().min(1),
  lessonTitle: z.string().optional(),
  questionCount: z.number().int().min(5).max(24).default(10),
});

// -----------------------------------------------------------------------------
// Catalog Filter Schemas
// -----------------------------------------------------------------------------

export const catalogFilterSchema = z.object({
  level: z.enum(["all", "Junior High School", "Senior High School"]).default("all"),
  jhsQuarter: z.enum(["all", "Quarter 1", "Quarter 2", "Quarter 3", "Quarter 4"]).default("all"),
  shsSemester: z.enum(["all", "Semester 1", "Semester 2"]).default("all"),
  shsStrand: z.enum(["all", "STEM", "ABM", "HUMSS", "GAS", "TVL"]).default("all"),
  search: z.string().default(""),
});
