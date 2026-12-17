export type QuizAnswerKey = "A" | "B" | "C" | "D";

export type ExamDistributionStrategy = "even" | "melc_weighted" | "random";

export type ExamScope = "lesson" | "term";

export interface SaveQuizProgressInput {
  sessionId: string;
  activeQuestionIndex: number;
  userAnswers: Record<string, QuizAnswerKey>;
}

export interface ActiveQuizSessionInfo {
  sessionId: string;
  subjectSlug: string;
  subjectName: string;
  scope?: ExamScope;
  lessonNumber: number | null;
  lessonTitle: string;
  mode: "study" | "exam";
  distributionStrategy?: ExamDistributionStrategy | null;
  questionCount: number;
  answeredCount: number;
  activeQuestionIndex: number;
  createdAt: Date | string;
  updatedAt?: Date | string;
}

export interface ActiveQuizSessionSummary {
  hasActiveSession: boolean;
  session: ActiveQuizSessionInfo | null;
}

export interface TermExamAttemptSummary {
  sessionId: string;
  subjectSlug: string;
  subjectCode: string;
  subjectName: string;
  scopeLabel: "Quarterly Exam" | "Semester Exam";
  score: number;
  total: number;
  transmutedGrade: number;
  remarks: string;
  distributionStrategy: ExamDistributionStrategy;
  timeLimitMinutes: number | null;
  completedAt: string;
}

export interface SubjectExamHistory {
  attempts: TermExamAttemptSummary[];
  bestAttempt: TermExamAttemptSummary | null;
  latestAttempt: TermExamAttemptSummary | null;
}
